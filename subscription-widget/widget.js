// Subscription renewals: days until each subscription renews, the next one first.
const SUBS = [{ name: "Claude Ultra", first: [2027, 1, 14], price: 250 }, { name: "Vercel Pro", first: [2027, 1, 18], price: 20 }, { name: "Spotify", first: [2027, 3, 21], price: 13 }, { name: "ElevenLabs", first: [2027, 1, 31], price: 6 }];   // shortcut: assumes all renew monthly after these dates; make one yearly if it isn't
const CURRENCY = "USD";
const SPAN = 31;   // the runway: today at the left, 31 days ahead at the right

// from start.js, as they are
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const pin = (...kids) => ZStack({ align: "topLeading", ...FULL, frameAlign: "topLeading" }, kids);
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const P = (light, dark) => ({ light, dark }), TRACK = P("#FFFFFF40", "#FFFFFF33"), LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const { ground, ink, gray, accent, t, second, tile, hero, pair, root } = system({ ground: P("#930660", "#61073F"), well: P("#79014E", "#49022E"), ink: P("#FFFFFF", "#FFFFFF"), gray: P("#FFFFFFC7", "#FFFFFFB8"), accent: P("#FED2A0", "#FED2A0"), muted: P("#FFFFFFBF", "#FFFFFF9E") });

// The k-th renewal on or after today (k = 0 is the next one), from the first date on. A day past the month's end falls on its last day.
const renewal = (s, today, k = 0) => { const [year, month, dom] = s.first;
  for (let i = 0; ; i++) { const y = year + Math.floor((month - 1 + i) / 12), m = (month - 1 + i) % 12 + 1, day = dayAt(y, m, Math.min(dom, daysInMonth(y, m))); if (day >= today && k-- === 0) return day; } };
const plan = ctx => { const today = dayOf(ctx.now, ctx.timeZone);
  return SUBS.map(s => { const at = renewal(s, today); return { ...s, today, at, wait: at - today }; }).sort((a, b) => a.at - b.at).map((s, i) => ({ ...s, on: i === 0 })); };
const days = n => (n === 0 ? "Today" : count(n, "day"));
const when = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : "in " + n + " days");
const short = (ctx, day) => sayDay(day, ctx.locale, { month: "short", day: "numeric" });
const dot = (s, d) => Circle({ fill: s.on ? accent : ink, width: d, height: d, accentable: s.on });
const money = (ctx, v) => new Intl.NumberFormat(ctx.locale, { style: "currency", currency: CURRENCY, minimumFractionDigits: Number.isInteger(v) ? 0 : 2 }).format(v);
// A subscription in 2 lines: its name (and days left, with `left`; "rest" leaves the hero's next one blank), then its date, and its price in a column at the right.
const item = (ctx, s, font, date, left) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" },
  HStack({ spacing: 8 }, t(s.name, font, "semibold", LEFT),
    left ? t(days(s.wait), font, "semibold", { width: font * 4.4, frameAlign: "trailing", textAlign: "trailing", color: s.on ? accent : gray, hidden: left === "rest" && s.on }) : null),
  HStack({ spacing: 8 }, second(date, font, LEFT), second(money(ctx, s.price), font, { width: font * 4.4, frameAlign: "trailing", textAlign: "trailing", privacy: true })));

// The runway: a track from today to 31 days ahead, a dot for each renewal on it at its distance, the next one larger and peach.
const runway = (w, d, list, labels) => { const place = n => d / 2 + (w - d) * Math.min(n, SPAN) / SPAN, below = { font: 13, weight: "semibold", width: 28 };
  return ZStack({ width: w, height: d + (labels ? 22 : 0), label: list.map(s => s.name + " renews " + when(s.wait)).join(", ") }, pin(
    Capsule({ fill: TRACK, width: w, height: 4, offset: { y: d / 2 - 2 } }),
    labels ? Text("Today", { ...below, width: 48, frameAlign: "leading", color: gray, hidden: list[0].wait < 8, offset: { y: d + 6 } }) : null,
    list.filter(s => s.wait <= SPAN).map(s => { const x = place(s.wait), r = s.on ? d : Math.round(d * 0.7);
      return [Circle({ fill: ground, width: r + 4, height: r + 4, offset: { x: x - r / 2 - 2, y: (d - r) / 2 - 2 } }),
        Circle({ fill: s.on ? accent : ink, width: r, height: r, offset: { x: x - r / 2, y: (d - r) / 2 }, accentable: s.on }),
        labels ? Text(String(partsOf(s.at).n), { ...below, color: s.on ? accent : gray, offset: { x: Math.min(w - 28, Math.max(0, x - 14)), y: d + 6 } }) : null]; }))); };

