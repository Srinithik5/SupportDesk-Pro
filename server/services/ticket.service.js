const { query, withTransaction } = require('../config/db');
const { AppError } = require('./auth.service');
const { recordActivity } = require('./activity.service');

// Plain column list — safe for INSERT/UPDATE ... RETURNING (no table alias there)
const TICKET_COLUMNS = `
  id, title, description, status, priority, category,
  user_id, assigned_admin, created_at, updated_at
`;

// Aliased column list — for SELECT ... FROM tickets t ... JOIN queries
const TICKET_FIELDS = `
  t.id, t.title, t.description, t.status, t.priority, t.category,
  t.user_id, t.assigned_admin, t.created_at, t.updated_at
`;

const findTicketById = async (id) => {
  const result = await query('SELECT * FROM tickets WHERE id = $1', [id]);
  return result.rows[0];
};

const assertCanAccessTicket = (ticket, requesterId, requesterRole, action) => {
  if (requesterRole !== 'admin' && ticket.user_id !== requesterId) {
    throw new AppError(`You do not have permission to ${action} this ticket`, 403);
  }
};

const createTicket = async ({ title, description, priority, category, user_id }) => {
  return withTransaction(async (client) => {
    const result = await client.query(
      `INSERT INTO tickets (title, description, priority, category, user_id, status)
       VALUES ($1, $2, COALESCE($3, 'medium'), $4, $5, 'open')
       RETURNING ${TICKET_COLUMNS}`,
      [title, description, priority || null, category || null, user_id]
    );
    const ticket = result.rows[0];

    await recordActivity({
      ticketId: ticket.id,
      action: 'TICKET_CREATED',
      performedBy: user_id,
      metadata: { title: ticket.title, priority: ticket.priority, status: ticket.status },
      client,
    });

    return ticket;
  });
};

const getTickets = async ({ requesterId, requesterRole, page, limit, status, priority }) => {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (requesterRole !== 'admin') {
    conditions.push(`t.user_id = $${idx++}`);
    params.push(requesterId);
  }

  if (status) {
    conditions.push(`t.status = $${idx++}`);
    params.push(status);
  }

  if (priority) {
    conditions.push(`t.priority = $${idx++}`);
    params.push(priority);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countResult = await query(
    `SELECT COUNT(*)::int AS total FROM tickets t ${whereClause}`,
    params
  );
  const total = countResult.rows[0].total;

  const dataParams = [...params, limit, offset];
  const ticketsResult = await query(
    `SELECT ${TICKET_FIELDS},
            owner.full_name AS owner_name,
            owner.email AS owner_email,
            admin.full_name AS assigned_admin_name
     FROM tickets t
     JOIN users owner ON owner.id = t.user_id
     LEFT JOIN users admin ON admin.id = t.assigned_admin
     ${whereClause}
     ORDER BY t.created_at DESC
     LIMIT $${idx++} OFFSET $${idx++}`,
    dataParams
  );

  return {
    tickets: ticketsResult.rows,
    pagination: {
      total,
      page,
      limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
};

const getTicketById = async ({ ticketId, requesterId, requesterRole }) => {
  const result = await query(
    `SELECT ${TICKET_FIELDS},
            owner.full_name AS owner_name,
            owner.email AS owner_email,
            admin.full_name AS assigned_admin_name
     FROM tickets t
     JOIN users owner ON owner.id = t.user_id
     LEFT JOIN users admin ON admin.id = t.assigned_admin
     WHERE t.id = $1`,
    [ticketId]
  );

  const ticket = result.rows[0];
  if (!ticket) {
    throw new AppError('Ticket not found', 404);
  }

  assertCanAccessTicket(ticket, requesterId, requesterRole, 'access');
  return ticket;
};

const updateTicket = async ({ ticketId, requesterId, requesterRole, updates }) => {
  const existing = await findTicketById(ticketId);
  if (!existing) {
    throw new AppError('Ticket not found', 404);
  }

  assertCanAccessTicket(existing, requesterId, requesterRole, 'update');

  const allowedFields = ['title', 'description', 'priority', 'category'];
  const setClauses = [];
  const params = [];
  let idx = 1;

  allowedFields.forEach((field) => {
    if (updates[field] !== undefined) {
      setClauses.push(`${field} = $${idx++}`);
      params.push(updates[field]);
    }
  });

  if (setClauses.length === 0) {
    throw new AppError('No valid fields provided to update', 400);
  }

  params.push(ticketId);

  return withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE tickets SET ${setClauses.join(', ')} WHERE id = $${idx} RETURNING ${TICKET_COLUMNS}`,
      params
    );
    const ticket = result.rows[0];

    await recordActivity({
      ticketId,
      action: 'TICKET_UPDATED',
      performedBy: requesterId,
      metadata: { updated_fields: Object.keys(updates).filter((f) => updates[f] !== undefined) },
      client,
    });

    return ticket;
  });
};

const deleteTicket = async ({ ticketId, requesterId, requesterRole }) => {
  const existing = await findTicketById(ticketId);
  if (!existing) {
    throw new AppError('Ticket not found', 404);
  }

  assertCanAccessTicket(existing, requesterId, requesterRole, 'delete');

  await withTransaction(async (client) => {
    await recordActivity({
      ticketId,
      action: 'TICKET_DELETED',
      performedBy: requesterId,
      metadata: { title: existing.title, status: existing.status, priority: existing.priority },
      client,
    });

    await client.query('DELETE FROM tickets WHERE id = $1', [ticketId]);
  });

  return true;
};

const updateTicketStatus = async ({ ticketId, requesterId, requesterRole, status }) => {
  const existing = await findTicketById(ticketId);
  if (!existing) {
    throw new AppError('Ticket not found', 404);
  }

  assertCanAccessTicket(existing, requesterId, requesterRole, 'update the status of');

  return withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE tickets SET status = $1 WHERE id = $2 RETURNING ${TICKET_COLUMNS}`,
      [status, ticketId]
    );
    const ticket = result.rows[0];

    await recordActivity({
      ticketId,
      action: 'STATUS_CHANGED',
      performedBy: requesterId,
      metadata: { old_status: existing.status, new_status: status },
      client,
    });

    return ticket;
  });
};

const assignTicket = async ({ ticketId, assignedAdminId, performedBy }) => {
  const existing = await findTicketById(ticketId);
  if (!existing) {
    throw new AppError('Ticket not found', 404);
  }

  const adminResult = await query(
    'SELECT id, full_name, role FROM users WHERE id = $1',
    [assignedAdminId]
  );
  const adminUser = adminResult.rows[0];

  if (!adminUser) {
    throw new AppError('Assigned admin user not found', 404);
  }
  if (adminUser.role !== 'admin') {
    throw new AppError('Tickets can only be assigned to a user with the admin role', 400);
  }

  return withTransaction(async (client) => {
    const result = await client.query(
      `UPDATE tickets SET assigned_admin = $1 WHERE id = $2 RETURNING ${TICKET_COLUMNS}`,
      [assignedAdminId, ticketId]
    );
    const ticket = result.rows[0];

    await recordActivity({
      ticketId,
      action: 'TICKET_ASSIGNED',
      performedBy: performedBy || null,
      metadata: { assigned_admin_id: adminUser.id, assigned_admin_name: adminUser.full_name },
      client,
    });

    return ticket;
  });
};

module.exports = {
  findTicketById,
  createTicket,
  getTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  updateTicketStatus,
  assignTicket,
};