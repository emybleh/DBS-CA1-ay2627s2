const adminModel = require("../models/adminModel");

const isValidDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const getSaleOrderSummary = async (req, res) => {
  const {
    startDate,
    endDate,
    productType,
    gender,
    status,
    ageGroup,
    groupBy = "order_detail",
    sortBy = "latest_order_date",
  } = req.query;

  if (startDate !== undefined && !isValidDate(startDate)) {
    return res.status(400).json({ success: false, message: "Start date must be a valid YYYY-MM-DD date." });
  }
  if (endDate !== undefined && !isValidDate(endDate)) {
    return res.status(400).json({ success: false, message: "End date must be a valid YYYY-MM-DD date." });
  }
  if (startDate && endDate && startDate > endDate) {
    return res.status(400).json({ success: false, message: "Start date cannot be after end date." });
  }
  if (productType !== undefined && (typeof productType !== "string" || productType.length > 50)) {
    return res.status(400).json({ success: false, message: "Product category is invalid." });
  }
  if (gender !== undefined && !["M", "F"].includes(gender)) {
    return res.status(400).json({ success: false, message: "Gender must be M or F." });
  }
  if (status !== undefined && !["COMPLETED", "PACKING", "CANCELLED"].includes(status)) {
    return res.status(400).json({ success: false, message: "Order status is invalid." });
  }
  if (
    ageGroup !== undefined &&
    !["Under 18", "18-24", "25-34", "35-44", "45-54", "55+", "Unknown"].includes(ageGroup)
  ) {
    return res.status(400).json({ success: false, message: "Age group is invalid." });
  }
  if (!["order_detail", "product", "product_type", "member", "gender", "age_group", "order_month", "status"].includes(groupBy)) {
    return res.status(400).json({ success: false, message: "Summary grouping is invalid." });
  }
  if (!["latest_order_date", "order_count", "total_spending", "units_sold", "group_value", "order_id", "product_name"].includes(sortBy)) {
    return res.status(400).json({ success: false, message: "Sort option is invalid." });
  }

  try {
    const data = await adminModel.getSaleOrderSummary({
      startDate,
      endDate,
      productType,
      gender,
      status,
      ageGroup,
      groupBy,
      sortBy,
    });
    return res.json({ success: true, data });
  } catch (error) {
    console.error("Get sale order summary error:", error);
    return res.status(500).json({ success: false, message: "Unable to load sales order summary." });
  }
};

module.exports = { getSaleOrderSummary };
