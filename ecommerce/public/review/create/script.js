document.addEventListener("DOMContentLoaded", () => {
  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }

  const form = document.getElementById("reviewForm");
  const productSelect = document.getElementById("productId");
  const submitButton = document.getElementById("submitButton");
  const message = document.getElementById("message");

  loadProducts(token, productSelect, submitButton, message);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submitButton.disabled = true;
    submitButton.textContent = "Creating...";
    message.textContent = "";

    try {
      const response = await fetch("/api/review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: productSelect.value,
          rating: document.getElementById("rating").value,
          reviewText: document.getElementById("reviewText").value.trim(),
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        message.textContent = data.message || "Unable to create the review.";
        return;
      }

      message.textContent = data.message;
      form.reset();
    } catch (error) {
      console.error("Create review error:", error);
      message.textContent = "Unable to create the review. Please try again.";
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Create review";
    }
  });
});

async function loadProducts(token, productSelect, submitButton, message) {
  try {
    const response = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load products.");
    }

    productSelect.replaceChildren(new Option("Choose a product", ""));
    const selectedProductId = localStorage.getItem("selectedProductId");

    data.products.forEach((product) => {
      const option = new Option(product.name, product.id);
      productSelect.add(option);
    });

    if (selectedProductId) {
      productSelect.value = selectedProductId;
    }

    if (data.products.length === 0) {
      message.textContent = "No products are available.";
      return;
    }
    submitButton.disabled = false;
  } catch (error) {
    console.error("Load products error:", error);
    productSelect.replaceChildren(new Option("Products could not be loaded", ""));
    message.textContent = error.message || "Unable to load products. Please try again.";
  }
}