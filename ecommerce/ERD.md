# ERD assumptions

- A member may review a product only if one of their orders containing that
  product has status `COMPLETED`. The procedure does not require the order to
  be recent and does not limit the member to one review per product.
- Ratings are whole numbers from 1 to 5. Review and comment text must not be
  blank after trimming; procedures trim text before storing it.
- Top-level comments by the review author are disallowed. The review author may
  reply beneath another member's comment, but not beneath their own. Other
  members may comment or reply.
- A comment thread can have multiple reply levels. The database enforces that
  each parent is on the same review, while the procedures enforce the
  review-author reply rule.
- Deleting a review cascades to its comments, and deleting a parent comment
  cascades to descendant replies.
- A member may have multiple reviews and comments. Member and product records
  referenced by reviews/comments cannot be deleted while referenced, because
  those foreign keys use the default restrictive delete behavior.
- Timestamps are stored as `TIMESTAMP WITHOUT TIME ZONE`; timezone conversion
  is handled outside this schema.
- Some base tables permit nullable fields (for example `sale_order.member_id`
  and `product.name`). Those existing choices are represented as-is and are
  not tightened by the review schema.
