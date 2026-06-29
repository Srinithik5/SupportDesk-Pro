import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Card, { Badge, STATUS_STYLES, PRIORITY_STYLES } from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';

const STATUS_OPTIONS = [
  'open',
  'in_progress',
  'resolved',
  'closed',
];
const PRIORITY_OPTIONS = ['low', 'medium', 'high'];
const CATEGORY_OPTIONS = [
  { value: 'authentication', label: 'Authentication' },
  { value: 'billing', label: 'Billing' },
  { value: 'technical', label: 'Technical Support' },
  { value: 'feature_request', label: 'Feature Request' },
  { value: 'account', label: 'Account' },
  { value: 'bug', label: 'Bug Report' },
  { value: 'general', label: 'General' },
  { value: 'other', label: 'Other' },
];

export default function Tickets() {
  const { isAdmin } = useAuth();

  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState({
                            title: '',
                            description: '',
                            priority: 'medium',
                            category: 'general',
                          });
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const fetchTickets = async (page = 1) => {
    setIsLoading(true);
    setError('');
    try {
      const params = { page, limit: pagination.limit };
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const response = await apiClient.get('/tickets', { params });
      setTickets(response.data.data);
      setPagination(response.data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load tickets.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, priorityFilter]);

  const handleCreateChange = (e) => {
    setCreateForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError('');
    setIsCreating(true);
    try {
      await apiClient.post('/tickets', createForm);
      setCreateForm({
              title: '',
              description: '',
              priority: 'medium',
              category: 'general',
            });
      setShowCreateForm(false);
      fetchTickets(1);
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Unable to create ticket.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-white">Tickets</h1>
        <Button onClick={() => setShowCreateForm((prev) => !prev)}>
          {showCreateForm ? 'Cancel' : 'New ticket'}
        </Button>
      </div>

      {showCreateForm && (
        <Card title="Create a new ticket">
          {createError && (
            <div className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {createError}
            </div>
          )}
          <form onSubmit={handleCreateSubmit} className="flex flex-col gap-4">
            <Input
              id="title"
              name="title"
              label="Title"
              value={createForm.title}
              onChange={handleCreateChange}
              required
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="description" className="text-sm font-medium text-primary">
                Description
              </label>
              <textarea
                id="description"
                name="description"
                rows={4}
                value={createForm.description}
                onChange={handleCreateChange}
                required
                className="w-full rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary placeholder-slate-500 outline-none focus:border-accent focus:ring-1 focus:ring-accent"
              />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="priority" className="text-sm font-medium text-primary">
                  Priority
                </label>
                <select
                  id="priority"
                  name="priority"
                  value={createForm.priority}
                  onChange={handleCreateChange}
                  className="w-full rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                >
                  {PRIORITY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="category"
                  className="text-sm font-medium text-primary"
                >
                  Category
                </label>

                <select
                  id="category"
                  name="category"
                  value={createForm.category}
                  onChange={handleCreateChange}
                  className="w-full rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                >
                  {CATEGORY_OPTIONS.map((category) => (
                    <option
                      key={category.value}
                      value={category.value}
                    >
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Button type="submit" isLoading={isCreating} className="w-full sm:w-auto">
              Create ticket
            </Button>
          </form>
        </Card>
      )}

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="statusFilter" className="text-xs font-medium text-slate-400">
              Status
            </label>
            <select
              id="statusFilter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-md border border-slate-700 bg-background px-3 py-1.5 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
            >
              <option value="">All</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option.replace('_', ' ')}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="priorityFilter" className="text-xs font-medium text-slate-400">
              Priority
            </label>
            <select
              id="priorityFilter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-md border border-slate-700 bg-background px-3 py-1.5 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
            >
              <option value="">All</option>
              {PRIORITY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
            {error}
          </div>
        )}

        {isLoading ? (
          <p className="py-8 text-center text-sm text-slate-400">Loading tickets…</p>
        ) : tickets.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">No tickets found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-400">
                  <th className="py-2 pr-4">Title</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Priority</th>
                  <th className="py-2 pr-4">Category</th>
                  {isAdmin && <th className="py-2 pr-4">Owner</th>}
                  <th className="py-2 pr-4">Created</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id} className="border-b border-slate-800/60 last:border-0">
                    <td className="py-3 pr-4">
                      <Link to={`/tickets/${ticket.id}`} className="font-medium text-primary hover:text-accent">
                        {ticket.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge className={STATUS_STYLES[ticket.status]}>{ticket.status.replace('_', ' ')}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge className={PRIORITY_STYLES[ticket.priority]}>{ticket.priority}</Badge>
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{ticket.category || '—'}</td>
                    {isAdmin && <td className="py-3 pr-4 text-slate-400">{ticket.owner_name || '—'}</td>}
                    <td className="py-3 pr-4 text-slate-400">
                      {new Date(ticket.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between">
            <p className="text-xs text-slate-400">
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} tickets
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                disabled={pagination.page <= 1}
                onClick={() => fetchTickets(pagination.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchTickets(pagination.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}