widget = {
  layout: 2,
  initialState: {}, refreshMinutes: 720,
  timeline(ctx) { return midnights(ctx.now); },   // the count of days moves on at midnight
  relevantNow(ctx) { return plan(ctx)[0].wait <= 1; },
  render(ctx) {
    const W = ctx.width, H = ctx.height, f = ctx.family, list = plan(ctx), next = list[0];
    const col = { ...root, design: "rounded", align: "leading", spacing: 0 }, high = { ...col, padding: { horizontal: 4, bottom: 4 } };
    const cap = Header({ height: 32 }, t("Renewals", 17, "semibold", { ...LEFT, minScale: 0.8 }));
    if (f === "small") return VStack(high, List({ id: "subs", spacing: 0 }, cap, list.map(s => VStack({ align: "leading", spacing: 0, height: H - 68, maxWidth: "infinity" },
      t(days(s.wait), 28, "bold", { accentable: true }), Spacer({ minLength: 0 }), runway(W - 40, 10, [s]), Spacer({ minLength: 0 }), item(ctx, s, 13, short(ctx, s.at))))));
    // medium: no Header, so the page buttons take a line of 24 under the rows
    if (f === "medium") return HStack({ ...col, spacing: 16, align: "top" },
      VStack({ align: "leading", spacing: 0, width: 120, height: H - 40, frameAlign: "leading" }, hero("Next renewal", days(next.wait), 28), Spacer({ minLength: 0 }), runway(120, 12, list)),
      List({ id: "subs", spacing: 0 }, list.map(s => HStack({ spacing: 8, height: (H - 64) / 2, maxWidth: "infinity" }, dot(s, 8), item(ctx, s, 13, short(ctx, s.at), "rest")))));

    // large, extraLarge and the iPad's extraWide
    const xl = f === "extraLarge", wide = f === "extraWide", d = xl ? 22 : 18, lane = d + 22, room = H - 40;
    const soon = t(next.name + " · " + sayDay(next.at, ctx.locale), 15, "regular", { color: accent });
    const HEAD = xl ? 124 : 64, head = VStack({ align: "leading", spacing: 6, height: HEAD, maxWidth: "infinity", frameAlign: "topLeading" },
      xl ? HStack({ spacing: 12, height: 44, align: "top", margin: { bottom: 10 } }, tile("calendar"), VStack({ align: "leading", spacing: 6 }, t("Subscriptions", 17, "semibold"), soon)) : null,
      hero("Next renewal", days(next.wait)));
    // Rows of 56 or more fill the room a; more go on pages, whose buttons then take 24 under the rows.
    const row = a => { const paged = list.length > Math.floor(a / 56), r = a - (paged ? 24 : 0), h = r / Math.min(list.length, Math.max(1, Math.floor(r / 56)));
      return s => HStack({ spacing: 12, height: h, maxWidth: "infinity" }, dot(s, 10), item(ctx, s, 15, sayDay(s.at, ctx.locale), true)); };
    const AHEAD = 26 + 24 * list.length, ahead = VStack({ align: "leading", spacing: 8, height: AHEAD, frameAlign: "topLeading" }, second("After that", 15),
      Grid({ hSpacing: 16, vSpacing: 8 }, list.map(s => GridRow(t(s.name, 13, "semibold"), [1, 2, 3].map(k => second(short(ctx, renewal(s, s.today, k)), 13))))));
    if (wide) { const cw = (W - 40 - 32) / 2;
      return HStack({ ...col, spacing: 32, align: "top" },
        VStack({ align: "leading", spacing: 0, width: cw, height: room }, head, Spacer({ minLength: 0 }), runway(cw, d, list, true)),
        VStack({ align: "leading", spacing: 16, width: cw, height: room }, List({ id: "subs", spacing: 0 }, list.map(row(room - 16 - AHEAD))), ahead)); }
    const fixed = HEAD + lane + (xl ? AHEAD : 0) + 16 * (xl ? 3 : 2);
    return VStack({ ...col, spacing: 16 }, head, runway(W - 40, d, list, true), List({ id: "subs", spacing: 0 }, list.map(row(room - fixed))), xl ? ahead : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const a = plan(ctx)[0]; return Gauge({ value: Math.min(a.wait, SPAN), max: SPAN, valueLabel: String(a.wait), label: "Days", style: "circularCapacity" }); },
    rectangular: ctx => { const [a, b] = plan(ctx), line = { font: 15, lineLimit: 1, minScale: 0.6 };
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" }, Text(a.name, { ...line, weight: "semibold" }), Text("Renews " + when(a.wait), line),
        b ? Text(b.name + " " + when(b.wait), { ...line, color: "secondary" }) : null); },
    inline: ctx => { const a = plan(ctx)[0]; return Text(a.name + " " + when(a.wait)); },
  },
};
