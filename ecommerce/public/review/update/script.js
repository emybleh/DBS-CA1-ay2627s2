document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const form = document.getElementById("updateReviewForm");
  const reviewId = document.getElementById("reviewId");
  const message = document.getElementById("message");
  const updateButton = document.getElementById("updateButton");

  reviewId.value = new URLSearchParams(window.location.search).get("reviewId") || "";

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    updateButton.disabled = true;
    message.textContent = "";

    try {
      const response = await fetch(`/api/review/${encodeURIComponent(reviewId.value)}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating: document.getElementById("rating").value,
          reviewText: document.getElementById("reviewText").value.trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update review.");
      }

      message.textContent = data.message;
      form.reset();
    } catch (error) {
      console.error("Update review error:", error);
      message.textContent = error.message || "Unable to update review. Please try again.";
    } finally {
      updateButton.disabled = false;
    }
  });
});