const express = require("express");
const adminController = require("../controllers/adminController");
const { verifyToken, verifyAdmin } = require("../middleware/auth");

const router = express.Router();

router.get(
  "/dashboard/salesOrderSummary",
  verifyToken,
  verifyAdmin,
  adminController.getSaleOrderSummary
);

module.exports = router;
