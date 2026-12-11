document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  loadReviews(token);
});

async function loadReviews(token) {
  const message = document.getElementById("message");
  const reviewList = document.getElementById("reviewList");

  try {
    const response = await fetch("/api/review/mine", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load reviews.");
    }

    if (data.reviews.length === 0) {
      message.textContent = "You have not written any reviews yet.";
      return;
    }

    message.textContent = "";
    data.reviews.forEach((review) => {
      reviewList.append(createReviewItem(review));
    });
  } catch (error) {
    console.error("Load reviews error:", error);
    message.textContent = error.message || "Unable to load reviews. Please try again.";
  }
}

function createReviewItem(review) {
  const item = document.createElement("li");
  const reviewId = review.review_id ?? review.reviewid ?? review.reviewId;
  const productName = review.product_name ?? review.productname ?? review.productName;
  const reviewText = review.review_text ?? review.reviewtext ?? review.reviewText;
  const updatedAt =
    review.updated_at ??
    review.updatedat ??
    review.updatedAt ??
    review.created_at ??
    review.createdat ??
    review.createdAt;
  const title = document.createElement("h2");
  const details = document.createElement("p");
  const rating = document.createElement("p");
  const text = document.createElement("p");
  const updateLink = document.createElement("a");
  const deleteLink = document.createElement("a");
  const separator = document.createElement("hr");

  title.textContent = `Product: ${productName ?? "Unavailable"}`;
  details.textContent = `Review ID: ${reviewId ?? "Unavailable"} | Last updated: ${formatDate(updatedAt)}`;
  rating.textContent = `Rating: ${review.rating}/5`;
  text.textContent = `Review: ${reviewText ?? "Unavailable"}`;

  const reviewIdQuery = new URLSearchParams({ reviewId: String(reviewId ?? "") });
  updateLink.href = `/review/update?${reviewIdQuery}`;
  updateLink.textContent = "Update";
  deleteLink.href = `/review/delete?${reviewIdQuery}`;
  deleteLink.textContent = "Delete";

  item.append(title, details, rating, text, updateLink, document.createTextNode(" "), deleteLink, separator);
  return item;
}

function formatDate(value) {
  if (value === null || value === undefined || value === "") return "Unavailable";

  const rawValue = String(value).trim();
  const timestamp = value instanceof Date
    ? value
    : new Date(
        rawValue
          .replace(/^(\d{4}-\d{2}-\d{2})\s+/, "$1T")
          .replace(/(\.\d{3})\d+/, "$1")
      );

  if (!Number.isNaN(timestamp.getTime())) return timestamp.toLocaleString();
  return typeof value === "string" ? rawValue || "Unavailable" : "Unavailable";
}
