// Hijri and Gregorian day, the next prayer with a live countdown, and the way to Ramadan.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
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
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

// Palette: warm cream card, deep maroon accent, a pale sand mihrab arch.
const P = (light, dark) => ({ light, dark });
const ACCENT = P("#8A3B2A", "#E0937B"), INK = P("#3B2A20", "#F2E8DA");
const { t, second, well, root: base } = system({ ground: P("#F4ECDF", "#211915"), well: P("#E6D6BE", "#3A2C24"), ink: INK, gray: P("#3B2A20B3", "#F2E8DAB3"), accent: ACCENT });
const TRACK = { color: INK, opacity: 0.16 };

// Arabic words and Arabic-Indic digits.
const ar = s => String(s).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
const WEEKDAYS = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const G_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const H_MONTHS = ["محرّم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوّال", "ذو القعدة", "ذو الحجة"];
const daysWord = n => (n === 1 ? "يوم واحد" : n === 2 ? "يومان" : n >= 3 && n <= 10 ? ar(n) + " أيام" : ar(n) + " يوماً");
const inDays = n => (n === 0 ? "اليوم" : n === 1 ? "غداً" : "بعد " + (n === 2 ? "يومين" : daysWord(n)));

// Hijri date by the Umm al-Qura calendar.
const hijriOf = day => { const p = {}; for (const { type, value } of formatOf("en-u-ca-islamic-umalqura-nu-latn", { timeZone: "UTC", day: "numeric", month: "numeric", year: "numeric" }).formatToParts(new Date(day * DAY + DAY / 2))) p[type] = value; return { d: parseInt(p.day, 10), m: parseInt(p.month, 10), y: parseInt(p.year, 10) }; };
const nextHijri = (m, d, today) => {
  const h = hijriOf(today); let est = (m - h.m) * 29.53 + (d - h.d); if (est < -0.5) est += 354.37;
  const k0 = Math.round(est);
  for (let k = Math.max(0, k0 - 3); k <= k0 + 3; k++) { const x = hijriOf(today + k); if (x.m === m && x.d === d) return today + k; }
  return today + Math.max(0, k0);
};
const OCCASIONS = [["الإسراء والمعراج", 7, 27], ["رمضان", 9, 1], ["عيد الفطر", 10, 1], ["عيد الأضحى", 12, 10], ["رأس السنة الهجرية", 1, 1]];

// Prayer times by the method of the Jordanian Ministry of Awqaf: Fajr and Isha at 18°, Maghrib 5 min after sunset, Asr by the shadow of 1.
const RAD = Math.PI / 180, fix = h => ((h % 24) + 24) % 24;
const sunAt = jd => { const D = jd - 2451545, g = (357.529 + 0.98560028 * D) * RAD, q = 280.459 + 0.98564736 * D, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.00000036 * D) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / RAD / 15; return { decl: Math.asin(Math.sin(e) * Math.sin(L)), eqt: q / 15 - fix(ra) }; };
const prayersOf = (day, lat, lon) => {
  const jd = day + 2440587.5 - lon / 360, phi = lat * RAD;
  const noonAt = t => fix(12 - sunAt(jd + t).eqt);
  const angle = (deg, t, ccw) => { const { decl } = sunAt(jd + t); const T = Math.acos((-Math.sin(deg * RAD) - Math.sin(decl) * Math.sin(phi)) / (Math.cos(decl) * Math.cos(phi))) / RAD / 15; return noonAt(t) + (ccw ? -T : T); };
  const asrAngle = -Math.atan(1 / (1 + Math.tan(Math.abs(phi - sunAt(jd + 13 / 24).decl)))) / RAD;
  const rise = angle(0.833, 6 / 24, true), set = angle(0.833, 18 / 24, false);
  let fajr = angle(18, 5 / 24, true), isha = angle(18, 18 / 24, false);
  if (isNaN(fajr)) fajr = rise - 1.5; if (isNaN(isha)) isha = set + 1.5;
  const at = h => Math.ceil((day * DAY + (h - lon / 15) * 3600000) / 60000) * 60000;
  const friday = partsOf(day).weekday === 5;
  return [["الفجر", fajr], ["الشروق", rise], [friday ? "الجمعة" : "الظهر", noonAt(0.5)], ["العصر", angle(asrAngle, 13 / 24, false)], ["المغرب", set + 5 / 60], ["العشاء", isha]]
    .map(([name, h], i) => ({ name, at: at(h), prayer: i !== 1 }));
};

