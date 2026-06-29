export const STATUS_STYLES = {
  open: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
  in_progress: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  closed: 'bg-slate-500/10 text-slate-400 border-slate-500/30',
};

export const PRIORITY_STYLES = {
  high: 'bg-red-500/10 text-red-400 border-red-500/30',
  medium: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
  low: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
};

export function Badge({ children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${className}`}
    >
      {children}
    </span>
  );
}

export function StatCard({ label, value, accent = false }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-card p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${accent ? 'text-accent' : 'text-primary'}`}>{value}</p>
    </div>
  );
}

export default function Card({ children, className = '', title, actions }) {
  return (
    <div className={`rounded-lg border border-slate-800 bg-card p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between">
          {title && <h3 className="text-sm font-semibold text-primary">{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}