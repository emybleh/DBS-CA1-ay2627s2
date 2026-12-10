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
      const item = document.createElement("li");
      const title = document.createElement("h2");
      const rating = document.createElement("p");
      const text = document.createElement("p");
      const productName = review.product_name ?? review.productname ?? review.productName;
      const reviewText = review.review_text ?? review.reviewtext ?? review.reviewText;

      title.textContent = `Product: ${productName ?? "Unavailable"}`;
      rating.textContent = `Rating: ${review.rating}/5`;
      text.textContent = `Review: ${reviewText ?? "Unavailable"}`;

      item.append(title, rating, text);
      reviewList.append(item);
    });
  } catch (error) {
    console.error("Load reviews error:", error);
    message.textContent = error.message || "Unable to load reviews. Please try again.";
  }
}
