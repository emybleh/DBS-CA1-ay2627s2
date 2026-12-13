document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  const role = Number(localStorage.getItem("role"));

  if (!token || role !== 1) {
    window.location.href = "/auth/login";
    return;
  }

  document.getElementById("navUsername").textContent =
    localStorage.getItem("username") || "Admin";
  document.getElementById("groupBy").addEventListener("change", updateSortOptions);
  updateSortOptions();
  loadSummary();
});

async function loadSummary() {
  const token = localStorage.getItem("token");
  const startDate = document.getElementById("startDate").value;
  const endDate = document.getElementById("endDate").value;
  const message = document.getElementById("message");

  if (startDate && endDate && startDate > endDate) {
    showMessage(message, "Start date cannot be after end date.", "error");
    return;
  }

  message.className = "message hidden";
  showLoadingRows();

  const filters = {
    startDate,
    endDate,
    productType: document.getElementById("productCategory").value,
    ageGroup: document.getElementById("ageGroupFilter").value,
    groupBy: document.getElementById("groupBy").value,
    sortBy: document.getElementById("sortBy").value,
    gender: document.getElementById("genderFilter").value,
    status: document.getElementById("statusFilter").value,
  };
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });

  try {
    const response = await fetch(
      `/api/admin/dashboard/salesOrderSummary?${params.toString()}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Failed to load sales order summary.");
    }

    renderTable(data.data);
    updateStatCards(data.data);
  } catch (error) {
    console.error("Load sales order summary error:", error);
    showMessage(message, error.message || "Server error. Please try again.", "error");
    clearTable();
  }
}

function renderTable(rows) {
  const tbody = document.getElementById("summaryTableBody");
  const count = document.getElementById("resultCount");
  const isDetail = rows.length > 0
    ? rows[0].resultType === "detail"
    : document.getElementById("groupBy").value === "order_detail";
  renderTableHeaders(isDetail);
  tbody.replaceChildren();
  count.textContent = `${rows.length} result${rows.length === 1 ? "" : "s"} found`;

  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="${isDetail ? 10 : 8}" class="table-placeholder">
          <div class="placeholder-content">
            <div class="placeholder-icon">🔍</div>
            <p>No records match your filter criteria.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  rows.forEach((row) => {
    const tableRow = document.createElement("tr");
    if (isDetail) {
      renderDetailRow(tableRow, row);
      tbody.append(tableRow);
      return;
    }

    const latestOrder = row.latestOrderDate ? new Date(row.latestOrderDate) : null;
    const latestOrderText = latestOrder && !Number.isNaN(latestOrder.getTime())
      ? latestOrder.toLocaleDateString("en-SG", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        })
      : "–";
    const groupCell = document.createElement("td");
    groupCell.textContent = row.groupValue || "Unknown";
    const categoryCell = document.createElement("td");
    if (row.productCategory) {
      const categoryBadge = document.createElement("span");
      categoryBadge.className = "status-badge category-badge";
      categoryBadge.textContent = row.productCategory;
      categoryCell.append(categoryBadge);
    } else {
      categoryCell.textContent = "–";
    }
    tableRow.append(groupCell, categoryCell);

    const values = [
      row.orderCount ?? 0,
      row.customerCount ?? 0,
      formatNumber(row.unitsSold),
      formatCurrency(row.totalSpending),
      formatCurrency(row.averageOrderValue),
      latestOrderText,
    ];

    values.forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      tableRow.append(cell);
    });
    tbody.append(tableRow);
  });
}

function renderTableHeaders(isDetail) {
  const headers = isDetail
    ? ["Order ID", "Order Date", "Customer Name", "Gender", "Product Name", "Category", "Qty", "Unit Price", "Total Amount", "Status"]
    : ["Summary Group", "Category", "Orders", "Customers", "Units Sold", "Total Spending", "Avg Order Value", "Latest Order"];
  const headerRow = document.querySelector("#summaryTable thead tr");
  headerRow.replaceChildren();

  headers.forEach((header) => {
    const cell = document.createElement("th");
    cell.textContent = header;
    headerRow.append(cell);
  });
}

function renderDetailRow(tableRow, row) {
  const orderDate = row.orderDatetime ? new Date(row.orderDatetime) : null;
  const orderDateText = orderDate && !Number.isNaN(orderDate.getTime())
    ? orderDate.toLocaleDateString("en-SG", { day: "2-digit", month: "short", year: "numeric" })
    : "–";
  const values = [
    `#${row.orderId ?? "–"}`,
    orderDateText,
    row.customerName || "Guest",
    row.gender || "–",
    row.productName || "–",
  ];

  values.forEach((value) => {
    const cell = document.createElement("td");
    cell.textContent = value;
    tableRow.append(cell);
  });

  const categoryCell = document.createElement("td");
  const categoryBadge = document.createElement("span");
  categoryBadge.className = "status-badge category-badge";
  categoryBadge.textContent = row.productCategory || "–";
  categoryCell.append(categoryBadge);
  tableRow.append(categoryCell);

  [formatNumber(row.quantity), formatCurrency(row.unitPrice), formatCurrency(row.totalAmount)]
    .forEach((value) => {
      const cell = document.createElement("td");
      cell.textContent = value;
      tableRow.append(cell);
    });

  const statusCell = document.createElement("td");
  const statusBadge = document.createElement("span");
  statusBadge.className = `status-badge ${{
    COMPLETED: "status-completed",
    PACKING: "status-packing",
    CANCELLED: "status-cancelled",
  }[row.status] || ""}`;
  statusBadge.textContent = row.status || "–";
  statusCell.append(statusBadge);
  tableRow.append(statusCell);
}

function formatNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString("en-SG") : "–";
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === "") return "–";
  const amount = Number(value);
  return Number.isFinite(amount) ? `S$${amount.toFixed(2)}` : "–";
}

function updateStatCards(rows) {
  const totals = rows[0] || {};
  document.getElementById("statTotalOrders").textContent = formatNumber(totals.totalOrders ?? 0);
  document.getElementById("statTotalRevenue").textContent =
    formatCurrency(totals.totalRevenue ?? 0);
  document.getElementById("statTotalCustomers").textContent =
    formatNumber(totals.totalCustomers ?? 0);
  document.getElementById("statAvgOrder").textContent =
    formatCurrency(totals.overallAverageOrderValue ?? 0);
}

function showLoadingRows() {
  const tbody = document.getElementById("summaryTableBody");
  const columnCount = getCurrentColumnCount();
  document.getElementById("resultCount").textContent = "Loading...";
  tbody.innerHTML = `
    <tr>
      <td colspan="${columnCount}" class="table-placeholder">Loading sales order summary...</td>
    </tr>`;
}

function clearTable() {
  const tbody = document.getElementById("summaryTableBody");
  const columnCount = getCurrentColumnCount();
  document.getElementById("resultCount").textContent = "No data loaded";
  tbody.innerHTML = `
    <tr>
      <td colspan="${columnCount}" class="table-placeholder">
        <div class="placeholder-content">
          <div class="placeholder-icon">📊</div>
          <p>Use the filters above and click <strong>Search</strong> to load data.</p>
        </div>
      </td>
    </tr>`;

  ["statTotalOrders", "statTotalRevenue", "statTotalCustomers", "statAvgOrder"]
    .forEach((id) => {
      document.getElementById(id).textContent = "–";
    });
}

function resetFilters() {
  document.getElementById("startDate").value = "";
  document.getElementById("endDate").value = "";
  document.getElementById("productCategory").value = "";
  document.getElementById("ageGroupFilter").value = "";
  document.getElementById("groupBy").value = "order_detail";
  updateSortOptions();
  document.getElementById("sortBy").value = "latest_order_date";
  document.getElementById("genderFilter").value = "";
  document.getElementById("statusFilter").value = "";
  document.getElementById("message").className = "message hidden";
  loadSummary();
}

function exportCSV() {
  const table = document.getElementById("summaryTable");
  const columnCount = table.querySelector("thead tr").cells.length;
  const rows = Array.from(table.querySelectorAll("tr")).filter(
    (row) => row.parentElement.tagName === "THEAD" || row.cells.length === columnCount
  );

  if (rows.length <= 1) {
    window.alert("No data to export. Please search first.");
    return;
  }

  const csv = rows.map((row) =>
    Array.from(row.cells)
      .map((cell) => `"${cell.textContent.trim().replace(/"/g, '""')}"`)
      .join(",")
  ).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "sales-order-summary.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function getCurrentColumnCount() {
  return document.getElementById("groupBy").value === "order_detail" ? 10 : 8;
}

function updateSortOptions() {
  const sortBy = document.getElementById("sortBy");
  const detailOptions = [
    ["latest_order_date", "Order Date (Latest First)"],
    ["order_id", "Order ID (Highest First)"],
    ["total_spending", "Line Total (Highest First)"],
    ["product_name", "Product Name (A–Z)"],
  ];
  const summaryOptions = [
    ["total_spending", "Total Spending (Highest First)"],
    ["latest_order_date", "Latest Order Date"],
    ["order_count", "Number of Orders (Highest First)"],
    ["units_sold", "Product Sales Volume (Highest First)"],
    ["group_value", "Group Name (A–Z)"],
  ];
  const options = getCurrentColumnCount() === 10 ? detailOptions : summaryOptions;
  sortBy.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
  sortBy.value = options[0][0];
}

function showMessage(element, text, type) {
  element.textContent = text;
  element.className = `message ${type}`;
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}
