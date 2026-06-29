const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const ticketRoutes = require('./routes/ticket.routes');
const commentRoutes = require('./routes/comment.routes');
const activityRoutes = require('./routes/activity.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const errorHandler = require('./middleware/error.middleware');

const app = express();

// ===== Global Middleware =====
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// ===== Routes =====
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/tickets/:ticketId/comments', commentRoutes);
app.use('/api/tickets/:ticketId/activity', activityRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/dashboard', dashboardRoutes);

// ===== 404 Handler =====
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

// ===== Centralized Error Handler =====
app.use(errorHandler);

module.exports = app;