document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const form = document.getElementById("deleteReviewForm");
  const reviewId = document.getElementById("reviewId");
  const deleteButton = document.getElementById("deleteButton");
  const message = document.getElementById("message");

  reviewId.value = new URLSearchParams(window.location.search).get("reviewId") || "";

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!window.confirm("Delete this review?")) return;

    deleteButton.disabled = true;
    message.textContent = "";

    try {
      const response = await fetch(`/api/review/${encodeURIComponent(reviewId.value)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete review.");
      }

      message.textContent = data.message;
      form.reset();
    } catch (error) {
      console.error("Delete review error:", error);
      message.textContent = error.message || "Unable to delete review. Please try again.";
    } finally {
      deleteButton.disabled = false;
    }
  });
});