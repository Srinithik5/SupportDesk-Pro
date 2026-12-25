#!/usr/bin/env bash
# Deploys SupportDesk Pro: Neon (PostgreSQL) -> Render (API) -> Vercel (React client),
# then smoke-tests the live site and prints both URLs. Safe to re-run: it reuses
# a Neon project, Render service or Vercel project that already has the same name.
#
# Needs: Node 22, git, and free Neon, Render and Vercel accounts.
#   RENDER_API_KEY   https://dashboard.render.com/u/settings#api-keys (asked for if unset)
#   Neon / Vercel    sign in through the browser when asked
# Optional: NEON_ORG_ID, RENDER_OWNER_ID (only if you have several workspaces)
set -euo pipefail

REPO_URL="https://github.com/Srinithik5/SupportDesk-Pro"
BRANCH="main"
export API_NAME="supportdesk-pro-api"
WEB_NAME="supportdesk-pro"
DB_NAME="supportdesk-pro"
export REPO_URL BRANCH

step() { printf '\n==> %s\n' "$*"; }
die()  { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

command -v node >/dev/null || die "Node.js is not installed."
# Git Bash can drop PATH entries after a broken one, which hides node from npm. Put it first.
export PATH="$(dirname "$(command -v node)"):$PATH"
command -v git  >/dev/null || die "git is not installed."
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)' \
  || die "Node 22.12 or newer is required."

neon()   { npx --yes neonctl@9.24.0 "$@"; }
vercel() { npx --yes vercel@69.10.0 "$@"; }

WORK="$(mktemp -d)"
trap 'cd /; rm -rf "$WORK" 2>/dev/null || true' EXIT

# Some networks' DNS servers refuse database or hosting addresses. If a normal
# lookup fails, Node retries it with public DNS. TLS certificates are still checked.
cat > "$WORK/dns-fallback.cjs" <<'JS'
const dns = require('dns');
const normal = dns.lookup;
dns.lookup = function lookup(host, options, callback) {
  if (typeof options === 'function') { callback = options; options = {}; }
  normal.call(dns, host, options, (err, ...found) => {
    if (!err) return callback(null, ...found);
    const resolver = new dns.Resolver({ timeout: 4000, tries: 2 });
    resolver.setServers(['1.1.1.1', '8.8.8.8']);
    resolver.resolve4(host, (failed, ips) => {
      if (failed || !ips.length) return callback(err);
      if (options && options.all) return callback(null, ips.map((address) => ({ address, family: 4 })));
      callback(null, ips[0], 4);
    });
  });
};
JS
PRELOAD="$WORK/dns-fallback.cjs"
if command -v cygpath >/dev/null; then PRELOAD="$(cygpath -m "$PRELOAD")"; fi
export NODE_OPTIONS="${NODE_OPTIONS:-} --require=\"$PRELOAD\""

# ---------------------------------------------------------------- sign-in
step "Checking sign-ins"
if [ -z "${RENDER_API_KEY:-}" ]; then
  read -r -s -p "Paste your Render API key (input hidden): " RENDER_API_KEY; echo
fi
[ -n "$RENDER_API_KEY" ] || die "A Render API key is required."
export RENDER_API_KEY
neon me >/dev/null 2>&1 || neon auth
vercel whoami </dev/null >/dev/null 2>&1 || vercel login

step "Fetching the code"
git clone --quiet --depth 1 --branch "$BRANCH" "$REPO_URL" "$WORK/app"
cd "$WORK/app"

# ---------------------------------------------------------------- Neon
# Prints the id of the first object in the JSON on stdin (named $1, if given).
json_id() {
  node -e '
    const want = process.argv[1];
    const find = (v) => {
      if (!v || typeof v !== "object") return;
      if (!Array.isArray(v) && v.id && (!want || v.name === want)) return v.id;
      for (const x of Object.values(v)) { const r = find(x); if (r) return r; }
    };
    const id = find(JSON.parse(require("fs").readFileSync(0, "utf8") || "null"));
    if (id) console.log(id);' "$@"
}

step "Neon: database in Singapore"
ORG_ID="${NEON_ORG_ID:-}"
if [ -z "$ORG_ID" ]; then
  ORGS="$(neon orgs list --output json 2>/dev/null || echo '[]')"
  COUNT="$(printf '%s' "$ORGS" | node -e 'const o=JSON.parse(require("fs").readFileSync(0,"utf8")||"[]");console.log(Array.isArray(o)?o.length:0)')"
  if [ "$COUNT" -gt 1 ]; then
    neon orgs list
    die "You have several Neon organizations. Re-run with NEON_ORG_ID=<id>."
  fi
  ORG_ID="$(printf '%s' "$ORGS" | json_id)"
