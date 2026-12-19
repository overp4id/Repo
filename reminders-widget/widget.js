// The reminders. To edit: change, add or remove a line here (weekday: 0 is Sunday, hour in 24 h).
// shortcut: each one repeats every week on its weekday; give it a date instead if it happens only once.
const REMINDERS = [
  { id: "fatme", weekday: 2, hour: 16, minute: 0, after: true, title: "Meeting with Fatme's Bakery", short: "Fatme's Bakery" },
  { id: "lebelal", weekday: 4, hour: 14, minute: 0, after: false, title: "Meeting with LeBelal Pastries", short: "LeBelal Pastries" },
];

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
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
const sayIn = n => (n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago");
const nextWeekday = (weekday, now, zone) => { const today = dayOf(now, zone); return today + (weekday - partsOf(today).weekday + 7) % 7; };
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const { well, ink, gray, accent, muted, t, second, hero, main, quiet, root: base } = system({ ground: { light: "#F3D350", dark: "#2F2601" }, well: { light: "#E6C103", dark: "#403400" }, ink: { light: "#261F01", dark: "#F7F2DF" }, gray: { light: "#261F01BF", dark: "#F7F2DFB8" }, accent: { light: "#564700", dark: "#E2C65B" }, muted: { light: "#261F01B8", dark: "#F7F2DF9E" } });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" }, HOUR = 3600000, P = { privacy: true };

// Each reminder on its next day (today counts until midnight). A tick holds for that day only, so next week starts open.
const plan = ctx => { const done = ctx.state.done || {};
  return REMINDERS.map(r => { const day = nextWeekday(r.weekday, ctx.now, ctx.timeZone), key = r.id + ":" + day; return { ...r, day, key, done: !!done[key] }; })
    .sort((a, b) => a.day - b.day || a.hour * 60 + a.minute - (b.hour * 60 + b.minute)); };
const at = r => { const p = partsOf(r.day); return new Date(p.year, p.month - 1, p.n, r.hour, r.minute).getTime(); };
const clock = (ctx, r) => formatOf(ctx.locale, { hour: "numeric", minute: r.minute || ctx.units.hours === 24 ? "2-digit" : undefined, hour12: ctx.units.hours === 12 }).format(new Date(2000, 0, 1, r.hour, r.minute));
const time = (ctx, r) => (r.after ? "after " : "") + clock(ctx, r);
const cap = s => s[0].toUpperCase() + s.slice(1);
const word = (ctx, day, today) => (day === today ? "Today" : day === today + 1 ? "Tomorrow" : sayDay(day, ctx.locale, { weekday: "long" }));
const short = (ctx, day) => sayDay(day, ctx.locale, { weekday: "short" });

// An appointment card: the tick, then what and when. The whole card ticks it.
const card = (ctx, r, h, size) => HStack({ padding: { top: 8 }, ...LEFT }, Button({ action: "toggle", args: { key: r.key } },
  HStack({ spacing: 12, height: h - 8, padding: { horizontal: 12 }, background: well, cornerRadius: "concentric", ...LEFT },
    Icon(r.done ? "check-circle" : "circle", { font: 20, ...(r.done ? { style: "fill" } : {}), color: r.done ? muted : accent, label: r.done ? "Done" : "Not done", width: 24 }),
    VStack({ align: "leading", spacing: size > 13 ? 6 : 4, ...LEFT }, t(r.title, size, "semibold", { ...P, lineLimit: 2, color: r.done ? muted : ink }),
      second(sayDay(r.day, ctx.locale) + " · " + time(ctx, r), size, { color: r.done ? muted : gray })))));
// Cards fill the room L, at most `most` tall; the rest go on pages (their buttons take 24).
const cards = (ctx, list, L, most, size, top = -8) => { const min = size > 13 ? 72 : 52, paged = list.length * min > L, room = L - (paged ? 24 : 0), k = Math.min(list.length, Math.max(1, Math.floor(room / min))), h = Math.min(most, Math.floor(room / k));
  return List({ id: "reminders", spacing: 0, margin: { top } }, list.map(r => card(ctx, r, h, size))); };
// The next 7 days: a dot on each day with a reminder, today on the well.
const week = (ctx, list, today) => HStack({ spacing: 4, height: 64, ...LEFT }, daysFrom(today, 7).map(d => { const on = list.filter(r => r.day === d), open = on.some(r => !r.done);
  return VStack({ spacing: 4, maxWidth: "infinity", height: 64, background: d === today ? well : "clear", cornerRadius: 12 },
    second(short(ctx, d), 13), t(partsOf(d).n, 15, d === today ? "bold" : "semibold"),
    Circle({ fill: open ? accent : { color: ink, opacity: 0.25 }, width: 8, height: 8, hidden: !on.length, accentable: open })); }));
const head = (ctx, list, today) => { const n = list.find(r => !r.done);
  return VStack({ align: "leading", spacing: 4, ...LEFT }, hero("Next reminder", n ? word(ctx, n.day, today) : "All done"),
    second(n ? cap(n.day - today <= 1 ? time(ctx, n) : sayIn(n.day - today)) + " · " + n.short : "Nothing left this week", 15, P)); };
const later = (ctx, list) => VStack({ align: "leading", spacing: 6, ...LEFT }, second("After that", 15),
  Grid({ hSpacing: 12, vSpacing: 6 }, [...list].sort((a, b) => a.day - b.day).map(r => GridRow(t(r.short, 13, "semibold", { ...P, ...LEFT }),
    ...[7, 14, 21].map(k => second(sayDay(r.day + k, ctx.locale, { month: "short", day: "numeric" }), 13, { monospacedDigit: true }))))));

widget = {
  layout: 2,
  initialState: { done: {} },
  refreshMinutes: 720,
  timeline(ctx) { const near = plan(ctx).filter(r => !r.done).flatMap(r => [at(r) - HOUR, at(r) + 2 * HOUR]);
    return [...new Set([...midnights(ctx.now).map(e => e.at), ...near])].filter(x => x > ctx.now).sort((a, b) => a - b).map(x => ({ at: x, state: {} })); },
  relevantNow(ctx) { const today = dayOf(ctx.now, ctx.timeZone); return plan(ctx).some(r => !r.done && r.day === today && ctx.now >= at(r) - HOUR && ctx.now < at(r) + 2 * HOUR); },
  actions: {
    async toggle(ctx, args) { const key = args?.key; if (!key) return; const today = dayOf(ctx.now, ctx.timeZone), d = { ...(ctx.state.done || {}) };
      if (d[key]) delete d[key]; else d[key] = true;
      for (const k of Object.keys(d)) if (+k.split(":")[1] < today) delete d[k];   // old weeks go
      ctx.state.done = d; },
  },
  render(ctx) {
    const f = ctx.family, list = plan(ctx), today = dayOf(ctx.now, ctx.timeZone), open = list.filter(r => !r.done).length;
    if (f === "small") return List({ ...base, id: "reminders", spacing: 0, padding: { horizontal: 4 } }, Header({ height: 32 }, t(open ? open + " to do" : "All done", 15, "semibold", LEFT)),
      list.map((r, i) => VStack({ align: "leading", spacing: 4, height: ctx.height - 64, ...LEFT }, t(r.short, 15, "semibold", { ...P, lineLimit: 2, color: r.done ? muted : ink }),
        second(short(ctx, r.day) + " " + time(ctx, r), 13), Spacer({ minLength: 0 }),
        (r.done ? quiet : main)(r.done ? "Undo" : "Done", "toggle", { key: r.key }, { icon: r.done ? "arrow-bend-up-left" : "check", height: 36, maxWidth: "infinity", margin: { horizontal: -4 }, label: "Reminder " + (i + 1) + " of " + list.length }))));
    if (f === "medium") return VStack({ ...base, padding: { horizontal: 4 } }, cards(ctx, list, ctx.height - 32, 999, 13, -4));
    if (f === "extraWide") return HStack({ ...base, align: "top", spacing: 32 },
      VStack({ align: "leading", spacing: 16, ...FULL }, head(ctx, list, today), week(ctx, list, today), Spacer({ minLength: 0 }), later(ctx, list)),
      VStack({ ...FULL }, cards(ctx, list, ctx.height - 32, 112, 15)));
    const xl = f === "extraLarge";
    return VStack({ ...base, align: "leading", spacing: 16 }, head(ctx, list, today), week(ctx, list, today),
      cards(ctx, list, ctx.height - 211 - (xl ? 78 : 0), 96, 15), xl ? later(ctx, list) : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const n = plan(ctx).find(r => !r.done);
      return VStack({ spacing: 0 }, Text(n ? short(ctx, n.day) : "All", { font: 13, color: "secondary", lineLimit: 1 }), Text(n ? clock(ctx, n) : "done", { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const [a, b] = plan(ctx).filter(r => !r.done);
      return VStack({ align: "leading", spacing: 0, ...LEFT }, Text(a ? short(ctx, a.day) + " " + time(ctx, a) : "All done", { font: 15, weight: "semibold", lineLimit: 1 }),
        Text(a ? a.short : "Nothing left", { font: 15, lineLimit: 1, ...(a ? P : {}) }),
        Text(b ? short(ctx, b.day) + " " + b.short : " ", { font: 15, color: "secondary", lineLimit: 1, ...P })); },
    inline: ctx => { const n = plan(ctx).find(r => !r.done); return Text(n ? short(ctx, n.day) + " " + n.short : "Reminders all done"); },
  },
};
