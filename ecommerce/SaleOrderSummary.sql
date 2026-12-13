DROP FUNCTION IF EXISTS public.get_sale_order_summary(
    DATE,
    DATE,
    CHARACTER VARYING,
    CHARACTER VARYING,
    CHARACTER VARYING,
    CHARACTER VARYING,
    CHARACTER VARYING,
    CHARACTER VARYING
);

CREATE FUNCTION public.get_sale_order_summary(
    p_start_date DATE DEFAULT NULL,
    p_end_date DATE DEFAULT NULL,
    p_product_type CHARACTER VARYING DEFAULT NULL,
    p_gender CHARACTER VARYING DEFAULT NULL,
    p_status CHARACTER VARYING DEFAULT NULL,
    p_age_group CHARACTER VARYING DEFAULT NULL,
    p_group_by CHARACTER VARYING DEFAULT 'order_detail',
    p_sort_by CHARACTER VARYING DEFAULT 'latest_order_date'
)
RETURNS TABLE (
    result_type TEXT,
    group_value TEXT,
    product_category TEXT,
    order_count BIGINT,
    customer_count BIGINT,
    units_sold NUMERIC,
    total_spending NUMERIC,
    average_order_value NUMERIC,
    latest_order_date TIMESTAMP WITHOUT TIME ZONE,
    total_orders BIGINT,
    total_customers BIGINT,
    total_revenue NUMERIC,
    overall_average_order_value NUMERIC,
    order_id INTEGER,
    order_datetime TIMESTAMP WITHOUT TIME ZONE,
    customer_name TEXT,
    gender TEXT,
    product_name TEXT,
    quantity NUMERIC,
    unit_price NUMERIC,
    total_amount NUMERIC,
    status TEXT
)
LANGUAGE plpgsql
AS $$
DECLARE
    v_group_by CHARACTER VARYING := COALESCE(p_group_by, 'order_detail');
    v_sort_by CHARACTER VARYING := COALESCE(p_sort_by, 'latest_order_date');
