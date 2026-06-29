const { query } = require('../config/db');

const getSummary = async () => {
  const [countsResult, byCategoryResult, byStatusResult, byPriorityResult] = await Promise.all([
    query(
      `SELECT
         COUNT(*)::int AS total_tickets,
         COUNT(*) FILTER (WHERE status = 'open')::int AS open_tickets,
         COUNT(*) FILTER (WHERE status = 'in_progress')::int AS in_progress_tickets,
         COUNT(*) FILTER (WHERE status = 'closed')::int AS closed_tickets,
         COUNT(*) FILTER (WHERE priority = 'high')::int AS high_priority_tickets,
         COUNT(*) FILTER (WHERE priority = 'medium')::int AS medium_priority_tickets,
         COUNT(*) FILTER (WHERE priority = 'low')::int AS low_priority_tickets,
         COUNT(*) FILTER (
           WHERE created_at >= CURRENT_DATE AND created_at < CURRENT_DATE + INTERVAL '1 day'
         )::int AS tickets_created_today
       FROM tickets`
    ),
    query(
      `SELECT COALESCE(category, 'Uncategorized') AS category, COUNT(*)::int AS count
       FROM tickets
       GROUP BY category
       ORDER BY count DESC`
    ),
    query(
      `SELECT status, COUNT(*)::int AS count
       FROM tickets
       GROUP BY status
       ORDER BY count DESC`
    ),
    query(
      `SELECT priority, COUNT(*)::int AS count
       FROM tickets
       GROUP BY priority
       ORDER BY count DESC`
    ),
  ]);

  const counts = countsResult.rows[0] || {};

  return {
    totalTickets: counts.total_tickets || 0,
    openTickets: counts.open_tickets || 0,
    inProgressTickets: counts.in_progress_tickets || 0,
    closedTickets: counts.closed_tickets || 0,
    highPriorityTickets: counts.high_priority_tickets || 0,
    mediumPriorityTickets: counts.medium_priority_tickets || 0,
    lowPriorityTickets: counts.low_priority_tickets || 0,
    ticketsCreatedToday: counts.tickets_created_today || 0,
    ticketsByCategory: byCategoryResult.rows,
    ticketsByStatus: byStatusResult.rows,
    ticketsByPriority: byPriorityResult.rows,
  };
};

const getRecentTickets = async () => {
  const result = await query(
    `SELECT t.id, t.title, t.status, t.priority, t.category, t.created_at,
            u.full_name AS creator_name
     FROM tickets t
     JOIN users u ON u.id = t.user_id
     ORDER BY t.created_at DESC
     LIMIT 10`
  );

  return result.rows;
};

module.exports = {
  getSummary,
  getRecentTickets,
};