fi
ORG_ARGS=(); [ -z "$ORG_ID" ] || ORG_ARGS=(--org-id "$ORG_ID")

PROJECTS="$(neon projects list ${ORG_ARGS[@]+"${ORG_ARGS[@]}"} --output json)"
PROJECT_ID="$(printf '%s' "$PROJECTS" | json_id "$DB_NAME")"
if [ -z "$PROJECT_ID" ]; then
  CREATED="$(neon projects create --name "$DB_NAME" --region-id aws-ap-southeast-1 \
    ${ORG_ARGS[@]+"${ORG_ARGS[@]}"} --no-secrets --output json)"
  PROJECT_ID="$(printf '%s' "$CREATED" | json_id "$DB_NAME")"
  echo "Created Neon project $PROJECT_ID"
else
  echo "Reusing Neon project $PROJECT_ID"
fi
[ -n "$PROJECT_ID" ] || die "Could not create or find the Neon project."
DATABASE_URL="$(neon connection-string --project-id "$PROJECT_ID" --ssl verify-full | tr -d '\r\n')"
case "$DATABASE_URL" in postgres*) ;; *) die "Neon did not return a connection string." ;; esac
export DATABASE_URL

step "Creating the schema (npm run db:init)"
npm ci --omit=dev --no-audit --no-fund --loglevel=error
npm run db:init