BEGIN
    IF p_start_date IS NOT NULL AND p_end_date IS NOT NULL
       AND p_start_date > p_end_date THEN
        RAISE EXCEPTION 'Start date cannot be after end date.';
    END IF;

    IF v_group_by NOT IN (
        'order_detail', 'product', 'product_type', 'member', 'gender',
        'age_group', 'order_month', 'status'
    ) THEN
        RAISE EXCEPTION 'Unsupported summary grouping.';
    END IF;

    IF v_sort_by NOT IN (
        'latest_order_date', 'order_count', 'total_spending',
        'units_sold', 'group_value', 'order_id', 'product_name'
    ) THEN
        RAISE EXCEPTION 'Unsupported summary sort order.';
    END IF;

    IF p_gender IS NOT NULL AND p_gender NOT IN ('M', 'F') THEN
        RAISE EXCEPTION 'Gender must be M or F.';
    END IF;

    IF p_status IS NOT NULL
       AND p_status NOT IN ('COMPLETED', 'PACKING', 'CANCELLED') THEN
        RAISE EXCEPTION 'Order status is invalid.';
    END IF;

    IF p_age_group IS NOT NULL
       AND p_age_group NOT IN ('Under 18', '18-24', '25-34', '35-44', '45-54', '55+', 'Unknown') THEN
        RAISE EXCEPTION 'Age group is invalid.';
    END IF;

    RETURN QUERY
    WITH order_lines AS (
        SELECT so.id AS order_id,
               so.member_id AS customer_id,
               COALESCE(m.username, 'Guest')::TEXT AS customer_name,
               m.gender::TEXT AS gender_code,
               CASE
                   WHEN m.dob IS NULL THEN NULL
                   ELSE DATE_PART('year', AGE(so.order_datetime::DATE, m.dob))::INTEGER
               END AS age_years,
               p.name::TEXT AS product_name,
               p.product_type::TEXT AS product_type,
               so.order_datetime,
               so.status::TEXT AS status,
               soi.quantity::NUMERIC AS quantity,
               p.unit_price::NUMERIC AS unit_price,
               (soi.quantity * p.unit_price)::NUMERIC AS line_total
        FROM public.sale_order so
        JOIN public.sale_order_item soi ON soi.sale_order_id = so.id
        JOIN public.product p ON p.id = soi.product_id
        LEFT JOIN public.member m ON m.id = so.member_id
        WHERE (p_start_date IS NULL OR so.order_datetime >= p_start_date)
          AND (p_end_date IS NULL OR so.order_datetime < p_end_date + INTERVAL '1 day')
          AND (p_product_type IS NULL OR p.product_type = p_product_type)
          AND (p_gender IS NULL OR m.gender = p_gender)
          AND (p_status IS NULL OR so.status = p_status)
    ),
    dimensions AS (
        SELECT ol.*,
               CASE
                   WHEN ol.age_years IS NULL THEN 'Unknown'
                   WHEN ol.age_years < 18 THEN 'Under 18'
                   WHEN ol.age_years < 25 THEN '18-24'
                   WHEN ol.age_years < 35 THEN '25-34'
                   WHEN ol.age_years < 45 THEN '35-44'
                   WHEN ol.age_years < 55 THEN '45-54'
                   ELSE '55+'
               END AS age_group,
               CASE ol.gender_code
                   WHEN 'M' THEN 'Male'
                   WHEN 'F' THEN 'Female'
                   ELSE 'Unknown'
               END AS gender
        FROM order_lines ol
    ),
    filtered AS (
        SELECT d.*
        FROM dimensions d
        WHERE p_age_group IS NULL OR d.age_group = p_age_group
    ),
    grouped AS (
        SELECT CASE v_group_by
                   WHEN 'product' THEN COALESCE(f.product_name, 'Unknown')
                   WHEN 'product_type' THEN COALESCE(f.product_type, 'Unknown')
                   WHEN 'member' THEN f.customer_name
                   WHEN 'gender' THEN f.gender
                   WHEN 'age_group' THEN f.age_group
                   WHEN 'order_month' THEN TO_CHAR(f.order_datetime, 'YYYY-MM')
                   WHEN 'status' THEN COALESCE(f.status, 'Unknown')
               END::TEXT AS group_value,
               CASE
                   WHEN v_group_by IN ('product', 'product_type')
                   THEN COALESCE(MAX(f.product_type), 'Unknown')
                   ELSE NULL
               END::TEXT AS product_category,
               COUNT(DISTINCT f.order_id)::BIGINT AS order_count,
               COUNT(DISTINCT f.customer_id)::BIGINT AS customer_count,
               COALESCE(SUM(f.quantity) FILTER (WHERE f.status = 'COMPLETED'), 0)::NUMERIC AS units_sold,
               COALESCE(SUM(f.line_total) FILTER (WHERE f.status = 'COMPLETED'), 0)::NUMERIC AS total_spending,
               (
                   COALESCE(SUM(f.line_total) FILTER (WHERE f.status = 'COMPLETED'), 0)
                   / NULLIF(COUNT(DISTINCT f.order_id) FILTER (WHERE f.status = 'COMPLETED'), 0)
               )::NUMERIC AS average_order_value,
               MAX(f.order_datetime)::TIMESTAMP WITHOUT TIME ZONE AS latest_order_date
        FROM filtered f
        GROUP BY 1
    ),
    overall AS (
        SELECT COUNT(DISTINCT f.order_id)::BIGINT AS total_orders,
               COUNT(DISTINCT f.customer_id)::BIGINT AS total_customers,
               COALESCE(SUM(f.line_total) FILTER (WHERE f.status = 'COMPLETED'), 0)::NUMERIC AS total_revenue,
               (
                   COALESCE(SUM(f.line_total) FILTER (WHERE f.status = 'COMPLETED'), 0)
                   / NULLIF(COUNT(DISTINCT f.order_id) FILTER (WHERE f.status = 'COMPLETED'), 0)
               )::NUMERIC AS overall_average_order_value
        FROM filtered f
    ),
    results AS (
        SELECT 'summary'::TEXT AS result_type,
               g.group_value,
               g.product_category,
               g.order_count,
               g.customer_count,
               g.units_sold,
               g.total_spending,
               g.average_order_value,
               g.latest_order_date,
               o.total_orders,
               o.total_customers,
               o.total_revenue,
               o.overall_average_order_value,
               NULL::INTEGER AS order_id,
               NULL::TIMESTAMP WITHOUT TIME ZONE AS order_datetime,
               NULL::TEXT AS customer_name,
               NULL::TEXT AS gender,
               NULL::TEXT AS product_name,
               NULL::NUMERIC AS quantity,
               NULL::NUMERIC AS unit_price,
               NULL::NUMERIC AS total_amount,
               NULL::TEXT AS status
        FROM grouped g
        CROSS JOIN overall o
        WHERE v_group_by <> 'order_detail'

        UNION ALL

        SELECT 'detail'::TEXT,
               NULL::TEXT,
               COALESCE(f.product_type, 'Unknown')::TEXT,
               NULL::BIGINT,
               NULL::BIGINT,
               NULL::NUMERIC,
               NULL::NUMERIC,
               NULL::NUMERIC,
               NULL::TIMESTAMP WITHOUT TIME ZONE,
               o.total_orders,
               o.total_customers,
               o.total_revenue,
               o.overall_average_order_value,
               f.order_id,
               f.order_datetime,
               f.customer_name,
               f.gender,
               f.product_name,
               f.quantity,
               f.unit_price,
               f.line_total,
               f.status
        FROM filtered f
        CROSS JOIN overall o
        WHERE v_group_by = 'order_detail'
    )
    SELECT r.result_type,
           r.group_value,
           r.product_category,
           r.order_count,
           r.customer_count,
           r.units_sold,
           r.total_spending,
           r.average_order_value,
           r.latest_order_date,
           r.total_orders,
           r.total_customers,
           r.total_revenue,
           r.overall_average_order_value,
           r.order_id,
           r.order_datetime,
           r.customer_name,
           r.gender,
           r.product_name,
           r.quantity,
           r.unit_price,
           r.total_amount,
           r.status
    FROM results r
    ORDER BY
        CASE WHEN v_group_by = 'order_detail' AND v_sort_by IN ('latest_order_date', 'order_count')
             THEN r.order_datetime END DESC NULLS LAST,
        CASE WHEN v_group_by = 'order_detail' AND v_sort_by = 'total_spending'
             THEN r.total_amount END DESC NULLS LAST,
        CASE WHEN v_group_by = 'order_detail' AND v_sort_by = 'units_sold'
             THEN r.quantity END DESC NULLS LAST,
        CASE WHEN v_group_by = 'order_detail' AND v_sort_by = 'order_id'
             THEN r.order_id END DESC NULLS LAST,
        CASE WHEN v_group_by = 'order_detail' AND v_sort_by = 'product_name'
             THEN r.product_name END ASC NULLS LAST,
        CASE WHEN v_group_by <> 'order_detail' AND v_sort_by = 'latest_order_date'
             THEN r.latest_order_date END DESC NULLS LAST,
        CASE WHEN v_group_by <> 'order_detail' AND v_sort_by = 'order_count'
             THEN r.order_count END DESC NULLS LAST,
        CASE WHEN v_group_by <> 'order_detail' AND v_sort_by = 'total_spending'
             THEN r.total_spending END DESC NULLS LAST,
        CASE WHEN v_group_by <> 'order_detail' AND v_sort_by = 'units_sold'
             THEN r.units_sold END DESC NULLS LAST,
        CASE WHEN v_group_by <> 'order_detail' AND v_sort_by = 'group_value'
             THEN r.group_value END ASC NULLS LAST,
        r.order_id DESC NULLS LAST,
        r.product_name ASC NULLS LAST,
        r.group_value ASC NULLS LAST;
END;
$$;
