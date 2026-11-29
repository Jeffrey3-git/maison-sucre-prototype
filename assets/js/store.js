/* ==========================================================================
   Maison Sucré — prototype data layer
   No backend: everything lives in localStorage so the customer site and the
   admin dashboard share the same "database" in the same browser.
   ========================================================================== */
(function () {
  const KEY = 'maisonSucre.proto.v1';
  const SIM_KEY = 'maisonSucre.proto.sim';

  const IMG = (id, w = 800) =>
    `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

  /* ---------------- Seed data (from the agreed launch menu) --------------- */
  const SEED_CATEGORIES = [
    { id: 'breakfast', name: 'Breakfast', schedule: 'regular' },
    // Weekly categories also carry the website wording for the weekly special (editable in Admin → Categories):
    // short = plural name used in sentences, one = singular, blurb = feature-section description, feature = item whose photo is featured.
    { id: 'cinnamon', name: 'Signature Cinnamon Rolls', schedule: 'weekly',
      short: 'Cinnamon Rolls', one: 'Cinnamon Roll', blurb: 'Hand-rolled, slow-proved and always worth the wait.', feature: 'roll-biscoff' },
    { id: 'juices', name: 'Fresh Juices', schedule: 'regular' },
    { id: 'coffee', name: 'Coffee', schedule: 'regular' },
    { id: 'milkshakes', name: 'Milkshakes', schedule: 'regular' },
  ];

  const SEED_ITEMS = [
    // Breakfast
    { id: 'combo', cat: 'breakfast', name: 'Breakfast Combo', price: 120, img: '1504754524776-8f4f37790ca0',
      desc: 'Eggs your way, toast, sausage, sautéed veg and a fresh juice. The full morning.', tag: 'Best seller' },
    { id: 'chicken-sandwich', cat: 'breakfast', name: 'Chicken Sandwich', price: 75, img: '1528735602780-2552fd46c7af',
      desc: 'Grilled chicken, crisp lettuce, tomato and house sauce on toasted bread.' },
    { id: 'beef-sandwich', cat: 'breakfast', name: 'Beef Sandwich', price: 85, img: '1553909489-cd47e0907980',
      desc: 'Tender seasoned beef, caramelised onions and melted cheese.' },
    { id: 'tuna-sandwich', cat: 'breakfast', name: 'Tuna Sandwich', price: 70, img: '1539252554453-80ab65ce3586',
      desc: 'Creamy tuna, sweetcorn and cucumber with a squeeze of lemon.' },
    { id: 'pancakes', cat: 'breakfast', name: 'Classic Pancakes', price: 65, img: '1567620905732-2d1ec7ab7445',
      desc: 'A fluffy stack with butter, berries and a generous pour of syrup.', tag: 'Fan favourite' },
    { id: 'waffles', cat: 'breakfast', name: 'Classic Waffles', price: 70, img: '1459789034005-ba29c5783491',
      desc: 'Golden, crisp-edged waffles with cream and seasonal fruit.' },
    // Cinnamon rolls
    { id: 'roll-classic', cat: 'cinnamon', name: 'Classic Cream Cheese', price: 45, img: '1645995575875-ea6511c9d127',
      desc: 'Soft, buttery swirl finished with a thick cream cheese frosting.', tag: 'Signature' },
    { id: 'roll-oreo', cat: 'cinnamon', name: 'Oreo', price: 55, img: '1764281469526-e1c378515e6f',
      desc: 'Our classic roll loaded with crushed Oreo and cookies-and-cream glaze.' },
    { id: 'roll-biscoff', cat: 'cinnamon', name: 'Biscoff', price: 60, img: '1509365465985-25d11c17e812',
      desc: 'Warm Biscoff spread, caramelised biscuit crumb and a drizzle of glaze.', tag: 'Must try' },
    { id: 'roll-caramel', cat: 'cinnamon', name: 'Caramel', price: 55, img: '1786052596281-63149bee7ad5',
      desc: 'Slow-cooked salted caramel poured over a freshly baked roll.' },
    // Juices
    { id: 'pineapple', cat: 'juices', name: 'Pineapple Juice', price: 40, img: '1546173159-315724a31696',
      desc: 'Sweet, golden and freshly pressed every morning.' },
    { id: 'orange', cat: 'juices', name: 'Orange Juice', price: 40, img: '1600271886742-f049cd451bba',
      desc: 'Bright, zesty and squeezed fresh. Nothing added.' },
    { id: 'beetroot', cat: 'juices', name: 'Beetroot Juice', price: 45, img: '1595981267035-7b04ca84a82d',
      desc: 'Earthy beetroot with a lift of ginger and apple.' },
    // Coffee
    { id: 'americano', cat: 'coffee', name: 'Americano', price: 35, img: '1514432324607-a09d9b4aefdd',
      desc: 'A smooth double shot topped with hot water.' },
    { id: 'iced-coffee', cat: 'coffee', name: 'Iced Coffee', price: 45, img: '1461023058943-07fcbe16d735',
      desc: 'Chilled coffee and milk over ice. Lightly sweet, very refreshing.' },
    { id: 'dalgona', cat: 'coffee', name: 'Dalgona Coffee', price: 50, img: '1517701604599-bb29b565090c',
      desc: 'Whipped, velvety coffee cloud over cold milk.', tag: 'New' },
    // Milkshakes
    { id: 'vanilla-shake', cat: 'milkshakes', name: 'Vanilla Milkshake', price: 55, img: '1568901839119-631418a3910d',
      desc: 'Thick, creamy vanilla bean shake with whipped cream.' },
    { id: 'choc-shake', cat: 'milkshakes', name: 'Chocolate Milkshake', price: 60, img: '1553787499-6f9133860278',
      desc: 'Rich chocolate blended thick and topped with chocolate drizzle.' },
  ];

  const SEED_SETTINGS = {
    openHour: 6,          // regular window opens (the day before production)
    closeHour: 18,        // regular window closes
    weeklyOrderDay: 5,    // Friday (0 = Sunday) — cinnamon rolls, produced the next day
    paused: false,
    blockedDates: [],     // production dates the kitchen is closed (YYYY-MM-DD)
    zones: [
      { id: 'legon', name: 'Legon / UG Campus', fee: 20 },
      { id: 'east-legon', name: 'East Legon', fee: 25 },
      { id: 'madina', name: 'Madina / Adenta', fee: 30 },
      { id: 'airport', name: 'Airport / Cantonments', fee: 30 },
      { id: 'osu', name: 'Osu / Labone', fee: 35 },
      { id: 'spintex', name: 'Spintex / Tema', fee: 40 },
    ],
    contact: { phone: '', whatsapp: '', instagram: '', tiktok: '' },
    launchLabel: 'January 2027', // shown on the website as "Opening …"
    badgeText: 'Fresh every morning · Made with love', // spinning hero badge, after "Maison Sucré ·"
  };

  /* ---------------- Date helpers (Ghana time = GMT = UTC) ----------------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const fromYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const addDays = (d, n) => new Date(d.getTime() + n * 864e5);
  const startOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmtDate = (d, opts = {}) => {
    if (typeof d === 'string') d = fromYmd(d);
    const day = opts.short ? DAYS[d.getUTCDay()].slice(0, 3) : DAYS[d.getUTCDay()];
    const mon = opts.longMonth ? MONTHS[d.getUTCMonth()] : MONTHS[d.getUTCMonth()].slice(0, 3);
    return `${day} ${d.getUTCDate()} ${mon}`;
  };
  const fmtHour = (h) => `${((h + 11) % 12) + 1}:00${h < 12 ? 'am' : 'pm'}`;
  const fmtHourShort = (h) => `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`;
  const fmtTime = (d) => {
    const h = d.getUTCHours(), m = d.getUTCMinutes();
    return `${((h + 11) % 12) + 1}:${pad(m)}${h < 12 ? 'am' : 'pm'}`;
  };
  const money = (n) => `GH₵ ${Number(n).toLocaleString('en-GH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

  /* ---------------- Simulated clock (prototype controls) ----------------- */
  function getSim() {
    try { return JSON.parse(localStorage.getItem(SIM_KEY)) || { mode: 'live', offset: 0 }; }
    catch { return { mode: 'live', offset: 0 }; }
  }
  function setSim(sim) { try { localStorage.setItem(SIM_KEY, JSON.stringify(sim)); } catch {} }
  function now() { return new Date(Date.now() + (getSim().offset || 0)); }

  function nextWeekdayAt(dow, hour, minute = 0) {
    const real = new Date();
    let d = startOfDay(real);
    for (let i = 0; i < 8; i++) {
      const c = addDays(d, i);
      if (c.getUTCDay() === dow) {
        const t = new Date(c.getTime() + (hour * 60 + minute) * 6e4);
        if (t > real || i > 0) return t;
      }
    }
    return addDays(d, 7);
  }
  const SIM_PRESETS = {
    live: { label: 'Live (real Ghana time)', target: () => null },
    weekday: { label: 'Tuesday 10:15am · ordering open', target: () => nextWeekdayAt(2, 10, 15) },
    friday: { label: 'Friday 11:30am · cinnamon roll day', target: () => nextWeekdayAt(5, 11, 30) },
    closing: { label: 'Wednesday 5:52pm · about to close', target: () => nextWeekdayAt(3, 17, 52) },
    evening: { label: 'Thursday 8:00pm · ordering closed', target: () => nextWeekdayAt(4, 20, 0) },
  };
  function applyPreset(key) {
    const t = SIM_PRESETS[key] && SIM_PRESETS[key].target();
    setSim(t ? { mode: key, offset: t.getTime() - Date.now() } : { mode: 'live', offset: 0 });
    if (state) rebase();
  }

  /* ---------------- Persistence ----------------- */
  let state = null;
  function seedOrders() {
    const today = startOfDay(now());
    const tomorrow = 1, yesterday = -1, twoAgo = -2;
    const it = (id, qty) => { const i = SEED_ITEMS.find((x) => x.id === id); return { id, name: i.name, price: i.price, qty }; };
    const mk = (n, date, name, phone, zone, address, items, note, status, method, minsAgo) => {
      const z = SEED_SETTINGS.zones.find((x) => x.id === zone);
      const subtotal = items.reduce((s, x) => s + x.price * x.qty, 0);
      return {
        id: 'o' + n, number: 'MS-' + n, productionDate: ymd(addDays(today, date)),
        createdAt: new Date(now().getTime() - minsAgo * 6e4).toISOString(),
        items, note, customer: { name, phone, zone: z.name, address },
        subtotal, deliveryFee: z.fee, total: subtotal + z.fee,
        payment: { method, status: 'Paid' }, status,
        seedOffset: date, seedMins: minsAgo,
      };
    };
    return [
      mk(1048, tomorrow, 'Ama Mensah', '020 000 0001', 'east-legon', 'Lagos Ave, House 14', [it('combo', 2), it('orange', 2)], 'Less sugar in the juice please', 'New', 'MTN MoMo', 22),
      mk(1047, tomorrow, 'Kwame Boateng', '020 000 0002', 'legon', 'Commonwealth Hall, Room B12', [it('pancakes', 1), it('iced-coffee', 1)], '', 'New', 'Telecel Cash', 58),
      mk(1046, tomorrow, 'Efua Asante', '020 000 0003', 'airport', 'Airport Residential, 5th St', [it('chicken-sandwich', 2), it('dalgona', 2), it('waffles', 1)], 'No onions on the sandwiches', 'New', 'Card', 95),
      mk(1045, tomorrow, 'Yaw Owusu', '020 000 0004', 'madina', 'Zongo Junction, near Total', [it('beef-sandwich', 1), it('choc-shake', 1)], '', 'New', 'MTN MoMo', 140),
      mk(1044, tomorrow, 'Nana Adjei', '020 000 0005', 'osu', 'Oxford St, Apt 3B', [it('combo', 1), it('pineapple', 1), it('americano', 1)], 'Call when you arrive', 'New', 'AirtelTigo Money', 205),
      mk(1043, yesterday, 'Akosua Darko', '020 000 0006', 'east-legon', 'American House, Blk C', [it('waffles', 2), it('vanilla-shake', 2)], '', 'Preparing', 'MTN MoMo', 1500),
      mk(1042, yesterday, 'Kojo Asamoah', '020 000 0007', 'spintex', 'Coastal Estates, H/No 9', [it('tuna-sandwich', 2), it('beetroot', 1)], '', 'Out for delivery', 'Card', 1580),
      mk(1041, twoAgo, 'Abena Sarpong', '020 000 0008', 'legon', 'Volta Hall', [it('roll-biscoff', 4), it('roll-classic', 2)], 'It’s a birthday treat!', 'Delivered', 'MTN MoMo', 2900),
      mk(1040, twoAgo, 'Selorm Agbeko', '020 000 0009', 'airport', 'Dzorwulu, near the park', [it('pancakes', 2), it('orange', 2)], '', 'Delivered', 'Telecel Cash', 2960),
    ];
  }
  function seedSignups() {
    const t = now().getTime();
    return [
      { seedH: 3, name: 'Adwoa Frimpong', contact: 'adwoa.f@example.com', at: new Date(t - 3 * 36e5).toISOString() },
      { seedH: 9, name: 'Michael Tetteh', contact: '020 000 0010', at: new Date(t - 9 * 36e5).toISOString() },
      { seedH: 26, name: 'Priscilla Ofori', contact: 'priscilla.o@example.com', at: new Date(t - 26 * 36e5).toISOString() },
      { seedH: 30, name: 'Daniel Quaye', contact: '020 000 0011', at: new Date(t - 30 * 36e5).toISOString() },
      { seedH: 50, name: 'Esi Wiredu', contact: '020 000 0012', at: new Date(t - 50 * 36e5).toISOString() },
      { seedH: 74, name: 'Jojo Ampofo', contact: 'jojo.a@example.com', at: new Date(t - 74 * 36e5).toISOString() },
    ];
  }
  function fresh() {
    return {
      categories: JSON.parse(JSON.stringify(SEED_CATEGORIES)),
      items: JSON.parse(JSON.stringify(SEED_ITEMS)),
      settings: JSON.parse(JSON.stringify(SEED_SETTINGS)),
      soldOut: {},     // { 'YYYY-MM-DD': [itemId, ...] }
      orders: seedOrders(),
      signups: seedSignups(),
      nextOrder: 1049,
    };
  }
  /** Sample orders/sign-ups are stored relative to "now", so they always look current (also under the preview clock). */
  function rebase() {
    const t = now(), today = startOfDay(t);
    state.orders.forEach((o) => {
      if (typeof o.seedOffset !== 'number') return;
      o.productionDate = ymd(addDays(today, o.seedOffset));
      o.createdAt = new Date(t.getTime() - o.seedMins * 6e4).toISOString();
    });
    state.signups.forEach((s) => { if (typeof s.seedH === 'number') s.at = new Date(t.getTime() - s.seedH * 36e5).toISOString(); });
  }
  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
    if (!state || !state.items) { state = fresh(); save(); }
    // Fill in settings added after this browser first saved its data
    state.settings = { ...JSON.parse(JSON.stringify(SEED_SETTINGS)), ...state.settings };
    state.categories.forEach((c) => {
      const seed = SEED_CATEGORIES.find((x) => x.id === c.id);
      if (seed) Object.keys(seed).forEach((k) => { if (c[k] === undefined) c[k] = seed[k]; });
    });
    rebase();
    return state;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    window.dispatchEvent(new CustomEvent('store:change'));
  }
  function reset() { state = fresh(); save(); }

  // Keep tabs in sync (customer site in one tab, admin in another)
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { load(); window.dispatchEvent(new CustomEvent('store:change', { detail: { external: true } })); }
    if (e.key === SIM_KEY) { load(); window.dispatchEvent(new CustomEvent('sim:change')); }
  });

  /* ---------------- Pre-order schedule rules ----------------- */
  const S = () => state.settings;
  const cat = (id) => state.categories.find((c) => c.id === id);
  const isBlocked = (dateStr) => S().blockedDates.includes(dateStr);

  /** Is the regular ordering window open right now? (for tomorrow's production) */
  function windowOpenNow(t = now()) {
    const h = t.getUTCHours() + t.getUTCMinutes() / 60;
    return h >= S().openHour && h < S().closeHour;
  }
  /** The one production date that can be ordered right now, or null. */
  function openProductionDate(t = now()) {
    if (S().paused || !windowOpenNow(t)) return null;
    const d = ymd(addDays(startOfDay(t), 1));
    return isBlocked(d) ? null : d;
  }
  /** When does ordering next open (and for which production date)? */
  function nextOpening(t = now()) {
    let day = startOfDay(t);
    for (let i = 0; i < 60; i++) {
      const openAt = new Date(addDays(day, i).getTime() + S().openHour * 36e5);
      const prod = ymd(addDays(day, i + 1));
      if (openAt > t && !isBlocked(prod)) return { at: openAt, productionDate: prod };
    }
    return null;
  }
  function closesAt(t = now()) {
    return new Date(startOfDay(t).getTime() + S().closeHour * 36e5);
  }
  /** Can items in this category be produced on this date? */
  function categoryAllowedOn(catId, dateStr) {
    const c = cat(catId);
    if (!c || c.schedule !== 'weekly') return true;
    return fromYmd(dateStr).getUTCDay() === (S().weeklyOrderDay + 1) % 7;
  }
  /** Rough singular for names with no "one item" set: "Rolls" → "Roll", "Pastries" → "Pastry". */
  const singular = (s) => s.replace(/(\w+)$/, (w) => (/ies$/i.test(w) ? w.slice(0, -3) + 'y' : /(ch|sh|x|ss)es$/i.test(w) ? w.slice(0, -2) : /[^s]s$/i.test(w) ? w.slice(0, -1) : w));
  /** The weekly special (first weekly category with items): its wording and photos for the website. */
  function weeklyInfo() {
    const c = state.categories.find((x) => x.schedule === 'weekly' && state.items.some((i) => i.cat === x.id));
    if (!c) return null;
    const items = state.items.filter((i) => i.cat === c.id);
    const many = (c.short || '').trim() || c.name.replace(/^signature\s+/i, '').trim() || c.name;
    const one = (c.one || '').trim() || singular(many);
    const feature = items.find((i) => i.id === c.feature) || items.find((i) => i.tag) || items[0];
    const heroItem = items.find((i) => i !== feature) || feature;
    return { cat: c, items, many, one, blurb: (c.blurb || '').trim(), feature, heroItem };
  }
  const isSoldOut = (itemId, dateStr) => !!(dateStr && (state.soldOut[dateStr] || []).includes(itemId));
  /** Status of a calendar day for the booking calendar. */
  function dayStatus(dateStr, t = now()) {
    const today = ymd(t);
    if (dateStr < today) return { ok: false, reason: 'past' };
    if (dateStr === today) return { ok: false, reason: 'same-day', label: 'Same-day orders aren’t available' };
    if (isBlocked(dateStr)) return { ok: false, reason: 'blocked', label: 'Kitchen closed' };
    if (dateStr === openProductionDate(t)) return { ok: true };
    const opens = new Date(addDays(fromYmd(dateStr), -1).getTime() + S().openHour * 36e5);
    if (S().paused) return { ok: false, reason: 'paused', label: 'Online ordering is paused' };
    return { ok: false, reason: 'future', label: `Ordering opens ${fmtDate(opens, { short: true })}, ${fmtHour(S().openHour)}` };
  }
  /** Next time the weekly (cinnamon) window opens. */
  function nextWeeklyWindow(t = now()) {
    const day = startOfDay(t);
    for (let i = 0; i < 15; i++) {
      const d = addDays(day, i);
      if (d.getUTCDay() !== S().weeklyOrderDay) continue;
      const open = new Date(d.getTime() + S().openHour * 36e5);
      const close = new Date(d.getTime() + S().closeHour * 36e5);
      if (close > t && !isBlocked(ymd(addDays(d, 1)))) return { open, close, isOpen: t >= open && !S().paused, productionDate: ymd(addDays(d, 1)) };
    }
    return null;
  }

  /* ---------------- Mutations ----------------- */
  function placeOrder({ productionDate, items, note, customer, zoneId, paymentMethod }) {
    const zone = S().zones.find((z) => z.id === zoneId);
    const subtotal = items.reduce((s, x) => s + x.price * x.qty, 0);
    const n = state.nextOrder++;
    const order = {
      id: 'o' + n, number: 'MS-' + n, productionDate, createdAt: now().toISOString(),
      items, note, customer: { ...customer, zone: zone ? zone.name : '' },
      subtotal, deliveryFee: zone ? zone.fee : 0, total: subtotal + (zone ? zone.fee : 0),
      payment: { method: paymentMethod, status: 'Paid' }, status: 'New',
    };
    state.orders.unshift(order);
    save();
    return order;
  }
  function addSignup(name, contact) {
    state.signups.unshift({ name, contact, at: now().toISOString() });
    save();
  }

  window.MS = {
    get state() { return state || load(); },
    load, save, reset, IMG,
    imgOf: (it, w = 640) => (it && it.img ? (it.img.startsWith('http') ? it.img : IMG(it.img, w)) : ''),
    // dates
    ymd, fromYmd, addDays, startOfDay, fmtDate, fmtHour, fmtHourShort, fmtTime, money, DAYS, MONTHS,
    // time
    now, getSim, setSim, applyPreset, SIM_PRESETS,
    // rules
    windowOpenNow, openProductionDate, nextOpening, closesAt, categoryAllowedOn, isSoldOut,
    dayStatus, nextWeeklyWindow, isBlocked, cat, weeklyInfo, singular,
    // mutations
    placeOrder, addSignup,
  };
  load();
})();
