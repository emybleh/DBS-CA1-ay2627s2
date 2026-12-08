const express = require("express");
const reviewController = require("../controllers/reviewController");
const { verifyToken } = require("../middleware/auth");

const router = express.Router();

router.use(verifyToken);

router.post("/", reviewController.createReview);
router.get("/mine", reviewController.getMyReviews);
router.put("/:reviewId", reviewController.updateReview);
router.delete("/:reviewId", reviewController.deleteReview);
router.get("/:reviewId/comments", reviewController.getComments);
router.post("/:reviewId/comments", reviewController.createComment);
router.delete("/comments/:commentId", reviewController.deleteComment);

module.exports = router;
