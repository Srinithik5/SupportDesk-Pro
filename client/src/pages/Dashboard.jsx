import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Card, { Badge, StatCard, STATUS_STYLES, PRIORITY_STYLES } from '../components/Card';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ total: 0, open: 0, inProgress: 0, closed: 0 });
  const [recentTickets, setRecentTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadDashboard = async () => {
      setIsLoading(true);
      setError('');
      try {
        // The backend scopes /tickets to "my tickets" for non-admins, so we
        // reuse pagination.total under different filters to build the stats
        // instead of requiring a separate endpoint.
        const [totalRes, openRes, inProgressRes, closedRes, recentRes] = await Promise.all([
          apiClient.get('/tickets', { params: { limit: 1 } }),
          apiClient.get('/tickets', { params: { status: 'open', limit: 1 } }),
          apiClient.get('/tickets', { params: { status: 'in_progress', limit: 1 } }),
          apiClient.get('/tickets', { params: { status: 'closed', limit: 1 } }),
          apiClient.get('/tickets', { params: { limit: 5 } }),
        ]);

        setStats({
          total: totalRes.data.pagination.total,
          open: openRes.data.pagination.total,
          inProgress: inProgressRes.data.pagination.total,
          closed: closedRes.data.pagination.total,
        });
        setRecentTickets(recentRes.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load dashboard.');
      } finally {
        setIsLoading(false);
      }
    };

    loadDashboard();
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Welcome back, {user?.full_name}</h1>
        <p className="text-sm text-slate-400">Here&apos;s a summary of your tickets.</p>
      </div>

      {error && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total tickets" value={stats.total} accent />
        <StatCard label="Open" value={stats.open} />
        <StatCard label="In progress" value={stats.inProgress} />
        <StatCard label="Closed" value={stats.closed} />
      </div>

      <Card title="Recent tickets">
        {isLoading ? (
          <p className="py-6 text-center text-sm text-slate-400">Loading…</p>
        ) : recentTickets.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            You haven&apos;t created any tickets yet.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {recentTickets.map((ticket) => (
              <Link
                key={ticket.id}
                to={`/tickets/${ticket.id}`}
                className="flex items-center justify-between rounded-md border border-slate-800 p-3 hover:border-slate-700"
              >
                <div>
                  <p className="text-sm font-medium text-primary">{ticket.title}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(ticket.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge className={STATUS_STYLES[ticket.status]}>{ticket.status.replace('_', ' ')}</Badge>
                  <Badge className={PRIORITY_STYLES[ticket.priority]}>{ticket.priority}</Badge>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}