/* ==========================================================================
   Maison Sucré — prototype data layer
   No backend: everything lives in localStorage so the customer site and the
   admin dashboard share the same "database" in the same browser.
   ========================================================================== */
(function () {
  const KEY = 'maisonSucre.proto.v2'; // v2: client feedback round 2 (fresh sample data for everyone)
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
    // sale = special offer: { price, label?, from?, until? } (dates are production dates, YYYY-MM-DD, both optional)
    { id: 'pancakes', cat: 'breakfast', name: 'Classic Pancakes', price: 65, img: '1567620905732-2d1ec7ab7445',
      desc: 'A fluffy stack with butter, berries and a generous pour of syrup.', tag: 'Fan favourite', sale: { price: 52, label: 'Launch offer' } },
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
      desc: 'Thick, creamy vanilla bean shake with whipped cream.', sale: { price: 45, label: '' } },
    { id: 'choc-shake', cat: 'milkshakes', name: 'Chocolate Milkshake', price: 60, img: '1553787499-6f9133860278',
      desc: 'Rich chocolate blended thick and topped with chocolate drizzle.' },
  ];

  /* Monthly subscription plans: fixed items delivered on set weekdays (0 = Sunday) for a whole month,
     priced per delivery at the items' regular price minus discountPct (item offers never stack with plans).
     Customers pay manually for one month at a time. */
  const SEED_PLANS = [
    { id: 'plan-combo', name: 'Breakfast Combo Plan', active: true, discountPct: 10, days: [1, 2, 3, 4, 5, 6],
      desc: 'Our best-selling Breakfast Combo at your door every morning, Monday to Saturday.',
      items: [{ id: 'combo', qty: 1 }] },
  ];

  const SEED_SETTINGS = {
    openHour: 6,          // regular window opens (the day before production)
    closeHour: 18,        // regular window closes
    weeklyOrderDay: 5,    // Friday (0 = Sunday) — cinnamon rolls, produced the next day
    paused: false,
    blockedDates: [],     // production dates the kitchen is closed (YYYY-MM-DD)
    closedDays: [0],      // weekdays the kitchen is always closed (0 = Sunday)
    // offerFee = discounted delivery fee for that area (blank/null = no offer, 0 = free delivery)
    zones: [
      { id: 'legon', name: 'Legon / UG Campus', fee: 20, offerFee: 10 },
      { id: 'east-legon', name: 'East Legon', fee: 25 },
      { id: 'madina', name: 'Madina / Adenta', fee: 30 },
      { id: 'airport', name: 'Airport / Cantonments', fee: 30 },
      { id: 'osu', name: 'Osu / Labone', fee: 35 },
      { id: 'spintex', name: 'Spintex / Tema', fee: 40 },
    ],
    contact: { phone: '', whatsapp: '', instagram: '', tiktok: '' },
    launchLabel: 'January 2027', // shown on the website as "Opening …"
    badgeText: 'Fresh every morning · Made with love', // spinning hero badge, after "Maison Sucré ·"
    reviewsNeedApproval: true, // new reviews wait in Admin → Reviews until approved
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
  function seedReviews() {
    const t = now().getTime();
    const r = (seedH, name, rating, text, orderNumber, status = 'approved') =>
      ({ id: 'r' + seedH, seedH, name, rating, text, orderNumber, verified: !!orderNumber, status, at: new Date(t - seedH * 36e5).toISOString() });
    return [
      r(5, 'Kofi Mensah', 4, 'Pancakes were lovely and still warm. The iced coffee could be a little stronger for me, but I’ll definitely order again.', '', 'pending'),
      r(20, 'Abena Sarpong', 5, 'The Biscoff cinnamon rolls are unreal. Soft, gooey and the perfect birthday surprise. Worth the Friday reminder!', 'MS-1041'),
      r(46, 'Selorm Agbeko', 5, 'Ordered pancakes and orange juice for Saturday morning. Arrived right on time and tasted homemade. Lovely packaging too.', 'MS-1040'),
      r(70, 'Akosua Darko', 4, 'Waffles were crisp and the vanilla milkshake was thick and creamy. Would love more fruit options on the menu.', ''),
      r(140, 'Kojo Asamoah', 5, 'The tuna sandwiches were fresh and generous. Pre-ordering the night before is so easy.', ''),
      r(260, 'Ama Owusu', 5, 'Best breakfast combo in Accra, hands down. The fresh juice makes it.', ''),
    ];
  }
  /** Sample subscriptions for the current month (dates, statuses and totals are filled in by rebase()).
      seedSkip = how many upcoming deliveries the customer has skipped (to show credit). */
  function seedSubscriptions() {
    const mk = (n, name, phone, zone, address, note, method, minsAgo, status = 'Active', seedSkip = 0, seedMonth = 0) => {
      const plan = SEED_PLANS[0], z = SEED_SETTINGS.zones.find((x) => x.id === zone);
      return {
        id: 's' + n, number: 'SUB-' + n, planId: plan.id, planName: plan.name, seedMonth, seedMins: minsAgo, seedSkip,
        items: plan.items.map((x) => { const i = SEED_ITEMS.find((y) => y.id === x.id); return { id: x.id, name: i.name, price: i.price, qty: x.qty }; }),
        discountPct: plan.discountPct, days: plan.days.slice(), month: '', dates: [], dstatus: {},
        customer: { name, phone, zone: z.name, address }, zoneId: z.id, zoneFee: z.offerFee != null && z.offerFee < z.fee ? z.offerFee : z.fee, note,
        payment: { method, status: 'Paid' }, creditApplied: 0, status, createdAt: '',
      };
    };
    return [
      // Ama has renewed for next month and skipped a day there (shows credit in "My plan")
      mk(2004, 'Ama Mensah', '020 000 0001', 'east-legon', 'Lagos Ave, House 14', 'Please call when you arrive', 'MTN MoMo', 600, 'Active', 1, 1),
      mk(2003, 'Ama Mensah', '020 000 0001', 'east-legon', 'Lagos Ave, House 14', 'Please call when you arrive', 'MTN MoMo', 9000),
      mk(2002, 'Kwesi Appiah', '020 000 0013', 'legon', 'Akuafo Hall, Room 21', '', 'Card', 12000),
      mk(2001, 'Efua Asante', '020 000 0003', 'airport', 'Airport Residential, 5th St', 'Leave with security if I’m out', 'Telecel Cash', 20000),
      mk(2000, 'Yaw Owusu', '020 000 0004', 'madina', 'Zongo Junction, near Total', '', 'MTN MoMo', 30000, 'Cancelled'),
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
      reviews: seedReviews(),
      plans: JSON.parse(JSON.stringify(SEED_PLANS)),
      subscriptions: seedSubscriptions(),
      nextOrder: 1049,
      nextSub: 2005,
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
    state.reviews.forEach((r) => { if (typeof r.seedH === 'number') r.at = new Date(t.getTime() - r.seedH * 36e5).toISOString(); });
    const todayStr = ymd(today);
    state.subscriptions.forEach((s) => {
      if (typeof s.seedMonth !== 'number') return;
      const [ty, tm] = todayStr.split('-').map(Number), mi = tm - 1 + s.seedMonth;
      s.month = `${ty + Math.floor(mi / 12)}-${pad((mi % 12) + 1)}`;
      s.dates = deliveryDates(s, s.month);
      s.createdAt = new Date(t.getTime() - s.seedMins * 6e4).toISOString();
      // Past deliveries were delivered; today's is out for delivery; skip the next N upcoming ones.
      // Only recomputed when the (preview) date changes, so status updates made in the admin stick.
      if (s.seededFor !== todayStr) {
        s.seededFor = todayStr;
        s.dstatus = {};
        s.dates.forEach((d) => { if (d < todayStr) s.dstatus[d] = 'Delivered'; else if (d === todayStr) s.dstatus[d] = 'Out for delivery'; });
        s.dates.filter((d) => d > todayStr).slice(1, 1 + (s.seedSkip || 0)).forEach((d) => { s.dstatus[d] = 'Skipped'; });
      }
      Object.assign(s, subTotals(s, s.dates.length));
    });
  }
  function load() {
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch { state = null; }
    if (!state || !state.items) { state = fresh(); save(); }
    // Fill in settings added after this browser first saved its data
    state.settings = { ...JSON.parse(JSON.stringify(SEED_SETTINGS)), ...state.settings };
    if (!Array.isArray(state.reviews)) state.reviews = seedReviews();
    if (!Array.isArray(state.plans)) state.plans = JSON.parse(JSON.stringify(SEED_PLANS));
    if (!Array.isArray(state.subscriptions)) { state.subscriptions = seedSubscriptions(); state.nextSub = 2004; }
    const fillFromSeed = (list, seeds) => list.forEach((x) => {
      const seed = seeds.find((y) => y.id === x.id);
      if (seed) Object.keys(seed).forEach((k) => { if (x[k] === undefined) x[k] = JSON.parse(JSON.stringify(seed[k])); });
    });
    fillFromSeed(state.categories, SEED_CATEGORIES);
    fillFromSeed(state.items, SEED_ITEMS);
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
  /** Closed for production: a blocked date, or a weekday the kitchen is always closed (e.g. Sundays). */
  const isBlocked = (dateStr) => S().blockedDates.includes(dateStr) || (S().closedDays || []).includes(fromYmd(dateStr).getUTCDay());

  /* ---------------- Delivery areas ----------------- */
  const zoneHasOffer = (z) => !!z && z.offerFee !== null && z.offerFee !== undefined && z.offerFee !== '' && Number(z.offerFee) >= 0 && Number(z.offerFee) < z.fee;
  /** The delivery fee a customer pays for an area (the offer fee when one is set). */
  const zoneFee = (z) => (!z ? 0 : zoneHasOffer(z) ? Number(z.offerFee) : z.fee);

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
  /* ---------------- Special offers ----------------- */
  /** Is the item's offer price valid for this production date? (no date = the next production day) */
  function onSale(it, dateStr) {
    const s = it && it.sale;
    if (!s || !(Number(s.price) > 0) || Number(s.price) >= it.price) return false;
    const d = dateStr || ymd(addDays(startOfDay(now()), 1));
    if (s.from && d < s.from) return false;
    if (s.until && d > s.until) return false;
    return true;
  }
  const priceOf = (it, dateStr) => (onSale(it, dateStr) ? Number(it.sale.price) : it.price);

  /* ---------------- Monthly subscriptions ----------------- */
  const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first
  /** "Mon–Fri", "Saturdays", "Mon, Wed, Fri", "Every day" */
  function fmtDays(days) {
    const idx = WEEK_ORDER.filter((d) => days.includes(d));
    if (!idx.length) return 'No days set';
    if (idx.length === 7) return 'Every day';
    if (idx.length === 1) return DAYS[idx[0]] + 's';
    const pos = idx.map((d) => WEEK_ORDER.indexOf(d));
    const contiguous = pos.every((p, i) => i === 0 || p === pos[i - 1] + 1);
    return contiguous && idx.length >= 3 ? `${DAYS[idx[0]].slice(0, 3)}–${DAYS[idx[idx.length - 1]].slice(0, 3)}` : idx.map((d) => DAYS[d].slice(0, 3)).join(', ');
  }
  const monthLabel = (month) => { const [y, m] = month.split('-').map(Number); return `${MONTHS[m - 1]} ${y}`; };
  /** A plan's items with current names and regular prices. */
  const planItems = (plan) => plan.items.map((x) => { const it = state.items.find((i) => i.id === x.id); return it ? { id: x.id, name: it.name, price: it.price, qty: x.qty } : null; }).filter(Boolean);
  const itemsBase = (items) => items.reduce((s, x) => s + x.price * x.qty, 0);
  const planPrice = (items, pct) => Math.round(itemsBase(items) * (1 - (pct || 0) / 100));
  /** Delivery dates in a month (YYYY-MM) for a plan or subscription: its weekdays, minus closed dates
      and dates its items can't be made (e.g. weekly items outside their day), from `from` onwards. */
  function deliveryDates(p, month, from) {
    const [y, m] = month.split('-').map(Number);
    const out = [];
    for (let d = new Date(Date.UTC(y, m - 1, 1)); d.getUTCMonth() === m - 1; d = addDays(d, 1)) {
      const k = ymd(d);
      if ((from && k < from) || !p.days.includes(d.getUTCDay()) || isBlocked(k)) continue;
      const allowed = p.items.every((x) => { const it = state.items.find((i) => i.id === x.id); return !it || categoryAllowedOn(it.cat, k); });
      if (allowed) out.push(k);
    }
    return out;
  }
  function subTotals(s, n) {
    const regular = itemsBase(s.items), per = planPrice(s.items, s.discountPct);
    return { regularPerDelivery: regular, perDelivery: per, deliveryFee: s.zoneFee || 0, deliveries: n, total: n * (per + (s.zoneFee || 0)) };
  }
  /** The earliest production date that can still be ordered. */
  const firstOrderableDate = () => openProductionDate() || (nextOpening() || {}).productionDate || null;
  /** Months a plan can be bought for: the rest of this month (if deliveries remain) and next month. */
  function subMonthOptions(plan) {
    const first = firstOrderableDate();
    if (!first || S().paused) return [];
    const p = { days: plan.days, items: plan.items };
    const m0 = first.slice(0, 7);
    const [y, m] = m0.split('-').map(Number);
    const m1 = `${m === 12 ? y + 1 : y}-${pad(m === 12 ? 1 : m + 1)}`;
    return [{ month: m0, dates: deliveryDates(p, m0, first) }, { month: m1, dates: deliveryDates(p, m1) }]
      .filter((o) => o.dates.length).map((o) => ({ ...o, label: monthLabel(o.month) }));
  }
  /* Each plan delivery is tracked on its own: New → Preparing → Out for delivery → Delivered, or Skipped by the customer. */
  const DELIVERY_STATUSES = ['New', 'Preparing', 'Out for delivery', 'Delivered'];
  const deliveryStatus = (s, dateStr) => (s.dstatus && s.dstatus[dateStr]) || 'New';
  /** Active subscriptions with a (not skipped) delivery on this date. */
  const subsFor = (dateStr) => state.subscriptions.filter((s) => s.status === 'Active' && s.dates.includes(dateStr) && deliveryStatus(s, dateStr) !== 'Skipped');
  /** Customers can skip a delivery until the ordering window for that day closes (6pm the day before). */
  const canSkip = (s, dateStr) => {
    const first = firstOrderableDate();
    return s.status === 'Active' && !!first && dateStr >= first && ['New', 'Skipped'].includes(deliveryStatus(s, dateStr));
  };
  const skippedCount = (s) => s.dates.filter((d) => deliveryStatus(s, d) === 'Skipped').length;

  /* ---------------- Customer accounts (phone number + one-time code) ----------------- */
  const normPhone = (p) => String(p || '').replace(/\D/g, '').slice(-9); // "024 000 0000" and "+233 24 000 0000" match
  const subsOfPhone = (phone) => state.subscriptions.filter((s) => normPhone(s.customer.phone) === normPhone(phone));
  /** Credit from skipped deliveries (food + delivery for each), minus credit already used on later months. */
  function creditFor(phone) {
    const subs = subsOfPhone(phone);
    const earned = subs.reduce((t, s) => t + skippedCount(s) * (s.perDelivery + s.deliveryFee), 0);
    const used = subs.reduce((t, s) => t + (s.creditApplied || 0), 0);
    return Math.max(0, earned - used);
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
      subtotal, deliveryFee: zoneFee(zone), regularDeliveryFee: zone ? zone.fee : 0, total: subtotal + zoneFee(zone),
      payment: { method: paymentMethod, status: 'Paid' }, status: 'New',
    };
    state.orders.unshift(order);
    save();
    return order;
  }
  /** New monthly subscription, paid up front. Credit from skipped deliveries is taken off the amount paid. */
  function placeSubscription({ planId, month, customer, zoneId, note, paymentMethod }) {
    const plan = state.plans.find((p) => p.id === planId);
    const opt = plan && subMonthOptions(plan).find((o) => o.month === month);
    if (!opt) return null;
    const zone = S().zones.find((z) => z.id === zoneId);
    const credit = creditFor(customer.phone);
    const n = state.nextSub++;
    const s = {
      id: 's' + n, number: 'SUB-' + n, planId, planName: plan.name, items: planItems(plan), discountPct: plan.discountPct,
      days: plan.days.slice(), month, dates: opt.dates, dstatus: {}, customer: { ...customer, zone: zone ? zone.name : '' }, zoneId,
      zoneFee: zoneFee(zone), note, payment: { method: paymentMethod, status: 'Paid' }, status: 'Active', createdAt: now().toISOString(),
    };
    Object.assign(s, subTotals(s, s.dates.length));
    s.creditApplied = Math.min(credit, s.total);
    s.amountPaid = s.total - s.creditApplied;
    state.subscriptions.unshift(s);
    save();
    return s;
  }
  const findSub = (id) => state.subscriptions.find((s) => s.id === id);
  /** Customer skips (or un-skips) one delivery; the admin can also do it for them. */
  function setSkipped(subId, dateStr, skip) {
    const s = findSub(subId); if (!s || !s.dates.includes(dateStr)) return false;
    s.dstatus = s.dstatus || {};
    if (skip) s.dstatus[dateStr] = 'Skipped'; else delete s.dstatus[dateStr];
    save(); return true;
  }
  function setDeliveryStatus(subId, dateStr, status) {
    const s = findSub(subId); if (!s) return;
    s.dstatus = s.dstatus || {};
    if (status === 'New') delete s.dstatus[dateStr]; else s.dstatus[dateStr] = status;
    save();
  }
  /** Customer updates where their plan is delivered (address and landmark; the area stays the same). */
  function updateSubAddress(subId, address) {
    const s = findSub(subId); if (!s) return;
    s.customer.address = address; save();
  }
  function cancelSubscription(subId) {
    const s = findSub(subId); if (!s) return;
    s.status = 'Cancelled'; s.cancelledAt = now().toISOString(); save();
  }
  /** New customer review. A matching order number marks it "verified"; it waits for approval if the setting is on. */
  function addReview({ name, rating, text, orderNumber }) {
    const digits = String(orderNumber || '').replace(/\D/g, '');
    const num = digits ? 'MS-' + digits : '';
    const verified = !!num && state.orders.some((o) => o.number === num);
    const review = {
      id: 'r' + Date.now(), name, rating, text, orderNumber: verified ? num : '', verified,
      status: S().reviewsNeedApproval ? 'pending' : 'approved', at: now().toISOString(),
    };
    state.reviews.unshift(review);
    save();
    return review;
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
    // offers & subscriptions
    onSale, priceOf, fmtDays, monthLabel, planItems, itemsBase, planPrice, deliveryDates, subTotals, subMonthOptions, subsFor, firstOrderableDate,
    zoneFee, zoneHasOffer, DELIVERY_STATUSES, deliveryStatus, canSkip, skippedCount,
    // customer accounts
    normPhone, subsOfPhone, creditFor,
    // mutations
    placeOrder, addSignup, addReview, placeSubscription, setSkipped, setDeliveryStatus, updateSubAddress, cancelSubscription,
  };
  load();
})();
