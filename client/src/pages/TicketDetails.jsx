import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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

export default function TicketDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const [editForm, setEditForm] = useState({ title: '', description: '', priority: 'medium', category: '' });
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [newStatus, setNewStatus] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [assignAdminId, setAssignAdminId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  const [newComment, setNewComment] = useState('');
  const [isCommenting, setIsCommenting] = useState(false);

  const isOwner = Boolean(ticket && user && ticket.user_id === user.id);
  const canManage = isOwner || isAdmin;

  const loadTicket = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [ticketRes, commentsRes, activityRes] = await Promise.all([
        apiClient.get(`/tickets/${id}`),
        apiClient.get(`/tickets/${id}/comments`),
        apiClient.get(`/tickets/${id}/activity`),
      ]);
      const ticketData = ticketRes.data.data;
      setTicket(ticketData);
      setEditForm({
        title: ticketData.title,
        description: ticketData.description,
        priority: ticketData.priority,
        category: ticketData.category || '',
      });
      setNewStatus(ticketData.status);
      setComments(commentsRes.data.data);
      setActivity(activityRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load this ticket.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTicket();
  }, [loadTicket]);

  const handleEditChange = (e) => {
    setEditForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setActionError('');
    setIsSaving(true);
    try {
      const response = await apiClient.put(`/tickets/${id}`, editForm);
      setIsEditing(false);
      await loadTicket();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to update ticket.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusUpdate = async () => {
    setActionError('');
    setIsUpdatingStatus(true);
    try {
      const response = await apiClient.patch(`/tickets/${id}/status`, { status: newStatus });
      await loadTicket();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to update status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setActionError('');
    setIsAssigning(true);
    try {
      const response = await apiClient.patch(`/tickets/${id}/assign`, { assigned_admin: assignAdminId });
      setAssignAdminId('');
      await loadTicket();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to assign ticket.');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this ticket? This cannot be undone.')) return;
    setActionError('');
    try {
      await apiClient.delete(`/tickets/${id}`);
      navigate('/tickets');
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to delete ticket.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    setActionError('');
    setIsCommenting(true);
    try {
      const response = await apiClient.post(`/tickets/${id}/comments`, { comment: newComment.trim() });
      setNewComment('');
      await loadTicket();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Unable to add comment.');
    } finally {
      setIsCommenting(false);
    }
  };

  if (isLoading) {
    return <p className="text-sm text-slate-400">Loading ticket…</p>;
  }

  if (error) {
    return (
      <div className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-400">
        {error}
      </div>
    );
  }

  if (!ticket) return null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-white">{ticket.title}</h1>
        <div className="flex gap-2">
          <Badge className={STATUS_STYLES[ticket.status]}>{ticket.status.replace('_', ' ')}</Badge>
          <Badge className={PRIORITY_STYLES[ticket.priority]}>{ticket.priority}</Badge>
        </div>
      </div>

      {actionError && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
          {actionError}
        </div>
      )}

      <Card
        title="Ticket details"
        actions={
          canManage && (
            <Button variant="secondary" onClick={() => setIsEditing((prev) => !prev)}>
              {isEditing ? 'Cancel' : 'Edit'}
            </Button>
          )
        }
      >
        {isEditing ? (
          <form onSubmit={handleSaveEdit} className="flex flex-col gap-4">
            <Input
              id="title"
              name="title"
              label="Title"
              value={editForm.title}
              onChange={handleEditChange}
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
                value={editForm.description}
                onChange={handleEditChange}
                required
                className="w-full rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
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
                  value={editForm.priority}
                  onChange={handleEditChange}
                  className="w-full rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                >
                  {PRIORITY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                id="category"
                name="category"
                label="Category"
                value={editForm.category}
                onChange={handleEditChange}
              />
            </div>
            <Button type="submit" isLoading={isSaving} className="w-full sm:w-auto">
              Save changes
            </Button>
          </form>
        ) : (
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-primary">{ticket.description}</p>
            <div className="grid grid-cols-1 gap-2 text-slate-400 sm:grid-cols-2">
              <p>
                Category: <span className="text-primary">{ticket.category || '—'}</span>
              </p>
              <p>
                Reported by: <span className="text-primary">{ticket.owner_name || '—'}</span>
              </p>
              <p>
                Assigned to: <span className="text-primary">{ticket.assigned_admin_name || 'Unassigned'}</span>
              </p>
              <p>
                Created: <span className="text-primary">{new Date(ticket.created_at).toLocaleString()}</span>
              </p>
            </div>
          </div>
        )}
      </Card>

      {canManage && (
        <Card title="Status">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="status" className="text-xs font-medium text-slate-400">
                Update status
              </label>
              <select
                id="status"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary outline-none focus:border-accent focus:ring-1 focus:ring-accent"
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            <Button isLoading={isUpdatingStatus} disabled={newStatus === ticket.status} onClick={handleStatusUpdate}>
              Update status
            </Button>
          </div>
        </Card>
      )}

      {isAdmin && (
        <Card title="Assign ticket">
          <form onSubmit={handleAssign} className="flex flex-wrap items-end gap-3">
            <Input
              id="assignAdminId"
              label="Admin user ID"
              placeholder="Enter the admin's user ID"
              value={assignAdminId}
              onChange={(e) => setAssignAdminId(e.target.value)}
              className="min-w-[260px]"
              required
            />
            <Button type="submit" isLoading={isAssigning}>
              Assign
            </Button>
          </form>
          <p className="mt-2 text-xs text-slate-500">
            Enter the user ID of the admin this ticket should be assigned to.
          </p>
        </Card>
      )}

      <Card title={`Comments (${comments.length})`}>
        <div className="flex flex-col gap-4">
          {comments.length === 0 ? (
            <p className="text-sm text-slate-400">No comments yet.</p>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="rounded-md border border-slate-800 p-3">
                <div className="mb-1 flex items-center justify-between">
                  <p className="text-sm font-medium text-primary">
                    {comment.commenter_name}{' '}
                    <span className="text-xs capitalize text-slate-500">({comment.commenter_role})</span>
                  </p>
                  <p className="text-xs text-slate-500">{new Date(comment.created_at).toLocaleString()}</p>
                </div>
                <p className="text-sm text-slate-300">{comment.comment}</p>
              </div>
            ))
          )}

          {canManage && (
            <form onSubmit={handleAddComment} className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="flex-1">
                <textarea
                  rows={2}
                  placeholder="Write a comment…"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full rounded-md border border-slate-700 bg-background px-3 py-2 text-sm text-primary placeholder-slate-500 outline-none focus:border-accent focus:ring-1 focus:ring-accent"
                />
              </div>
              <Button type="submit" isLoading={isCommenting}>
                Post comment
              </Button>
            </form>
          )}
        </div>
      </Card>

      <Card title="Activity timeline">
        {activity.length === 0 ? (
          <p className="text-sm text-slate-400">No activity recorded yet.</p>
        ) : (
          <ol className="flex flex-col gap-3 border-l border-slate-800 pl-4">
            {activity.map((entry) => (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-accent" />
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-medium text-primary">
                    {{
                      TICKET_CREATED: '🟢 Ticket Created',
                      COMMENT_ADDED: '💬 Comment Added',
                      STATUS_CHANGED: '🔄 Status Changed',
                      TICKET_ASSIGNED: '👤 Ticket Assigned',
                      TICKET_UPDATED: '✏️ Ticket Updated',
                      TICKET_DELETED: '🗑️ Ticket Deleted',
                    }[entry.action] || entry.action}
                  </p>

                  {entry.performed_by_name && (
                    <p className="text-xs text-slate-400">
                      👤 by {entry.performed_by_name}
                    </p>
                  )}

                  <p className="text-xs text-slate-500">
                    📅{' '}
                    {new Date(entry.created_at).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                    {' '}
                    {new Date(entry.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      {canManage && (
        <div>
          <Button variant="danger" onClick={handleDelete}>
            Delete ticket
          </Button>
        </div>
      )}
    </div>
  );
}