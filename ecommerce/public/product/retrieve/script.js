let allProducts = [];
let singleProductView = false;

document.addEventListener("DOMContentLoaded", () => {
  const username = localStorage.getItem("username") || "User";
  document.getElementById("navUsername").textContent = username;

  const token = localStorage.getItem("token");
  if (!token) {
    window.location.href = "/auth/login";
    return;
  }
  loadProducts();
});

async function loadProducts() {
  const token = localStorage.getItem("token");
  try {
    const res = await fetch("/api/product/retrieve/all", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (data.success) {
      allProducts = data.products;
      const selectedProductId = new URLSearchParams(window.location.search).get("id");

      if (selectedProductId !== null) {
        const selectedProduct = allProducts.find((product) => String(product.id) === selectedProductId);
        if (!selectedProduct) {
          showError("Product not found.");
          return;
        }

        singleProductView = true;
        document.getElementById("filterBar").style.display = "none";
        document.querySelector(".stats-bar").style.display = "none";
        document.getElementById("backToProducts").hidden = false;
        document.getElementById("pageTitle").textContent = selectedProduct.name;
        document.getElementById("pageDescription").textContent = "Product details, reviews, and comments.";
        renderProducts([selectedProduct]);
      } else {
        renderProducts(allProducts);
      }
    } else {
      showError(data.message);
    }
  } catch (err) {
    showError("Failed to load products. Please try again.");
  }
}

function renderProducts(products) {
  const grid = document.getElementById("productGrid");
  const countEl = document.getElementById("productCount");

  countEl.textContent = `Showing ${products.length} product${products.length !== 1 ? "s" : ""}`;

  if (products.length === 0) {
    grid.innerHTML = `
      <div class="no-results">
        <div class="no-results-icon">🔍</div>
        <h3>No products found</h3>
        <p>Try adjusting your search or filter.</p>
      </div>`;
    return;
  }

  grid.innerHTML = products.map((p) => {
    const stockClass = p.stockQuantity === 0 ? "out" : p.stockQuantity < 20 ? "low" : "";
    const stockLabel = p.stockQuantity === 0 ? "Out of Stock" : `${p.stockQuantity} in stock`;
    return `
      <div class="product-card">
        <div class="product-image-wrapper">
          <div class="product-image-placeholder">🍶</div>
          <span class="product-type-badge">${p.productType || "Bottle"}</span>
        </div>
        <div class="product-body">
          <div class="product-name">${p.name}</div>
          <div class="product-description">${p.description || "No description available."}</div>
          <div class="product-country">🌏 Made in ${p.country || "N/A"}</div>
          <div class="product-meta">
            <span class="product-price">S$${parseFloat(p.unitPrice).toFixed(2)}</span>
            <span class="product-stock ${stockClass}">${stockLabel}</span>
          </div>
          ${
            singleProductView
              ? ""
              : `<p><a href="/product/retrieve?id=${encodeURIComponent(p.id)}">View product and comments</a></p>`
          }
          <details class="product-reviews" data-product-id="${p.id}" ${singleProductView ? "open" : ""}>
            <summary>Reviews and comments</summary>
            <div class="review-list">Open to load reviews.</div>
          </details>
          <button class="btn-review" onclick="goToReview(${p.id}, '${encodeURIComponent(p.name)}')">
            ✍️ Write a Review
          </button>
        </div>
      </div>`;
  }).join("");

  grid.querySelectorAll(".product-reviews").forEach((details) => {
    details.addEventListener("toggle", () => {
      if (details.open && details.dataset.loaded !== "true" && details.dataset.loading !== "true") {
        loadProductReviews(details);
      }
    });
    if (details.open && details.dataset.loaded !== "true" && details.dataset.loading !== "true") {
      loadProductReviews(details);
    }
  });
}

async function loadProductReviews(details) {
  const token = localStorage.getItem("token");
  const reviewsContainer = details.querySelector(".review-list");

  details.dataset.loading = "true";
  reviewsContainer.textContent = "Loading reviews...";

  try {
    const response = await fetch(`/api/product/retrieve/${encodeURIComponent(details.dataset.productId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load reviews.");
    }

    details.dataset.loaded = "true";
    reviewsContainer.replaceChildren();

    if (data.reviews.length === 0) {
      reviewsContainer.textContent = "No reviews yet.";
      return;
    }

    data.reviews.forEach((review, index) => {
      const reviewItem = document.createElement("div");
      const author = document.createElement("p");
      const rating = document.createElement("p");
      const text = document.createElement("p");
      const lastUpdated = document.createElement("p");
      const updatedAt = new Date(review.updatedAt);
      const commentsSection = createCommentsSection(review);

      author.textContent = `By ${review.memberUsername || "Member"}`;
      rating.textContent = `Rating: ${review.rating}/5`;
      text.textContent = review.reviewText || "";
      lastUpdated.textContent = `Last updated: ${
        Number.isNaN(updatedAt.getTime()) ? "Unavailable" : updatedAt.toLocaleString()
      }`;

      reviewItem.append(author, rating, text, lastUpdated, commentsSection);
      if (index < data.reviews.length - 1) {
        reviewItem.append(document.createElement("hr"));
      }
      reviewsContainer.append(reviewItem);
      loadReviewComments(review, commentsSection, token);
    });
  } catch (error) {
    console.error("Load product reviews error:", error);
    reviewsContainer.textContent = error.message || "Unable to load reviews. Please try again.";
  } finally {
    details.dataset.loading = "false";
  }
}

function createCommentsSection(review) {
  const section = document.createElement("section");
  const heading = document.createElement("h4");
  const status = document.createElement("p");
  const commentList = document.createElement("div");
  const currentMemberId = localStorage.getItem("memberId");
  const reviewMemberId = review.memberId ?? review.memberid ?? review.member_id;

  heading.textContent = "Comments";
  status.setAttribute("role", "status");
  commentList.className = "comment-list";
  section.append(heading, status, commentList);

  if (currentMemberId && reviewMemberId != null && String(currentMemberId) === String(reviewMemberId)) {
    const note = document.createElement("p");
    note.textContent = "You can reply to comments on your review.";
    section.append(note);
  } else {
    section.append(createCommentForm(review, null, section));
  }

  return section;
}

async function loadReviewComments(review, section, token, statusMessage = "") {
  const status = section.querySelector('[role="status"]');
  const commentList = section.querySelector(".comment-list");
  const reviewId = review.id ?? review.reviewId;
  status.textContent = statusMessage;
  commentList.textContent = "Loading comments...";

  try {
    const response = await fetch(`/api/review/${encodeURIComponent(reviewId)}/comments`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Unable to load comments.");
    }

    commentList.replaceChildren();
    if (data.comments.length === 0) {
      commentList.textContent = "No comments yet.";
      return;
    }

    const commentMap = new Map();
    data.comments.forEach((comment) => {
      const parentId = comment.parentCommentId ?? comment.parentcommentid ?? comment.parent_comment_id;
      const key = parentId == null ? "root" : String(parentId);
      if (!commentMap.has(key)) commentMap.set(key, []);
      commentMap.get(key).push(comment);
    });

    appendCommentReplies(null, commentList, commentMap, review, section, token);
  } catch (error) {
    console.error("Load comments error:", error);
    commentList.textContent = error.message || "Unable to load comments. Please try again.";
  }
}

function appendCommentReplies(parentId, parentElement, commentMap, review, section, token) {
  const comments = commentMap.get(parentId == null ? "root" : String(parentId)) || [];

  comments.forEach((comment) => {
    const commentId = comment.commentId ?? comment.commentid ?? comment.comment_id;
    const memberId = comment.memberId ?? comment.memberid ?? comment.member_id;
    const username = comment.memberUsername ?? comment.memberusername ?? comment.member_username;
    const commentText = comment.commentText ?? comment.commenttext ?? comment.comment_text;
    const createdAt = comment.createdAt ?? comment.createdat ?? comment.created_at;
    const article = document.createElement("article");
    const author = document.createElement("p");
    const text = document.createElement("p");
    const date = document.createElement("p");
    const replyButton = document.createElement("button");
    const replyForm = createCommentForm(review, commentId, section, token);
    const replies = document.createElement("div");

    author.textContent = username || "Member";
    text.textContent = commentText || "";
    date.textContent = createdAt ? `Posted: ${formatReviewDate(createdAt)}` : "";
    replyButton.type = "button";
    replyButton.textContent = "Reply";
    replies.style.marginLeft = "1.5em";
    replyForm.hidden = true;

    replyButton.addEventListener("click", () => {
      replyForm.hidden = !replyForm.hidden;
    });

    article.append(author, text, date, replyButton);
    const currentMemberId = localStorage.getItem("memberId");
    if (currentMemberId && memberId != null && String(memberId) === String(currentMemberId)) {
      const deleteButton = document.createElement("button");
      const actionStatus = document.createElement("p");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      actionStatus.setAttribute("role", "status");
      deleteButton.addEventListener("click", async () => {
        if (!window.confirm("Delete your comment?")) return;
        deleteButton.disabled = true;
        actionStatus.textContent = "";

        try {
          const response = await fetch(`/api/review/comments/${encodeURIComponent(commentId)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          });
          const result = await response.json();
          if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to delete comment.");
          }
          await loadReviewComments(review, section, token, result.message);
        } catch (error) {
          console.error("Delete comment error:", error);
          actionStatus.textContent = error.message || "Unable to delete comment.";
          deleteButton.disabled = false;
        }
      });
      article.append(document.createTextNode(" "), deleteButton, actionStatus);
    }

    article.append(replyForm, replies);
    parentElement.append(article);
    appendCommentReplies(commentId, replies, commentMap, review, section, token);
  });
}

