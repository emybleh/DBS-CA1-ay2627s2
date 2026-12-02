-- Run CreateDbTable.sql first, then execute this file in the ecommerce database.
-- This file is additive and does not drop or modify existing tables.

-- A member may have multiple reviews for the same product. The CRUD functions
-- must verify that the member has a COMPLETED order containing the product.
CREATE TABLE IF NOT EXISTS public.review (
    id SERIAL PRIMARY KEY,
    member_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    rating SMALLINT NOT NULL,
    review_text TEXT NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_review_member
        FOREIGN KEY (member_id) REFERENCES public.member(id),
    CONSTRAINT fk_review_product
        FOREIGN KEY (product_id) REFERENCES public.product(id),
    CONSTRAINT chk_review_rating
        CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT chk_review_text_not_empty
        CHECK (BTRIM(review_text) <> '')
);

CREATE INDEX IF NOT EXISTS idx_review_product_updated
    ON public.review (product_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_review_member_updated
    ON public.review (member_id, updated_at DESC);

-- parent_comment_id is NULL for a top-level comment. The composite self-FK
-- ensures a reply's parent belongs to the same review, and cascades deletion
-- through all descendants when a comment is removed.
CREATE TABLE IF NOT EXISTS public.review_comment (
    id SERIAL PRIMARY KEY,
    review_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    parent_comment_id INTEGER,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_review_comment_review
        FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE,
    CONSTRAINT fk_review_comment_member
        FOREIGN KEY (member_id) REFERENCES public.member(id),
    CONSTRAINT uq_review_comment_id_review
        UNIQUE (id, review_id),
    CONSTRAINT fk_review_comment_parent_same_review
        FOREIGN KEY (parent_comment_id, review_id)
        REFERENCES public.review_comment(id, review_id)
        ON DELETE CASCADE,
    CONSTRAINT chk_review_comment_text_not_empty
        CHECK (BTRIM(comment_text) <> '')
);

CREATE INDEX IF NOT EXISTS idx_review_comment_review_created
    ON public.review_comment (review_id, created_at, id);

CREATE INDEX IF NOT EXISTS idx_review_comment_parent
    ON public.review_comment (parent_comment_id);
