-- Run ReviewCommentSchema.sql before executing this file.

CREATE OR REPLACE PROCEDURE public.create_review(
    IN p_member_id INTEGER,
    IN p_product_id INTEGER,
    IN p_rating INTEGER,
    IN p_review_text TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_member_id IS NULL OR p_product_id IS NULL THEN
        RAISE EXCEPTION 'Member ID and product ID are required.';
    END IF;

    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    IF p_review_text IS NULL OR BTRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION 'You can review a product only after ordering it in a completed order.';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating::SMALLINT, BTRIM(p_review_text));
END;
$$;

CREATE OR REPLACE PROCEDURE public.update_review(
    IN p_review_id INTEGER,
    IN p_member_id INTEGER,
    IN p_rating INTEGER,
    IN p_review_text TEXT
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_review_id IS NULL OR p_member_id IS NULL THEN
        RAISE EXCEPTION 'Review ID and member ID are required.';
    END IF;

    IF p_rating IS NULL OR p_rating < 1 OR p_rating > 5 THEN
        RAISE EXCEPTION 'Rating must be between 1 and 5.';
    END IF;

    IF p_review_text IS NULL OR BTRIM(p_review_text) = '' THEN
        RAISE EXCEPTION 'Review text cannot be empty.';
    END IF;

    UPDATE public.review
    SET rating = p_rating::SMALLINT,
        review_text = BTRIM(p_review_text),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = p_review_id
      AND member_id = p_member_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found or it does not belong to this member.';
    END IF;
END;
$$;