function createCommentForm(review, parentCommentId, section, token = localStorage.getItem("token")) {
  const form = document.createElement("form");
  const textArea = document.createElement("textarea");
  const submitButton = document.createElement("button");
  const status = document.createElement("p");
  const reviewId = review.id ?? review.reviewId;

  textArea.rows = 2;
  textArea.required = true;
  textArea.placeholder = parentCommentId == null ? "Write a comment..." : "Write a reply...";
  textArea.setAttribute("aria-label", textArea.placeholder);
  submitButton.type = "submit";
  submitButton.textContent = parentCommentId == null ? "Comment" : "Reply";
  status.setAttribute("role", "status");
  form.append(textArea, document.createElement("br"), submitButton, status);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submitButton.disabled = true;
    status.textContent = "";

    try {
      const response = await fetch(`/api/review/${encodeURIComponent(reviewId)}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          commentText: textArea.value.trim(),
          parentCommentId,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to add comment.");
      }

      form.reset();
      if (parentCommentId != null) form.hidden = true;
      await loadReviewComments(review, section, token, data.message);
    } catch (error) {
      console.error("Create comment error:", error);
      status.textContent = error.message || "Unable to add comment. Please try again.";
    } finally {
      submitButton.disabled = false;
    }
  });

  return form;
}

function formatReviewDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unavailable" : date.toLocaleString();
}

function filterProducts() {
  const search = document.getElementById("searchInput").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;

  let filtered = allProducts.filter((p) => {
    const matchSearch =
      p.name.toLowerCase().includes(search) ||
      (p.description && p.description.toLowerCase().includes(search));
    const matchCategory = !category || p.productType === category;
    return matchSearch && matchCategory;
  });

  if (sort === "price-asc") filtered.sort((a, b) => a.unitPrice - b.unitPrice);
  else if (sort === "price-desc") filtered.sort((a, b) => b.unitPrice - a.unitPrice);
  else if (sort === "name-asc") filtered.sort((a, b) => a.name.localeCompare(b.name));

  renderProducts(filtered);
}

function goToReview(productId, productName) {
  localStorage.setItem("selectedProductId", productId);
  localStorage.setItem("selectedProductName", decodeURIComponent(productName));
  window.location.href = "/review/create";
}

function logout() {
  localStorage.clear();
  window.location.href = "/auth/login";
}

function showError(msg) {
  const el = document.getElementById("message");
  el.textContent = msg;
  el.className = "message error";
}