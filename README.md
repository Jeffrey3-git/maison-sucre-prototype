# Maison Sucré: interactive prototype

A clickable, front-end-only preview of the Maison Sucré website, built to show the client before development starts. It covers the agreed scope (Nov 2026): the customer site **and** the admin dashboard.

> **No backend.** Everything is stored in the visitor's browser (`localStorage`), so orders placed on the site show up in the admin dashboard *in the same browser*. Payments are simulated; no money moves.

## What's inside

| Page | What you can try |
|---|---|
| `index.html`: customer site | Live pre-order status bar, booking calendar (only open dates selectable), menu by category, special offers (crossed-out price, "Special offers" filter), Breakfast Combo monthly plan (pick a month, pay up front each month), customer login with phone + one-time code (preview code `123456`; try `020 000 0001` for a sample plan) and "My plan" (skip a day for credit, change address, cancel, pay for next month), closed Sundays, sold-out and "Fridays only" states, cart with special message, delivery details with area fees and delivery-area offers, Mobile Money / card checkout, order confirmation, customer reviews (star rating, optional order number for a "Verified order" badge), launch sign-up, contact |
| `admin.html`: admin dashboard | Login (pre-filled), overview, orders with status flow (New → Preparing → Out for delivery → Delivered), subscriptions (subscribers, status tracking for every plan delivery, skip on the customer's behalf, cancel, plan editor), production list per date including plan deliveries (printable), menu editing with special offers, sold-out per date, categories and schedules (plus website wording for the weekly special), reviews (approve / hide / delete), launch sign-ups with CSV download, settings (ordering window, days closed every week, closed dates, delivery fees and delivery-area offer fees, contact details, pause ordering, review approval, launch date and badge text) |

### Preview controls
The purple **Preview controls** button (bottom-left of the customer site) lets you jump to different times of the week, such as a weekday when ordering is open, cinnamon-roll Friday, just before the 6pm cut-off, or the evening when ordering is closed. That way the client can see every state without waiting for the real clock.

## Run locally
Just open `index.html` in a browser. Or, for a local server:

```bash
npx serve .
# or
python -m http.server 8080
```

## Deploy to GitHub Pages

```bash
cd maison-sucre-prototype
git init
git add .
git commit -m "Maison Sucré interactive prototype"
git branch -M main
git remote add origin https://github.com/<your-username>/maison-sucre-prototype.git
git push -u origin main
```

Then on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)` → Save**.
After about a minute the site is live at `https://<your-username>.github.io/maison-sucre-prototype/`.
The admin is at `.../maison-sucre-prototype/admin.html`.

## Swapping in real content
- **Menu, prices, photos:** `assets/js/store.js` → `SEED_ITEMS` (the `img` field takes an Unsplash photo ID *or* any full image URL, e.g. `assets/img/biscoff.jpg`).
- **Delivery areas & fees:** `SEED_SETTINGS.zones`.
- **Brand colours & fonts:** CSS variables at the top of `assets/css/style.css`.
- After changing seed data, use **Admin → Settings → Reset demo** (or clear site data) to reload it.

Placeholder photography is from [Unsplash](https://unsplash.com) and will be replaced with Maison Sucré's own photos.

## Structure
```
index.html            customer site
admin.html            admin dashboard
assets/css/style.css  brand tokens + customer UI
assets/css/admin.css  dashboard UI
assets/js/store.js    shared "database", schedule rules, simulated clock
assets/js/app.js      customer site logic
assets/js/admin.js    dashboard logic
```
