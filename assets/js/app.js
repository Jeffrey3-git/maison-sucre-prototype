/* ==========================================================================
   Maison Sucré — customer site interactions
   ========================================================================== */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const { fmtDate, fmtHour, fmtHourShort, fmtTime, money } = MS;
  const ICON = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z"/></svg>',
    truck: '<svg viewBox="0 0 24 24"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>',
  };
  /** Delivery-area offers shown above the menu, e.g. "Legon / UG Campus GH₵ 10 (was GH₵ 20)". */
  function renderZoneOffers() {
    const el = $('#zoneOffers'); if (!el) return;
    const zs = MS.state.settings.zones.filter(MS.zoneHasOffer);
    el.hidden = !zs.length;
    el.innerHTML = zs.length ? `${ICON.truck}<span><b>Delivery offer:</b> ${zs.map((z) => `${esc(z.name)} ${MS.zoneFee(z) === 0 ? '<b>free</b>' : `<b>${money(MS.zoneFee(z))}</b>`} <s>${money(z.fee)}</s>`).join(' · ')}</span>` : '';
  }

  /* ---------------- Cart (per-browser) ---------------- */
  const CART_KEY = 'maisonSucre.proto.cart';
  let cart = { date: null, lines: {}, note: '' };
  try { cart = { ...cart, ...JSON.parse(localStorage.getItem(CART_KEY) || '{}') }; } catch {}
  const saveCart = () => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {} };
  const item = (id) => MS.state.items.find((i) => i.id === id);
  // Each line carries the price for the cart's date (offer price when one applies) and the regular price
  const cartLines = () => Object.entries(cart.lines).map(([id, qty]) => ({ it: item(id), qty })).filter((l) => l.it && l.qty > 0)
    .map((l) => ({ ...l, price: MS.priceOf(l.it, cart.date), regular: l.it.price }));
  const cartCount = () => cartLines().reduce((s, l) => s + l.qty, 0);
  const cartSubtotal = () => cartLines().reduce((s, l) => s + l.qty * l.price, 0);
  const cartSavings = () => cartLines().reduce((s, l) => s + l.qty * (l.regular - l.price), 0);
  /** Price shown next to an item: crossed-out regular price beside the offer price when one applies. */
  const priceHTML = (it, date) => (MS.onSale(it, date) ? `<s class="was">${money(it.price)}</s> <span class="now">${money(MS.priceOf(it, date))}</span>` : money(it.price));
  const pctOff = (it) => Math.round((1 - Number(it.sale.price) / it.price) * 100);

  let activeCat = 'all';
  let pendingAdd = null;   // item id waiting for a date to be chosen
  let calMonth = null;     // Date (UTC, 1st of month) shown in calendar
  let calPick = null;      // date chosen in the modal (not yet confirmed)

  /* ---------------- Context helpers ---------------- */
  const openDate = () => MS.openProductionDate();
  const ctxDate = () => cart.date || openDate();
  const priceDate = () => cart.date || openDate() || MS.firstOrderableDate(); // date used to decide offer prices on the menu
  const offerItems = () => MS.state.items.filter((it) => MS.onSale(it, priceDate()));
  function validateCartDate() {
    if (cart.date && cart.date !== openDate()) {
      const was = cart.date;
      cart.date = null; saveCart();
      if (cartCount()) toast(`Ordering for ${fmtDate(was)} has closed. Please choose a new date.`, { warn: true });
      return false;
    }
    return true;
  }

  /* ---------------- Weekly menu (cinnamon rolls) helpers ---------------- */
  // Weekly categories that actually have items; the first one is "the" weekly special.
  const weeklyCats = () => MS.state.categories.filter((c) => c.schedule === 'weekly' && MS.state.items.some((i) => i.cat === c.id));
  const weeklyItems = () => { const ids = weeklyCats().map((c) => c.id); return MS.state.items.filter((i) => ids.includes(i.cat)); };
  const isWeeklyDate = (d) => !!d && weeklyCats().length > 0 && MS.fromYmd(d).getUTCDay() === (MS.state.settings.weeklyOrderDay + 1) % 7;
  // Website wording for the weekly special, set in Admin → Categories (short name, one item, description).
  const sentenceCase = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  function weeklyWords() {
    const w = MS.weeklyInfo();
    const many = w ? w.many : 'Weekly specials', one = w ? w.one : 'Weekly special';
    return { many, one, manyLc: many.toLowerCase(), oneLc: one.toLowerCase(), manySc: sentenceCase(many), oneSc: sentenceCase(one), blurb: w ? w.blurb : '' };
  }
  // Weekly items whose names don't say what they are ("Biscoff") get the special's name added ("Biscoff Cinnamon Rolls").
  function itemLabel(it) {
    const c = MS.cat(it.cat);
    if (!c || c.schedule !== 'weekly') return it.name;
    const stem = (w) => w.toLowerCase().replace(/s$/, '');
    const many = weeklyWords().many;
    return it.name.split(/\s+/).some((w) => many.split(/\s+/).map(stem).includes(stem(w))) ? it.name : `${it.name} ${many}`;
  }
  // Photos of the weekly special follow its items: the hero's small photo and the feature-section photo.
  function renderWeeklyPhotos() {
    const w = MS.weeklyInfo(); if (!w) return;
    const set = (img, it, width) => { if (!img || !it) return; const src = MS.imgOf(it, width); if (img.getAttribute('src') !== src) img.src = src; };
    set($('#heroWeeklyImg'), w.heroItem, 500);
    set($('#rollsImg'), w.feature, 1000);
    const alt = `${itemLabel(w.feature)}, freshly baked`;
    if ($('#rollsImg') && $('#rollsImg').alt !== alt) $('#rollsImg').alt = alt;
  }

  /* ---------------- Marquee (built from the menu) ---------------- */
  function renderMarquee() {
    const track = $('#marqueeTrack'); if (!track) return;
    const label = (it) => itemLabel(it);
    const groups = MS.state.categories.map((c) => ({ c, items: MS.state.items.filter((i) => i.cat === c.id) })).filter((g) => g.items.length);
    const labels = [];
    const rounds = Math.max(0, ...groups.map((g) => g.items.length));
    for (let r = 0; r < rounds; r++) groups.forEach((g) => { if (g.items[r]) labels.push(label(g.items[r])); }); // mix categories
    while (labels.length && labels.length < 8) labels.push(...labels.slice(0, 8 - labels.length)); // keep the strip full
    const half = labels.map((l) => `<span>${esc(l)}</span><i>✦</i>`).join('');
    const html = half + half; // two copies for a seamless loop
    if (track.innerHTML !== html) { track.innerHTML = html; track.style.animationDuration = `${Math.max(38, labels.length * 4.75)}s`; }
    $('.marquee').hidden = !labels.length;
  }

  /* ---------------- Settings-driven copy ---------------- */
  // Elements marked data-s="key" get their text from settings/menu; data-s-bar timelines follow the window hours;
  // data-weekly elements hide when there is no weekly menu.
  const NUM_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const listJoin = (arr, last) => (arr.length < 2 ? arr.join('') : `${arr.slice(0, -1).join(', ')} ${last} ${arr[arr.length - 1]}`);
  function renderCopy() {
    const S = MS.state.settings, D = MS.DAYS;
    const orderDay = D[S.weeklyOrderDay], weeklyDay = D[(S.weeklyOrderDay + 1) % 7];
    const wNames = weeklyItems().map((i) => i.name), n = wNames.length;
    const regular = MS.state.categories.filter((c) => c.schedule !== 'weekly' && MS.state.items.some((i) => i.cat === c.id)).map((c) => c.name);
    const open = fmtHourShort(S.openHour), close = fmtHourShort(S.closeHour);
    const W = weeklyWords();
    const copy = {
      'weekly-short': W.many, 'weekly-short-lc': W.manyLc, 'weekly-short-sc': W.manySc,
      'weekly-one': W.one, 'weekly-one-lc': W.oneLc, 'weekly-one-sc': W.oneSc,
      'weekly-blurb': W.blurb,
      year: String(MS.now().getUTCFullYear()),
      window: `${open}–${close}`,
      'window-to': `${open} to ${close}`,
      'window-long': `${fmtHour(S.openHour)} and ${fmtHour(S.closeHour)}`,
      close,
      'order-day': orderDay, 'order-days': orderDay + 's',
      'weekly-day': weeklyDay, 'weekly-days': weeklyDay + 's',
      'weekly-name': weeklyCats()[0]?.name || '',
      'weekly-list': listJoin(wNames, '&'),
      'weekly-flavours': `${NUM_WORDS[n] || n} flavour${n === 1 ? '' : 's'}: ${listJoin(wNames, 'and')}`,
      'regular-cats': listJoin(regular, '&'),
      launch: S.launchLabel ? `Opening ${S.launchLabel}` : 'Opening soon',
      'open-days': (S.closedDays || []).length ? MS.fmtDays([0, 1, 2, 3, 4, 5, 6].filter((d) => !S.closedDays.includes(d))) : 'Every day',
      'closed-line': (S.closedDays || []).length ? `Closed ${MS.fmtDays(S.closedDays)}` : 'Open every day',
    };
    $$('[data-s]').forEach((el) => { const v = copy[el.dataset.s]; if (v != null && el.textContent !== v) el.textContent = v; });
    $$('[data-s="weekly-blurb"]').forEach((el) => { el.hidden = !W.blurb; });
    renderWeeklyPhotos();
    // Spinning hero badge: "Maison Sucré · <badge text> · ", stretched to fit the circle (textLength in the HTML)
    const badge = $('#heroBadgeText');
    const badgeText = `MAISON SUCRÉ · ${(S.badgeText || '').trim() ? S.badgeText.trim() + ' · ' : ''}`.toUpperCase();
    if (badge && badge.textContent !== badgeText) badge.textContent = badgeText;
    const left = (S.openHour / 24) * 100, width = (Math.max(0, S.closeHour - S.openHour) / 24) * 100;
    $$('[data-s-bar]').forEach((el) => { el.style.left = left + '%'; el.style.width = width + '%'; });
    const hasWeekly = n > 0;
    $$('[data-weekly]').forEach((el) => { el.hidden = !hasWeekly; });
    const meta = $('meta[name="description"]');
    if (meta) meta.content = `Pre-order fresh breakfast, juices, coffee, milkshakes${hasWeekly ? ` and our ${weeklyDay}-only signature ${W.manyLc}` : ''}. Order by ${close}, delivered the next day.`;
    renderMarquee();
  }

  /* ---------------- Status bar ---------------- */
  const hms = (ms) => {
    const t = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return (h ? `${h}h ` : '') + `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  };
  function renderStatus() {
    const bar = $('#statusbar'), txt = $('#statusText');
    const od = openDate();
    const S = MS.state.settings;
    if (od) {
      bar.classList.remove('is-closed');
      const left = MS.closesAt() - MS.now();
      const rolls = isWeeklyDate(od);
      txt.innerHTML = `${rolls ? `${esc(weeklyWords().one)} ${MS.DAYS[S.weeklyOrderDay]}! ` : ''}Pre-orders open for <strong>${fmtDate(od)}</strong> · closes in <strong>${hms(left)}</strong>`;
    } else {
      bar.classList.add('is-closed');
      if (S.paused) { txt.innerHTML = 'Online ordering is paused right now. Please check back soon.'; return; }
      const nx = MS.nextOpening();
      txt.innerHTML = nx
        ? `Ordering is closed · opens <strong>${fmtDate(nx.at, { short: true })}, ${fmtHour(S.openHour)}</strong> for ${fmtDate(nx.productionDate, { short: true })} <span class="hide-sm">(in ${hms(nx.at - MS.now())})</span>`
        : 'Ordering is closed right now.';
    }
  }

  /* ---------------- Menu ---------------- */
  function renderChips() {
    const cats = MS.state.categories;
    const counts = Object.fromEntries(cats.map((c) => [c.id, MS.state.items.filter((i) => i.cat === c.id).length]));
    const offers = offerItems().length;
    if (activeCat === 'offers' && !offers) activeCat = 'all';
    $('#chips').innerHTML = [`<button class="chip ${activeCat === 'all' ? 'is-active' : ''}" data-cat="all" role="tab">All <small>${MS.state.items.length}</small></button>`]
      .concat(offers ? [`<button class="chip chip--offer ${activeCat === 'offers' ? 'is-active' : ''}" data-cat="offers" role="tab">Special offers <small>${offers}</small></button>`] : [])
      .concat(cats.map((c) => `<button class="chip ${activeCat === c.id ? 'is-active' : ''}" data-cat="${c.id}" role="tab">${esc(c.name)} <small>${counts[c.id]}</small></button>`))
      .join('');
  }
  function renderContext() {
    const el = $('#menuContext');
    const od = openDate();
    const S = MS.state.settings;
    if (cart.date) {
      el.innerHTML = `<div class="ctx">${ICON.cal}<span>Ordering for <strong>${fmtDate(cart.date, { longMonth: true })}</strong></span><button class="btn btn--ghost" data-action="pick-date">Change</button></div>`;
    } else if (od) {
      el.innerHTML = `<div class="ctx">${ICON.cal}<span>Choose your delivery day to start</span><button class="btn btn--primary" data-action="pick-date">Pick a date</button></div>`;
    } else {
      const nx = MS.nextOpening();
      el.innerHTML = `<div class="ctx ctx--warn">${ICON.clock}<span>${S.paused ? 'Online ordering is paused' : `Ordering opens <strong>${nx ? fmtDate(nx.at, { short: true }) + ', ' + fmtHour(S.openHour) : 'soon'}</strong>`}</span></div>`;
    }
    $('#navDateText').textContent = cart.date ? fmtDate(cart.date, { short: true }) : 'Pick a date';
  }
  function itemState(it) {
    const od = openDate();
    const d = ctxDate();
    const S = MS.state.settings;
    if (!od) {
      const nx = MS.nextOpening();
      return { ok: false, kind: 'closed', hint: S.paused ? 'Ordering paused' : nx ? `Opens ${fmtDate(nx.at, { short: true })}, ${fmtHour(S.openHour)}` : 'Ordering closed' };
    }
    if (!MS.categoryAllowedOn(it.cat, d)) {
      const od2 = MS.DAYS[S.weeklyOrderDay];
      return { ok: false, kind: 'locked', hint: `${od2}s only · for ${MS.DAYS[(S.weeklyOrderDay + 1) % 7]}` };
    }
    if (MS.isSoldOut(it.id, d)) return { ok: false, kind: 'soldout', hint: `Sold out for ${fmtDate(d, { short: true })}` };
    return { ok: true };
  }
  function cardHTML(it, i) {
    const st = itemState(it);
    const qty = cart.lines[it.id] || 0;
    const isRoll = MS.cat(it.cat)?.schedule === 'weekly';
    const sale = MS.onSale(it, priceDate());
    const tag = st.kind === 'locked' ? `<span class="card__tag card__tag--rolls">${MS.DAYS[MS.state.settings.weeklyOrderDay].slice(0, 3)} only</span>`
      : sale ? `<span class="card__tag card__tag--offer">${esc(it.sale.label || 'Special offer')} · −${pctOff(it)}%</span>`
      : it.tag ? `<span class="card__tag ${isRoll ? 'card__tag--rolls' : ''}">${esc(it.tag)}</span>` : '';
    let foot;
    if (st.ok && qty) foot = `<div class="stepper" aria-label="Quantity"><button data-dec="${it.id}" aria-label="Remove one">${ICON.minus}</button><span>${qty}</span><button data-inc="${it.id}" aria-label="Add one">${ICON.plus}</button></div>`;
    else if (st.ok) foot = `<button class="add" data-add="${it.id}">${ICON.plus}Add</button>`;
    else foot = `<span class="card__hint">${st.kind === 'closed' ? ICON.clock : st.kind === 'locked' ? ICON.lock : ''} ${esc(st.hint)}</span><button class="add" disabled>${st.kind === 'soldout' ? 'Sold out' : 'Add'}</button>`;
    const src = MS.imgOf(it, 640);
    return `<article class="card ${st.kind === 'soldout' ? 'is-soldout' : ''} ${st.kind === 'locked' ? 'is-locked' : ''}" style="animation-delay:${Math.min(i, 8) * 45}ms" data-id="${it.id}">
      <div class="card__media"><img src="${src}" alt="${esc(it.name)}" loading="lazy" onload="this.classList.add('is-ready')" onerror="this.remove()" />${tag}</div>
      <div class="card__body">
        <div class="card__row"><h4 class="card__name">${esc(it.name)}</h4><span class="card__price">${priceHTML(it, priceDate())}</span></div>
        <p class="card__desc">${esc(it.desc)}</p>
        <div class="card__foot">${foot}</div>
      </div></article>`;
  }
  function renderMenu() {
    const grid = $('#menuGrid');
    let html = '', i = 0;
    const S = MS.state.settings;
    if (activeCat === 'offers') {
      const list = offerItems();
      html += `<div class="cat-head"><h3>Special offers</h3><p>Discounted prices for ${fmtDate(priceDate(), { longMonth: true })}, while the offer lasts.</p></div>`;
      list.forEach((it) => { html += cardHTML(it, i++); });
      grid.innerHTML = html;
      return;
    }
    const cats = MS.state.categories.filter((c) => activeCat === 'all' || c.id === activeCat);
    cats.forEach((c) => {
      const items = MS.state.items.filter((it) => it.cat === c.id);
      if (!items.length) return;
      const sched = c.schedule === 'weekly'
        ? `<span class="pill pill--gold">${MS.DAYS[S.weeklyOrderDay]}s only</span> Order ${MS.DAYS[S.weeklyOrderDay]} ${fmtHour(S.openHour)}–${fmtHour(S.closeHour)} · delivered ${MS.DAYS[(S.weeklyOrderDay + 1) % 7]}`
        : `Order the day before, ${fmtHour(S.openHour)}–${fmtHour(S.closeHour)}`;
      html += `<div class="cat-head"><h3>${esc(c.name)}</h3><p>${sched}</p></div>`;
      items.forEach((it) => { html += cardHTML(it, i++); });
    });
    grid.innerHTML = html || '<p class="empty">No items in this category yet.</p>';
  }
  function refreshCard(id) {
    const el = $(`.card[data-id="${id}"]`);
    if (!el) return;
    const it = item(id);
    const tmp = document.createElement('div');
    tmp.innerHTML = cardHTML(it, 0);
    const foot = $('.card__foot', tmp);
    $('.card__foot', el).replaceWith(foot);
  }

  /* ---------------- Cart actions ---------------- */
  function add(id, sourceEl) {
    if (!openDate()) return toast('Ordering is closed right now.', { warn: true });
    if (!cart.date) { pendingAdd = id; openDateModal(); return; }
    const it = item(id);
    const st = itemState(it);
    if (!st.ok) return toast(st.hint, { warn: true });
    cart.lines[id] = (cart.lines[id] || 0) + 1;
    saveCart();
    if (sourceEl) flyToCart(sourceEl, it);
    toast(`<img src="${MS.imgOf(it, 120)}" alt="" />${esc(it.name)} added to your basket`);
    refreshCard(id); renderCartUI();
  }
  function setQty(id, q) {
    if (q <= 0) delete cart.lines[id]; else cart.lines[id] = q;
    saveCart(); refreshCard(id); renderCartUI();
  }
  function flyToCart(srcEl, it) {
    const card = srcEl.closest('.card');
    const img = card && $('img', card);
    const target = window.innerWidth < 960 && !$('#mbar').hidden ? $('#mbar') : $('#cartBtn');
    if (!img || !target) return bumpCart();
    const r = img.getBoundingClientRect(), t = target.getBoundingClientRect();
    const f = document.createElement('img');
    f.src = img.src; f.className = 'fly';
    const size = 70;
    Object.assign(f.style, { left: r.left + r.width / 2 - size / 2 + 'px', top: r.top + r.height / 2 - size / 2 + 'px', width: size + 'px', height: size + 'px' });
    document.body.appendChild(f);
    requestAnimationFrame(() => {
      const dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
      f.style.transform = `translate(${dx}px, ${dy}px) scale(.25)`;
      f.style.opacity = '.4';
    });
    setTimeout(() => { f.remove(); bumpCart(); }, 800);
  }
  function bumpCart() { const b = $('#cartBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }

  function renderCartUI() {
    const n = cartCount();
    const c = $('#cartCount'); c.textContent = n; c.classList.toggle('has', n > 0);
    const mbar = $('#mbar');
    mbar.hidden = n === 0;
    requestAnimationFrame(() => mbar.classList.toggle('is-on', n > 0));
    $('#mbarCount').textContent = n; $('#mbarTotal').textContent = money(cartSubtotal());
    document.body.classList.toggle('has-cart', n > 0);
    renderDrawer();
  }
  function renderDrawer() {
    const lines = cartLines();
    $('#drawerDate').innerHTML = cart.date ? `${ICON.cal} For ${fmtDate(cart.date, { longMonth: true })} · change` : `${ICON.cal} Choose a delivery date`;
    const body = $('#drawerBody'), foot = $('#drawerFoot');
    if (!lines.length) {
      body.innerHTML = `<div class="empty"><div class="empty__ico">${ICON.bag}</div><h4>Your basket is empty</h4><p>Add something delicious from the menu to get started.</p><button class="btn btn--primary" data-action="browse">Browse the menu</button></div>`;
      foot.innerHTML = ''; foot.style.display = 'none';
      return;
    }
    foot.style.display = '';
    body.innerHTML = lines.map(({ it, qty }) => `
      <div class="line">
        <img src="${MS.imgOf(it, 160)}" alt="" />
        <div><div class="line__name">${esc(it.name)}</div><div class="line__price">${priceHTML(it, cart.date)} each</div></div>
        <div class="line__right">
          <div class="mini-stepper"><button data-dec="${it.id}" aria-label="Remove one">${ICON.minus}</button><span>${qty}</span><button data-inc="${it.id}" aria-label="Add one">${ICON.plus}</button></div>
          <button class="line__rm" data-rm="${it.id}">Remove</button>
        </div>
      </div>`).join('') + `
      <div class="field" style="margin:20px 0 12px">
        <label for="note">Special message <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label>
        <textarea id="note" maxlength="240" placeholder='e.g. "less sugar", "no onions", "it’s a birthday!"'>${esc(cart.note)}</textarea>
      </div>`;
    const ok = !!(cart.date && openDate() === cart.date);
    foot.innerHTML = `
      <div class="totals">
        <div><span>Subtotal</span><strong>${money(cartSubtotal())}</strong></div>
        ${cartSavings() > 0 ? `<div class="saving"><span>Special offers</span><span>You save ${money(cartSavings())}</span></div>` : ''}
        <div class="muted"><span>Delivery</span><span>Calculated at checkout</span></div>
      </div>
      ${!cart.date ? `<button class="btn btn--primary btn--lg btn--block" data-action="pick-date">${ICON.cal} Choose delivery date</button>`
        : `<button class="btn btn--primary btn--lg btn--block" data-action="checkout" ${ok ? '' : 'disabled'}>Checkout · ${money(cartSubtotal())}</button>`}
      <p class="fine">Order before ${fmtHour(MS.state.settings.closeHour)} today for delivery on your chosen day.</p>`;
  }

  /* ---------------- Overlays ---------------- */
  let openLayer = null;
  function showLayer(el) {
    if (openLayer && openLayer !== el) hideLayer(openLayer, true);
    openLayer = el;
    el.classList.add(el.classList.contains('drawer') ? 'is-open' : 'is-open');
    el.setAttribute('aria-hidden', 'false');
    $('#scrim').classList.add('is-on');
    document.body.classList.add('no-scroll');
    const card = el.classList.contains('drawer') ? el : $('.modal__card', el);
    if (card) { card.setAttribute('tabindex', '-1'); setTimeout(() => card.focus({ preventScroll: true }), 350); }
  }
  function hideLayer(el = openLayer, swap) {
    if (!el) return;
    el.classList.remove('is-open'); el.setAttribute('aria-hidden', 'true');
    if (!swap) { $('#scrim').classList.remove('is-on'); document.body.classList.remove('no-scroll'); openLayer = null; }
    if (el.id === 'dateModal') pendingAdd = null;
  }
  const openCart = () => { validateCartDate(); renderCartUI(); renderContext(); showLayer($('#drawer')); };

  /* ---------------- Date picker ---------------- */
  function openDateModal() {
    validateCartDate();
    const n = MS.now();
    calPick = cart.date || openDate();
    calMonth = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1));
    if (calPick) { const p = MS.fromYmd(calPick); calMonth = new Date(Date.UTC(p.getUTCFullYear(), p.getUTCMonth(), 1)); }
    renderCal(); showLayer($('#dateModal'));
  }
  function renderCal() {
    const n = MS.now();
    const first = calMonth;
    const minMonth = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), 1));
    const maxMonth = new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 2, 1));
    const daysIn = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // Monday first
    const today = MS.ymd(n);
    const rollsDow = (MS.state.settings.weeklyOrderDay + 1) % 7;
    let cells = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<div class="cal__dow">${d}</div>`).join('');
    for (let i = 0; i < lead; i++) cells += '<div></div>';
    for (let d = 1; d <= daysIn; d++) {
      const dt = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), d));
      const key = MS.ymd(dt);
      const st = MS.dayStatus(key);
      const cls = ['cal__day', key === today ? 'is-today' : '', key === calPick ? 'is-sel' : '', weeklyCats().length && dt.getUTCDay() === rollsDow && key > today ? 'is-rolls' : '', st.reason === 'blocked' ? 'is-blocked' : ''].join(' ');
      cells += `<button class="${cls}" ${st.ok ? 'data-ok' : ''} data-day="${key}" title="${esc(st.label || (st.ok ? 'Open for ordering' : ''))}" ${st.reason === 'past' ? 'disabled' : ''}>${d}</button>`;
    }
    $('#cal').innerHTML = `
      <div class="cal__top"><strong>${MS.MONTHS[first.getUTCMonth()]} ${first.getUTCFullYear()}</strong>
        <div class="cal__nav"><button data-cal="-1" ${first <= minMonth ? 'disabled' : ''} aria-label="Previous month">${ICON.left}</button><button data-cal="1" ${first >= maxMonth ? 'disabled' : ''} aria-label="Next month">${ICON.right}</button></div>
      </div>
      <div class="cal__grid">${cells}</div>`;
    renderCalInfo();
  }
  function renderCalInfo(hoverKey) {
    const info = $('#calInfo');
    const S = MS.state.settings;
    const od = openDate();
    info.classList.remove('cal__info--warn');
    if (hoverKey && hoverKey !== calPick) {
      const st = MS.dayStatus(hoverKey);
      if (!st.ok) { info.classList.add('cal__info--warn'); info.innerHTML = `<span class="ico">${ICON.lock}</span><span><b>${fmtDate(hoverKey)}</b>: ${esc(st.label || 'Not available')}</span>`; return; }
    }
    if (calPick) {
      const rolls = isWeeklyDate(calPick);
      info.innerHTML = `<span class="ico">${ICON.clock}</span><span>Ordering for <b>${fmtDate(calPick, { longMonth: true })}</b> closes <b>today at ${fmtHour(S.closeHour)}</b> (in ${hms(MS.closesAt() - MS.now())}).${rolls ? `<br/>★ It’s ${esc(weeklyWords().oneLc)} day: signature ${esc(weeklyWords().manyLc)} are available!` : ''}</span>`;
    } else if (!od) {
      info.classList.add('cal__info--warn');
      const nx = MS.nextOpening();
      info.innerHTML = `<span class="ico">${ICON.clock}</span><span>${S.paused ? 'Online ordering is paused right now.' : `Ordering is closed right now. The next window opens <b>${nx ? fmtDate(nx.at) + ' at ' + fmtHour(S.openHour) : 'soon'}</b> for ${nx ? fmtDate(nx.productionDate) : 'the next day'}.`}</span>`;
    } else {
      info.innerHTML = `<span class="ico">${ICON.cal}</span><span>Tap a highlighted date to continue.</span>`;
    }
    $('#dateConfirm').disabled = !calPick;
  }
  function confirmDate() {
    if (!calPick || !MS.dayStatus(calPick).ok) return;
    const changed = cart.date !== calPick;
    cart.date = calPick;
    if (changed) {
      const removed = [];
      Object.keys(cart.lines).forEach((id) => {
        const it = item(id);
        if (!it || !MS.categoryAllowedOn(it.cat, calPick) || MS.isSoldOut(id, calPick)) { removed.push(it ? it.name : id); delete cart.lines[id]; }
      });
      if (removed.length) toast(`Removed ${removed.join(', ')}: not available for ${fmtDate(calPick, { short: true })}`, { warn: true });
    }
    saveCart();
    const p = pendingAdd; pendingAdd = null;
    hideLayer();
    renderAll();
    if (p) setTimeout(() => add(p, $(`.card[data-id="${p}"] .add`)), 250);
    else if (changed) { toast(`Ordering for ${fmtDate(calPick, { longMonth: true })}`); document.getElementById('menu').scrollIntoView({ behavior: 'smooth' }); }
  }

  /* ---------------- Checkout ---------------- */
  let co = { step: 'details', details: { name: '', phone: '', zone: '', address: '', landmark: '' }, pay: 'momo', network: 'MTN', momo: '' };
  try { const d = JSON.parse(localStorage.getItem('maisonSucre.proto.details') || 'null'); if (d) co.details = { ...co.details, ...d }; } catch {}
  function openCheckout() {
    if (!validateCartDate() || !cart.date) return openDateModal();
    if (!cartCount()) return;
    co.step = 'details';
    renderCheckout(); showLayer($('#checkout'));
  }
  function setProgress(step) {
    const order = ['details', 'pay', 'done'];
    const idx = order.indexOf(step === 'processing' ? 'pay' : step);
    $$('#coProgress [data-step]').forEach((s) => {
      const i = order.indexOf(s.dataset.step);
      s.classList.toggle('is-done', i < idx || step === 'done');
      s.classList.toggle('is-cur', i === idx && step !== 'done');
    });
  }
  const zone = () => MS.state.settings.zones.find((z) => z.id === co.details.zone);
  /** Area fee for dropdowns: "GH₵ 10 (was GH₵ 20)", "Free delivery (was GH₵ 20)" or "GH₵ 25". */
  const zoneLabel = (z, suffix = '') => (MS.zoneHasOffer(z) ? `${MS.zoneFee(z) === 0 ? 'Free delivery' : money(MS.zoneFee(z)) + suffix} (was ${money(z.fee)})` : money(z.fee) + suffix);
  function summaryHTML(withItems = true, order) {
    const lines = order ? order.items.map((x) => ({ name: x.name, qty: x.qty, price: x.price, regular: x.regular || x.price })) : cartLines().map((l) => ({ name: l.it.name, qty: l.qty, price: l.price, regular: l.regular }));
    const sub = lines.reduce((s, l) => s + l.qty * l.price, 0);
    const saved = lines.reduce((s, l) => s + l.qty * (l.regular - l.price), 0);
    const fee = order ? order.deliveryFee : zone() ? MS.zoneFee(zone()) : null;
    const regFee = order ? (order.regularDeliveryFee || order.deliveryFee) : zone() ? zone().fee : null;
    return `<div class="summary">
      ${withItems ? `<div class="summary__items">${lines.map((l) => `<div><span>${l.qty} × ${esc(l.name)}</span><span>${money(l.qty * l.price)}</span></div>`).join('')}</div>` : ''}
      <div class="summary__row"><span>Delivery date</span><strong>${fmtDate(order ? order.productionDate : cart.date, { longMonth: true })}</strong></div>
      ${(order ? order.note : cart.note) ? `<div class="summary__row"><span>Message</span><span style="text-align:right">“${esc(order ? order.note : cart.note)}”</span></div>` : ''}
      <div class="summary__row"><span>Subtotal</span><span>${money(sub)}</span></div>
      ${saved > 0 ? `<div class="summary__row saving"><span>Special offers</span><span>You saved ${money(saved)}</span></div>` : ''}
      <div class="summary__row"><span>Delivery${zone() || order ? ` · ${esc(order ? order.customer.zone : zone().name)}` : ''}</span><span>${fee == null ? 'Select area' : `${regFee > fee ? `<s class="was">${money(regFee)}</s> ` : ''}${fee === 0 ? 'Free' : money(fee)}`}</span></div>
      <div class="summary__row" style="font-size:1.1rem;padding-top:8px;border-top:1px dashed var(--line)"><span style="color:var(--cocoa);font-weight:800">Total</span><strong>${money(sub + (fee || 0))}</strong></div>
    </div>`;
  }
  function renderCheckout() {
    setProgress(co.step);
    const body = $('#coBody');
    const S = MS.state.settings;
    if (co.step === 'details') {
      const d = co.details;
      body.innerHTML = `<div class="co-step">
        <h3>Delivery details</h3>
        <p class="modal__sub">Where should we bring your order on ${fmtDate(cart.date, { longMonth: true })}?</p>
        <form class="co-form" id="detailsForm" novalidate>
          <div class="field-row">
            <div class="field"><label for="dName">Full name</label><input id="dName" name="name" autocomplete="name" value="${esc(d.name)}" placeholder="Ama Mensah" /></div>
            <div class="field"><label for="dPhone">Phone number</label><input id="dPhone" name="phone" inputmode="tel" autocomplete="tel" value="${esc(d.phone)}" placeholder="024 000 0000" /></div>
          </div>
          <div class="field"><label for="dZone">Delivery area</label>
            <select id="dZone" name="zone"><option value="">Select your area…</option>${S.zones.map((z) => `<option value="${z.id}" ${z.id === d.zone ? 'selected' : ''}>${esc(z.name)} · ${zoneLabel(z)}</option>`).join('')}</select>
          </div>
          <div class="field"><label for="dAddr">Delivery address</label><input id="dAddr" name="address" autocomplete="street-address" value="${esc(d.address)}" placeholder="House number, street or hall & room" /></div>
          <div class="field"><label for="dLand">Landmark <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label><input id="dLand" name="landmark" value="${esc(d.landmark)}" placeholder="e.g. opposite the Shell station" /></div>
        </form>
        <div id="detailsSummary">${summaryHTML(false)}</div>
        <button class="btn btn--primary btn--lg btn--block" data-action="to-pay">Continue to payment</button>
      </div>`;
      return;
    }
    if (co.step === 'pay') {
      const total = cartSubtotal() + MS.zoneFee(zone());
      if (!co.momo) co.momo = co.details.phone;
      body.innerHTML = `<div class="co-step">
        <h3>Payment</h3>
        <p class="modal__sub">Pay the full total now to confirm your order before the ${fmtHour(S.closeHour)} cut-off.</p>
        ${summaryHTML(true)}
        <div class="paytabs">
          <button class="paytab ${co.pay === 'momo' ? 'is-on' : ''}" data-pay="momo"><strong>Mobile Money</strong><small>MTN · Telecel · AirtelTigo</small></button>
          <button class="paytab ${co.pay === 'card' ? 'is-on' : ''}" data-pay="card"><strong>Card</strong><small>Visa · Mastercard</small></button>
        </div>
        <div class="co-form" style="margin-top:0">
        ${co.pay === 'momo' ? `
          <div class="networks">
            ${[['MTN', '#FFCB05', '#000'], ['Telecel', '#E60000', '#fff'], ['AirtelTigo', '#0B4EA2', '#fff']].map(([n, bg, fg]) => `<button class="network ${co.network === n ? 'is-on' : ''}" data-net="${n}"><i style="background:${bg};color:${fg}">${n.slice(0, 2).toUpperCase()}</i>${n}</button>`).join('')}
          </div>
          <div class="field"><label for="momo">Mobile Money number</label><input id="momo" inputmode="tel" value="${esc(co.momo)}" placeholder="024 000 0000" /></div>`
        : `
          <div class="field"><label for="cardNo">Card number</label><input id="cardNo" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242" maxlength="19" /></div>
          <div class="field-row">
            <div class="field"><label for="cardExp">Expiry</label><input id="cardExp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM / YY" maxlength="7" /></div>
            <div class="field"><label for="cardCvc">CVC</label><input id="cardCvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4" /></div>
          </div>`}
        </div>
        <button class="btn btn--primary btn--lg btn--block" data-action="pay">${ICON.lock} Pay ${money(total)}</button>
        <div class="secure">${ICON.shield} Secured by our payment partner. Demo only: no money is charged.</div>
        <button class="btn btn--ghost btn--block" style="margin-top:10px" data-action="back-details">Back to details</button>
      </div>`;
      return;
    }
    if (co.step === 'processing') {
      body.innerHTML = co.pay === 'momo'
        ? `<div class="co-step processing"><div class="phone"><span>Approve ${money(cartSubtotal() + MS.zoneFee(zone()))} to Maison Sucré?</span></div><h3 style="padding:0">Check your phone</h3><p>We’ve sent a payment prompt to <b>${esc(co.momo)}</b>. Enter your ${esc(co.network)} MoMo PIN to approve.</p><div class="spinner"></div></div>`
        : `<div class="co-step processing"><div class="spinner"></div><h3 style="padding:0">Processing payment…</h3><p>Please don’t close this window.</p></div>`;
      return;
    }
    if (co.step === 'done') {
      const o = co.order;
      body.innerHTML = `<div class="co-step done">
        <div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
        <h3>Thank you, ${esc(o.customer.name.split(' ')[0])}!</h3>
        <p class="modal__sub" style="margin:0">Your order is confirmed and paid.</p>
        <div class="order-no">${o.number}</div>
        <p style="font-size:.92rem;margin-bottom:12px">We’ll make it fresh and deliver on <b>${fmtDate(o.productionDate, { longMonth: true })}</b>.</p>
        ${summaryHTML(true, o)}
        <button class="btn btn--primary btn--lg btn--block" data-action="finish">Back to Maison Sucré</button>
      </div>`;
    }
  }
  function readDetails() {
    const f = $('#detailsForm'); if (!f) return;
    ['name', 'phone', 'zone', 'address', 'landmark'].forEach((k) => { co.details[k] = f.elements[k].value.trim(); });
  }
  function fieldErr(el, msg) {
    const wrap = el.closest('.field'); wrap.classList.add('has-error');
    if (!$('.field__err', wrap)) wrap.insertAdjacentHTML('beforeend', `<span class="field__err">${msg}</span>`);
  }
  function clearErrs(scope) { $$('.has-error', scope).forEach((w) => { w.classList.remove('has-error'); $('.field__err', w)?.remove(); }); }
  const validPhone = (v) => v.replace(/\D/g, '').length >= 9;
  function toPay() {
    readDetails();
    const f = $('#detailsForm'); clearErrs(f);
    let bad = false;
    if (co.details.name.length < 2) { fieldErr(f.elements.name, 'Please enter your name'); bad = true; }
    if (!validPhone(co.details.phone)) { fieldErr(f.elements.phone, 'Enter a valid phone number'); bad = true; }
    if (!co.details.zone) { fieldErr(f.elements.zone, 'Choose your delivery area'); bad = true; }
    if (co.details.address.length < 4) { fieldErr(f.elements.address, 'Add your delivery address'); bad = true; }
    if (bad) return;
    try { localStorage.setItem('maisonSucre.proto.details', JSON.stringify(co.details)); } catch {}
    co.step = 'pay'; renderCheckout(); $('#checkout .modal__card').scrollTop = 0;
  }
  function pay() {
    const body = $('#coBody'); clearErrs(body);
    if (co.pay === 'momo') {
      co.momo = $('#momo').value.trim();
      if (!validPhone(co.momo)) return fieldErr($('#momo'), 'Enter your Mobile Money number');
    } else {
      const no = $('#cardNo').value.replace(/\s/g, ''), exp = $('#cardExp').value, cvc = $('#cardCvc').value;
      let bad = false;
      if (no.length < 12) { fieldErr($('#cardNo'), 'Enter a valid card number'); bad = true; }
      if (!/^\d{2}\s?\/\s?\d{2}$/.test(exp)) { fieldErr($('#cardExp'), 'MM / YY'); bad = true; }
      if (cvc.length < 3) { fieldErr($('#cardCvc'), '3–4 digits'); bad = true; }
      if (bad) return;
    }
    // Cut-off check at the moment of payment
    if (openDate() !== cart.date) {
      toast(`Sorry, ordering for ${fmtDate(cart.date)} closed at ${fmtHour(MS.state.settings.closeHour)}.`, { warn: true });
      hideLayer(); validateCartDate(); renderAll(); return;
    }
    co.step = 'processing'; renderCheckout();
    setTimeout(() => {
      const order = MS.placeOrder({
        productionDate: cart.date,
        items: cartLines().map((l) => ({ id: l.it.id, name: l.it.name, price: l.price, regular: l.regular, qty: l.qty })),
        note: cart.note,
        customer: { name: co.details.name, phone: co.details.phone, address: co.details.address + (co.details.landmark ? ` (${co.details.landmark})` : '') },
        zoneId: co.details.zone,
        paymentMethod: co.pay === 'momo' ? `${co.network} MoMo` : 'Card',
      });
      co.order = order; co.step = 'done';
      cart = { date: null, lines: {}, note: '' }; saveCart();
      renderCheckout(); renderAll(); confetti();
    }, co.pay === 'momo' ? 3600 : 2200);
  }

  /* ---------------- Rolls countdown ---------------- */
  function renderRolls() {
    const w = MS.nextWeeklyWindow();
    const el = $('#rollsCountdown'); if (!el) return;
    const day = MS.DAYS[MS.state.settings.weeklyOrderDay];
    let target, note;
    if (!w) { target = MS.now(); note = 'Check back soon'; }
    else if (w.isOpen) { target = w.close; note = `left to order for ${MS.DAYS[(MS.state.settings.weeklyOrderDay + 1) % 7]}. ${weeklyWords().manySc} are open now!`; }
    else { target = w.open; note = `until ${day} ordering opens (${fmtHour(MS.state.settings.openHour)})`; }
    let t = Math.max(0, Math.floor((target - MS.now()) / 1000));
    const vals = { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
    Object.entries(vals).forEach(([k, v]) => { const n = $(`[data-u="${k}"]`, el); const s = k === 'd' ? String(v) : String(v).padStart(2, '0'); if (n.textContent !== s) n.textContent = s; });
    $('#rollsNote').textContent = note;
    const lc = weeklyWords().manyLc;
    $('#rollsCta').textContent = w && w.isOpen ? `Order ${lc} now` : `See the ${lc}`;
  }

  /* ---------------- Monthly plans (subscriptions) ---------------- */
  let sub = { planId: null, month: null, step: 'month', note: '', pay: 'momo', network: 'MTN', momo: '' };
  const deliveriesTxt = (n) => `${n} deliver${n === 1 ? 'y' : 'ies'}`;
  const activePlans = () => MS.state.plans.filter((p) => p.active && MS.planItems(p).length);
  const subPlan = () => MS.state.plans.find((p) => p.id === sub.planId);
  /** Default month to offer: the earliest one that starts in its first week (a near-full month), else the last. */
  const defaultMonth = (opts) => (opts.find((o) => Number(o.dates[0].slice(8)) <= 7) || opts[opts.length - 1]);
  /** Months this customer can still buy (not already subscribed for that month). */
  const availableMonths = (p) => MS.subMonthOptions(p).filter((o) => !account || !MS.subsOfPhone(account.phone).some((s) => s.status === 'Active' && s.planId === p.id && s.month === o.month));
  function renderPlans() {
    const plans = activePlans();
    $$('[data-plans]').forEach((el) => { el.hidden = !plans.length; });
    $('#plansGrid').classList.toggle('plans__grid--single', plans.length === 1);
    $('#plansManage').innerHTML = account
      ? `Signed in as ${esc(account.phone)} · <button class="link" data-action="account">Manage my plan</button>`
      : `Already subscribed? <button class="link" data-action="account">Log in to manage your plan</button>`;
    $('#plansGrid').innerHTML = plans.map((p) => {
      const items = MS.planItems(p), regular = MS.itemsBase(items), per = MS.planPrice(items, p.discountPct);
      const opts = MS.subMonthOptions(p), show = opts[opts.length - 1]; // the fullest month on offer
      const firstItem = MS.state.items.find((i) => i.id === items[0].id);
      return `<article class="plan reveal is-in">
        <div class="plan__media"><img src="${MS.imgOf(firstItem, 640)}" alt="" loading="lazy" onerror="this.remove()" />${p.discountPct ? `<span class="card__tag card__tag--offer">Save ${p.discountPct}%</span>` : ''}</div>
        <div class="plan__body">
          <p class="plan__days">${ICON.cal} ${MS.fmtDays(p.days)}</p>
          <h3>${esc(p.name)}</h3>
          <p class="plan__desc">${esc(p.desc)}</p>
          <ul class="plan__items">${items.map((x) => `<li>${x.qty} × ${esc(x.name)}</li>`).join('')}</ul>
          <div class="plan__price">${per < regular ? `<s class="was">${money(regular)}</s> ` : ''}<strong>${money(per)}</strong><small>per delivery</small></div>
          <p class="plan__month">${show ? `${show.label}: ${deliveriesTxt(show.dates.length)} · ${money(show.dates.length * per)}` : MS.state.settings.paused ? 'Online ordering is paused right now' : 'Not available to book right now'}</p>
          <button class="btn btn--primary btn--block" data-plan="${p.id}" ${opts.length ? '' : 'disabled'}>Subscribe</button>
        </div>
      </article>`;
    }).join('');
  }
  function subQuote() {
    const p = subPlan(); if (!p) return null;
    const opt = MS.subMonthOptions(p).find((o) => o.month === sub.month);
    const items = MS.planItems(p), regular = MS.itemsBase(items), per = MS.planPrice(items, p.discountPct);
    const n = opt ? opt.dates.length : 0;
    const zone = MS.state.settings.zones.find((z) => z.id === co.details.zone);
    const fee = zone ? MS.zoneFee(zone) : null;
    const total = n * (per + (fee || 0));
    const credit = account ? Math.min(MS.creditFor(account.phone), total) : 0;
    return { p, opt, items, regular, per, n, zone, fee, food: n * per, saved: n * (regular - per), total, credit, pay: total - credit };
  }
  function subSummaryHTML(q) {
    return `<div class="summary">
      <div class="summary__row"><span>Plan</span><strong>${esc(q.p.name)}</strong></div>
      <div class="summary__row"><span>Deliveries</span><span>${q.n} in ${q.opt ? q.opt.label : ''} · ${MS.fmtDays(q.p.days)}</span></div>
      <div class="summary__row"><span>Per delivery</span><span>${q.per < q.regular ? `<s class="was">${money(q.regular)}</s> ` : ''}${money(q.per)}</span></div>
      <div class="summary__row"><span>Food (${q.n} × ${money(q.per)})</span><span>${money(q.food)}</span></div>
      ${q.saved > 0 ? `<div class="summary__row saving"><span>Plan discount</span><span>You save ${money(q.saved)}</span></div>` : ''}
      <div class="summary__row"><span>Delivery${q.zone ? ` · ${esc(q.zone.name)}` : ''}</span><span>${q.fee == null ? 'Select area' : `${MS.zoneHasOffer(q.zone) ? `<s class="was">${money(q.zone.fee)}</s> ` : ''}${q.n} × ${money(q.fee)} = ${money(q.n * q.fee)}`}</span></div>
      <div class="summary__row" style="padding-top:8px;border-top:1px dashed var(--line)"><span>Total for the month</span><span>${money(q.total)}</span></div>
      ${q.credit > 0 ? `<div class="summary__row saving"><span>Credit from skipped deliveries</span><span>−${money(q.credit)}</span></div>` : ''}
      <div class="summary__row" style="font-size:1.1rem"><span style="color:var(--cocoa);font-weight:800">To pay now</span><strong>${money(q.pay)}</strong></div>
    </div>`;
  }
  /** Subscribing needs an account (phone + one-time code) so the customer can manage the plan later. */
  function openSub(planId, month) {
    const p = MS.state.plans.find((x) => x.id === planId); if (!p) return;
    if (!account) return openAccount({ planId, month });
    const opts = availableMonths(p);
    if (!opts.length) return toast('You’re already subscribed for every month we can book right now.', { warn: true });
    co.details.phone = account.phone;
    if (!co.details.name && account.name) co.details.name = account.name;
    sub = { ...sub, planId, month: opts.some((o) => o.month === month) ? month : defaultMonth(opts).month, step: 'month', note: '' };
    renderSub(); showLayer($('#subModal'));
  }
  function renderSub() {
    const q = subQuote(); if (!q) return;
    const body = $('#subBody'), S = MS.state.settings;
    const step = (n) => `<p class="eyebrow">Monthly plan · Step ${n} of 3</p>`;
    if (sub.step === 'month') {
      const opts = availableMonths(q.p);
      body.innerHTML = `<div class="co-step">${step(1)}
        <h3 id="subTitle">${esc(q.p.name)}</h3>
        <p class="modal__sub">${q.items.map((x) => `${x.qty} × ${esc(x.name)}`).join(', ')} · delivered ${MS.fmtDays(q.p.days)}</p>
        <div class="month-opts" role="radiogroup" aria-label="Choose your month">
          ${opts.map((o) => `<label class="month-opt ${o.month === sub.month ? 'is-on' : ''}"><input type="radio" name="subMonth" value="${o.month}" ${o.month === sub.month ? 'checked' : ''} />
            <span><strong>${o.label}</strong><small>${o.dates.length === 1 ? `1 delivery · ${fmtDate(o.dates[0])}` : `${deliveriesTxt(o.dates.length)} · first on ${fmtDate(o.dates[0])}`}</small></span><b>${money(o.dates.length * q.per)}</b></label>`).join('')}
        </div>
        <div class="field" style="margin:18px 0 6px"><label for="subNote">Special message <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label><textarea id="subNote" maxlength="240" placeholder='e.g. "less sugar", "leave it with security"'>${esc(sub.note)}</textarea></div>
        <p class="fine" style="margin-bottom:16px">Closed days are skipped automatically. The delivery fee for your area is added per delivery at the next step.</p>
        <button class="btn btn--primary btn--lg btn--block" data-action="sub-details">Continue</button>
      </div>`;
      return;
    }
    if (sub.step === 'details') {
      const d = co.details;
      body.innerHTML = `<div class="co-step">${step(2)}
        <h3 id="subTitle">Delivery details</h3>
        <p class="modal__sub">Where should we bring your ${esc(q.p.name)} deliveries?</p>
        <form class="co-form" id="subForm" novalidate>
          <div class="field-row">
            <div class="field"><label for="sName">Full name</label><input id="sName" name="name" autocomplete="name" value="${esc(d.name)}" placeholder="Ama Mensah" /></div>
            <div class="field"><label for="sPhone">Phone number</label><input id="sPhone" name="phone" inputmode="tel" autocomplete="tel" value="${esc(account ? account.phone : d.phone)}" ${account ? 'readonly title="Your account phone number"' : ''} placeholder="024 000 0000" /></div>
          </div>
          <div class="field"><label for="sZone">Delivery area</label>
            <select id="sZone" name="zone"><option value="">Select your area…</option>${S.zones.map((z) => `<option value="${z.id}" ${z.id === d.zone ? 'selected' : ''}>${esc(z.name)} · ${zoneLabel(z, ' per delivery')}</option>`).join('')}</select>
          </div>
          <div class="field"><label for="sAddr">Delivery address</label><input id="sAddr" name="address" autocomplete="street-address" value="${esc(d.address)}" placeholder="House number, street or hall & room" /></div>
          <div class="field"><label for="sLand">Landmark <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label><input id="sLand" name="landmark" value="${esc(d.landmark)}" placeholder="e.g. opposite the Shell station" /></div>
        </form>
        <div id="subSummary">${subSummaryHTML(q)}</div>
        <button class="btn btn--primary btn--lg btn--block" data-action="sub-pay">Continue to payment</button>
        <button class="btn btn--ghost btn--block" style="margin-top:10px" data-action="sub-back-month">Back</button>
      </div>`;
      return;
    }
    if (sub.step === 'pay') {
      if (!sub.momo) sub.momo = co.details.phone;
      body.innerHTML = `<div class="co-step">${step(3)}
        <h3 id="subTitle">Payment</h3>
        <p class="modal__sub">Pay for the whole month now to confirm your plan.</p>
        ${subSummaryHTML(q)}
        <div class="paytabs">
          <button class="paytab ${sub.pay === 'momo' ? 'is-on' : ''}" data-subpay="momo"><strong>Mobile Money</strong><small>MTN · Telecel · AirtelTigo</small></button>
          <button class="paytab ${sub.pay === 'card' ? 'is-on' : ''}" data-subpay="card"><strong>Card</strong><small>Visa · Mastercard</small></button>
        </div>
        <div class="co-form" style="margin-top:0">
        ${sub.pay === 'momo' ? `
          <div class="networks">${[['MTN', '#FFCB05', '#000'], ['Telecel', '#E60000', '#fff'], ['AirtelTigo', '#0B4EA2', '#fff']].map(([n, bg, fg]) => `<button class="network ${sub.network === n ? 'is-on' : ''}" data-subnet="${n}"><i style="background:${bg};color:${fg}">${n.slice(0, 2).toUpperCase()}</i>${n}</button>`).join('')}</div>
          <div class="field"><label for="subMomo">Mobile Money number</label><input id="subMomo" inputmode="tel" value="${esc(sub.momo)}" placeholder="024 000 0000" /></div>`
        : `
          <div class="field"><label for="subCardNo">Card number</label><input id="subCardNo" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242" maxlength="19" /></div>
          <div class="field-row">
            <div class="field"><label for="subCardExp">Expiry</label><input id="subCardExp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM / YY" maxlength="7" /></div>
            <div class="field"><label for="subCardCvc">CVC</label><input id="subCardCvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4" /></div>
          </div>`}
        </div>
        <button class="btn btn--primary btn--lg btn--block" data-action="sub-confirm">${ICON.lock} ${q.pay ? `Pay ${money(q.pay)}` : 'Confirm · covered by your credit'}</button>
        <div class="secure">${ICON.shield} Secured by our payment partner. Demo only: no money is charged.</div>
        <button class="btn btn--ghost btn--block" style="margin-top:10px" data-action="sub-back-details">Back to details</button>
      </div>`;
      return;
    }
    if (sub.step === 'processing') {
      body.innerHTML = sub.pay === 'momo'
        ? `<div class="co-step processing"><div class="phone"><span>Approve ${money(q.pay)} to Maison Sucré?</span></div><h3 style="padding:0">Check your phone</h3><p>We’ve sent a payment prompt to <b>${esc(sub.momo)}</b>. Enter your ${esc(sub.network)} MoMo PIN to approve.</p><div class="spinner"></div></div>`
        : `<div class="co-step processing"><div class="spinner"></div><h3 style="padding:0">Processing payment…</h3><p>Please don’t close this window.</p></div>`;
      return;
    }
    if (sub.step === 'done') {
      const s = sub.result;
      body.innerHTML = `<div class="co-step done">
        <div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
        <h3 id="subTitle">You’re subscribed, ${esc(s.customer.name.split(' ')[0])}!</h3>
        <p class="modal__sub" style="margin:0">Your ${esc(s.planName)} plan for ${MS.monthLabel(s.month)} is paid and confirmed.</p>
        <div class="order-no">${s.number}</div>
        <p style="font-size:.92rem;margin-bottom:4px">${deliveriesTxt(s.deliveries)} · first one on <b>${fmtDate(s.dates[0], { longMonth: true })}</b></p>
        <div class="sub-dates">${s.dates.map((d) => `<span>${fmtDate(d, { short: true })}</span>`).join('')}</div>
        <p class="fine">You can skip a day, change your address or pay for next month any time from <b>My plan</b>.</p>
        <button class="btn btn--primary btn--lg btn--block" data-action="account">Go to My plan</button>
        <button class="btn btn--ghost btn--block" style="margin-top:8px" data-close>Done</button>
      </div>`;
    }
  }
  function subReadDetails() {
    const f = $('#subForm'); if (!f) return;
    ['name', 'phone', 'zone', 'address', 'landmark'].forEach((k) => { co.details[k] = f.elements[k].value.trim(); });
  }
  function subToPay() {
    subReadDetails();
    const f = $('#subForm'); clearErrs(f);
    let bad = false;
    if (co.details.name.length < 2) { fieldErr(f.elements.name, 'Please enter your name'); bad = true; }
    if (!validPhone(co.details.phone)) { fieldErr(f.elements.phone, 'Enter a valid phone number'); bad = true; }
    if (!co.details.zone) { fieldErr(f.elements.zone, 'Choose your delivery area'); bad = true; }
    if (co.details.address.length < 4) { fieldErr(f.elements.address, 'Add your delivery address'); bad = true; }
    if (bad) return;
    try { localStorage.setItem('maisonSucre.proto.details', JSON.stringify(co.details)); } catch {}
    sub.step = 'pay'; renderSub(); $('#subModal .modal__card').scrollTop = 0;
  }
  function subPay() {
    const body = $('#subBody'); clearErrs(body);
    if (subQuote().pay === 0) { /* fully covered by credit: nothing to charge */ }
    else if (sub.pay === 'momo') {
      sub.momo = $('#subMomo').value.trim();
      if (!validPhone(sub.momo)) return fieldErr($('#subMomo'), 'Enter your Mobile Money number');
    } else {
      const no = $('#subCardNo').value.replace(/\s/g, ''), exp = $('#subCardExp').value, cvc = $('#subCardCvc').value;
      let bad = false;
      if (no.length < 12) { fieldErr($('#subCardNo'), 'Enter a valid card number'); bad = true; }
      if (!/^\d{2}\s?\/\s?\d{2}$/.test(exp)) { fieldErr($('#subCardExp'), 'MM / YY'); bad = true; }
      if (cvc.length < 3) { fieldErr($('#subCardCvc'), '3–4 digits'); bad = true; }
      if (bad) return;
    }
    if (!subQuote().opt) { toast('Sorry, this month can no longer be booked. Please choose again.', { warn: true }); sub.step = 'month'; return renderSub(); }
    sub.step = 'processing'; renderSub();
    setTimeout(() => {
      const s = MS.placeSubscription({
        planId: sub.planId, month: sub.month, note: sub.note, zoneId: co.details.zone,
        customer: { name: co.details.name, phone: co.details.phone, address: co.details.address + (co.details.landmark ? ` (${co.details.landmark})` : '') },
        paymentMethod: sub.pay === 'momo' ? `${sub.network} MoMo` : 'Card',
      });
      if (!s) { toast('Sorry, something changed. Please try again.', { warn: true }); sub.step = 'month'; return renderSub(); }
      account.name = s.customer.name; saveAccount();
      sub.result = s; sub.step = 'done'; renderSub(); renderPlans(); confetti();
    }, sub.pay === 'momo' ? 3600 : 2200);
  }

  /* ---------------- Customer account: log in with phone + one-time code, then "My plan" ---------------- */
  const ACCOUNT_KEY = 'maisonSucre.proto.customer';
  const DEMO_CODE = '123456';
  let account = null;
  try { account = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null'); } catch {}
  const saveAccount = () => { try { account ? localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account)) : localStorage.removeItem(ACCOUNT_KEY); } catch {} renderAccountBtn(); };
  let acct = { step: 'phone', phone: '', pending: null, editAddr: null };
  function renderAccountBtn() {
    $('#acctBtnText').textContent = account ? 'My plan' : 'Log in';
    $('#acctBtn').setAttribute('aria-label', account ? 'My plan' : 'Log in');
  }
  function openAccount(pending) {
    acct = { step: account ? 'home' : 'phone', phone: '', pending: pending || null, editAddr: null };
    renderAccount(); showLayer($('#acctModal'));
  }
  function renderAccount() {
    const body = $('#acctBody');
    if (acct.step === 'phone') {
      body.innerHTML = `<div class="co-step">
        <p class="eyebrow">My account</p>
        <h3 id="acctTitle">Log in with your phone</h3>
        <p class="modal__sub">${acct.pending ? 'Log in first so you can manage your plan later. ' : ''}We’ll text you a one-time code. No password needed.</p>
        <form class="co-form" id="acctPhoneForm" novalidate>
          <div class="field"><label for="acctPhone">Phone number</label><input id="acctPhone" inputmode="tel" autocomplete="tel" value="${esc(acct.phone || co.details.phone || '')}" placeholder="024 000 0000" /></div>
          <button class="btn btn--primary btn--lg btn--block" type="submit">Send code</button>
        </form>
        <p class="fine" style="margin-top:14px">Preview: use <b>020 000 0001</b> to see a sample plan with a skipped day and credit.</p>
      </div>`;
      return;
    }
    if (acct.step === 'code') {
      body.innerHTML = `<div class="co-step">
        <p class="eyebrow">My account</p>
        <h3 id="acctTitle">Enter your code</h3>
        <p class="modal__sub">We sent a 6-digit code to <b>${esc(acct.phone)}</b>.</p>
        <form class="co-form" id="acctCodeForm" novalidate>
          <div class="field"><label for="acctCode">One-time code</label><input id="acctCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="••••••" class="otp" /></div>
          <button class="btn btn--primary btn--lg btn--block" type="submit">Log in</button>
        </form>
        <p class="fine" style="margin-top:14px">Preview: the code is always <b>${DEMO_CODE}</b>. <button class="link" data-action="acct-change-phone">Use a different number</button></p>
      </div>`;
      return;
    }
    // home: My plan
    const subs = MS.subsOfPhone(account.phone).slice().sort((a, b) => (a.status === 'Cancelled') - (b.status === 'Cancelled') || b.month.localeCompare(a.month));
    const credit = MS.creditFor(account.phone);
    const today = MS.ymd(MS.now());
    const plan = activePlans()[0];
    const renewOpts = plan ? availableMonths(plan) : [];
    const first = (account.name || '').split(' ')[0];
    body.innerHTML = `<div class="co-step">
      <p class="eyebrow">My plan</p>
      <h3 id="acctTitle">${first ? `Hi, ${esc(first)}` : 'My plan'}</h3>
      <p class="modal__sub">Signed in as ${esc(account.phone)} · <button class="link" data-action="acct-logout">Log out</button></p>
      ${credit > 0 ? `<div class="credit">${ICON.star}<span>You have <b>${money(credit)}</b> credit from skipped deliveries. It comes off your next month automatically.</span></div>` : ''}
      ${subs.length ? subs.map((s) => {
        const upcoming = s.dates.filter((d) => d >= today), past = s.dates.filter((d) => d < today);
        const delivered = s.dates.filter((d) => MS.deliveryStatus(s, d) === 'Delivered').length;
        const live = s.status === 'Active' && upcoming.length;
        return `<div class="my-sub ${live ? '' : 'is-done'}">
          <div class="my-sub__head"><div><strong>${esc(s.planName)}</strong><small>${MS.monthLabel(s.month)} · ${s.number}</small></div>
            <span class="tagx tagx--${s.status === 'Cancelled' ? 'muted' : live ? 'ok' : 'muted'}">${s.status === 'Cancelled' ? 'Cancelled' : live ? 'Active' : 'Finished'}</span></div>
          ${live ? `
            <p class="my-sub__meta">${delivered} delivered · ${MS.skippedCount(s)} skipped · ${upcoming.filter((d) => MS.deliveryStatus(s, d) !== 'Skipped').length} to come</p>
            <div class="my-days">${upcoming.map((d) => {
              const st = MS.deliveryStatus(s, d), can = MS.canSkip(s, d);
              return `<div class="my-day ${st === 'Skipped' ? 'is-skipped' : ''}"><span>${fmtDate(d, { short: true })}</span><em class="st st--${st.split(' ')[0].toLowerCase()}">${st === 'New' ? 'Scheduled' : st}</em>${can ? `<button class="link" data-skip="${s.id}|${d}|${st === 'Skipped' ? 0 : 1}">${st === 'Skipped' ? 'Undo' : 'Skip'}</button>` : '<i></i>'}</div>`;
            }).join('')}</div>
            <p class="fine" style="text-align:left;margin:8px 0 12px">Skip any day until ${fmtHour(MS.state.settings.closeHour)} the evening before. Each skipped day becomes credit on your next month.</p>
            <div class="my-sub__addr">${acct.editAddr === s.id ? `
              <form id="addrForm" data-sub="${s.id}" class="co-form" novalidate><div class="field"><label for="addrIn">Delivery address</label><input id="addrIn" value="${esc(s.customer.address)}" /></div>
              <div style="display:flex;gap:8px"><button class="btn btn--primary btn--sm" type="submit">Save address</button><button class="btn btn--ghost btn--sm" type="button" data-action="acct-addr-cancel">Cancel</button></div></form>`
              : `<span><b>Delivering to</b> ${esc(s.customer.address)} · ${esc(s.customer.zone)}</span><button class="link" data-editaddr="${s.id}">Change</button>`}</div>
            <button class="link link--danger" data-mycancel="${s.id}">Cancel this plan</button>`
          : `<p class="my-sub__meta">${past.length ? `${delivered} deliveries made` : 'No deliveries'}${MS.skippedCount(s) ? ` · ${MS.skippedCount(s)} skipped` : ''}</p>`}
        </div>`;
      }).join('') : `<div class="empty" style="padding:24px 0"><h4>No plan yet</h4><p>Subscribe once and get breakfast delivered all month.</p></div>`}
      ${renewOpts.length ? (() => { const o = defaultMonth(renewOpts); return `<button class="btn btn--primary btn--lg btn--block" style="margin-top:16px" data-renew="${plan.id}|${o.month}">${subs.some((s) => s.status === 'Active') ? `Pay for ${o.label}` : `Subscribe for ${o.label}`}${credit ? ` · ${money(credit)} credit applied` : ''}</button>`; })() : ''}
    </div>`;
  }
  function acctSendCode(f) {
    clearErrs(f);
    const v = $('#acctPhone').value.trim();
    if (!validPhone(v)) return fieldErr($('#acctPhone'), 'Enter a valid phone number');
    acct.phone = v; acct.step = 'code'; renderAccount();
    toast(`Code sent to ${esc(v)}. (Preview code: ${DEMO_CODE})`);
    setTimeout(() => $('#acctCode')?.focus(), 50);
  }
  function acctVerify(f) {
    clearErrs(f);
    if ($('#acctCode').value.trim() !== DEMO_CODE) return fieldErr($('#acctCode'), 'That code isn’t right. Try again.');
    const known = MS.subsOfPhone(acct.phone)[0];
    account = { phone: acct.phone, name: known ? known.customer.name : co.details.name || '' };
    saveAccount(); renderPlans();
    toast('You’re logged in ✓');
    const p = acct.pending; acct.pending = null;
    if (p) return openSub(p.planId, p.month);
    acct.step = 'home'; renderAccount();
  }

  /* ---------------- Reviews ---------------- */
  const REVIEWS_SHOWN = 6;
  let showAllReviews = false;
  let rvRating = 0;
  const starsHTML = (n) => `<span class="stars" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= Math.round(n) ? 'on' : ''}">★</i>`).join('')}</span>`;
  function ago(iso) {
    const d = new Date(iso), m = Math.round((MS.now() - d) / 6e4);
    if (m < 2) return 'just now';
    if (m < 60) return `${m} minutes ago`;
    const h = Math.round(m / 60); if (h < 24) return `${h} hour${h > 1 ? 's' : ''} ago`;
    const days = Math.round(h / 24); if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
    return `${MS.MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }
  const initials = (name) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  function renderReviews() {
    const list = MS.state.reviews.filter((r) => r.status === 'approved').sort((a, b) => b.at.localeCompare(a.at));
    const n = list.length;
    const avg = n ? list.reduce((s, r) => s + r.rating, 0) / n : 0;
    const writeBtn = '<button class="btn btn--primary" data-action="write-review">Write a review</button>';
    $('#reviewsSummary').innerHTML = n
      ? `<div class="rv-sum"><strong>${avg.toFixed(1)}</strong><div>${starsHTML(avg)}<small>from ${n} review${n > 1 ? 's' : ''}</small></div></div>${writeBtn}`
      : writeBtn;
    const shown = showAllReviews ? list : list.slice(0, REVIEWS_SHOWN);
    $('#reviewsGrid').innerHTML = n
      ? shown.map((r) => `<article class="rv-card">
          <div class="rv-card__top">${starsHTML(r.rating)}<small>${ago(r.at)}</small></div>
          <p class="rv-card__text">“${esc(r.text)}”</p>
          <div class="rv-card__who"><span class="rv-card__av" aria-hidden="true">${esc(initials(r.name))}</span><div><strong>${esc(r.name)}</strong>${r.verified ? '<small class="rv-verified">✓ Verified order</small>' : ''}</div></div>
        </article>`).join('')
      : '<div class="empty reviews__empty"><h4>No reviews yet</h4><p>Ordered from us? Be the first to tell everyone what you thought.</p></div>';
    $('#reviewsMore').innerHTML = n > REVIEWS_SHOWN
      ? `<button class="btn btn--ghost" data-action="more-reviews">${showAllReviews ? 'Show fewer reviews' : `Show all ${n} reviews`}</button>` : '';
  }
  function openReview() {
    rvRating = 0;
    const needsApproval = MS.state.settings.reviewsNeedApproval;
    $('#rvBody').innerHTML = `
      <p class="eyebrow">Write a review</p>
      <h3 id="rvTitle">How was your order?</h3>
      <p class="modal__sub">Your review helps other customers choose, and helps us get even better.</p>
      <form class="rv-form" id="reviewForm" novalidate>
        <div class="field"><label id="rvStarsLbl">Your rating</label>
          <div class="stars-in" id="rvStars" role="radiogroup" aria-labelledby="rvStarsLbl">${[1, 2, 3, 4, 5].map((i) => `<button type="button" role="radio" aria-checked="false" aria-label="${i} star${i > 1 ? 's' : ''}" data-star="${i}">★</button>`).join('')}</div>
        </div>
        <div class="field"><label for="rvName">Your name</label><input id="rvName" name="name" autocomplete="name" maxlength="60" placeholder="e.g. Ama Mensah" /></div>
        <div class="field"><label for="rvText">Your review</label><textarea id="rvText" name="text" maxlength="500" placeholder="What did you order? How was it?"></textarea></div>
        <div class="field"><label for="rvOrder">Order number <span style="font-weight:500;color:var(--ink-soft)">(optional)</span></label><input id="rvOrder" name="order" placeholder="e.g. MS-1048" /><small class="rv-hint">Add it to show a “Verified order” badge on your review.</small></div>
        <button class="btn btn--primary btn--lg btn--block" type="submit">Post review</button>
        ${needsApproval ? '<p class="fine">Reviews appear on the website once Maison Sucré has approved them.</p>' : ''}
      </form>`;
    showLayer($('#reviewModal'));
  }
  function setRating(n) {
    rvRating = n;
    $$('#rvStars button').forEach((b) => { const on = Number(b.dataset.star) <= n; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', String(Number(b.dataset.star) === n)); });
    const w = $('#rvStars').closest('.has-error'); if (w) { w.classList.remove('has-error'); $('.field__err', w)?.remove(); }
  }
  function submitReview(f) {
    clearErrs(f);
    const name = f.elements.name.value.trim(), text = f.elements.text.value.trim(), orderNumber = f.elements.order.value.trim();
    let bad = false;
    if (!rvRating) { fieldErr($('#rvStars'), 'Choose a star rating'); bad = true; }
    if (name.length < 2) { fieldErr(f.elements.name, 'Please tell us your name'); bad = true; }
    if (text.length < 10) { fieldErr(f.elements.text, 'Tell us a little more (at least 10 characters)'); bad = true; }
    if (bad) return;
    const r = MS.addReview({ name, rating: rvRating, text, orderNumber });
    $('#rvBody').innerHTML = `<div class="co-step done">
        <div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-15"/></svg></div>
        <h3 id="rvTitle">Thank you, ${esc(name.split(' ')[0])}!</h3>
        <p class="modal__sub" style="margin:0">${r.status === 'pending' ? 'Your review has been sent. It will appear on the website once it’s approved.' : 'Your review is now live on the website.'}</p>
        <button class="btn btn--primary btn--block" data-close>Done</button>
      </div>`;
    renderReviews();
  }

  /* ---------------- Contact ---------------- */
  function renderContact() {
    const c = MS.state.settings.contact;
    const rows = [
      ['Phone', c.phone, '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>', c.phone ? `tel:${c.phone}` : ''],
      ['WhatsApp', c.whatsapp, '<svg viewBox="0 0 24 24"><path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3L3 21z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2L9 9.5z"/></svg>', c.whatsapp ? `https://wa.me/${c.whatsapp.replace(/\D/g, '')}` : ''],
      ['Instagram', c.instagram, '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>', c.instagram ? `https://instagram.com/${c.instagram.replace('@', '')}` : ''],
      ['TikTok', c.tiktok, '<svg viewBox="0 0 24 24"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.4 4.6 5 5"/></svg>', c.tiktok ? `https://tiktok.com/@${c.tiktok.replace('@', '')}` : ''],
    ];
    $('#contactGrid').innerHTML = rows.map(([label, val, ico, href]) => `
      <${href ? `a href="${esc(href)}" target="_blank" rel="noopener"` : 'div'} class="contact__item reveal is-in">
        <div class="contact__ico">${ico}</div>
        <div><h4>${label}</h4><p>${val ? esc(val) : '<span class="soon">Coming soon</span>'}</p></div>
      </${href ? 'a' : 'div'}>`).join('');
  }

  /* ---------------- Prototype controls ---------------- */
  function renderProto() {
    const sim = MS.getSim();
    $('#protoPresets').innerHTML = Object.entries(MS.SIM_PRESETS).map(([k, p]) => `<button data-preset="${k}" class="${sim.mode === k ? 'is-on' : ''}">${p.label}</button>`).join('');
  }
  function renderProtoClock() {
    const n = MS.now();
    $('#protoClock').textContent = `${MS.getSim().mode === 'live' ? 'Ghana time' : 'Simulated Ghana time'}: ${fmtDate(n, { short: true })}, ${fmtTime(n)}:${String(n.getUTCSeconds()).padStart(2, '0')}`;
  }

  /* ---------------- Toasts & confetti ---------------- */
  function toast(html, { warn } = {}) {
    const t = document.createElement('div');
    t.className = 'toast' + (warn ? ' toast--warn' : '');
    t.innerHTML = html;
    $('#toasts').appendChild(t);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    setTimeout(() => { t.classList.add('is-out'); setTimeout(() => t.remove(), 300); }, warn ? 4200 : 2400);
  }
  function confetti() {
    const cv = $('#confetti'), ctx = cv.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
    const colors = ['#6B1426', '#8E2238', '#C04A5E', '#F2DAD4', '#F2DDBE', '#E9B872'];
    const ps = Array.from({ length: 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .35,
      vx: (Math.random() - .5) * 14, vy: -Math.random() * 14 - 4, s: Math.random() * 7 + 4,
      r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3, c: colors[(Math.random() * colors.length) | 0], round: Math.random() > .6,
    }));
    let f = 0;
    (function tick() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ps.forEach((p) => {
        p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, 7); ctx.fill(); } else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      });
      if (++f < 200) requestAnimationFrame(tick); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })();
  }

  /* ---------------- Render all ---------------- */
  function renderAll() {
    validateCartDate();
    renderCopy(); renderAccountBtn(); renderZoneOffers(); renderStatus(); renderContext(); renderChips(); renderMenu(); renderCartUI(); renderRolls(); renderPlans(); renderReviews(); renderContact(); renderProto(); renderProtoClock();
  }

  /* ---------------- Events ---------------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button, a, [data-close]');
    if (!t) { if (e.target.id === 'scrim') hideLayer(); return; }
    const d = t.dataset;
    if (t.hasAttribute('data-close')) return hideLayer();
    if (d.add) return add(d.add, t);
    if (d.inc) { const q = (cart.lines[d.inc] || 0) + 1; return setQty(d.inc, q); }
    if (d.dec) return setQty(d.dec, (cart.lines[d.dec] || 0) - 1);
    if (d.rm) return setQty(d.rm, 0);
    if (d.cat) {
      activeCat = d.cat; renderChips(); renderMenu();
      const top = $('#menuGrid').getBoundingClientRect().top + scrollY - 200;
      if (scrollY > top) scrollTo({ top, behavior: 'smooth' });
      return;
    }
    if (d.cal) { calMonth = new Date(Date.UTC(calMonth.getUTCFullYear(), calMonth.getUTCMonth() + Number(d.cal), 1)); return renderCal(); }
    if (d.day) {
      if (t.hasAttribute('data-ok')) { calPick = d.day; renderCal(); }
      else renderCalInfo(d.day);
      return;
    }
    if (d.star) return setRating(Number(d.star));
    if (d.plan) return openSub(d.plan);
    if (d.skip) {
      const [id, date, on] = d.skip.split('|');
      const s = MS.state.subscriptions.find((x) => x.id === id);
      if (!s || !MS.canSkip(s, date)) return toast('This delivery can no longer be changed.', { warn: true });
      MS.setSkipped(id, date, on === '1'); renderAccount(); renderPlans();
      return toast(on === '1' ? `Skipped ${fmtDate(date, { short: true })}. ${money(s.perDelivery + s.deliveryFee)} credit added to your next month.` : `${fmtDate(date, { short: true })} is back on`);
    }
    if (d.editaddr) { acct.editAddr = d.editaddr; renderAccount(); return $('#addrIn')?.focus(); }
    if (d.mycancel) {
      if (!confirm('Cancel this plan? Your remaining deliveries will stop and Maison Sucré will refund what you haven’t received.')) return;
      MS.cancelSubscription(d.mycancel); renderAccount(); renderPlans();
      return toast('Your plan has been cancelled');
    }
    if (d.renew) { const [pid, m] = d.renew.split('|'); return openSub(pid, m); }
    if (d.subpay) { sub.momo = $('#subMomo')?.value || sub.momo; sub.pay = d.subpay; return renderSub(); }
    if (d.subnet) { sub.momo = $('#subMomo')?.value || sub.momo; sub.network = d.subnet; return renderSub(); }
    if (d.pay) { co.pay = d.pay; return renderCheckout(); }
    if (d.net) { co.momo = $('#momo')?.value || co.momo; co.network = d.net; return renderCheckout(); }
    if (d.preset) {
      MS.applyPreset(d.preset);
      cart.date = null; saveCart();
      renderAll();
      toast(d.preset === 'live' ? 'Back to real Ghana time' : `Preview time: ${MS.SIM_PRESETS[d.preset].label}`);
      return;
    }
    switch (d.action) {
      case 'pick-date': return openDateModal();
      case 'write-review': return openReview();
      case 'account': e.preventDefault(); return openAccount();
      case 'acct-change-phone': acct.step = 'phone'; return renderAccount();
      case 'acct-addr-cancel': acct.editAddr = null; return renderAccount();
      case 'acct-logout':
        account = null; saveAccount(); renderPlans(); acct.step = 'phone'; renderAccount();
        return toast('You’re logged out');
      case 'sub-details': sub.step = 'details'; return renderSub();
      case 'sub-back-month': subReadDetails(); sub.step = 'month'; return renderSub();
      case 'sub-pay': return subToPay();
      case 'sub-back-details': sub.step = 'details'; return renderSub();
      case 'sub-confirm': return subPay();
      case 'more-reviews':
        showAllReviews = !showAllReviews; renderReviews();
        if (!showAllReviews) $('#reviews').scrollIntoView({ behavior: 'smooth' });
        return;
      case 'checkout': hideLayer(); return setTimeout(openCheckout, 200);
      case 'browse': hideLayer(); return document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
      case 'to-pay': return toPay();
      case 'back-details': co.step = 'details'; return renderCheckout();
      case 'pay': return pay();
      case 'finish': hideLayer(); return scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
  document.addEventListener('mouseover', (e) => {
    const b = e.target.closest('.cal__day:not([data-ok])');
    if (b && b.dataset.day && !b.disabled) renderCalInfo(b.dataset.day);
  });
  $('#cal').addEventListener('mouseleave', () => renderCalInfo());
  $('#dateConfirm').addEventListener('click', confirmDate);
  $('#scrim').addEventListener('click', () => hideLayer());
  $('#cartBtn').addEventListener('click', openCart);
  $('#acctBtn').addEventListener('click', () => openAccount());
  $('#mbar').addEventListener('click', openCart);
  $('#navDate').addEventListener('click', openDateModal);
  $('#drawerDate').addEventListener('click', () => { hideLayer(); setTimeout(openDateModal, 200); });
  $('#heroOrder').addEventListener('click', () => {
    if (!openDate()) { document.getElementById('menu').scrollIntoView({ behavior: 'smooth' }); return toast('Ordering is closed right now. Browse the menu and come back when it opens!', { warn: true }); }
    openDateModal();
  });
  $('#rollsCta').addEventListener('click', () => {
    activeCat = weeklyCats()[0]?.id || 'all'; renderChips(); renderMenu();
    document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
  });
  document.addEventListener('input', (e) => {
    if (e.target.id === 'note') { cart.note = e.target.value; saveCart(); }
    if (e.target.id === 'subNote') sub.note = e.target.value;
    if (e.target.id === 'dZone') { readDetails(); $('#detailsSummary').innerHTML = summaryHTML(false); }
    if (e.target.closest('.has-error')) { const w = e.target.closest('.has-error'); w.classList.remove('has-error'); $('.field__err', w)?.remove(); }
    if (e.target.id === 'cardNo' || e.target.id === 'subCardNo') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
    if (e.target.id === 'cardExp' || e.target.id === 'subCardExp') { let v = e.target.value.replace(/\D/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + ' / ' + v.slice(2); e.target.value = v; }
    if (e.target.id === 'cardCvc' || e.target.id === 'subCardCvc') e.target.value = e.target.value.replace(/\D/g, '');
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'dZone') { readDetails(); $('#detailsSummary').innerHTML = summaryHTML(false); }
    if (e.target.id === 'sZone') { subReadDetails(); $('#subSummary').innerHTML = subSummaryHTML(subQuote()); }
    if (e.target.name === 'subMonth') { sub.month = e.target.value; renderSub(); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { if (openLayer && !(openLayer.id === 'checkout' && co.step === 'processing') && !(openLayer.id === 'subModal' && sub.step === 'processing')) hideLayer(); $('#proto').classList.remove('is-open'); }
  });

  // Review form
  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.id === 'reviewForm') { e.preventDefault(); return submitReview(f); }
    if (f.id === 'acctPhoneForm') { e.preventDefault(); return acctSendCode(f); }
    if (f.id === 'acctCodeForm') { e.preventDefault(); return acctVerify(f); }
    if (f.id === 'addrForm') {
      e.preventDefault();
      const v = $('#addrIn').value.trim();
      if (v.length < 4) return fieldErr($('#addrIn'), 'Add your delivery address');
      MS.updateSubAddress(f.dataset.sub, v); acct.editAddr = null; renderAccount();
      return toast('Delivery address updated ✓');
    }
  });

  // Launch sign-up
  $('#launchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target; clearErrs(f);
    const name = f.elements.name.value.trim(), contact = f.elements.contact.value.trim();
    let bad = false;
    if (name.length < 2) { fieldErr(f.elements.name, 'Please tell us your name'); bad = true; }
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
    if (!isEmail && !validPhone(contact)) { fieldErr(f.elements.contact, 'Enter a phone number or email'); bad = true; }
    if (bad) return;
    MS.addSignup(name, contact);
    $('#launchDoneText').textContent = `Thanks, ${name.split(' ')[0]}! We’ll ${isEmail ? 'email' : 'text'} you before launch day.`;
    $('#launchDone').hidden = false;
    confetti();
  });

  // Mobile nav
  $('#burger').addEventListener('click', () => { $('#burger').classList.toggle('is-open'); $('#mnav').classList.toggle('is-open'); });
  $$('#mnav a').forEach((a) => a.addEventListener('click', () => { $('#burger').classList.remove('is-open'); $('#mnav').classList.remove('is-open'); }));

  // Prototype panel
  $('#protoToggle').addEventListener('click', () => $('#proto').classList.toggle('is-open'));
  document.addEventListener('click', (e) => { if (!e.target.closest('#proto')) $('#proto').classList.remove('is-open'); });

  // Nav shadow on scroll
  const onScroll = () => $('#nav').classList.toggle('is-scrolled', scrollY > 20);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Reveal on scroll
  const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }), { threshold: .14, rootMargin: '0px 0px -40px 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  // Subtle hero parallax
  const art = $('.hero__art');
  if (art && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    addEventListener('mousemove', (e) => {
      const x = (e.clientX / innerWidth - .5), y = (e.clientY / innerHeight - .5);
      $$('.hero__frame--a, .hero__tag--2', art).forEach((el) => (el.style.translate = `${x * -18}px ${y * -14}px`));
      $$('.hero__frame--b, .hero__tag--1', art).forEach((el) => (el.style.translate = `${x * 16}px ${y * 12}px`));
    }, { passive: true });
  }

  // Store changes from admin (another tab) / simulated clock
  addEventListener('store:change', (e) => { if (e.detail && e.detail.external) renderAll(); });
  addEventListener('sim:change', renderAll);

  // Live tick
  let lastOpen = openDate();
  setInterval(() => {
    renderStatus(); renderRolls(); renderProtoClock();
    if (openLayer && openLayer.id === 'dateModal') renderCalInfo();
    const od = openDate();
    if (od !== lastOpen) { lastOpen = od; renderAll(); if (!od) toast(`Ordering has closed for today. See you at ${fmtHourShort(MS.state.settings.openHour)}!`, { warn: true }); else toast(`Ordering is now open for ${fmtDate(od)}!`); }
  }, 1000);

  // Boot
  renderAll();
  addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('is-loaded'), 600));
  setTimeout(() => document.documentElement.classList.add('is-loaded'), 1600);
  requestAnimationFrame(() => $$('.hero .reveal').forEach((el, i) => setTimeout(() => el.classList.add('is-in'), 700 + i * 90)));
})();
