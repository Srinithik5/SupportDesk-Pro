const asyncHandler = require('../utils/asyncHandler');
const commentService = require('../services/comment.service');

const addComment = asyncHandler(async (req, res) => {
  const { comment } = req.body;

  if (!comment || !comment.trim()) {
    return res.status(400).json({
      success: false,
      message: 'comment is required',
    });
  }

  const newComment = await commentService.addComment({
    ticketId: req.params.ticketId,
    userId: req.user.id,
    userRole: req.user.role,
    comment: comment.trim(),
  });

  res.status(201).json({
    success: true,
    message: 'Comment added successfully',
    data: newComment,
  });
});

const getComments = asyncHandler(async (req, res) => {
  const comments = await commentService.getComments({
    ticketId: req.params.ticketId,
    requesterId: req.user.id,
    requesterRole: req.user.role,
  });

  res.status(200).json({
    success: true,
    data: comments,
  });
});

module.exports = {
  addComment,
  getComments,
};