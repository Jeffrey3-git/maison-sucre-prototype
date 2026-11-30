/* ==========================================================================
   Maison Sucré — admin dashboard (prototype, no backend)
   ========================================================================== */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const { fmtDate, fmtHour, fmtTime, money } = MS;
  const st = () => MS.state;
  const STATUSES = ['New', 'Preparing', 'Out for delivery', 'Delivered'];
  const badgeCls = { New: 'new', Preparing: 'preparing', 'Out for delivery': 'out', Delivered: 'delivered' };
  const badge = (s) => `<span class="badge badge--${badgeCls[s]}">${s}</span>`;
  const imgSrc = (it, w = 200) => (it.img && it.img.startsWith('http') ? it.img : MS.IMG(it.img, w));
  const ICON = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    cash: '<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M17 11l2 2 4-4"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    print: '<svg viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/></svg>',
    dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  };
  const TITLES = { overview: 'Overview', orders: 'Orders', subscriptions: 'Subscriptions', production: 'Production list', menu: 'Menu & availability', categories: 'Categories', reviews: 'Reviews', signups: 'Launch sign-ups', settings: 'Settings' };
  const stars = (n) => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}">★</i>`).join('')}</span>`;
  const pendingReviews = () => st().reviews.filter((r) => r.status === 'pending').length;

  let view = 'overview';
  let ui = { orderDate: 'all', orderStatus: 'all', q: '', prodDate: null, availDate: null, menuCat: 'all', rvStatus: 'all', subTab: 'subscribers' };
  let draft = null; // settings draft

  /* ---------------- Auth (prototype) ---------------- */
  const AUTH = 'maisonSucre.proto.auth';
  const authed = () => { try { return sessionStorage.getItem(AUTH) === '1'; } catch { return true; } };
  function showApp() {
    $('#login').hidden = true; $('#app').hidden = false;
    route();
  }
  $('#loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = $('button[type=submit]', e.target);
    btn.innerHTML = '<span class="spinner" style="width:20px;height:20px;border-width:2px;border-color:rgba(255,255,255,.3);border-top-color:#fff"></span>';
    setTimeout(() => { try { sessionStorage.setItem(AUTH, '1'); } catch {} showApp(); toast('Welcome back! 👋'); }, 700);
  });
  $('#logout').addEventListener('click', () => { try { sessionStorage.removeItem(AUTH); } catch {} location.hash = ''; location.reload(); });

  /* ---------------- Helpers ---------------- */
  const defaultDate = () => MS.openProductionDate() || MS.ymd(MS.addDays(MS.startOfDay(MS.now()), 1));
  const ordersFor = (d) => st().orders.filter((o) => o.productionDate === d);
  const orderDates = () => [...new Set(st().orders.map((o) => o.productionDate))].sort().reverse();
  const timeAgo = (iso) => {
    const m = Math.round((MS.now() - new Date(iso)) / 6e4);
    if (m < 1) return 'just now'; if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60); if (h < 24) return `${h} hr${h > 1 ? 's' : ''} ago`;
    const d = Math.round(h / 24); return `${d} day${d > 1 ? 's' : ''} ago`;
  };
  const itemCount = (o) => o.items.reduce((s, x) => s + x.qty, 0);
  function toast(html, { warn } = {}) {
    const t = document.createElement('div');
    t.className = 'toast' + (warn ? ' toast--warn' : '');
    t.innerHTML = html; $('#toasts').appendChild(t);
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 300); }, 2600);
  }

  /* ---------------- Chrome ---------------- */
  function renderChrome() {
    $$('#aNav a').forEach((a) => a.classList.toggle('is-active', a.dataset.view === view));
    $('#topTitle').textContent = TITLES[view];
    const n = st().orders.filter((o) => o.status === 'New').length;
    $('#newBadge').textContent = n || '';
    $('#rvBadge').textContent = pendingReviews() || '';
    renderSideStatus();
  }
  function renderSideStatus() {
    const od = MS.openProductionDate();
    const S = st().settings;
    const el = $('#sideStatus');
    el.classList.toggle('is-closed', !od);
    if (od) el.innerHTML = `<strong><i class="dot"></i>Ordering open</strong><span>Taking orders for ${fmtDate(od, { short: true })} until ${fmtHour(S.closeHour)}</span>`;
    else if (S.paused) el.innerHTML = `<strong><i class="dot"></i>Ordering paused</strong><span>Turn it back on in Settings</span>`;
    else { const nx = MS.nextOpening(); el.innerHTML = `<strong><i class="dot"></i>Ordering closed</strong><span>Opens ${nx ? fmtDate(nx.at, { short: true }) + ', ' + fmtHour(S.openHour) : 'soon'}</span>`; }
    const n = MS.now();
    $('#aClock').textContent = `Ghana time · ${fmtDate(n, { short: true })}, ${fmtTime(n)}${MS.getSim().mode !== 'live' ? ' (preview)' : ''}`;
  }

  /* ---------------- Views ---------------- */
  const V = {};

  V.overview = () => {
    const n = MS.now();
    const h = n.getUTCHours();
    const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    const next = defaultDate();
    const nextOrders = ordersFor(next);
    const weekAgo = MS.addDays(n, -7);
    const week = st().orders.filter((o) => new Date(o.createdAt) >= weekAgo);
    const revenue = week.reduce((s, o) => s + o.total, 0);
    const od = MS.openProductionDate();
    const allTotals = productionTotals(next), totals = allTotals.slice(0, 5);
    const nextSubs = MS.subsFor(next).length;
    const max = Math.max(1, ...totals.map((t) => t.qty));
    return `
      <div class="a-head"><div><h1>${greet}, Love</h1><p>Here’s what’s happening at Maison Sucré today.</p></div>
        <div class="a-head__actions"><a class="btn btn--primary btn--sm" href="#production">Open production list</a></div></div>
      <div class="kpis">
        <div class="kpi kpi--dark"><span class="kpi__ico">${ICON.bag}</span><span class="kpi__label">Orders for ${fmtDate(next, { short: true })}</span><span class="kpi__value">${nextOrders.length}</span><span class="kpi__meta">${allTotals.reduce((s, t) => s + t.qty, 0)} items to prepare${nextSubs ? ` · +${nextSubs} plan deliver${nextSubs > 1 ? 'ies' : 'y'}` : ''}</span></div>
        <div class="kpi"><span class="kpi__ico">${ICON.cash}</span><span class="kpi__label">Sales, last 7 days</span><span class="kpi__value">${money(revenue)}</span><span class="kpi__meta">${week.length} paid orders</span></div>
        <div class="kpi"><span class="kpi__ico">${ICON.users}</span><span class="kpi__label">Launch sign-ups</span><span class="kpi__value">${st().signups.length}</span><span class="kpi__meta">${st().signups.filter((s) => new Date(s.at) > MS.addDays(n, -1)).length} in the last 24 hours</span></div>
        <div class="kpi"><span class="kpi__ico">${ICON.clock}</span><span class="kpi__label">Online ordering</span><span class="kpi__value" style="font-size:1.6rem;margin-top:6px">${od ? 'Open' : st().settings.paused ? 'Paused' : 'Closed'}</span><span class="kpi__meta">${od ? `Closes ${fmtHour(st().settings.closeHour)} today` : `Window: ${fmtHour(st().settings.openHour)}–${fmtHour(st().settings.closeHour)}`}</span></div>
      </div>
      <div class="a-grid a-grid--2">
        <div class="a-card">
          <div class="a-card__head"><div><h2>Recent orders</h2><p class="a-card__sub">Newest first</p></div><a class="link-btn" href="#orders">View all →</a></div>
          <div class="tbl-wrap"><table class="tbl tbl--stack"><tbody>
            ${st().orders.slice(0, 6).map((o) => `<tr data-order="${o.id}"><td><strong>${esc(o.customer.name)}</strong><small>${o.number} · ${timeAgo(o.createdAt)}</small></td><td data-hide-sm>${fmtDate(o.productionDate, { short: true })}</td><td class="r num"><strong>${money(o.total)}</strong></td><td class="r">${badge(o.status)}</td></tr>`).join('')}
          </tbody></table></div>
        </div>
        <div class="a-card">
          <div class="a-card__head"><div><h2>To prepare · ${fmtDate(next, { short: true })}</h2><p class="a-card__sub">Top items for the next production day</p></div><a class="link-btn" href="#production">Full list →</a></div>
          ${totals.length ? totals.map((t) => `<div class="prod-item"><img src="${imgSrc(t.it || { img: '' }, 120)}" alt="" /><div><strong>${esc(t.name)}</strong><div class="bar"><i style="width:${(t.qty / max) * 100}%"></i></div></div><div class="prod-item__qty">${t.qty}</div></div>`).join('')
            : `<div class="empty-state"><h3>No orders yet</h3><p>Orders for ${fmtDate(next)} will appear here.</p></div>`}
        </div>
      </div>`;
  };

  V.orders = () => {
    const dates = orderDates();
    let list = st().orders;
    if (ui.orderDate !== 'all') list = list.filter((o) => o.productionDate === ui.orderDate);
    const counts = Object.fromEntries(STATUSES.map((s) => [s, list.filter((o) => o.status === s).length]));
    if (ui.orderStatus !== 'all') list = list.filter((o) => o.status === ui.orderStatus);
    if (ui.q) { const q = ui.q.toLowerCase(); list = list.filter((o) => (o.number + o.customer.name + o.customer.phone).toLowerCase().includes(q)); }
    return `
      <div class="a-head"><div><h1>Orders</h1><p>Every paid order, with items, messages and delivery details.</p></div></div>
      <div class="toolbar">
        <select id="fDate" aria-label="Production date"><option value="all">All production dates</option>${dates.map((d) => `<option value="${d}" ${ui.orderDate === d ? 'selected' : ''}>${fmtDate(d)}${d === defaultDate() ? ' (next)' : ''}</option>`).join('')}</select>
        <div class="seg" id="fStatus"><button data-st="all" class="${ui.orderStatus === 'all' ? 'is-on' : ''}">All</button>${STATUSES.map((s) => `<button data-st="${s}" class="${ui.orderStatus === s ? 'is-on' : ''}">${s}<span>${counts[s]}</span></button>`).join('')}</div>
        <label class="search">${ICON.search}<input id="fQ" placeholder="Search name, phone or order #" value="${esc(ui.q)}" /></label>
      </div>
      <div class="a-card">
        ${list.length ? `<div class="tbl-wrap"><table class="tbl tbl--stack">
          <thead><tr><th>Order</th><th>Customer</th><th>Production</th><th>Items</th><th class="r">Total</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>${list.map((o) => `<tr data-order="${o.id}">
            <td><strong>${o.number}</strong><small>${timeAgo(o.createdAt)}</small></td>
            <td><strong>${esc(o.customer.name)}</strong><small>${esc(o.customer.zone)}</small></td>
            <td data-hide-sm>${fmtDate(o.productionDate, { short: true })}</td>
            <td data-hide-sm class="num">${itemCount(o)} item${itemCount(o) > 1 ? 's' : ''}${o.note ? ' · 💬' : ''}</td>
            <td class="r num"><strong>${money(o.total)}</strong></td>
            <td data-hide-sm><span class="badge badge--paid">Paid</span><small>${esc(o.payment.method)}</small></td>
            <td>${badge(o.status)}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty-state"><h3>No orders match</h3><p>Try a different date or status.</p></div>`}
      </div>`;
  };

  /* Subscriptions (monthly plans) */
  const subStatus = (s) => (s.status === 'Cancelled' ? 'Cancelled' : s.dates.length && s.dates[s.dates.length - 1] < MS.ymd(MS.now()) ? 'Finished' : 'Active');
  const subBadge = (s) => { const x = subStatus(s); return `<span class="badge badge--${x === 'Active' ? 'delivered' : 'muted'}">${x}</span>`; };
  const nextDelivery = (s) => s.dates.find((d) => d > MS.ymd(MS.now()));
  V.subscriptions = () => {
    const subs = st().subscriptions, plans = st().plans;
    const active = subs.filter((s) => subStatus(s) === 'Active');
    const head = `
      <div class="a-head"><div><h1>Subscriptions</h1><p>Monthly plans customers pay for up front. Their deliveries are added to the production list automatically.</p></div>
        ${ui.subTab === 'plans' ? `<div class="a-head__actions"><button class="btn btn--primary btn--sm" data-act="new-plan">${ICON.plus} Add plan</button></div>` : ''}</div>
      <div class="toolbar"><div class="seg">
        <button data-subtab="subscribers" class="${ui.subTab === 'subscribers' ? 'is-on' : ''}">Subscribers<span>${active.length}</span></button>
        <button data-subtab="plans" class="${ui.subTab === 'plans' ? 'is-on' : ''}">Plans<span>${plans.length}</span></button>
      </div></div>`;
    if (ui.subTab === 'plans') {
      return head + `<div class="a-card">${plans.map((p) => {
        const items = MS.planItems(p), regular = MS.itemsBase(items), per = MS.planPrice(items, p.discountPct);
        const n = subs.filter((s) => s.planId === p.id && subStatus(s) === 'Active').length;
        const first = st().items.find((i) => i.id === (items[0] || {}).id);
        return `<div class="m-row ${p.active ? '' : 'is-out'}">
          ${first ? `<img src="${imgSrc(first, 160)}" alt="" />` : '<span></span>'}
          <div><div class="m-row__name">${esc(p.name)}</div>
            <div class="m-row__meta">${MS.fmtDays(p.days)} · ${items.map((x) => `${x.qty} × ${esc(x.name)}`).join(', ') || 'No items'}</div>
            <div class="m-row__meta">${per < regular ? `<s>${money(regular)}</s> ` : ''}<strong>${money(per)}</strong> per delivery${p.discountPct ? ` · ${p.discountPct}% off` : ''} · ${n} active subscriber${n !== 1 ? 's' : ''}</div></div>
          <div class="m-row__actions">
            <label class="switch switch--go"><input type="checkbox" data-planactive="${p.id}" ${p.active ? 'checked' : ''} /><i></i>${p.active ? 'On the website' : 'Hidden'}</label>
            <span><button class="link-btn" data-planedit="${p.id}">Edit</button>${n ? '' : ` <button class="link-btn link-btn--danger" data-delplan="${p.id}">Delete</button>`}</span>
          </div>
        </div>`;
      }).join('') || '<div class="empty-state"><h3>No plans yet</h3><p>Add a plan to offer monthly subscriptions on the website.</p></div>'}</div>`;
    }
    return head + `<div class="a-card">
      ${subs.length ? `<div class="tbl-wrap"><table class="tbl tbl--stack">
        <thead><tr><th>Plan #</th><th>Customer</th><th>Plan</th><th>Month</th><th>Deliveries</th><th class="r">Total</th><th>Status</th></tr></thead>
        <tbody>${subs.map((s) => { const nx = nextDelivery(s); return `<tr data-sub="${s.id}">
          <td><strong>${s.number}</strong><small>${timeAgo(s.createdAt)}</small></td>
          <td><strong>${esc(s.customer.name)}</strong><small>${esc(s.customer.zone)}</small></td>
          <td data-hide-sm>${esc(s.planName)}<small>${MS.fmtDays(s.days)}</small></td>
          <td data-hide-sm>${MS.monthLabel(s.month)}</td>
          <td data-hide-sm class="num">${s.deliveries}<small>${nx && subStatus(s) === 'Active' ? `next ${fmtDate(nx, { short: true })}` : '—'}</small></td>
          <td class="r num"><strong>${money(s.total)}</strong></td>
          <td>${subBadge(s)}</td></tr>`; }).join('')}</tbody></table></div>`
      : '<div class="empty-state"><h3>No subscribers yet</h3><p>Customers who subscribe to a monthly plan on the website will appear here.</p></div>'}
    </div>`;
  };

  /** Items to make on a date: one-off orders plus subscription (monthly plan) deliveries. */
  function productionTotals(date) {
    const map = new Map();
    const add = (x, kind) => {
      const it = st().items.find((i) => i.id === x.id);
      const cur = map.get(x.id) || { id: x.id, name: x.name, it, cat: it ? it.cat : 'other', qty: 0, orders: 0, plans: 0 };
      cur.qty += x.qty; cur[kind] += 1; map.set(x.id, cur);
    };
    ordersFor(date).forEach((o) => o.items.forEach((x) => add(x, 'orders')));
    MS.subsFor(date).forEach((s) => s.items.forEach((x) => add(x, 'plans')));
    return [...map.values()].sort((a, b) => b.qty - a.qty);
  }
  const fromWhat = (t) => [t.orders ? `${t.orders} order${t.orders > 1 ? 's' : ''}` : '', t.plans ? `${t.plans} plan${t.plans > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
  V.production = () => {
    const week = Array.from({ length: 7 }, (_, i) => MS.ymd(MS.addDays(MS.fromYmd(defaultDate()), i)));
    const dates = [...new Set([...week, ...orderDates()])].sort().reverse();
    const d = ui.prodDate || defaultDate();
    const totals = productionTotals(d);
    const orders = ordersFor(d);
    const subs = MS.subsFor(d);
    const notes = orders.filter((o) => o.note).concat(subs.filter((s) => s.note));
    const max = Math.max(1, ...totals.map((t) => t.qty));
    const byCat = st().categories.map((c) => ({ c, rows: totals.filter((t) => t.cat === c.id) })).filter((g) => g.rows.length);
    return `
      <div class="a-head"><div><h1>Production list</h1><p>Total of each item to prepare for ${fmtDate(d, { longMonth: true })}.</p></div>
        <div class="a-head__actions"><button class="btn btn--ghost btn--sm" id="printBtn">${ICON.print} Print</button></div></div>
      <div class="toolbar"><select id="pDate" aria-label="Production date">${dates.map((x) => `<option value="${x}" ${x === d ? 'selected' : ''}>${fmtDate(x)}${x === defaultDate() ? ' (next)' : ''}</option>`).join('')}</select>
        <span class="badge badge--muted">${orders.length} orders</span>${subs.length ? `<span class="badge badge--muted">${subs.length} plan deliveries</span>` : ''}<span class="badge badge--muted">${totals.reduce((s, t) => s + t.qty, 0)} items</span></div>
      <div class="a-grid a-grid--2">
        <div class="a-card">
          ${byCat.length ? byCat.map((g) => `<div class="prod-cat">${esc(g.c.name)}</div>` + g.rows.map((t) => `
            <div class="prod-item"><img src="${imgSrc(t.it || { img: '' }, 120)}" alt="" /><div><strong>${esc(t.name)}</strong><small style="display:block;color:var(--ink-soft);font-size:.8rem">in ${fromWhat(t)}</small><div class="bar"><i style="width:${(t.qty / max) * 100}%"></i></div></div><div class="prod-item__qty">${t.qty}<small>to make</small></div></div>`).join('')).join('')
            : `<div class="empty-state"><h3>Nothing to prepare yet</h3><p>Orders and monthly-plan deliveries for this day will be added up here automatically.</p></div>`}
        </div>
        <div>
          <div class="a-card"><h2>Special messages</h2><p class="a-card__sub">Notes customers left on their orders and plans</p>
            ${notes.length ? notes.map((o) => `<div class="note-card"><b>${o.number} · ${esc(o.customer.name)}</b><br/>“${esc(o.note)}”</div>`).join('') : '<p class="a-card__sub" style="margin:0">No special messages for this day.</p>'}
          </div>
          <div class="a-card"><h2>Deliveries</h2><p class="a-card__sub">${orders.length + subs.length} drop-offs</p>
            <div class="tbl-wrap"><table class="tbl"><tbody>${orders.map((o) => `<tr data-order="${o.id}"><td><strong>${esc(o.customer.name)}</strong><small>${esc(o.customer.address)}</small></td><td><small>${esc(o.customer.zone)}</small>${esc(o.customer.phone)}</td><td class="r">${badge(o.status)}</td></tr>`).join('')}
              ${subs.map((s) => `<tr data-sub="${s.id}" data-date="${d}"><td><strong>${esc(s.customer.name)}</strong><small>${esc(s.customer.address)}</small><small><span class="badge badge--plan" style="margin-top:4px">Plan · ${esc(s.number)}</span></small></td><td><small>${esc(s.customer.zone)}</small>${esc(s.customer.phone)}</td><td class="r">${dBadge(MS.deliveryStatus(s, d))}</td></tr>`).join('')}</tbody></table></div>
          </div>
        </div>
      </div>`;
  };

  /** Price line for the menu list: crossed-out price and offer price when an offer runs on this date. */
  function offerMeta(it, d) {
    const s = it.sale;
    const span = s && (s.from || s.until) ? ` · ${s.from ? `from ${fmtDate(s.from, { short: true })}` : ''}${s.from && s.until ? ' ' : ''}${s.until ? `until ${fmtDate(s.until, { short: true })}` : ''}` : '';
    if (MS.onSale(it, d)) return `<s>${money(it.price)}</s> <strong class="offer-price">${money(Number(s.price))}</strong> <span class="badge badge--offer">${esc(s.label || 'Offer')}${span}</span>`;
    if (s && Number(s.price) > 0) return `<strong>${money(it.price)}</strong> <span class="badge badge--muted">Offer ${s.from && d < s.from ? 'scheduled' : 'ended'}${span}</span>`;
    return `<strong>${money(it.price)}</strong>`;
  }

  V.menu = () => {
    const d = ui.availDate || defaultDate();
    const cats = st().categories;
    const items = st().items.filter((i) => ui.menuCat === 'all' || i.cat === ui.menuCat);
    const outCount = (st().soldOut[d] || []).length;
    return `
      <div class="a-head"><div><h1>Menu &amp; availability</h1><p>Edit items and prices, and mark items sold out for a date without deleting them.</p></div>
        <div class="a-head__actions"><button class="btn btn--primary btn--sm" data-act="new-item">${ICON.plus} Add item</button></div></div>
      <div class="toolbar">
        <div class="seg">${[['all', 'All']].concat(cats.map((c) => [c.id, c.name])).map(([id, n]) => `<button data-mcat="${id}" class="${ui.menuCat === id ? 'is-on' : ''}">${esc(n)}</button>`).join('')}</div>
      </div>
      <div class="a-card">
        <div class="a-card__head">
          <div><h2>Availability for</h2><p class="a-card__sub">${outCount ? `${outCount} item${outCount > 1 ? 's' : ''} sold out on this date` : 'Everything is available on this date'}</p></div>
          <input type="date" id="availDate" value="${d}" class="field" style="padding:10px 14px;border-radius:12px;background:var(--cream);border:1.5px solid var(--line-2)" />
        </div>
        ${items.map((it) => {
          const out = MS.isSoldOut(it.id, d);
          const c = MS.cat(it.cat);
          return `<div class="m-row ${out ? 'is-out' : ''}">
            <img src="${imgSrc(it, 160)}" alt="" />
            <div><div class="m-row__name">${esc(it.name)}</div><div class="m-row__meta">${esc(c ? c.name : '')} · ${offerMeta(it, d)}</div></div>
            <div class="m-row__actions">
              <label class="switch"><input type="checkbox" data-soldout="${it.id}" ${out ? 'checked' : ''} /><i></i>${out ? 'Sold out' : 'Available'}</label>
              <span><button class="link-btn" data-edit="${it.id}">Edit</button> <button class="link-btn link-btn--danger" data-del="${it.id}">Remove</button></span>
            </div>
          </div>`;
        }).join('') || '<div class="empty-state"><h3>No items here yet</h3></div>'}
      </div>`;
  };

  V.categories = () => `
    <div class="a-head"><div><h1>Categories</h1><p>Rename categories, choose which ordering schedule each one follows, and set how the weekly special is described on the website.</p></div>
      <div class="a-head__actions"><button class="btn btn--primary btn--sm" data-act="new-cat">${ICON.plus} Add category</button></div></div>
    <div class="a-card">
      ${st().categories.map((c) => {
        const items = st().items.filter((i) => i.cat === c.id);
        const n = items.length;
        const w = MS.weeklyInfo();
        const isFeatured = w && w.cat.id === c.id;
        const extra = c.schedule !== 'weekly' ? '' : `<div class="cat-extra">
          <p class="cat-extra__title">Website wording${isFeatured ? '' : ' <small>(used once this category has items)</small>'}</p>
          <div class="field"><label>Short name</label><input data-catf="short" data-cid="${c.id}" value="${esc(c.short || '')}" placeholder="e.g. Cinnamon Rolls" /></div>
          <div class="field"><label>One item is called</label><input data-catf="one" data-cid="${c.id}" value="${esc(c.one || '')}" placeholder="e.g. Cinnamon Roll" /></div>
          <div class="field"><label>Feature photo</label><select data-catf="feature" data-cid="${c.id}">${items.map((i) => `<option value="${i.id}" ${isFeatured && w.feature === i ? 'selected' : ''}>${esc(i.name)}</option>`).join('') || '<option value="">No items yet</option>'}</select></div>
          <div class="field cat-extra__wide"><label>Feature description</label><textarea data-catf="blurb" data-cid="${c.id}" rows="2" placeholder="e.g. Hand-rolled, slow-proved and always worth the wait.">${esc(c.blurb || '')}</textarea></div>
          <p class="cat-extra__hint">Used across the website, e.g. “${esc(isFeatured ? w.one : 'Cinnamon Roll')} ${MS.DAYS[(st().settings.weeklyOrderDay + 1) % 7]}s” and “See the ${esc((isFeatured ? w.many : 'Cinnamon Rolls').toLowerCase())}”.</p>
        </div>`;
        return `<div class="cat-row">
          <div class="field"><label>Category name</label><input data-catname="${c.id}" value="${esc(c.name)}" /></div>
          <div class="field"><label>Ordering schedule</label><select data-catsched="${c.id}">
            <option value="regular" ${c.schedule === 'regular' ? 'selected' : ''}>Every day · order the day before</option>
            <option value="weekly" ${c.schedule === 'weekly' ? 'selected' : ''}>Weekly · ${MS.DAYS[st().settings.weeklyOrderDay]}s for ${MS.DAYS[(st().settings.weeklyOrderDay + 1) % 7]}</option>
          </select></div>
          <div style="display:flex;align-items:center;gap:12px;padding-bottom:6px"><span class="badge badge--muted">${n} item${n !== 1 ? 's' : ''}</span>${n ? '' : `<button class="link-btn link-btn--danger" data-delcat="${c.id}">Delete</button>`}</div>
          ${extra}
        </div>`;
      }).join('')}
    </div>`;

  V.reviews = () => {
    const all = st().reviews.slice().sort((a, b) => b.at.localeCompare(a.at));
    const live = all.filter((r) => r.status === 'approved');
    const avg = live.length ? live.reduce((s, r) => s + r.rating, 0) / live.length : 0;
    const counts = { all: all.length, pending: 0, approved: 0, hidden: 0 };
    all.forEach((r) => { counts[r.status]++; });
    const list = ui.rvStatus === 'all' ? all : all.filter((r) => r.status === ui.rvStatus);
    const LABEL = { pending: 'Waiting for approval', approved: 'Live', hidden: 'Hidden' };
    const CLS = { pending: 'new', approved: 'delivered', hidden: 'muted' };
    return `
      <div class="a-head"><div><h1>Reviews</h1><p>${live.length ? `${avg.toFixed(1)} ★ average from ${live.length} live review${live.length > 1 ? 's' : ''}.` : 'No live reviews yet.'} ${st().settings.reviewsNeedApproval ? 'New reviews wait here until you approve them.' : 'New reviews go live straight away. You can change this in Settings.'}</p></div></div>
      <div class="toolbar"><div class="seg">${[['all', 'All'], ['pending', 'Waiting'], ['approved', 'Live'], ['hidden', 'Hidden']].map(([k, n]) => `<button data-rvst="${k}" class="${ui.rvStatus === k ? 'is-on' : ''}">${n}<span>${counts[k]}</span></button>`).join('')}</div></div>
      <div class="a-card">
        ${list.length ? list.map((r) => `<div class="rv-row">
          <div>
            <div class="rv-row__top">${stars(r.rating)}<span class="badge badge--${CLS[r.status]}">${LABEL[r.status]}</span>${r.verified ? `<span class="badge badge--paid">Verified · ${esc(r.orderNumber)}</span>` : ''}</div>
            <p class="rv-row__text">“${esc(r.text)}”</p>
            <small class="rv-row__meta"><strong>${esc(r.name)}</strong> · ${timeAgo(r.at)}</small>
          </div>
          <div class="rv-row__actions">
            ${r.status !== 'approved' ? `<button class="btn btn--primary btn--sm" data-rvact="approve" data-rid="${r.id}">Approve</button>` : `<button class="btn btn--ghost btn--sm" data-rvact="hide" data-rid="${r.id}">Hide</button>`}
            <button class="link-btn link-btn--danger" data-rvact="delete" data-rid="${r.id}">Delete</button>
          </div>
        </div>`).join('')
        : `<div class="empty-state"><h3>No reviews here</h3><p>${ui.rvStatus === 'pending' ? 'You’re all caught up.' : 'Reviews customers leave on the website will appear here.'}</p></div>`}
      </div>`;
  };

  V.signups = () => {
    const list = st().signups;
    return `
      <div class="a-head"><div><h1>Launch sign-ups</h1><p>${list.length} people want to hear when Maison Sucré opens.</p></div>
        <div class="a-head__actions"><button class="btn btn--primary btn--sm" id="csvBtn">${ICON.dl} Download CSV</button></div></div>
      <div class="a-card">
        ${list.length ? `<div class="tbl-wrap"><table class="tbl tbl--stack"><thead><tr><th>Name</th><th>Phone or email</th><th>Type</th><th>Signed up</th></tr></thead><tbody>
          ${list.map((s) => `<tr><td><strong>${esc(s.name)}</strong></td><td>${esc(s.contact)}</td><td data-hide-sm><span class="badge badge--muted">${s.contact.includes('@') ? 'Email' : 'Phone'}</span></td><td><small>${timeAgo(s.at)}</small></td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty-state"><h3>No sign-ups yet</h3><p>Share the website to start building your list.</p></div>'}
      </div>`;
  };

  V.settings = () => {
    if (!draft) draft = JSON.parse(JSON.stringify(st().settings));
    const S = draft;
    const hours = Array.from({ length: 24 }, (_, h) => h);
    const dirty = JSON.stringify(draft) !== JSON.stringify(st().settings);
    return `
      <div class="a-head"><div><h1>Settings</h1><p>Changes go live on the website as soon as you save.</p></div></div>
      <div class="set">
        <div class="a-card"><div class="set-row">
          <div><h3>Online ordering</h3><p>${S.paused ? 'Paused: customers can browse the menu but can’t place orders.' : 'On: orders are accepted during the ordering window.'}</p></div>
          <label class="switch switch--go"><input type="checkbox" id="sPaused" ${S.paused ? '' : 'checked'} /><i></i>${S.paused ? 'Paused' : 'Taking orders'}</label>
        </div></div>

        <div class="a-card"><div class="set-row">
          <div><h3>Approve reviews first</h3><p>${S.reviewsNeedApproval ? 'On: new reviews wait in Reviews until you approve them.' : 'Off: new reviews appear on the website straight away.'}</p></div>
          <label class="switch switch--go"><input type="checkbox" id="sRvApprove" ${S.reviewsNeedApproval ? 'checked' : ''} /><i></i>${S.reviewsNeedApproval ? 'On' : 'Off'}</label>
        </div></div>

        <div class="a-card"><h2>Ordering windows</h2><p class="a-card__sub">All times are Ghana time (GMT). Same-day orders are never accepted.</p>
          <div class="field-row">
            <div class="field"><label>Window opens (day before)</label><select id="sOpen">${hours.map((h) => `<option value="${h}" ${h === S.openHour ? 'selected' : ''}>${fmtHour(h)}</option>`).join('')}</select></div>
            <div class="field"><label>Window closes</label><select id="sClose">${hours.map((h) => `<option value="${h}" ${h === S.closeHour ? 'selected' : ''}>${fmtHour(h)}</option>`).join('')}</select></div>
          </div>
          <div class="field" style="margin-top:14px"><label>Weekly menu${(() => { const w = st().categories.find((c) => c.schedule === 'weekly'); return w ? ` (${esc(w.name)})` : ''; })()} ordering day</label><select id="sWeekly">${MS.DAYS.map((d, i) => `<option value="${i}" ${i === S.weeklyOrderDay ? 'selected' : ''}>${d} → delivered ${MS.DAYS[(i + 1) % 7]}</option>`).join('')}</select></div>
        </div>

        <div class="a-card"><h2>Closed every week</h2><p class="a-card__sub">Days the kitchen is always closed. No orders or plan deliveries are taken for these days.</p>
          <div class="day-pick">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" data-closedday="${d}" ${(S.closedDays || []).includes(d) ? 'checked' : ''} /><span>${MS.DAYS[d].slice(0, 3)}</span></label>`).join('')}</div>
        </div>

        <div class="a-card"><h2>Closed dates</h2><p class="a-card__sub">Block single production dates when the kitchen is closed (holidays, rest days).</p>
          <div class="toolbar" style="margin-bottom:12px"><input type="date" id="sBlockDate" min="${MS.ymd(MS.now())}" /><button class="btn btn--ghost btn--sm" id="sBlockAdd">${ICON.plus} Block date</button></div>
          <div class="chips-sm">${S.blockedDates.length ? S.blockedDates.slice().sort().map((d) => `<span class="chip-sm">${fmtDate(d)}<button data-unblock="${d}" aria-label="Unblock">${ICON.x}</button></span>`).join('') : '<span class="a-card__sub" style="margin:0">No closed dates.</span>'}</div>
        </div>

        <div class="a-card"><h2>Delivery areas &amp; fees</h2><p class="a-card__sub">Customers pick their area at checkout and the fee is added to their total. Add an offer fee to discount an area: the website shows the regular fee crossed out (0 = free delivery).</p>
          <div class="zone-row zone-row--head"><span>Area</span><span>Fee</span><span>Offer fee</span><span></span></div>
          ${S.zones.map((z, i) => `<div class="zone-row"><input data-zname="${i}" value="${esc(z.name)}" aria-label="Area name" /><div class="money-in"><input data-zfee="${i}" type="number" min="0" value="${z.fee}" aria-label="Fee" /></div><div class="money-in ${MS.zoneHasOffer(z) ? 'is-offer' : ''}"><input data-zoffer="${i}" type="number" min="0" value="${z.offerFee ?? ''}" placeholder="None" aria-label="Offer fee (optional)" /></div><button class="icon-btn" data-zdel="${i}" aria-label="Remove area">${ICON.x}</button></div>`).join('')}
          <button class="link-btn" id="zAdd">+ Add delivery area</button>
        </div>

        <div class="a-card"><h2>Contact details</h2><p class="a-card__sub">Shown on the website’s contact section. Leave blank to show “Coming soon”.</p>
          <div class="field-row">
            <div class="field"><label>Phone</label><input data-contact="phone" value="${esc(S.contact.phone)}" placeholder="024 000 0000" /></div>
            <div class="field"><label>WhatsApp</label><input data-contact="whatsapp" value="${esc(S.contact.whatsapp)}" placeholder="+233 24 000 0000" /></div>
            <div class="field"><label>Instagram</label><input data-contact="instagram" value="${esc(S.contact.instagram)}" placeholder="@maisonsucre" /></div>
            <div class="field"><label>TikTok</label><input data-contact="tiktok" value="${esc(S.contact.tiktok)}" placeholder="@maisonsucre" /></div>
          </div>
        </div>

        <div class="a-card"><h2>Website text</h2><p class="a-card__sub">Short pieces of wording shown on the home page.</p>
          <div class="field-row">
            <div class="field"><label for="sLaunch">Launch date</label><input id="sLaunch" value="${esc(S.launchLabel || '')}" placeholder="e.g. January 2027 or 15 January" /><small style="color:var(--ink-soft);font-size:.76rem">Shown as “Opening …”. Leave blank to show “Opening soon”.</small></div>
            <div class="field"><label for="sBadge">Spinning badge</label><input id="sBadge" maxlength="40" value="${esc(S.badgeText || '')}" placeholder="e.g. Fresh every morning · Made with love" /><small style="color:var(--ink-soft);font-size:.76rem">Shown after “Maison Sucré ·” in the circle on the home page. Up to 40 characters.</small></div>
          </div>
        </div>

        <div class="a-card danger"><div class="set-row"><div><h3>Reset preview data</h3><p>Restore the sample menu, orders and sign-ups. Only affects this demo.</p></div><button class="btn btn--ghost btn--sm" id="resetBtn">Reset demo</button></div></div>
      </div>
      ${dirty ? `<div class="savebar"><span>You have unsaved changes</span><span style="display:flex;gap:8px"><button class="btn btn--sm" style="--bg:transparent;--fg:var(--cream)" id="sDiscard">Discard</button><button class="btn btn--gold" id="sSave">Save changes</button></span></div>` : ''}`;
  };

  /* ---------------- Router ---------------- */
  function route() {
    const h = (location.hash || '#overview').slice(1);
    view = V[h] ? h : 'overview';
    if (view !== 'settings') draft = null;
    render();
    $('#side').classList.remove('is-open'); $('#scrim').classList.remove('is-on');
    scrollTo({ top: 0 });
  }
  function render(keepFocus) {
    const active = document.activeElement;
    const id = active && active.id, pos = active && active.selectionStart;
    $('#view').innerHTML = V[view]();
    if (!keepFocus) { $('#view').style.animation = 'none'; void $('#view').offsetWidth; $('#view').style.animation = ''; }
    renderChrome();
    if (keepFocus && id && $('#' + id)) { const el = $('#' + id); el.focus(); try { el.setSelectionRange(pos, pos); } catch {} }
  }
  addEventListener('hashchange', route);

  /* ---------------- Order drawer ---------------- */
  function openOrder(id) {
    const o = st().orders.find((x) => x.id === id); if (!o) return;
    const cur = STATUSES.indexOf(o.status);
    $('#aDrawer').innerHTML = `
      <div class="drawer__head"><div><h3>${o.number}</h3><div style="margin-top:6px;display:flex;gap:8px;align-items:center">${badge(o.status)}<span class="badge badge--paid">Paid · ${esc(o.payment.method)}</span></div></div><button class="icon-btn" data-close aria-label="Close">${ICON.x}</button></div>
      <div class="drawer__body">
        <div class="od-sec"><h4>Order status</h4>
          <div class="flow">${STATUSES.map((s, i) => `<button data-setstatus="${s}" data-oid="${o.id}" class="${i < cur ? 'is-done' : i === cur ? 'is-cur' : ''}">${s}</button>`).join('')}</div>
          ${cur < 3 ? `<button class="btn btn--primary btn--block" data-setstatus="${STATUSES[cur + 1]}" data-oid="${o.id}">Move to “${STATUSES[cur + 1]}” →</button>` : '<p class="a-card__sub" style="margin:0;text-align:center">✓ This order has been delivered.</p>'}
        </div>
        ${o.note ? `<div class="od-sec"><h4>Special message</h4><div class="od-note">“${esc(o.note)}”</div></div>` : ''}
        <div class="od-sec"><h4>Items</h4><div class="od-items">${o.items.map((x) => `<div><span>${x.qty} × ${esc(x.name)}${x.regular > x.price ? ' <span class="badge badge--offer">Offer</span>' : ''}</span><span>${x.regular > x.price ? `<s style="color:var(--ink-soft);font-weight:500">${money(x.qty * x.regular)}</s> ` : ''}${money(x.qty * x.price)}</span></div>`).join('')}
          <div><span style="color:var(--ink-soft)">Delivery · ${esc(o.customer.zone)}</span><span>${money(o.deliveryFee)}</span></div>
          <div style="border:0;font-weight:800;font-size:1.05rem"><span>Total paid</span><span>${money(o.total)}</span></div></div></div>
        <div class="od-sec"><h4>Delivery</h4><div class="od-kv">
          <span>Production</span><span><strong>${fmtDate(o.productionDate, { longMonth: true })}</strong></span>
          <span>Customer</span><span>${esc(o.customer.name)}</span>
          <span>Phone</span><span><a href="tel:${esc(o.customer.phone)}" style="color:var(--caramel);font-weight:700">${esc(o.customer.phone)}</a></span>
          <span>Area</span><span>${esc(o.customer.zone)}</span>
          <span>Address</span><span>${esc(o.customer.address)}</span>
          <span>Ordered</span><span>${fmtDate(new Date(o.createdAt), { short: true })}, ${fmtTime(new Date(o.createdAt))}</span>
        </div></div>
      </div>`;
    $('#aDrawer').classList.add('is-open'); $('#aDrawer').setAttribute('aria-hidden', 'false');
    $('#scrim').classList.add('is-on');
  }
  /* ---------------- Subscription drawer & plan modal ---------------- */
  const DSTATUS_CLS = { New: 'new', Preparing: 'preparing', 'Out for delivery': 'out', Delivered: 'delivered', Skipped: 'skipped' };
  const dBadge = (st) => `<span class="badge badge--${DSTATUS_CLS[st]}">${st === 'Skipped' ? 'Skipped by customer' : st}</span>`;
  function openSubDrawer(id, focusDate) {
    const s = st().subscriptions.find((x) => x.id === id); if (!s) return;
    const today = MS.ymd(MS.now()), nx = nextDelivery(s), status = subStatus(s);
    // The delivery being tracked: the one asked for, else today's, else the next one
    const focus = focusDate && s.dates.includes(focusDate) ? focusDate : s.dates.includes(today) ? today : nx || s.dates[s.dates.length - 1];
    const fst = focus ? MS.deliveryStatus(s, focus) : null, fi = MS.DELIVERY_STATUSES.indexOf(fst);
    const skipped = MS.skippedCount(s), credit = skipped * (s.perDelivery + s.deliveryFee);
    const later = st().subscriptions.find((x) => x !== s && MS.normPhone(x.customer.phone) === MS.normPhone(s.customer.phone) && x.month > s.month && x.status === 'Active');
    const trackHTML = !focus || s.status === 'Cancelled' ? '' : `
        <div class="od-sec"><h4>Track a delivery</h4><div class="d-focus">
          <div class="d-focus__head"><span>${fmtDate(focus, { longMonth: true })}${focus === today ? ' · today' : ''}</span>${dBadge(fst)}</div>
          ${fst === 'Skipped'
            ? `<p class="a-card__sub" style="margin:0">The customer skipped this day. It is not on the production list, and its value is credit on their next month.</p><button class="btn btn--ghost btn--sm" data-askip="${s.id}|${focus}|0">Put this delivery back</button>`
            : `<div class="flow">${MS.DELIVERY_STATUSES.map((x, i) => `<button data-dstatus="${x}" data-sid="${s.id}" data-sdate="${focus}" class="${i < fi ? 'is-done' : i === fi ? 'is-cur' : ''}">${x}</button>`).join('')}</div>
               ${fi < 3 ? `<button class="btn btn--primary btn--block" data-dstatus="${MS.DELIVERY_STATUSES[fi + 1]}" data-sid="${s.id}" data-sdate="${focus}">Move to “${MS.DELIVERY_STATUSES[fi + 1]}” →</button>` : '<p class="a-card__sub" style="margin:0;text-align:center">✓ Delivered</p>'}
               ${fst === 'New' && focus > today ? `<button class="link-btn link-btn--danger" data-askip="${s.id}|${focus}|1">Skip this day for the customer</button>` : ''}`}
        </div></div>`;
    $('#aDrawer').innerHTML = `
      <div class="drawer__head"><div><h3>${s.number}</h3><div style="margin-top:6px;display:flex;gap:8px;align-items:center">${subBadge(s)}<span class="badge badge--paid">Paid · ${esc(s.payment.method)}</span></div></div><button class="icon-btn" data-close aria-label="Close">${ICON.x}</button></div>
      <div class="drawer__body">
        <div class="od-sec"><h4>Plan</h4><div class="od-kv">
          <span>Plan</span><span><strong>${esc(s.planName)}</strong></span>
          <span>Month</span><span>${MS.monthLabel(s.month)}</span>
          <span>Days</span><span>${MS.fmtDays(s.days)}</span>
          <span>Next delivery</span><span>${nx && status === 'Active' ? `<strong>${fmtDate(nx, { longMonth: true })}</strong>` : '—'}</span>
        </div></div>
        ${trackHTML}
        <div class="od-sec"><h4>All deliveries (${s.deliveries}${skipped ? ` · ${skipped} skipped` : ''})</h4>
          <div class="d-list">${s.dates.map((d) => `<button class="d-row ${d === focus ? 'is-focus' : ''} ${d < today ? 'is-past' : ''}" data-subfocus="${s.id}|${d}"><span>${fmtDate(d, { short: true })}${d === today ? ' · today' : ''}</span>${dBadge(MS.deliveryStatus(s, d))}</button>`).join('')}</div>
        </div>
        ${s.note ? `<div class="od-sec"><h4>Special message</h4><div class="od-note">“${esc(s.note)}”</div></div>` : ''}
        <div class="od-sec"><h4>Each delivery</h4><div class="od-items">${s.items.map((x) => `<div><span>${x.qty} × ${esc(x.name)}</span><span>${money(x.qty * x.price)}</span></div>`).join('')}
          <div><span style="color:var(--ink-soft)">Plan discount (${s.discountPct}%)</span><span>−${money(s.regularPerDelivery - s.perDelivery)}</span></div>
          <div style="border:0;font-weight:800"><span>Per delivery</span><span>${money(s.perDelivery)}</span></div></div></div>
        <div class="od-sec"><h4>Payment</h4><div class="od-items">
          <div><span>Food · ${s.deliveries} × ${money(s.perDelivery)}</span><span>${money(s.deliveries * s.perDelivery)}</span></div>
          <div><span style="color:var(--ink-soft)">Delivery · ${s.deliveries} × ${money(s.deliveryFee)} (${esc(s.customer.zone)})</span><span>${money(s.deliveries * s.deliveryFee)}</span></div>
          ${s.creditApplied ? `<div><span style="color:var(--ink-soft)">Credit from earlier skipped days</span><span>−${money(s.creditApplied)}</span></div>` : ''}
          <div style="border:0;font-weight:800;font-size:1.05rem"><span>Total paid</span><span>${money(s.amountPaid ?? s.total)}</span></div></div>
          ${credit ? `<p class="a-card__sub" style="margin:8px 0 0">${skipped} skipped day${skipped > 1 ? 's' : ''} = ${money(credit)} credit, taken off the customer’s next month.</p>` : ''}
          <p class="a-card__sub" style="margin:6px 0 0">${later ? `Renewed: ${later.number} for ${MS.monthLabel(later.month)} ✓` : 'Not renewed for next month yet. Customers pay manually each month.'}</p></div>
        <div class="od-sec"><h4>Customer</h4><div class="od-kv">
          <span>Name</span><span>${esc(s.customer.name)}</span>
          <span>Phone</span><span><a href="tel:${esc(s.customer.phone)}" style="color:var(--caramel);font-weight:700">${esc(s.customer.phone)}</a></span>
          <span>Area</span><span>${esc(s.customer.zone)}</span>
          <span>Address</span><span>${esc(s.customer.address)}</span>
          <span>Subscribed</span><span>${fmtDate(new Date(s.createdAt), { short: true })}, ${fmtTime(new Date(s.createdAt))}</span>
        </div></div>
        ${status === 'Active' ? `<div class="od-sec"><button class="btn btn--ghost btn--block" style="--fg:var(--danger)" data-cancelsub="${s.id}">Cancel subscription</button>
          <p class="a-card__sub" style="margin:8px 0 0;text-align:center">Remaining deliveries are removed from the production list. Refunds are handled through the payment service.</p></div>` : ''}
      </div>`;
    $('#aDrawer').classList.add('is-open'); $('#aDrawer').setAttribute('aria-hidden', 'false');
    $('#scrim').classList.add('is-on');
  }
  function openPlanModal(id) {
    const p = id ? st().plans.find((x) => x.id === id) : { name: '', desc: '', days: [1, 2, 3, 4, 5], discountPct: 10, items: [] };
    const qty = (itemId) => (p.items.find((x) => x.id === itemId) || {}).qty || 0;
    $('#aModalCard').innerHTML = `
      <button class="icon-btn modal__x" data-close aria-label="Close">${ICON.x}</button>
      <h3>${id ? 'Edit plan' : 'New monthly plan'}</h3>
      <form class="form-grid" id="planForm" data-id="${esc(id || '')}">
        <div class="field"><label>Plan name</label><input name="name" value="${esc(p.name)}" placeholder="e.g. Weekday Breakfast" /></div>
        <div class="field"><label>Short description</label><textarea name="desc" rows="2" placeholder="What the customer gets, in one sentence">${esc(p.desc)}</textarea></div>
        <div class="field"><label>Delivery days</label><div class="day-pick">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="day" value="${d}" ${p.days.includes(d) ? 'checked' : ''} /><span>${MS.DAYS[d].slice(0, 3)}</span></label>`).join('')}</div></div>
        <div class="field"><label>Items in each delivery</label><div class="plan-pick">${st().categories.map((c) => {
          const its = st().items.filter((i) => i.cat === c.id); if (!its.length) return '';
          return `<div class="plan-pick__cat">${esc(c.name)}</div>` + its.map((i) => `<label class="plan-pick__row"><span>${esc(i.name)} <small>${money(i.price)}</small></span><input type="number" min="0" max="20" name="qty" data-item="${i.id}" value="${qty(i.id)}" aria-label="Quantity of ${esc(i.name)}" /></label>`).join('');
        }).join('')}</div></div>
        <div class="field"><label>Plan discount (%)</label><input name="discountPct" type="number" min="0" max="90" value="${esc(p.discountPct)}" /></div>
        <p class="offer-preview" id="planPreview"></p>
        <div class="form-actions"><button type="button" class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" type="submit">${id ? 'Save plan' : 'Add plan'}</button></div>
      </form>`;
    $('#aModal').classList.add('is-open'); $('#scrim').classList.add('is-on');
    updatePlanPreview();
  }
  function readPlanForm(f) {
    return {
      name: f.elements.name.value.trim(), desc: f.elements.desc.value.trim(),
      days: $$('input[name=day]:checked', f).map((x) => Number(x.value)),
      items: $$('input[name=qty]', f).map((x) => ({ id: x.dataset.item, qty: Math.max(0, Math.floor(Number(x.value) || 0)) })).filter((x) => x.qty > 0),
      discountPct: Math.min(90, Math.max(0, Number(f.elements.discountPct.value) || 0)),
    };
  }
  function updatePlanPreview() {
    const f = $('#planForm'), out = $('#planPreview'); if (!f || !out) return;
    const p = readPlanForm(f), items = MS.planItems(p);
    if (!items.length) { out.textContent = 'Add items to see the price.'; return; }
    const regular = MS.itemsBase(items), per = MS.planPrice(items, p.discountPct);
    out.innerHTML = `On the website: ${per < regular ? `<s>${money(regular)}</s> ` : ''}<strong>${money(per)}</strong> per delivery · ${MS.fmtDays(p.days)}`;
  }
  function closeAll() {
    $('#aDrawer').classList.remove('is-open'); $('#aDrawer').setAttribute('aria-hidden', 'true');
    $('#aModal').classList.remove('is-open');
    $('#side').classList.remove('is-open');
    $('#scrim').classList.remove('is-on');
  }

  /* ---------------- Item modal ---------------- */
  function openItemModal(id) {
    const it = id ? st().items.find((i) => i.id === id) : { id: '', name: '', cat: st().categories[0].id, price: '', desc: '', img: '1495474472287-4d71bcdd2085' };
    $('#aModalCard').innerHTML = `
      <button class="icon-btn modal__x" data-close aria-label="Close">${ICON.x}</button>
      <h3>${id ? 'Edit item' : 'Add a new item'}</h3>
      <form class="form-grid" id="itemForm" data-id="${esc(id || '')}">
        <img class="img-prev" id="imgPrev" src="${imgSrc(it, 700)}" alt="" />
        <div class="field"><label>Photo link</label><input name="img" value="${esc(it.img.startsWith('http') ? it.img : MS.IMG(it.img, 800))}" placeholder="Paste an image URL" /><small style="color:var(--ink-soft);font-size:.76rem">In the live version you’ll upload photos straight from your phone.</small></div>
        <div class="field"><label>Name</label><input name="name" value="${esc(it.name)}" required placeholder="e.g. Strawberry Milkshake" /></div>
        <div class="field-row">
          <div class="field"><label>Category</label><select name="cat">${st().categories.map((c) => `<option value="${c.id}" ${c.id === it.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label>Price (GH₵)</label><input name="price" type="number" min="0" step="0.5" value="${esc(it.price)}" required /></div>
        </div>
        <div class="field"><label>Description</label><textarea name="desc" rows="3" placeholder="A short, mouth-watering description">${esc(it.desc)}</textarea></div>
        <div class="offer-box">
          <label class="switch switch--go"><input type="checkbox" name="saleOn" ${it.sale && it.sale.price ? 'checked' : ''} /><i></i>Special offer</label>
          <p class="offer-box__hint">Shows the regular price crossed out beside the offer price, and lists the item under “Special offers” on the menu.</p>
          <div class="offer-fields" ${it.sale && it.sale.price ? '' : 'hidden'}>
            <div class="field-row">
              <div class="field"><label>Offer price (GH₵)</label><input name="salePrice" type="number" min="0" step="0.5" value="${esc(it.sale ? it.sale.price : '')}" /></div>
              <div class="field"><label>Label <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label><input name="saleLabel" maxlength="24" value="${esc(it.sale ? it.sale.label || '' : '')}" placeholder="e.g. Launch offer" /></div>
            </div>
            <div class="field-row">
              <div class="field"><label>Starts <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label><input name="saleFrom" type="date" value="${esc(it.sale ? it.sale.from || '' : '')}" /></div>
              <div class="field"><label>Ends <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label><input name="saleUntil" type="date" value="${esc(it.sale ? it.sale.until || '' : '')}" /></div>
            </div>
            <p class="offer-box__hint">Dates are delivery dates. Leave them blank to run the offer until you switch it off.</p>
            <p class="offer-preview" id="offerPreview"></p>
          </div>
        </div>
        <div class="form-actions"><button type="button" class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" type="submit">${id ? 'Save changes' : 'Add to menu'}</button></div>
      </form>`;
    $('#aModal').classList.add('is-open'); $('#scrim').classList.add('is-on');
    updateOfferPreview();
  }
  function updateOfferPreview() {
    const f = $('#itemForm'), out = $('#offerPreview'); if (!f || !out) return;
    const price = Number(f.elements.price.value), sale = Number(f.elements.salePrice.value);
    out.innerHTML = price > 0 && sale > 0 && sale < price
      ? `On the website: <s>${money(price)}</s> <strong>${money(sale)}</strong> · ${Math.round((1 - sale / price) * 100)}% off`
      : sale >= price && sale > 0 ? '<span style="color:var(--danger)">The offer price must be lower than the regular price.</span>' : '';
  }
  function openCatModal() {
    $('#aModalCard').innerHTML = `
      <button class="icon-btn modal__x" data-close aria-label="Close">${ICON.x}</button>
      <h3>New category</h3>
      <form class="form-grid" id="catForm">
        <div class="field"><label>Name</label><input name="name" required placeholder="e.g. Pastries" /></div>
        <div class="field"><label>Ordering schedule</label><select name="schedule"><option value="regular">Every day · order the day before</option><option value="weekly">Weekly · ${MS.DAYS[st().settings.weeklyOrderDay]}s for ${MS.DAYS[(st().settings.weeklyOrderDay + 1) % 7]}</option></select></div>
        <div class="form-actions"><button type="button" class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" type="submit">Add category</button></div>
      </form>`;
    $('#aModal').classList.add('is-open'); $('#scrim').classList.add('is-on');
  }

  /* ---------------- Events ---------------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-close], button, tr[data-order], tr[data-sub], a');
    if (!t) return;
    const d = t.dataset;
    if (t.hasAttribute('data-close')) return closeAll();
    if (d.order && t.tagName === 'TR') return openOrder(d.order);
    if (d.sub && t.tagName === 'TR') return openSubDrawer(d.sub, d.date);
    if (d.subfocus) { const [sid, date] = d.subfocus.split('|'); return openSubDrawer(sid, date); }
    if (d.dstatus) {
      MS.setDeliveryStatus(d.sid, d.sdate, d.dstatus); openSubDrawer(d.sid, d.sdate); render(true);
      const s = st().subscriptions.find((x) => x.id === d.sid);
      return toast(`${s.number} · ${fmtDate(d.sdate, { short: true })} → ${d.dstatus}`);
    }
    if (d.askip) {
      const [sid, date, on] = d.askip.split('|');
      MS.setSkipped(sid, date, on === '1'); openSubDrawer(sid, date); render(true);
      return toast(on === '1' ? `Skipped ${fmtDate(date, { short: true })} for the customer` : `${fmtDate(date, { short: true })} is back on`);
    }
    if (d.subtab) { ui.subTab = d.subtab; return render(); }
    if (d.planedit) return openPlanModal(d.planedit);
    if (d.act === 'new-plan') return openPlanModal(null);
    if (d.delplan) {
      const p = st().plans.find((x) => x.id === d.delplan);
      if (!confirm(`Delete the “${p.name}” plan? Past subscriptions keep their details.`)) return;
      st().plans = st().plans.filter((x) => x.id !== p.id); MS.save(); render(true);
      return toast('Plan deleted');
    }
    if (d.cancelsub) {
      const s = st().subscriptions.find((x) => x.id === d.cancelsub);
      if (!confirm(`Cancel ${s.number} for ${s.customer.name}? Their remaining deliveries will be removed from the production list.`)) return;
      s.status = 'Cancelled'; MS.save(); openSubDrawer(s.id); render(true);
      return toast(`${s.number} cancelled`);
    }
    if (d.setstatus) {
      const o = st().orders.find((x) => x.id === d.oid);
      o.status = d.setstatus; MS.save(); openOrder(o.id); render(true);
      return toast(`${o.number} → ${d.setstatus}`);
    }
    if (d.st) { ui.orderStatus = d.st; return render(); }
    if (d.rvst) { ui.rvStatus = d.rvst; return render(); }
    if (d.rvact) {
      const r = st().reviews.find((x) => x.id === d.rid); if (!r) return;
      if (d.rvact === 'delete') {
        if (!confirm(`Delete ${r.name}’s review? This can’t be undone.`)) return;
        st().reviews = st().reviews.filter((x) => x.id !== r.id);
      } else r.status = d.rvact === 'approve' ? 'approved' : 'hidden';
      MS.save(); render(true);
      return toast({ approve: 'Review approved. Live on the website ✓', hide: 'Review hidden from the website', delete: 'Review deleted' }[d.rvact]);
    }
    if (d.mcat) { ui.menuCat = d.mcat; return render(); }
    if (d.edit) return openItemModal(d.edit);
    if (d.act === 'new-item') return openItemModal(null);
    if (d.act === 'new-cat') return openCatModal();
    if (d.del) {
      const it = st().items.find((i) => i.id === d.del);
      if (!confirm(`Remove “${it.name}” from the menu?`)) return;
      st().items = st().items.filter((i) => i.id !== d.del); MS.save(); render(true);
      return toast(`${esc(it.name)} removed`);
    }
    if (d.delcat) { st().categories = st().categories.filter((c) => c.id !== d.delcat); MS.save(); render(true); return toast('Category deleted'); }
    if (d.unblock) { draft.blockedDates = draft.blockedDates.filter((x) => x !== d.unblock); return render(true); }
    if (d.zdel) { draft.zones.splice(Number(d.zdel), 1); return render(true); }
    switch (t.id) {
      case 'aBurger': $('#side').classList.add('is-open'); $('#scrim').classList.add('is-on'); return;
      case 'printBtn': return print();
      case 'csvBtn': return downloadCSV();
      case 'sBlockAdd': {
        const v = $('#sBlockDate').value; if (!v) return toast('Pick a date first', { warn: true });
        if (!draft.blockedDates.includes(v)) draft.blockedDates.push(v); return render(true);
      }
      case 'zAdd': draft.zones.push({ id: 'z' + Date.now(), name: 'New area', fee: 30 }); return render(true);
      case 'sSave': st().settings = JSON.parse(JSON.stringify(draft)); MS.save(); render(true); return toast('Saved. Live on the website ✓');
      case 'sDiscard': draft = null; return render(true);
      case 'resetBtn': if (confirm('Reset all preview data?')) { MS.reset(); draft = null; render(); toast('Demo data restored'); } return;
    }
  });
  $('#scrim').addEventListener('click', closeAll);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });

  document.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset;
    if (t.id === 'fDate') { ui.orderDate = t.value; return render(); }
    if (t.id === 'pDate') { ui.prodDate = t.value; return render(); }
    if (t.id === 'availDate') { ui.availDate = t.value || null; return render(); }
    if (d.soldout) {
      const date = ui.availDate || defaultDate();
      const arr = st().soldOut[date] || (st().soldOut[date] = []);
      if (t.checked) arr.push(d.soldout); else st().soldOut[date] = arr.filter((x) => x !== d.soldout);
      MS.save(); render(true);
      const it = st().items.find((i) => i.id === d.soldout);
      return toast(`${esc(it.name)} ${t.checked ? 'sold out' : 'available again'} for ${fmtDate(date, { short: true })}`);
    }
    if (d.planactive) {
      const p = st().plans.find((x) => x.id === d.planactive);
      p.active = t.checked; MS.save(); render(true);
      return toast(`${esc(p.name)} ${t.checked ? 'is on the website ✓' : 'hidden from the website'}`);
    }
    if (d.catsched) { MS.cat(d.catsched).schedule = t.value; MS.save(); render(true); return toast('Schedule updated'); }
    if (d.catf) { MS.cat(d.cid)[d.catf] = t.value.trim(); MS.save(); render(true); return toast('Website wording updated ✓'); }
    if (d.catname) { const v = t.value.trim(); if (v) { MS.cat(d.catname).name = v; MS.save(); toast('Category renamed'); } return; }
    if (t.id === 'sPaused') { draft.paused = !t.checked; return render(true); }
    if (t.id === 'sOpen') { draft.openHour = Number(t.value); return render(true); }
    if (t.id === 'sClose') { draft.closeHour = Number(t.value); return render(true); }
    if (t.id === 'sWeekly') { draft.weeklyOrderDay = Number(t.value); return render(true); }
    if (d.zname !== undefined) { draft.zones[d.zname].name = t.value; return render(true); }
    if (d.zfee !== undefined) { draft.zones[d.zfee].fee = Number(t.value) || 0; return render(true); }
    if (d.zoffer !== undefined) {
      const z = draft.zones[d.zoffer];
      z.offerFee = t.value === '' ? null : Math.max(0, Number(t.value) || 0);
      if (z.offerFee !== null && z.offerFee >= z.fee) toast('The offer fee must be lower than the regular fee', { warn: true });
      return render(true);
    }
    if (d.closedday !== undefined) {
      const day = Number(d.closedday), set = new Set(draft.closedDays || []);
      t.checked ? set.add(day) : set.delete(day);
      draft.closedDays = [...set].sort();
      return render(true);
    }
    if (d.contact) { draft.contact[d.contact] = t.value.trim(); return render(true); }
    if (t.id === 'sLaunch') { draft.launchLabel = t.value.trim(); return render(true); }
    if (t.id === 'sBadge') { draft.badgeText = t.value.trim(); return render(true); }
    if (t.id === 'sRvApprove') { draft.reviewsNeedApproval = t.checked; return render(true); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'fQ') { ui.q = e.target.value; render(true); }
    if (e.target.name === 'img' && e.target.closest('#itemForm')) $('#imgPrev').src = e.target.value;
    if (e.target.closest('#itemForm')) {
      if (e.target.name === 'saleOn') $('#itemForm .offer-fields').hidden = !e.target.checked;
      if (['price', 'salePrice'].includes(e.target.name)) updateOfferPreview();
    }
    if (e.target.closest('#planForm')) updatePlanPreview();
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'itemForm') {
      e.preventDefault();
      const f = e.target, id = f.dataset.id;
      const el = f.elements;
      const data = { name: el.name.value.trim(), cat: el.cat.value, price: Number(el.price.value), desc: el.desc.value.trim(), img: el.img.value.trim() };
      if (!data.name || !(data.price >= 0) || el.price.value === '') return toast('Add a name and price', { warn: true });
      // Special offer (null when switched off, so the sample offer isn't restored on reload)
      if (el.saleOn.checked) {
        const sp = Number(el.salePrice.value), from = el.saleFrom.value, until = el.saleUntil.value;
        if (!(sp > 0) || sp >= data.price) return toast('The offer price must be above 0 and lower than the regular price', { warn: true });
        if (from && until && until < from) return toast('The offer can’t end before it starts', { warn: true });
        data.sale = { price: sp, label: el.saleLabel.value.trim(), from, until };
      } else data.sale = null;
      const m = data.img.match(/photo-([\w-]+)\?/); if (m && data.img.includes('images.unsplash.com')) data.img = m[1];
      if (id) Object.assign(st().items.find((i) => i.id === id), data);
      else st().items.push({ id: 'i' + Date.now(), ...data });
      MS.save(); closeAll(); render(true);
      return toast(id ? 'Item updated. Live on the website ✓' : `${esc(data.name)} added to the menu ✓`);
    }
    if (e.target.id === 'planForm') {
      e.preventDefault();
      const f = e.target, id = f.dataset.id, data = readPlanForm(f);
      if (!data.name) return toast('Give the plan a name', { warn: true });
      if (!data.items.length) return toast('Add at least one item to the plan', { warn: true });
      if (!data.days.length) return toast('Choose at least one delivery day', { warn: true });
      const nextMonth = MS.ymd(MS.addDays(MS.fromYmd(MS.ymd(MS.now()).slice(0, 8) + '01'), 32)).slice(0, 7);
      if (!MS.deliveryDates(data, nextMonth).length) return toast('These items can’t be delivered on the chosen days (check weekly items like cinnamon rolls)', { warn: true });
      if (id) Object.assign(st().plans.find((p) => p.id === id), data);
      else st().plans.push({ id: 'plan' + Date.now(), active: true, ...data });
      MS.save(); closeAll(); render(true);
      return toast(id ? 'Plan updated. Live on the website ✓' : `${esc(data.name)} added ✓`);
    }
    if (e.target.id === 'catForm') {
      e.preventDefault();
      const f = e.target; const name = f.elements.name.value.trim(); if (!name) return;
      st().categories.push({ id: 'c' + Date.now(), name, schedule: f.elements.schedule.value });
      MS.save(); closeAll(); render(true); toast('Category added ✓');
    }
  });

  function downloadCSV() {
    const rows = [['Name', 'Phone or email', 'Signed up (GMT)']].concat(st().signups.map((s) => [s.name, s.contact, new Date(s.at).toISOString().replace('T', ' ').slice(0, 16)]));
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `maison-sucre-launch-signups-${MS.ymd(MS.now())}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    toast('Sign-up list downloaded');
  }

  // New orders from the customer site (other tab) appear live
  addEventListener('store:change', (e) => {
    if (!e.detail || !e.detail.external || $('#app').hidden) return;
    const before = Number($('#newBadge').textContent || 0);
    const rvBefore = Number($('#rvBadge').textContent || 0);
    render(true);
    const after = st().orders.filter((o) => o.status === 'New').length;
    if (after > before) toast(`🛎️ New order ${st().orders[0].number} from ${esc(st().orders[0].customer.name)}`);
    if (pendingReviews() > rvBefore) toast(`⭐ New review from ${esc(st().reviews[0].name)} waiting for approval`);
  });
  addEventListener('sim:change', () => { if (!$('#app').hidden) render(true); });
  setInterval(() => { if (!$('#app').hidden) renderSideStatus(); }, 1000);

  // Login photo follows the weekly special's feature photo
  const wk = MS.weeklyInfo();
  if (wk && wk.feature) $('#loginImg').src = imgSrc(wk.feature, 1200);

  if (authed()) showApp();
})();
