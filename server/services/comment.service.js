const { query, withTransaction } = require('../config/db');
const { AppError } = require('./auth.service');
const { recordActivity } = require('./activity.service');

const findTicketOwnership = async (ticketId) => {
  const result = await query('SELECT id, user_id FROM tickets WHERE id = $1', [ticketId]);
  return result.rows[0];
};

const assertCanAccessTicketComments = (ticket, requesterId, requesterRole) => {
  if (requesterRole !== 'admin' && ticket.user_id !== requesterId) {
    throw new AppError('You do not have permission to access comments on this ticket', 403);
  }
};

const addComment = async ({ ticketId, userId, userRole, comment }) => {
  const ticket = await findTicketOwnership(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  assertCanAccessTicketComments(ticket, userId, userRole);

  return withTransaction(async (client) => {
    const insertResult = await client.query(
      `INSERT INTO comments (ticket_id, user_id, comment)
       VALUES ($1, $2, $3)
       RETURNING id, ticket_id, user_id, comment, created_at`,
      [ticketId, userId, comment]
    );
    const newComment = insertResult.rows[0];

    await recordActivity({
      ticketId,
      action: 'COMMENT_ADDED',
      performedBy: userId,
      metadata: { comment_id: newComment.id },
      client,
    });

    return newComment;
  });
};

const getComments = async ({ ticketId, requesterId, requesterRole }) => {
  const ticket = await findTicketOwnership(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  assertCanAccessTicketComments(ticket, requesterId, requesterRole);

  const result = await query(
    `SELECT c.id, c.ticket_id, c.user_id, c.comment, c.created_at,
            u.full_name AS commenter_name,
            u.role AS commenter_role
     FROM comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.ticket_id = $1
     ORDER BY c.created_at ASC`,
    [ticketId]
  );

  return result.rows;
};

module.exports = {
  addComment,
  getComments,
};