const reviewModel = require("../models/reviewModel");

const isPositiveInteger = (value) => {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && !/^\d+$/.test(value))
  ) {
    return false;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0;
};

const isValidRating = (value) => {
  if (
    (typeof value !== "number" && typeof value !== "string") ||
    (typeof value === "string" && !/^\d+$/.test(value))
  ) {
    return false;
  }
  const rating = Number(value);
  return Number.isInteger(rating) && rating >= 1 && rating <= 5;
};

const getDatabaseErrorResponse = (err) => {
  const expectedErrors = [
    [/^Rating must be between 1 and 5\.$/, 400],
    [/^(Review|Comment) text cannot be empty\.$/, 400],
    [/^You can review a product only after ordering it in a completed order\.$/, 403],
    [/^You cannot add a top-level comment to your own review\.$/, 403],
    [/^You can reply to your review only under another member's comment\.$/, 403],
    [/^Review not found or it does not belong to this member\.$/, 404],
    [/^Comment not found or it does not belong to this member\.$/, 404],
    [/^Review not found\.$/, 404],
    [/^Member not found\.$/, 401],
    [/^Parent comment not found on this review\.$/, 404],
    [/^Delete replies to this comment before deleting it\.$/, 409],
  ];

  const match = expectedErrors.find(([pattern]) => pattern.test(err.message));
  if (match) {
    return { status: match[1], message: err.message };
  }
  return null;
};

const handleError = (err, res) => {
  const expected = getDatabaseErrorResponse(err);
  if (expected) {
    return res.status(expected.status).json({
      success: false,
      message: expected.message,
    });
  }

  console.error(err);
  return res.status(500).json({ success: false, message: "Server error." });
};

const getAuthenticatedMemberId = (req, res) => {
  if (!req.user || !isPositiveInteger(req.user.id)) {
    res.status(401).json({ success: false, message: "Invalid user token." });
    return null;
  }
  return Number(req.user.id);
};

const createReview = async (req, res) => {
  const memberId = getAuthenticatedMemberId(req, res);
  if (memberId === null) return;

  const { productId, rating, reviewText } = req.body || {};
  if (!isPositiveInteger(productId)) {
    return res.status(400).json({ success: false, message: "A valid product ID is required." });
  }
  if (!isValidRating(rating)) {
    return res.status(400).json({ success: false, message: "Rating must be between 1 and 5." });
  }
  if (typeof reviewText !== "string" || reviewText.trim() === "") {
    return res.status(400).json({ success: false, message: "Review text cannot be empty." });
  }

  try {
    await reviewModel.createReview(memberId, Number(productId), Number(rating), reviewText);
    return res.status(201).json({ success: true, message: "Review created successfully." });
  } catch (err) {
    return handleError(err, res);
  }
};

const getMyReviews = async (req, res) => {
  const memberId = getAuthenticatedMemberId(req, res);
  if (memberId === null) return;

  try {
    const reviews = await reviewModel.getReviews(memberId);
    return res.json({ success: true, reviews });
  } catch (err) {
    return handleError(err, res);
  }
};

const updateReview = async (req, res) => {
  const memberId = getAuthenticatedMemberId(req, res);
  if (memberId === null) return;

  const { reviewId } = req.params;
  const { rating, reviewText } = req.body || {};
  if (!isPositiveInteger(reviewId)) {
    return res.status(400).json({ success: false, message: "A valid review ID is required." });
  }
  if (!isValidRating(rating)) {
    return res.status(400).json({ success: false, message: "Rating must be between 1 and 5." });
  }
  if (typeof reviewText !== "string" || reviewText.trim() === "") {
    return res.status(400).json({ success: false, message: "Review text cannot be empty." });
  }

  try {
    await reviewModel.updateReview(Number(reviewId), memberId, Number(rating), reviewText);
    return res.json({ success: true, message: "Review updated successfully." });
  } catch (err) {
    return handleError(err, res);
  }
};

const deleteReview = async (req, res) => {
  const memberId = getAuthenticatedMemberId(req, res);
  if (memberId === null) return;

  const { reviewId } = req.params;
  if (!isPositiveInteger(reviewId)) {
    return res.status(400).json({ success: false, message: "A valid review ID is required." });
  }

  try {
    await reviewModel.deleteReview(Number(reviewId), memberId);
    return res.json({ success: true, message: "Review deleted successfully." });
  } catch (err) {
    return handleError(err, res);
  }
};

const getComments = async (req, res) => {
  const { reviewId } = req.params;
  if (!isPositiveInteger(reviewId)) {
    return res.status(400).json({ success: false, message: "A valid review ID is required." });
  }

  try {
    const comments = await reviewModel.getComments(Number(reviewId));
    return res.json({ success: true, comments });
  } catch (err) {
    return handleError(err, res);
  }
};

const createComment = async (req, res) => {
  const memberId = getAuthenticatedMemberId(req, res);
  if (memberId === null) return;

  const { reviewId } = req.params;
  const { commentText, parentCommentId = null } = req.body || {};
  if (!isPositiveInteger(reviewId)) {
    return res.status(400).json({ success: false, message: "A valid review ID is required." });
  }
  if (parentCommentId !== null && !isPositiveInteger(parentCommentId)) {
    return res.status(400).json({ success: false, message: "A valid parent comment ID is required." });
  }
  if (typeof commentText !== "string" || commentText.trim() === "") {
    return res.status(400).json({ success: false, message: "Comment text cannot be empty." });
  }

  try {
    await reviewModel.createComment(
      Number(reviewId),
      memberId,
      commentText,
      parentCommentId === null ? null : Number(parentCommentId)
    );
    return res.status(201).json({ success: true, message: "Comment created successfully." });
  } catch (err) {
    return handleError(err, res);
  }
};

const deleteComment = async (req, res) => {
  const memberId = getAuthenticatedMemberId(req, res);
  if (memberId === null) return;

  const { commentId } = req.params;
  if (!isPositiveInteger(commentId)) {
    return res.status(400).json({ success: false, message: "A valid comment ID is required." });
  }

  try {
    await reviewModel.deleteComment(Number(commentId), memberId);
    return res.json({ success: true, message: "Comment deleted successfully." });
  } catch (err) {
    return handleError(err, res);
  }
};

module.exports = {
  createReview,
  getMyReviews,
  updateReview,
  deleteReview,
  getComments,
  createComment,
  deleteComment,
};