# ---------------------------------------------------------------- Render
step "Render: API service (the first build takes a few minutes)"
API_URL="$(node <<'JS'
const { API_NAME, REPO_URL, BRANCH, DATABASE_URL, RENDER_API_KEY, RENDER_OWNER_ID } = process.env;
const log = (m) => console.error(m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, path, body) {
  const res = await fetch('https://api.render.com/v1' + path, {
    method,
    headers: {
      Authorization: `Bearer ${RENDER_API_KEY}`,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Render ${method} ${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : null;
}

(async () => {
  let ownerId = RENDER_OWNER_ID;
  if (!ownerId) {
    const owners = (await api('GET', '/owners?limit=20')).map((o) => o.owner);
    if (owners.length !== 1) {
      owners.forEach((o) => log(`  ${o.id}  ${o.name}`));
      throw new Error('Re-run with RENDER_OWNER_ID=<id of the workspace to use>.');
    }
    ownerId = owners[0].id;
  }

  const found = await api('GET', `/services?name=${API_NAME}&ownerId=${ownerId}&limit=20`);
  let service = found.map((s) => s.service).find((s) => s.name === API_NAME);
  let deployId;

  if (service) {
    log(`Reusing Render service ${service.id}`);
    await api('PUT', `/services/${service.id}/env-vars/DATABASE_URL`, { value: DATABASE_URL });
    deployId = (await api('POST', `/services/${service.id}/deploys`, {}))?.id;
  } else {
    const created = await api('POST', '/services', {
      type: 'web_service',
      name: API_NAME,
      ownerId,
      repo: REPO_URL,
      branch: BRANCH,
      rootDir: '',
      envVars: [
        { key: 'NODE_VERSION', value: '22' },
        { key: 'DATABASE_URL', value: DATABASE_URL },
        { key: 'JWT_SECRET', value: require('crypto').randomBytes(48).toString('hex') },
        { key: 'JWT_EXPIRES_IN', value: '7d' },
      ],
      serviceDetails: {
        runtime: 'node',
        plan: 'free',
        region: 'singapore',
        healthCheckPath: '/api/health',
        envSpecificDetails: { buildCommand: 'npm ci --omit=dev', startCommand: 'npm start' },
      },
    });
    service = created.service;
    deployId = created.deployId;
    log(`Created Render service ${service.id}`);
  }

  if (!deployId) {
    deployId = (await api('GET', `/services/${service.id}/deploys?limit=1`))[0].deploy.id;
  }
  const failed = ['build_failed', 'update_failed', 'pre_deploy_failed', 'canceled', 'deactivated'];
  const deadline = Date.now() + 20 * 60 * 1000;
  let last;
  for (;;) {
    const { status } = await api('GET', `/services/${service.id}/deploys/${deployId}`);
    if (status !== last) log(`  deploy: ${status}`);
    last = status;
    if (status === 'live') break;
    if (failed.includes(status)) throw new Error(`Deploy ${status}. Logs: ${service.dashboardUrl}`);
    if (Date.now() > deadline) throw new Error(`Timed out. Check ${service.dashboardUrl}`);
    await sleep(10000);
  }
  service = await api('GET', `/services/${service.id}`);
  console.log(service.serviceDetails.url);
})().catch((e) => { log(e.message); process.exitCode = 1; });
JS
)" || die "The Render deployment failed (details above)."
export API_URL
echo "API: $API_URL"

# ---------------------------------------------------------------- Vercel
step "Vercel: React client"
cat > client/vercel.json <<'JSON'
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
JSON
(
  cd client
  vercel deploy --prod --yes --project "$WEB_NAME" --create-if-missing \
    --build-env "VITE_API_BASE_URL=$API_URL/api" >/dev/null
  # Saved on the project too, so later redeploys keep the right API address.
  vercel env add VITE_API_BASE_URL --project "$WEB_NAME" --environment production \
    --value "$API_URL/api" --no-sensitive --force --yes >/dev/null
)
# Use the public production domain; per-deployment URLs can sit behind a Vercel login.
# MSYS_NO_PATHCONV stops Git Bash rewriting the API path as a Windows path.
WEB_URL="$(MSYS_NO_PATHCONV=1 vercel api "/v9/projects/$WEB_NAME" --raw | node -e '
  const p = JSON.parse(require("fs").readFileSync(0, "utf8"));
  const a = (p.targets?.production?.alias || []).sort((x, y) => x.length - y.length);
  if (a[0]) console.log("https://" + a[0]);')"
[ -n "$WEB_URL" ] || die "Deployed, but no production domain was found. Check the Vercel dashboard."
export WEB_URL
echo "Web: $WEB_URL"

# ---------------------------------------------------------------- smoke tests
step "Smoke tests"
cat > .smoke.cjs <<'JS'
const { API_URL, WEB_URL, DATABASE_URL } = process.env;
const { Client } = require('pg');
const { randomBytes } = require('crypto');
const email = `smoke-${Date.now()}@example.com`;
const password = randomBytes(12).toString('hex');
let token, failures = 0;

const check = (name, ok, info = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${info}`}`);
  if (!ok) failures++;
};
async function call(method, path, body, auth = true) {
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
async function expect(name, status, ...args) {
  const r = await call(...args);
  check(`${name} (${status})`, r.status === status, `got ${r.status}: ${r.body.message || ''}`);
  return r.body.data;
}

(async () => {
  await expect('health', 200, 'GET', '/health');
  await expect('tickets without a token', 401, 'GET', '/tickets');
  await expect('register', 201, 'POST', '/auth/register', { full_name: 'Smoke Test', email, password });
  await expect('duplicate register', 409, 'POST', '/auth/register', { full_name: 'Smoke Test', email, password });
  token = (await expect('login', 200, 'POST', '/auth/login', { email, password }))?.token;
  const t = await expect('create ticket', 201, 'POST', '/tickets', { title: 'Smoke test', description: 'Automated check' });
  await expect('list tickets', 200, 'GET', '/tickets');
  await expect('invalid ticket id', 400, 'GET', '/tickets/not-a-uuid');
  await expect('update status', 200, 'PATCH', `/tickets/${t?.id}/status`, { status: 'in_progress' });
  await expect('add comment', 201, 'POST', `/tickets/${t?.id}/comments`, { comment: 'Hello' });
  await expect('activity timeline', 200, 'GET', `/tickets/${t?.id}/activity`);
  await expect('admin dashboard as a normal user', 403, 'GET', '/dashboard/summary');
  await expect('delete ticket', 200, 'DELETE', `/tickets/${t?.id}`);

  const page = await fetch(`${WEB_URL}/login`);
  const html = await page.text();
  check('client deep link /login (200)', page.status === 200 && html.includes('id="root"'), `got ${page.status}`);
  const src = html.match(/src="([^"]+\.js)"/)?.[1];
  const js = src ? await (await fetch(new URL(src, WEB_URL))).text() : '';
  check('client calls the live API', js.includes(`${API_URL}/api`), 'API address not found in the bundle');
})()
  .catch((e) => check('unexpected error', false, e.message))
  .finally(async () => {
    // Remove only the rows this test created.
    const db = new Client({ connectionString: DATABASE_URL });
    try {
      await db.connect();
      await db.query('DELETE FROM ticket_activity WHERE performed_by = (SELECT id FROM users WHERE email = $1)', [email]);
      await db.query('DELETE FROM users WHERE email = $1', [email]);
    } catch (e) { console.log(`Note: test user ${email} was not removed: ${e.message}`); }
    await db.end().catch(() => {});
    process.exitCode = failures ? 1 : 0;
  });
JS
SMOKE=0; node .smoke.cjs || SMOKE=1

printf '\nFrontend: %s\nBackend:  %s\nHealth:   %s/api/health\n' "$WEB_URL" "$API_URL" "$API_URL"
[ "$SMOKE" -eq 0 ] || die "Deployed, but some smoke tests failed (see above)."
echo "All smoke tests passed."
