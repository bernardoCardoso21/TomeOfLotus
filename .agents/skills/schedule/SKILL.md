---
name: schedule
description: Reads the backlog and writes orders for Tome of Lotus.
schedule: "When orders are empty, after backlog changes, or when session history suggests re-evaluation."
---

Read `.noodle/mise.json` and write `.noodle/orders-next.json` (never `orders.json`). Get the exact schema from `noodle schema orders`. Use `with` and `model` from `routing.defaults`.

Rules:

- One order per backlog item, with a single `execute` stage. The order id is the item id; `plan` is the item's plan path from mise.
- Only schedule open items whose `deps:` items are all done. Dependencies are listed in the item title.
- `#sequential` items edit `package.json`, `astro.config.mjs` or `src/content.config.ts`. Schedule one only when no other order is active, and schedule nothing alongside it.
- `#parallel` items may run together, up to the free capacity in mise.
- Take items in id order. The first run is 01, 02, 03 only.
- Skip items without a plan file; list their ids in `action_needed`.
- Never reschedule an item that has an active or completed order.