// Everything that the pictures need at one moment.
const dataOf = ctx => {
  const s = ctx.state, zone = ctx.timeZone, today = dayOf(ctx.now, zone), g = partsOf(today), h = hijriOf(today);
  const has = s.lat != null && s.lon != null;
  const list = has ? prayersOf(today, s.lat, s.lon) : [];
  const next = has ? [...list, ...prayersOf(today + 1, s.lat, s.lon)].find(p => p.prayer && p.at > ctx.now) : null;
  const ramadan = h.m === 9, left = ramadan ? 0 : nextHijri(9, 1, today) - today;
  const share = ramadan ? Math.min(1, h.d / 30) : Math.max(0, Math.min(1, 1 - left / 325));
  const night = !has || ctx.now >= list[4].at || ctx.now < list[1].at;
  return { today, g, h, has, list, next, ramadan, left, share, night, city: s.city };
};
const timeOf = (ms, ctx) => ar(formatOf("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit", hour12: ctx.units?.hours !== 24, timeZone: ctx.timeZone }).format(ms));
const ramadanLine = (d, short) => (d.ramadan ? "اليوم " + ar(d.h.d) + " من رمضان" : d.left === 1 ? "رمضان غداً" : (short ? "" : "باقي ") + daysWord(d.left) + " على رمضان");

// Parts.
const arch = (w, h) => Path({ d: [["M", 0, 1], ["L", 0, 0.42], ["C", 0, 0.2, 0.3, 0.12, 0.5, 0], ["C", 0.7, 0.12, 1, 0.2, 1, 0.42], ["L", 1, 1], ["Z"]], fill: well, width: w, height: h, label: "محراب" });
const hijriCol = (d, w, h, font, sub, pad = 8) => ZStack({ align: "bottom", width: w, height: h }, arch(w, h),
  VStack({ spacing: 0, padding: { bottom: pad, horizontal: 6 } }, t(ar(d.h.d), font, "bold", { color: ACCENT, contentTransition: "numericText", accentable: true }),
    second(H_MONTHS[d.h.m - 1] + (sub ? " " + ar(d.h.y) + " هـ" : ""), sub ? 15 : 13, { minScale: 0.87 })));
const gregCol = (d, w, h, font, weekday, pad = 8) => VStack({ spacing: 0, width: w, height: h, frameAlign: "bottom" },
  weekday ? t(WEEKDAYS[d.g.weekday], 15, "semibold", { padding: { bottom: 2 } }) : null,
  t(ar(d.g.n), font, "bold", { contentTransition: "numericText" }),
  second(G_MONTHS[d.g.month - 1] + " " + ar(d.g.year) + " م", 15, { minScale: 0.87, padding: { bottom: pad } }));
const rule = h => Rectangle({ fill: TRACK, width: 1, height: h });
const bar = (d, w) => ZStack({ align: "trailing", width: w, height: 8 }, Capsule({ fill: TRACK, width: w, height: 8 }), Capsule({ fill: ACCENT, width: Math.max(8, d.share * w), height: 8 }));
const countdown = (d, ctx, font, weight = "semibold", word = " بعد") => d.next
  ? HStack({ spacing: 5 }, Text({ timerInterval: [ctx.now, d.next.at], countsDown: true }, { font, weight, color: ACCENT, monospacedDigit: true, fixedSize: true, textAlign: "trailing" }), t(d.next.name + word, font, weight))
  : second("بانتظار الموقع", font);
const sky = (d, font = 17) => Icon(d.night ? "moon-stars" : "sun", { font, style: "duotone", color: ACCENT, fill: well, label: d.night ? "ليل" : "نهار" });
const cell = (p, d, ctx) => { const on = d.next && p.at === d.next.at;
  return VStack({ align: "trailing", spacing: 2, maxWidth: "infinity", frameAlign: "trailing" }, HStack({ spacing: 4 }, on ? Circle({ fill: ACCENT, width: 6, height: 6 }) : null, t(p.name, 13, on ? "semibold" : "regular", { color: on ? ACCENT : P("#3B2A20B3", "#F2E8DAB3") })),
    t(d.has ? timeOf(p.at, ctx) : "—", 15, on ? "bold" : "semibold", { color: on ? ACCENT : INK, opacity: p.at < ctx.now && !on ? 0.55 : 1 })); };
const prayerGrid = (d, ctx) => { const L = d.has ? d.list : ["الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"].map(name => ({ name, at: 0 }));
  return VStack({ spacing: 10 }, HStack({ spacing: 0 }, [L[2], L[1], L[0]].map(p => cell(p, d, ctx))), HStack({ spacing: 0 }, [L[5], L[4], L[3]].map(p => cell(p, d, ctx)))); };
const top = (d, ctx, W, H, font, pad = 8) => { const colW = (W - 40 - 17) / 2;
  return HStack({ spacing: 8, height: H, align: "bottom" }, hijriCol(d, colW, H, font, true, pad), rule(H * 0.55), gregCol(d, colW, H, font, true, pad)); };
const prayersHead = (d, ctx) => HStack({ spacing: 8, height: 22 }, countdown(d, ctx, 15), Spacer(), sky(d));
const occasionsList = (d, ctx, rh) => List({ id: "occasions", spacing: 0 },
  Header({ height: 32 }, t("مناسبات قادمة", 17, "semibold", { maxWidth: "infinity", frameAlign: "trailing", minScale: 0.8 })),
  OCCASIONS.map(([name, m, n]) => ({ name, day: nextHijri(m, n, d.today) })).sort((a, b) => a.day - b.day).map(o => { const left = o.day - d.today;
    return HStack({ spacing: 8, height: rh, maxWidth: "infinity" }, t(inDays(left), 15, "regular", { color: left <= 30 ? ACCENT : P("#3B2A20B3", "#F2E8DAB3") }), Spacer(), t(o.name, 15, "semibold")); }));
