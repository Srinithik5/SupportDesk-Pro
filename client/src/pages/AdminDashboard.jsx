import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/axios';
import Card, { Badge, StatCard, STATUS_STYLES, PRIORITY_STYLES } from '../components/Card';

function BreakdownList({ title, rows, labelKey }) {
  const max = rows.reduce((acc, row) => Math.max(acc, row.count), 0) || 1;

  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">No data available.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((row) => (
            <div key={row[labelKey]}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="capitalize text-primary">{String(row[labelKey]).replace('_', ' ')}</span>
                <span className="text-slate-400">{row.count}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-800">
                <div className="h-1.5 rounded-full bg-accent" style={{ width: `${(row.count / max) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [recentTickets, setRecentTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      setError('');
      try {
        const [summaryRes, recentRes] = await Promise.all([
          apiClient.get('/dashboard/summary'),
          apiClient.get('/dashboard/recent-tickets'),
        ]);
        setSummary(summaryRes.data.data);
        setRecentTickets(recentRes.data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load analytics.');
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, []);

  if (isLoading) {
    return <p className="text-sm text-slate-400">Loading analytics…</p>;
  }

  if (error) {
    return (
      <div className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
        {error}
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Admin dashboard</h1>
        <p className="text-sm text-slate-400">Organization-wide ticket analytics.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total tickets" value={summary.totalTickets} accent />
        <StatCard label="Open" value={summary.openTickets} />
        <StatCard label="In progress" value={summary.inProgressTickets} />
        <StatCard label="Closed" value={summary.closedTickets} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="High priority" value={summary.highPriorityTickets} />
        <StatCard label="Medium priority" value={summary.mediumPriorityTickets} />
        <StatCard label="Low priority" value={summary.lowPriorityTickets} />
        <StatCard label="Created today" value={summary.ticketsCreatedToday} accent />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <BreakdownList title="By status" rows={summary.ticketsByStatus} labelKey="status" />
        <BreakdownList title="By priority" rows={summary.ticketsByPriority} labelKey="priority" />
        <BreakdownList title="By category" rows={summary.ticketsByCategory} labelKey="category" />
      </div>

      <Card title="Recent tickets">
        {recentTickets.length === 0 ? (
          <p className="text-sm text-slate-400">No tickets yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 pr-4">Reporter</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Priority</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Created</th>
                </tr>
              </thead>
              <tbody>
                {recentTickets.map((ticket) => (
                  <tr key={ticket.id} className="border-b border-slate-800/60 last:border-0">
                    <td className="py-3 pr-4">
                      <Link to={`/tickets/${ticket.id}`} className="font-medium text-primary hover:text-accent">
                        {ticket.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{ticket.creator_name}</td>
                    <td className="py-3 pr-4">
                      <Badge className={STATUS_STYLES[ticket.status]}>{ticket.status.replace('_', ' ')}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge className={PRIORITY_STYLES[ticket.priority]}>{ticket.priority}</Badge>
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{ticket.category || '—'}</td>
                    <td className="py-3 pr-4 text-slate-400">
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}