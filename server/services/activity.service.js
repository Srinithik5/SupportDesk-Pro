const { query } = require('../config/db');
const { AppError } = require('./auth.service');

const ACTIVITY_FIELDS = 'id, ticket_id, action, performed_by, metadata, created_at';

const recordActivity = async ({ ticketId, action, performedBy, metadata = {}, client } = {}) => {
  const exec = client ? (text, params) => client.query(text, params) : query;

  const result = await exec(
    `INSERT INTO ticket_activity (ticket_id, action, performed_by, metadata)
     VALUES ($1, $2, $3, $4)
     RETURNING ${ACTIVITY_FIELDS}`,
    [ticketId, action, performedBy || null, metadata]
  );

  return result.rows[0];
};

const getTicketActivity = async ({ ticketId, requesterId, requesterRole }) => {
  const ticketResult = await query('SELECT id, user_id FROM tickets WHERE id = $1', [ticketId]);
  const ticket = ticketResult.rows[0];

  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  if (requesterRole !== 'admin' && ticket.user_id !== requesterId) {
    throw new AppError('You do not have permission to view this ticket activity', 403);
  }

  const result = await query(
    `SELECT a.id, a.ticket_id, a.action, a.performed_by, a.metadata, a.created_at,
            u.full_name AS performed_by_name,
            u.role AS performed_by_role
     FROM ticket_activity a
     LEFT JOIN users u ON u.id = a.performed_by
     WHERE a.ticket_id = $1
     ORDER BY a.created_at ASC`,
    [ticketId]
  );

  return result.rows;
};

module.exports = {
  recordActivity,
  getTicketActivity,
};