const largeBody = (d, ctx, W, H) => VStack({ spacing: 0, width: W - 40, height: H },
  top(d, ctx, W, 112, 48), Spacer({ minLength: 10 }),
  bar(d, W - 40), t(ramadanLine(d), 15, "semibold", { maxWidth: "infinity", frameAlign: "trailing", padding: { top: 6 } }), Spacer({ minLength: 14 }),
  prayersHead(d, ctx), Spacer({ minLength: 8 }), prayerGrid(d, ctx));

widget = {
  layout: 2,
  initialState: { lat: null, lon: null, city: null },
  refreshMinutes: 360,
  async load(ctx) {
    try {
      const p = await location.current({ maxAge: 3600, place: true });
      ctx.state.lat = Math.round(p.latitude * 100) / 100; ctx.state.lon = Math.round(p.longitude * 100) / 100; ctx.state.city = p.place?.city ?? null;
    } catch (e) { ctx.state.lat = null; ctx.state.lon = null; ctx.state.city = null; throw e; }
  },
  timeline(ctx) {
    const s = ctx.state, today = dayOf(ctx.now, ctx.timeZone), at = [];
    for (let i = 1; i <= 2; i++) { const d = new Date(ctx.now); at.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime() + 1000); }
    if (s.lat != null) for (const day of [today, today + 1]) for (const p of prayersOf(day, s.lat, s.lon)) if (p.at > ctx.now) at.push(p.at + 1000);
    return [...new Set(at)].sort((a, b) => a - b).slice(0, 16).map(a => ({ at: a, state: {} }));
  },
  render(ctx) {
    const d = dataOf(ctx), f = ctx.family, W = ctx.width, H = ctx.height, root = { ...base, spacing: 0, align: "trailing", design: "default" };
    if (f === "small") {
      const aw = W - 40;
      return VStack(root, HStack({ height: 20 }, Spacer(), t(WEEKDAYS[d.g.weekday] + " " + ar(d.g.n), 15, "semibold")),
        Spacer({ minLength: 2 }), hijriCol(d, aw, 68, 28, false), Spacer({ minLength: 2 }),
        HStack({ height: 18 }, Spacer(), d.next ? t(d.next.name + " " + timeOf(d.next.at, ctx), 13, "semibold", { color: ACCENT }) : second("بانتظار الموقع", 13)));
    }
    if (f === "medium")
      return VStack(root, top(d, ctx, W, 82, 34, 0), Spacer({ minLength: 6 }), bar(d, W - 40), Spacer({ minLength: 6 }),
        HStack({ spacing: 8, height: 18 }, countdown(d, ctx, 13), Spacer(), t(ramadanLine(d, true), 13, "semibold")));
    if (f === "extraWide") {
      const cw = (W - 40 - 32) / 2;
      return HStack({ ...root, spacing: 32, align: "top" }, VStack({ width: cw, height: H - 40 }, occasionsList(d, ctx, (H - 40 - 32) / 5)), largeBody(d, ctx, cw + 40, H - 40));
    }
    if (f === "extraLarge")
      return VStack(root, largeBody(d, ctx, W, 282), Spacer({ minLength: 16 }), VStack({ maxWidth: "infinity", height: H - 40 - 298 }, occasionsList(d, ctx, (H - 40 - 298 - 32) / 5)));
    return VStack(root, largeBody(d, ctx, W, H - 40));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const d = dataOf(ctx); return VStack({ spacing: 0 }, Text(ar(d.h.d), { font: 22, weight: "bold", lineLimit: 1, minScale: 0.6 }), Text(H_MONTHS[d.h.m - 1], { font: 13, lineLimit: 1, minScale: 0.6 })); },
    rectangular: ctx => { const d = dataOf(ctx);
      return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(WEEKDAYS[d.g.weekday] + " " + ar(d.h.d) + " " + H_MONTHS[d.h.m - 1], { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }),
        Text(ar(d.g.n) + " " + G_MONTHS[d.g.month - 1] + " " + ar(d.g.year), { font: 15, lineLimit: 1, minScale: 0.6 }),
        d.next ? HStack({ spacing: 4 }, Text(d.next.name + " بعد", { font: 15, lineLimit: 1 }), Text({ timerInterval: [ctx.now, d.next.at], countsDown: true }, { font: 15, monospacedDigit: true, fixedSize: true }))
          : Text(ramadanLine(d), { font: 15, lineLimit: 1, minScale: 0.6, color: "secondary" })); },
    inline: ctx => { const d = dataOf(ctx); return Text(ar(d.h.d) + " " + H_MONTHS[d.h.m - 1] + " " + ar(d.h.y) + " هـ"); },
  },
};
