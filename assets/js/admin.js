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
  const TITLES = { overview: 'Overview', orders: 'Orders', production: 'Production list', menu: 'Menu & availability', categories: 'Categories', signups: 'Launch sign-ups', settings: 'Settings' };

  let view = 'overview';
  let ui = { orderDate: 'all', orderStatus: 'all', q: '', prodDate: null, availDate: null, menuCat: 'all' };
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
    const totals = productionTotals(next).slice(0, 5);
    const max = Math.max(1, ...totals.map((t) => t.qty));
    return `
      <div class="a-head"><div><h1>${greet}, Love</h1><p>Here’s what’s happening at Maison Sucré today.</p></div>
        <div class="a-head__actions"><a class="btn btn--primary btn--sm" href="#production">Open production list</a></div></div>
      <div class="kpis">
        <div class="kpi kpi--dark"><span class="kpi__ico">${ICON.bag}</span><span class="kpi__label">Orders for ${fmtDate(next, { short: true })}</span><span class="kpi__value">${nextOrders.length}</span><span class="kpi__meta">${nextOrders.reduce((s, o) => s + itemCount(o), 0)} items to prepare</span></div>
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

  function productionTotals(date) {
    const map = new Map();
    ordersFor(date).forEach((o) => o.items.forEach((x) => {
      const it = st().items.find((i) => i.id === x.id);
      const cur = map.get(x.id) || { id: x.id, name: x.name, it, cat: it ? it.cat : 'other', qty: 0, orders: 0 };
      cur.qty += x.qty; cur.orders += 1; map.set(x.id, cur);
    }));
    return [...map.values()].sort((a, b) => b.qty - a.qty);
  }
  V.production = () => {
    const dates = [...new Set([defaultDate(), ...orderDates()])].sort().reverse();
    const d = ui.prodDate || defaultDate();
    const totals = productionTotals(d);
    const orders = ordersFor(d);
    const notes = orders.filter((o) => o.note);
    const max = Math.max(1, ...totals.map((t) => t.qty));
    const byCat = st().categories.map((c) => ({ c, rows: totals.filter((t) => t.cat === c.id) })).filter((g) => g.rows.length);
    return `
      <div class="a-head"><div><h1>Production list</h1><p>Total of each item to prepare for ${fmtDate(d, { longMonth: true })}.</p></div>
        <div class="a-head__actions"><button class="btn btn--ghost btn--sm" id="printBtn">${ICON.print} Print</button></div></div>
      <div class="toolbar"><select id="pDate" aria-label="Production date">${dates.map((x) => `<option value="${x}" ${x === d ? 'selected' : ''}>${fmtDate(x)}${x === defaultDate() ? ' (next)' : ''}</option>`).join('')}</select>
        <span class="badge badge--muted">${orders.length} orders</span><span class="badge badge--muted">${totals.reduce((s, t) => s + t.qty, 0)} items</span></div>
      <div class="a-grid a-grid--2">
        <div class="a-card">
          ${byCat.length ? byCat.map((g) => `<div class="prod-cat">${esc(g.c.name)}</div>` + g.rows.map((t) => `
            <div class="prod-item"><img src="${imgSrc(t.it || { img: '' }, 120)}" alt="" /><div><strong>${esc(t.name)}</strong><small style="display:block;color:var(--ink-soft);font-size:.8rem">in ${t.orders} order${t.orders > 1 ? 's' : ''}</small><div class="bar"><i style="width:${(t.qty / max) * 100}%"></i></div></div><div class="prod-item__qty">${t.qty}<small>to make</small></div></div>`).join('')).join('')
            : `<div class="empty-state"><h3>Nothing to prepare yet</h3><p>Orders for this day will be added up here automatically.</p></div>`}
        </div>
        <div>
          <div class="a-card"><h2>Special messages</h2><p class="a-card__sub">Notes customers left on their orders</p>
            ${notes.length ? notes.map((o) => `<div class="note-card"><b>${o.number} · ${esc(o.customer.name)}</b><br/>“${esc(o.note)}”</div>`).join('') : '<p class="a-card__sub" style="margin:0">No special messages for this day.</p>'}
          </div>
          <div class="a-card"><h2>Deliveries</h2><p class="a-card__sub">${orders.length} drop-offs</p>
            <div class="tbl-wrap"><table class="tbl"><tbody>${orders.map((o) => `<tr data-order="${o.id}"><td><strong>${esc(o.customer.name)}</strong><small>${esc(o.customer.address)}</small></td><td><small>${esc(o.customer.zone)}</small>${esc(o.customer.phone)}</td><td class="r">${badge(o.status)}</td></tr>`).join('')}</tbody></table></div>
          </div>
        </div>
      </div>`;
  };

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
            <div><div class="m-row__name">${esc(it.name)}</div><div class="m-row__meta">${esc(c ? c.name : '')} · <strong>${money(it.price)}</strong></div></div>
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

        <div class="a-card"><h2>Ordering windows</h2><p class="a-card__sub">All times are Ghana time (GMT). Same-day orders are never accepted.</p>
          <div class="field-row">
            <div class="field"><label>Window opens (day before)</label><select id="sOpen">${hours.map((h) => `<option value="${h}" ${h === S.openHour ? 'selected' : ''}>${fmtHour(h)}</option>`).join('')}</select></div>
            <div class="field"><label>Window closes</label><select id="sClose">${hours.map((h) => `<option value="${h}" ${h === S.closeHour ? 'selected' : ''}>${fmtHour(h)}</option>`).join('')}</select></div>
          </div>
          <div class="field" style="margin-top:14px"><label>Weekly menu${(() => { const w = st().categories.find((c) => c.schedule === 'weekly'); return w ? ` (${esc(w.name)})` : ''; })()} ordering day</label><select id="sWeekly">${MS.DAYS.map((d, i) => `<option value="${i}" ${i === S.weeklyOrderDay ? 'selected' : ''}>${d} → delivered ${MS.DAYS[(i + 1) % 7]}</option>`).join('')}</select></div>
        </div>

        <div class="a-card"><h2>Closed dates</h2><p class="a-card__sub">Block production dates when the kitchen is closed (holidays, rest days).</p>
          <div class="toolbar" style="margin-bottom:12px"><input type="date" id="sBlockDate" min="${MS.ymd(MS.now())}" /><button class="btn btn--ghost btn--sm" id="sBlockAdd">${ICON.plus} Block date</button></div>
          <div class="chips-sm">${S.blockedDates.length ? S.blockedDates.slice().sort().map((d) => `<span class="chip-sm">${fmtDate(d)}<button data-unblock="${d}" aria-label="Unblock">${ICON.x}</button></span>`).join('') : '<span class="a-card__sub" style="margin:0">No closed dates.</span>'}</div>
        </div>

        <div class="a-card"><h2>Delivery areas &amp; fees</h2><p class="a-card__sub">Customers pick their area at checkout and the fee is added to their total.</p>
          ${S.zones.map((z, i) => `<div class="zone-row"><input data-zname="${i}" value="${esc(z.name)}" aria-label="Area name" /><div class="money-in"><input data-zfee="${i}" type="number" min="0" value="${z.fee}" aria-label="Fee" /></div><button class="icon-btn" data-zdel="${i}" aria-label="Remove area">${ICON.x}</button></div>`).join('')}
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
        <div class="od-sec"><h4>Items</h4><div class="od-items">${o.items.map((x) => `<div><span>${x.qty} × ${esc(x.name)}</span><span>${money(x.qty * x.price)}</span></div>`).join('')}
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
        <div class="form-actions"><button type="button" class="btn btn--ghost" data-close>Cancel</button><button class="btn btn--primary" type="submit">${id ? 'Save changes' : 'Add to menu'}</button></div>
      </form>`;
    $('#aModal').classList.add('is-open'); $('#scrim').classList.add('is-on');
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
    const t = e.target.closest('[data-close], button, tr[data-order], a');
    if (!t) return;
    const d = t.dataset;
    if (t.hasAttribute('data-close')) return closeAll();
    if (d.order && t.tagName === 'TR') return openOrder(d.order);
    if (d.setstatus) {
      const o = st().orders.find((x) => x.id === d.oid);
      o.status = d.setstatus; MS.save(); openOrder(o.id); render(true);
      return toast(`${o.number} → ${d.setstatus}`);
    }
    if (d.st) { ui.orderStatus = d.st; return render(); }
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
    if (d.catsched) { MS.cat(d.catsched).schedule = t.value; MS.save(); render(true); return toast('Schedule updated'); }
    if (d.catf) { MS.cat(d.cid)[d.catf] = t.value.trim(); MS.save(); render(true); return toast('Website wording updated ✓'); }
    if (d.catname) { const v = t.value.trim(); if (v) { MS.cat(d.catname).name = v; MS.save(); toast('Category renamed'); } return; }
    if (t.id === 'sPaused') { draft.paused = !t.checked; return render(true); }
    if (t.id === 'sOpen') { draft.openHour = Number(t.value); return render(true); }
    if (t.id === 'sClose') { draft.closeHour = Number(t.value); return render(true); }
    if (t.id === 'sWeekly') { draft.weeklyOrderDay = Number(t.value); return render(true); }
    if (d.zname !== undefined) { draft.zones[d.zname].name = t.value; return render(true); }
    if (d.zfee !== undefined) { draft.zones[d.zfee].fee = Number(t.value) || 0; return render(true); }
    if (d.contact) { draft.contact[d.contact] = t.value.trim(); return render(true); }
    if (t.id === 'sLaunch') { draft.launchLabel = t.value.trim(); return render(true); }
    if (t.id === 'sBadge') { draft.badgeText = t.value.trim(); return render(true); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'fQ') { ui.q = e.target.value; render(true); }
    if (e.target.name === 'img' && e.target.closest('#itemForm')) $('#imgPrev').src = e.target.value;
  });
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'itemForm') {
      e.preventDefault();
      const f = e.target, id = f.dataset.id;
      const el = f.elements;
      const data = { name: el.name.value.trim(), cat: el.cat.value, price: Number(el.price.value), desc: el.desc.value.trim(), img: el.img.value.trim() };
      if (!data.name || !(data.price >= 0) || el.price.value === '') return toast('Add a name and price', { warn: true });
      const m = data.img.match(/photo-([\w-]+)\?/); if (m && data.img.includes('images.unsplash.com')) data.img = m[1];
      if (id) Object.assign(st().items.find((i) => i.id === id), data);
      else st().items.push({ id: 'i' + Date.now(), ...data });
      MS.save(); closeAll(); render(true);
      return toast(id ? 'Item updated. Live on the website ✓' : `${esc(data.name)} added to the menu ✓`);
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
    render(true);
    const after = st().orders.filter((o) => o.status === 'New').length;
    if (after > before) toast(`🛎️ New order ${st().orders[0].number} from ${esc(st().orders[0].customer.name)}`);
  });
  addEventListener('sim:change', () => { if (!$('#app').hidden) render(true); });
  setInterval(() => { if (!$('#app').hidden) renderSideStatus(); }, 1000);

  // Login photo follows the weekly special's feature photo
  const wk = MS.weeklyInfo();
  if (wk && wk.feature) $('#loginImg').src = imgSrc(wk.feature, 1200);

  if (authed()) showApp();
})();
