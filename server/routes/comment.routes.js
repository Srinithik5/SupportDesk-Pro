const express = require('express');
const router = express.Router({ mergeParams: true });

const { addComment, getComments } = require('../controllers/comment.controller');
const { protect } = require('../middleware/auth.middleware');
const { UUID_REGEX } = require('../middleware/ticket.middleware');

const validateTicketIdParam = (req, res, next) => {
  if (!UUID_REGEX.test(req.params.ticketId)) {
    return res.status(400).json({ success: false, message: 'Invalid ticket id format' });
  }
  return next();
};

router.use(protect);
router.use(validateTicketIdParam);

router.post('/', addComment);
router.get('/', getComments);

module.exports = router;