const { query } = require("../config/database");

const getSaleOrderSummary = async (filters) => {
  const result = await query(
    `SELECT *
     FROM public.get_sale_order_summary($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      filters.startDate || null,
      filters.endDate || null,
      filters.productType || null,
      filters.gender || null,
      filters.status || null,
      filters.ageGroup || null,
      filters.groupBy,
      filters.sortBy,
    ]
  );

  return result.rows;
};

module.exports = { getSaleOrderSummary };
