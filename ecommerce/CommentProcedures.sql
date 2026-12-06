-- Run ReviewCommentSchema.sql before executing this file.

CREATE OR REPLACE PROCEDURE public.create_comment(
    IN p_review_id INTEGER,
    IN p_member_id INTEGER,
    IN p_comment_text TEXT,
    IN p_parent_comment_id INTEGER DEFAULT NULL
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_review_author_id INTEGER;
    v_parent_author_id INTEGER;
BEGIN
    IF p_review_id IS NULL OR p_member_id IS NULL THEN
        RAISE EXCEPTION 'Review ID and member ID are required.';
    END IF;

    IF p_comment_text IS NULL OR BTRIM(p_comment_text) = '' THEN
        RAISE EXCEPTION 'Comment text cannot be empty.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.member m
        WHERE m.id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Member not found.';
    END IF;

    SELECT r.member_id
    INTO v_review_author_id
    FROM public.review r
    WHERE r.id = p_review_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Review not found.';
    END IF;

    IF p_parent_comment_id IS NULL THEN
        IF p_member_id = v_review_author_id THEN
            RAISE EXCEPTION 'You cannot add a top-level comment to your own review.';
        END IF;
    ELSE
        SELECT c.member_id
        INTO v_parent_author_id
        FROM public.review_comment c
        WHERE c.id = p_parent_comment_id
          AND c.review_id = p_review_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Parent comment not found on this review.';
        END IF;

        IF p_member_id = v_review_author_id
           AND v_parent_author_id = v_review_author_id THEN
            RAISE EXCEPTION 'You can reply to your review only under another member''s comment.';
        END IF;
    END IF;

    INSERT INTO public.review_comment (
        review_id,
        member_id,
        parent_comment_id,
        comment_text
    )
    VALUES (
        p_review_id,
        p_member_id,
        p_parent_comment_id,
        BTRIM(p_comment_text)
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_comments(
    p_review_id INTEGER
)
RETURNS TABLE (
    comment_id INTEGER,
    review_id INTEGER,
    member_id INTEGER,
    member_username CHARACTER VARYING,
    parent_comment_id INTEGER,
    comment_text TEXT,
    created_at TIMESTAMP WITHOUT TIME ZONE
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_review_id IS NULL THEN
        RAISE EXCEPTION 'Review ID is required.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.review r
        WHERE r.id = p_review_id
    ) THEN
        RAISE EXCEPTION 'Review not found.';
    END IF;

    RETURN QUERY
    SELECT c.id,
           c.review_id,
           c.member_id,
           m.username,
           c.parent_comment_id,
           c.comment_text,
           c.created_at
    FROM public.review_comment c
    JOIN public.member m ON m.id = c.member_id
    WHERE c.review_id = p_review_id
    ORDER BY c.created_at, c.id;
END;
$$;

CREATE OR REPLACE PROCEDURE public.delete_comment(
    IN p_comment_id INTEGER,
    IN p_member_id INTEGER
)
LANGUAGE plpgsql
AS $$
BEGIN
    IF p_comment_id IS NULL OR p_member_id IS NULL THEN
        RAISE EXCEPTION 'Comment ID and member ID are required.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.review_comment c
        WHERE c.id = p_comment_id
          AND c.member_id = p_member_id
    ) THEN
        RAISE EXCEPTION 'Comment not found or it does not belong to this member.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.review_comment c
        WHERE c.parent_comment_id = p_comment_id
    ) THEN
        RAISE EXCEPTION 'Delete replies to this comment before deleting it.';
    END IF;

    DELETE FROM public.review_comment
    WHERE id = p_comment_id
      AND member_id = p_member_id;
END;
$$;
