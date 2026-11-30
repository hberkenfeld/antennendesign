'use strict';
{
/* ================= Grundlagen ================= */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const C0 = 299.792458; // λ[m] = C0 / f[MHz]
const D2R = Math.PI / 180;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (v, d = 2) => Number.isFinite(v) ? v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
const fx = v => { const s = (+v).toPrecision(9); return String(+s); };
const clone = o => JSON.parse(JSON.stringify(o));
const rnd = (v, st = 0.01) => Math.round(v / st) * st;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const probe = document.createElement('i'); probe.style.display = 'none'; document.body.append(probe);
const col = n => { probe.style.color = `var(${n})`; return getComputedStyle(probe).color; };
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
};

const MATS = {
  ideal: ['Ideal (verlustfrei)', 0], cu: ['Kupfer', 5.8e7], al: ['Aluminium', 3.5e7],
  ms: ['Messing', 1.5e7], st: ['Stahl, verzinkt', 6e6], vs: ['Edelstahl', 1.4e6]
};
const SOILS = [
  ['sea', 'Salzwasser', 80, 5], ['fresh', 'Süßwasser', 80, 0.001],
  ['vgood', 'Sehr gut (feucht, fett)', 20, 0.0303], ['avg', 'Durchschnittlich (Weide, Lehm)', 13, 0.005],
  ['poor', 'Schlecht (steinig, hügelig)', 13, 0.002], ['vpoor', 'Sehr schlecht (sandig, trocken)', 5, 0.001],
  ['city', 'Stadt, Industrie', 3, 0.001], ['custom', 'Eigene Werte', null, null]
];
const BANDS = [
  ['160 m', 1.81, 2.0, 1.85], ['80 m', 3.5, 3.8, 3.65], ['60 m', 5.3515, 5.3665, 5.359], ['40 m', 7.0, 7.2, 7.1],
  ['30 m', 10.1, 10.15, 10.125], ['20 m', 14.0, 14.35, 14.175], ['17 m', 18.068, 18.168, 18.118],
  ['15 m', 21.0, 21.45, 21.225], ['12 m', 24.89, 24.99, 24.94], ['10 m', 28.0, 29.7, 28.5],
  ['6 m', 50.0, 52.0, 50.2], ['4 m', 70.15, 70.2, 70.175], ['2 m', 144.0, 146.0, 145.0], ['70 cm', 430.0, 440.0, 432.5]
];

/* ================= Vorlagen ================= */
const W = (x1, y1, z1, x2, y2, z2, d, m, n = 0) => ({ x1, y1, z1, x2, y2, z2, d, n, m });
const S = (w, pos, mag = 1, ph = 0) => ({ w, pos, mag, ph });
const P = (k, n, u, min, max, st, o = {}) => ({ k, n, u, min, max, st, ...o });
const MAT = (k = 'm', n = 'Material') => ({ k, n, type: 'mat' });
const SEL = (k, n, opts) => ({ k, n, type: 'sel', opts });
function radials(out, n, R, slope, b, d, m, x0 = 0, y0 = 0) {
  const s = slope * D2R;
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * i / n;
    out.push(W(x0, y0, b, x0 + R * Math.cos(s) * Math.cos(a), y0 + R * Math.cos(s) * Math.sin(a), b - R * Math.sin(s), d, m));
  }
}
// Hexbeam: Strahlerhälfte D = R + a, Reflektorhälfte Rf/2 = 1,5 R + b, Endabstand g = R − a − b  →  R = (D + Rf/2 + g) / 3,5
const hexRadius = p => (p.D + p.Rf / 2 + p.g) / 3.5;
const YL = [0.5, 0.48, 0.445, 0.44, 0.436, 0.432, 0.428, 0.424], YS = [0, 0.17, 0.15, 0.2, 0.22, 0.24, 0.25, 0.26];

const TPL = {
  dipole: {
    n: 'Dipol / Inverted-V', icon: 'M2 13h19M23 13h19M22 10v6',
    desc: 'Mittengespeister Halbwellendipol. Mit Schenkelneigung wird daraus ein Inverted-V (Mitte oben, Enden tiefer).',
    tune: 'L', z0: 50,
    def: l => ({ L: rnd(0.485 * l), h: rnd(Math.min(0.5 * l, 15), 0.5), ang: 0, d: 2, m: 'cu' }),
    params: () => [P('L', 'Gesamtlänge', 'm', 0.2, 300, 0.01), P('h', 'Höhe der Mitte', 'm', 0.2, 150, 0.1),
      P('ang', 'Schenkelneigung (Inverted-V)', '°', 0, 70, 1), P('d', 'Drahtdurchmesser', 'mm', 0.2, 60, 0.1), MAT()],
    build(p, c) {
      const g = c.seg, hl = Math.max(p.L / 2 - g / 2, 0.01), a = p.ang * D2R, dx = hl * Math.cos(a), dz = hl * Math.sin(a);
      return { wires: [W(-g / 2, 0, p.h, -g / 2 - dx, 0, p.h - dz, p.d, p.m), W(-g / 2, 0, p.h, g / 2, 0, p.h, p.d, p.m, 1),
        W(g / 2, 0, p.h, g / 2 + dx, 0, p.h - dz, p.d, p.m)], sources: [S(2, 50)] };
    }
  },
  ocf: {
    n: 'OCF / Windom', icon: 'M2 13h40M15 10v6',
    desc: 'Außermittig gespeister Dipol. Übliche Einspeisung bei etwa 33 % der Länge, meist mit 4:1- oder 6:1-Balun (Z₀ = 200 bzw. 300 Ω).',
    tune: 'L', z0: 200,
    def: l => ({ L: rnd(0.49 * l), h: rnd(Math.min(0.5 * l, 12), 0.5), off: 33, d: 2, m: 'cu' }),
    params: () => [P('L', 'Gesamtlänge', 'm', 1, 300, 0.01), P('h', 'Höhe', 'm', 0.2, 150, 0.1),
      P('off', 'Einspeisung vom linken Ende', '%', 5, 50, 0.5), P('d', 'Drahtdurchmesser', 'mm', 0.2, 20, 0.1), MAT()],
    build: p => ({ wires: [W(-p.L / 2, 0, p.h, p.L / 2, 0, p.h, p.d, p.m)], sources: [S(1, p.off)] })
  },
  efhw: {
    n: 'Endgespeist (EFHW)', icon: 'M4 18L40 6M2 18h4',
    desc: 'Endgespeiste Halbwelle, optional als Sloper. Kurzes Gegengewicht am Speisepunkt (≈ 0,05 λ), typisch mit 49:1-Übertrager (Z₀ = 2450 Ω).',
    tune: 'L', z0: 2450,
    def: l => ({ L: rnd(0.48 * l), h1: rnd(Math.min(0.15 * l, 6), 0.5), h2: rnd(Math.min(0.4 * l, 12), 0.5), cp: rnd(0.05 * l, 0.1), d: 1.5, m: 'cu' }),
    params: () => [P('L', 'Strahlerlänge', 'm', 1, 300, 0.01), P('h1', 'Höhe Speisepunkt', 'm', 0.2, 150, 0.1),
      P('h2', 'Höhe Drahtende', 'm', 0.2, 150, 0.1), P('cp', 'Gegengewicht', 'm', 0.05, 40, 0.05),
      P('d', 'Drahtdurchmesser', 'mm', 0.2, 20, 0.1), MAT()],
    build(p, c) {
      const g = c.seg, dz = p.h2 - p.h1, dx = Math.sqrt(Math.max(p.L * p.L - dz * dz, 0.01));
      return { wires: [W(-p.cp, 0, p.h1, 0, 0, p.h1, p.d, p.m), W(0, 0, p.h1, g, 0, p.h1, p.d, p.m, 1),
        W(g, 0, p.h1, g + dx, 0, p.h2, p.d, p.m)], sources: [S(2, 50)] };
    }
  },
  vertical: {
    n: 'Vertikal mit Radials', icon: 'M22 3v15M22 18L6 23M22 18l16 5M22 18l-10 2M22 18l10 2',
    desc: 'Vertikalstrahler, am Fußpunkt gegen die Radials gespeist. Radialneigung 0° = waagerecht, 45° = Groundplane mit hängenden Radials. Für bodennahe Radials über realem Boden mindestens einige cm Höhe wählen (NEC-2 kann keine Drähte im Boden).',
    tune: 'H', z0: 50,
    def: l => ({ H: rnd(0.243 * l), b: 0.1, n: 16, R: rnd(0.25 * l), sl: 0, dv: 20, dr: 2, mv: 'al', mr: 'cu' }),
    params: () => [P('H', 'Strahlerlänge', 'm', 0.2, 100, 0.01), P('b', 'Fußpunkthöhe', 'm', 0, 50, 0.01),
      P('n', 'Anzahl Radials', '', 0, 120, 1, { int: true }), P('R', 'Radiallänge', 'm', 0.1, 100, 0.01),
      P('sl', 'Radialneigung', '°', 0, 60, 1), P('dv', 'Durchmesser Strahler', 'mm', 0.5, 200, 0.5),
      P('dr', 'Durchmesser Radials', 'mm', 0.2, 20, 0.1), MAT('mv', 'Material Strahler'), MAT('mr', 'Material Radials')],
    build(p) {
      const w = [W(0, 0, p.b, 0, 0, p.b + p.H, p.dv, p.mv)];
      radials(w, p.n, p.R, p.sl, p.b, p.dr, p.mr);
      return { wires: w, sources: [S(1, 0)] };
    }
  },
  invl: {
    n: 'Inverted-L', icon: 'M8 22V5h32M8 22L2 24M8 22l8 2',
    desc: 'Senkrechter Teil plus waagerechte Dachleitung, am Fußpunkt gegen Radials gespeist. Beliebt für 160 und 80 m.',
    tune: 'Hh', z0: 50,
    def: l => ({ V: rnd(0.14 * l), Hh: rnd(0.11 * l), b: 0.1, n: 8, R: rnd(0.25 * l), sl: 0, d: 2, m: 'cu' }),
    params: () => [P('V', 'Senkrechter Teil', 'm', 0.5, 100, 0.01), P('Hh', 'Waagerechter Teil', 'm', 0, 150, 0.01),
      P('b', 'Fußpunkthöhe', 'm', 0, 20, 0.01), P('n', 'Anzahl Radials', '', 0, 120, 1, { int: true }),
      P('R', 'Radiallänge', 'm', 0.1, 150, 0.01), P('sl', 'Radialneigung', '°', 0, 60, 1),
      P('d', 'Drahtdurchmesser', 'mm', 0.2, 30, 0.1), MAT()],
    build(p) {
      const t = p.b + p.V, w = [W(0, 0, p.b, 0, 0, t, p.d, p.m)];
      if (p.Hh > 0) w.push(W(0, 0, t, p.Hh, 0, t, p.d, p.m));
      radials(w, p.n, p.R, p.sl, p.b, p.d, p.m);
      return { wires: w, sources: [S(1, 0)] };
    }
  },
  yagi: {
    n: 'Yagi', icon: 'M6 4v18M16 5v16M26 6v14M36 7v12M4 13h36',
    desc: 'Element 1 = Reflektor, 2 = Strahler (mittig gespeist), ab 3 Direktoren. Abstände jeweils zum vorherigen Element. Strahlrichtung +x (Azimut 0°). Die Startmaße sind grobe Richtwerte, zum Optimieren gedacht.',
    tune: 'L2', z0: 50,
    def(l) {
      const p = { n: 3, h: rnd(Math.min(0.7 * l, 25), 0.5), d: 10, m: 'al' };
      YL.forEach((v, i) => { p['L' + (i + 1)] = rnd(v * l, 0.001); if (i) p['S' + (i + 1)] = rnd(YS[i] * l, 0.001); });
      return p;
    },
    params(p) {
      const a = [P('n', 'Elemente', '', 2, 8, 1, { int: true }), P('h', 'Höhe (Boom)', 'm', 0.2, 150, 0.1),
        P('d', 'Elementdurchmesser', 'mm', 0.5, 60, 0.5), MAT()];
      for (let i = 1; i <= p.n; i++) {
        const nm = i === 1 ? 'Reflektor' : i === 2 ? 'Strahler' : 'Direktor ' + (i - 2);
        a.push(P('L' + i, nm + ': Länge', 'm', 0.05, 80, 0.001));
        if (i > 1) a.push(P('S' + i, nm + ': Abstand', 'm', 0.01, 40, 0.001));
      }
      return a;
    },
    build(p) {
      const w = []; let x = 0;
      for (let i = 1; i <= p.n; i++) { if (i > 1) x += p['S' + i]; const L = p['L' + i]; w.push(W(x, -L / 2, p.h, x, L / 2, p.h, p.d, p.m)); }
      return { wires: w, sources: [S(2, 50)] };
    }
  },
  moxon: {
    n: 'Moxon-Rechteck', icon: 'M6 6h32v4M6 6v4M6 20h32v-4M6 20v-4',
    desc: 'Zwei-Element-Beam mit abgewinkelten Enden: A = Breite, B = Strahlerenden, C = Spalt, D = Reflektorenden. Strahlrichtung +x. Startwerte für dünnen Draht, Feinabgleich über C und B.',
    tune: null, z0: 50,
    def: l => ({ A: rnd(0.37 * l, 0.001), B: rnd(0.052 * l, 0.001), C: rnd(0.007 * l, 0.001), D: rnd(0.064 * l, 0.001), h: rnd(Math.min(0.7 * l, 20), 0.5), d: 2, m: 'cu' }),
    params: () => [P('A', 'A – Breite', 'm', 0.1, 80, 0.001), P('B', 'B – Strahlerenden', 'm', 0.01, 20, 0.001),
      P('C', 'C – Spalt', 'm', 0.002, 5, 0.001), P('D', 'D – Reflektorenden', 'm', 0.01, 20, 0.001),
      P('h', 'Höhe', 'm', 0.2, 150, 0.1), P('d', 'Drahtdurchmesser', 'mm', 0.2, 40, 0.1), MAT()],
    build(p) {
      const E = p.B + p.C + p.D, a = p.A / 2, h = p.h;
      return { wires: [W(E - p.B, -a, h, E, -a, h, p.d, p.m), W(E, -a, h, E, a, h, p.d, p.m), W(E, a, h, E - p.B, a, h, p.d, p.m),
        W(p.D, -a, h, 0, -a, h, p.d, p.m), W(0, -a, h, 0, a, h, p.d, p.m), W(0, a, h, p.D, a, h, p.d, p.m)], sources: [S(2, 50)] };
    }
  },
  hexbeam: {
    n: 'Hex-Beam (G3TXQ)', icon: 'M22 13L35 6l0 7M22 13L35 20l0-7M9 6l-7 7 7 7',
    desc: 'Breitband-Hexbeam nach G3TXQ, Draufsicht wie ein Sechseck: Strahler M-förmig (mittig gespeist, über die vorderen Spreizer), Reflektor U-förmig um die hinteren Spreizer. Zwischen Strahler- und Reflektorenden sitzt seitlich der Endabstand. Der Spreizerradius ergibt sich aus den drei Drahtmaßen. Strahlrichtung +x. Startwerte nach dem 20-m-Referenzmodell von G3TXQ für blanken Draht (Strahler 2 × 5,56 m, Reflektor 10,52 m, Endabstand 0,61 m), skaliert auf die Frequenz. Isolierter Draht wird kürzer (K4KIO: 2 × 5,42 m / 10,24 m). Der Reflektor bestimmt vor allem die Abstimmung, der Strahler die Impedanz.',
    tune: 'D', z0: 50,
    info: p => { const R = hexRadius(p); return `Spreizerradius ${fmt(R, 2)} m, Drehradius/Durchmesser ${fmt(2 * R, 2)} m.`; },
    def: l => ({ D: rnd(0.2630 * l, 0.001), Rf: rnd(0.4972 * l, 0.001), g: rnd(0.0288 * l, 0.001), h: rnd(Math.min(0.7 * l, 12), 0.5), d: 1.6, m: 'cu' }),
    params: () => [P('D', 'Strahler, je Hälfte', 'm', 0.1, 60, 0.001), P('Rf', 'Reflektor, gesamt', 'm', 0.2, 120, 0.001),
      P('g', 'Endabstand', 'm', 0.005, 5, 0.001), P('h', 'Höhe', 'm', 0.2, 150, 0.1), P('d', 'Drahtdurchmesser', 'mm', 0.2, 20, 0.1), MAT()],
    build(p, c) {
      const R = hexRadius(p), h = p.h, d = p.d, m = p.m, s = Math.min(c.seg, R * 0.1);
      const V = a => [R * Math.cos(a * D2R), R * Math.sin(a * D2R)];
      const along = (pts, len) => { // Polyline ab pts[0] bis Länge len
        const out = [pts[0]]; let rest = len;
        for (let i = 1; i < pts.length && rest > 1e-9; i++) {
          const a = out.at(-1), b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (L >= rest || i === pts.length - 1) { const t = Math.min(1, rest / L); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); rest = 0; }
          else { out.push(b); rest -= L; }
        }
        return out;
      };
      const w = [], line = pts => { for (let i = 1; i < pts.length; i++) w.push(W(pts[i - 1][0], pts[i - 1][1], h, pts[i][0], pts[i][1], h, d, m)); };
      const sgn = k => pts => pts.map(q => [q[0], k * q[1]]);
      const half = along([[0, s / 2], V(30), V(90)], Math.max(p.D - s / 2, 0.01));
      line(sgn(-1)(half).reverse());            // linke Strahlerhälfte (y < 0), endet am Speisepunkt
      w.push(W(0, -s / 2, h, 0, s / 2, h, d, m)); // Speisesegment
      const feed = w.length;
      line(half);
      const rh = along([[-R * Math.cos(30 * D2R), 0], V(150), V(90), V(30)], p.Rf / 2);
      line(sgn(-1)(rh).reverse().concat(rh.slice(1)));
      return { wires: w, sources: [S(feed, 50)] };
    }
  },
  loop: {
    n: 'Ganzwellen-Loop', icon: 'M12 4h20v18H12z',
    desc: 'Quad- oder Delta-Loop mit etwa 1 λ Umfang, senkrecht oder waagerecht. Speisung unten Mitte ergibt horizontale, seitlich vertikale Polarisation.',
    tune: 'U', z0: 112.5,
    def: l => ({ shape: 'quad', or: 'v', U: rnd(1.03 * l), h: rnd(Math.min(0.3 * l, 8), 0.5), feed: 'bot', d: 2, m: 'cu' }),
    params: () => [SEL('shape', 'Form', [['quad', 'Quadrat (Quad)'], ['delta', 'Dreieck (Delta)']]),
      SEL('or', 'Lage', [['v', 'senkrecht'], ['h', 'waagerecht']]), P('U', 'Umfang', 'm', 1, 400, 0.01),
      P('h', 'Höhe Unterkante', 'm', 0.2, 150, 0.1), SEL('feed', 'Speisung', [['bot', 'unten Mitte'], ['side', 'seitlich']]),
      P('d', 'Drahtdurchmesser', 'mm', 0.2, 20, 0.1), MAT()],
    build(p) {
      const h = p.h, d = p.d, m = p.m; let pts;
      if (p.shape === 'quad') {
        const s = p.U / 4;
        pts = p.or === 'v' ? [[-s / 2, 0, h], [s / 2, 0, h], [s / 2, 0, h + s], [-s / 2, 0, h + s]] : [[-s / 2, -s / 2, h], [s / 2, -s / 2, h], [s / 2, s / 2, h], [-s / 2, s / 2, h]];
      } else {
        const a = p.U / 3, t = a * Math.sqrt(3) / 2;
        pts = p.or === 'v' ? [[-a / 2, 0, h], [a / 2, 0, h], [0, 0, h + t]] : [[-a / 2, -t / 3, h], [a / 2, -t / 3, h], [0, 2 * t / 3, h]];
      }
      const w = pts.map((q, i) => { const r = pts[(i + 1) % pts.length]; return W(q[0], q[1], q[2], r[0], r[1], r[2], d, m); });
      const src = p.feed === 'bot' ? S(1, 50) : S(2, p.shape === 'quad' ? 50 : 25);
      return { wires: w, sources: [src] };
    }
  },
  phased: {
    n: '2 Verticals phasengesteuert', icon: 'M10 3v17M34 3v17M4 20h36',
    desc: 'Zwei Vertikalstrahler mit zwei Quellen. Element 2 wird mit der angegebenen Phasenverzögerung gespeist (Spannungsphase, nicht Strom). Gedacht für idealen oder realen Boden mit Fußpunkt 0 m oder mit Radials.',
    tune: null, z0: 50,
    def: l => ({ H: rnd(0.243 * l), sp: rnd(0.25 * l), ph: 90, b: 0, n: 0, R: rnd(0.25 * l), d: 20, m: 'al' }),
    params: () => [P('H', 'Strahlerlänge', 'm', 0.2, 100, 0.01), P('sp', 'Abstand', 'm', 0.1, 200, 0.01),
      P('ph', 'Phasenverzögerung Element 2', '°', -180, 180, 1), P('b', 'Fußpunkthöhe', 'm', 0, 50, 0.01),
      P('n', 'Radials je Strahler', '', 0, 64, 1, { int: true }), P('R', 'Radiallänge', 'm', 0.1, 100, 0.01),
      P('d', 'Durchmesser', 'mm', 0.5, 200, 0.5), MAT()],
    build(p) {
      const w = [W(0, 0, p.b, 0, 0, p.b + p.H, p.d, p.m)]; radials(w, p.n, p.R, 0, p.b, 2, p.m);
      const i2 = w.length + 1; w.push(W(p.sp, 0, p.b, p.sp, 0, p.b + p.H, p.d, p.m)); radials(w, p.n, p.R, 0, p.b, 2, p.m, p.sp, 0);
      return { wires: w, sources: [S(1, 0), S(i2, 0, 1, -p.ph)] };
    }
  },
  free: { n: 'Freie Geometrie', icon: 'M4 20L14 6l10 12 8-10 8 6', desc: 'Drähte, Quellen und Lasten selbst eingeben, oder eine NEC-Datei importieren.' }
};

/* ================= Modell ================= */
function newModel() {
  return { v: 1, name: '', template: 'dipole', params: null, from: '', f: 14.175, sw: { a: 14.0, b: 14.35, n: 21 }, z0: 50, dens: 40,
    gnd: { t: 'real', soil: 'avg', e: 13, s: 0.005, fast: false }, wires: [], sources: [], loads: [], tls: [], scene: newScene() };
}
function newScene() { return { mast: true, mpos: 'c', md: 50, msim: false, house: false, hdist: 12, haz: 180, hw: 10, hd: 9, hh: 6, hr: 3.5 }; }
let M = newModel();
const fmax = m => Math.max(m.f, m.sw.b || m.f);
const ctxOf = m => ({ lam: C0 / m.f, seg: C0 / fmax(m) / m.dens });
function applyTemplate(m) {
  const T = TPL[m.template];
  if (!T || !T.build) return;
  const g = T.build(m.params, ctxOf(m));
  m.wires = g.wires; m.sources = g.sources; m.loads = g.loads || []; m.tls = g.tls || [];
}
function setTemplate(id) {
  if (id === 'free') { if (M.template !== 'free') { M.from = TPL[M.template]?.n || ''; M.template = 'free'; } commit(); return; }
  M.template = id; M.params = TPL[id].def(C0 / M.f); M.z0 = TPL[id].z0 || M.z0; M.from = ''; M.name = '';
  applyTemplate(M); commit();
}
function detach() { if (M.template !== 'free') { M.from = TPL[M.template].n; M.template = 'free'; } }

const wlen = w => Math.hypot(w.x2 - w.x1, w.y2 - w.y1, w.z2 - w.z1);

/* ================= Szene: Mast und Haus ================= */
// Montagepunkt: Achse durch die Mitte (oder den Speisepunkt), Höhe = tiefster Drahtpunkt auf dieser Achse
function mountPoint(m) {
  if (!m.wires.length) return null;
  const sc = m.scene || newScene();
  let mn = [1e9, 1e9], mx = [-1e9, -1e9], zmax = 0;
  m.wires.forEach(w => { [[w.x1, w.y1], [w.x2, w.y2]].forEach(p => p.forEach((v, i) => { mn[i] = Math.min(mn[i], v); mx[i] = Math.max(mx[i], v); })); zmax = Math.max(zmax, w.z1, w.z2); });
  let ax = (mn[0] + mx[0]) / 2, ay = (mn[1] + mx[1]) / 2;
  const s0 = m.sources[0], fw = s0 && m.wires[s0.w - 1];
  if (sc.mpos === 'f' && fw) { const t = clamp(s0.pos, 0, 100) / 100; ax = fw.x1 + (fw.x2 - fw.x1) * t; ay = fw.y1 + (fw.y2 - fw.y1) * t; }
  const tol = Math.max(0.05, 0.02 * Math.max(mx[0] - mn[0], mx[1] - mn[1], zmax));
  const cand = m.wires.map(w => {
    const dx = w.x2 - w.x1, dy = w.y2 - w.y1, L2 = dx * dx + dy * dy;
    const t = L2 < 1e-12 ? 0 : clamp(((ax - w.x1) * dx + (ay - w.y1) * dy) / L2, 0, 1);
    const x = w.x1 + dx * t, y = w.y1 + dy * t;
    // senkrechter Draht: unteres Ende zählt
    return { x, y, z: L2 < 1e-12 ? Math.min(w.z1, w.z2) : w.z1 + (w.z2 - w.z1) * t, d: Math.hypot(x - ax, y - ay) };
  });
  const on = cand.filter(c => c.d < tol);
  if (on.length) return { x: ax, y: ay, z: Math.min(...on.map(c => c.z)) };
  // nichts direkt auf der Achse (z. B. Yagi-Boom): Höhe des nächstgelegenen Drahts, Mast bleibt in der Mitte
  const c = cand.reduce((a, b) => b.d < a.d ? b : a);
  return { x: ax, y: ay, z: c.z };
}
function mastWire(m) {
  const sc = m.scene; if (!sc || !sc.mast || m.gnd.t === 'free') return null;
  const mp = mountPoint(m); if (!mp) return null;
  const top = mp.z - Math.max(0.1, (sc.md || 50) / 1000 * 3);
  if (top < 0.5) return null;
  return W(mp.x, mp.y, 0, mp.x, mp.y, top, sc.md || 50, 'st');
}
// Drähte, die NEC rechnet: Antenne plus leitender Mast (falls eingeschaltet)
function allWires(m) { const mw = m.scene?.msim ? mastWire(m) : null; return mw ? [...m.wires, mw] : m.wires; }
function setMountHeight(H) {
  const mp = mountPoint(M); if (!mp || !(H >= 0)) return;
  const dz = H - mp.z; if (Math.abs(dz) < 1e-6) return;
  const T = TPL[M.template];
  if (M.template !== 'free' && T?.params) {
    const keys = T.params(M.params).map(q => q.k), k = ['h', 'b', 'h1'].find(q => keys.includes(q));
    if (k) { M.params[k] = rnd(Math.max(0, M.params[k] + dz), 0.01); if (k === 'h1' && keys.includes('h2')) M.params.h2 = rnd(Math.max(0.2, M.params.h2 + dz), 0.01); commit(); return; }
    detach();
  }
  M.wires.forEach(w => { w.z1 += dz; w.z2 += dz; }); commit();
}
function segsOf(w, segLen) {
  if (w.n > 0) return Math.round(w.n);
  const L = wlen(w); if (L <= segLen * 1.05) return 1;
  let k = Math.ceil(L / segLen); if (k % 2 === 0) k++; return k;
}
function segPlan(m) {
  const sl = C0 / fmax(m) / m.dens; let start = 0;
  return allWires(m).map((w, i) => { const n = segsOf(w, sl); const r = { tag: i + 1, n, start }; start += n; return r; });
}
const segIdx = (n, pos) => clamp(Math.floor(clamp(pos, 0, 100) / 100 * n) + 1, 1, n);

/* ================= Prüfung ================= */
function validate(m) {
  const E = [], Wn = [], lam = C0 / fmax(m), plan = segPlan(m), total = plan.reduce((a, p) => a + p.n, 0);
  if (!m.wires.length) E.push('Keine Drähte vorhanden.');
  if (!m.sources.length) E.push('Keine Quelle definiert.');
  const g = m.gnd.t !== 'free';
  allWires(m).forEach((w, i) => {
    const L = wlen(w), n = plan[i].n, r = w.d / 2000;
    if (!(L > 1e-5)) { E.push(`Draht ${i + 1} hat die Länge 0.`); return; }
    if (!(w.d > 0)) E.push(`Draht ${i + 1}: Durchmesser fehlt.`);
    if (g && (w.z1 < -1e-9 || w.z2 < -1e-9)) E.push(`Draht ${i + 1} liegt unter der Erdoberfläche (z < 0).`);
    if (g && Math.abs(w.z1) < 1e-6 && Math.abs(w.z2) < 1e-6) E.push(`Draht ${i + 1} liegt in der Bodenebene. NEC-2 kann das nicht: etwas anheben, z. B. 0,05 m.`);
    else if (m.gnd.t === 'real' && Math.min(w.z1, w.z2) > 1e-6 && Math.max(w.z1, w.z2) < 0.001 * lam && Math.abs(w.z2 - w.z1) < L * 0.5)
      Wn.push(`Draht ${i + 1} verläuft sehr dicht über dem Boden (< 0,001 λ). Ergebnisse dort mit Vorsicht genießen.`);
    const sl = L / n;
    if (sl > 0.1 * lam * 1.01 && w.n > 0) Wn.push(`Draht ${i + 1}: Segmente länger als 0,1 λ, Ergebnis ungenau.`);
    if (sl / r < 2) Wn.push(`Draht ${i + 1}: Segmente kürzer als 2 × Drahtradius, NEC wird ungenau.`);
  });
  const chk = (o, what) => { if (!(o.w >= 1 && o.w <= m.wires.length)) E.push(`${what}: Draht ${o.w} existiert nicht.`); };
  m.sources.forEach((s, i) => chk(s, `Quelle ${i + 1}`));
  m.loads.forEach((s, i) => chk(s, `Last ${i + 1}`));
  m.tls.forEach((t, i) => { chk({ w: t.w1 }, `Leitung ${i + 1}`); chk({ w: t.w2 }, `Leitung ${i + 1}`); });
  if (total > 3000) E.push(`${total} Segmente sind zu viele für den Browser (max. 3000). Segmentierung gröber stellen.`);
  else if (total > 1200) Wn.push(`${total} Segmente: Rechnung kann einige Sekunden dauern.`);
  return { E, W: Wn, total, plan };
}

/* ================= NEC-Eingabe erzeugen ================= */
function buildDeck(m, mode) {
  const plan = segPlan(m), L = [];
  L.push('CM ' + (m.name || TPL[m.template]?.n || 'Antenne').replace(/\s+/g, ' '));
  L.push('CM erzeugt mit Antennensimulator (nec2c/WebAssembly)', 'CE');
  const aw = allWires(m);
  if (aw.length > m.wires.length) L.splice(1, 0, `CM Draht ${aw.length}: Mast (Stahlrohr, geerdet)`);
  aw.forEach((w, i) => L.push(['GW', i + 1, plan[i].n, w.x1, w.y1, w.z1, w.x2, w.y2, w.z2, w.d / 2000].map((v, j) => j < 3 ? v : fx(v)).join(' ')));
  const g = m.gnd.t;
  L.push('GE ' + (g === 'free' ? 0 : 1));
  aw.forEach((w, i) => { const s = MATS[w.m]?.[1]; if (s) L.push(`LD 5 ${i + 1} 0 0 ${s}`); });
  m.loads.forEach(l => {
    const p = plan[l.w - 1], s = segIdx(p.n, l.pos);
    if (l.t === 'fix') L.push(`LD 4 ${p.tag} ${s} ${s} ${fx(l.R || 0)} ${fx(l.X || 0)}`);
    else L.push(`LD ${l.t === 'par' ? 1 : 0} ${p.tag} ${s} ${s} ${fx(l.R || 0)} ${fx((l.L || 0) * 1e-6)} ${fx((l.C || 0) * 1e-12)}`);
  });
  m.tls.forEach(t => {
    const a = plan[t.w1 - 1], b = plan[t.w2 - 1], sa = segIdx(a.n, t.p1), sb = segIdx(b.n, t.p2);
    let len = +t.len || 0;
    if (!len) { const pa = segCenter(m, t.w1 - 1, sa, a.n), pb = segCenter(m, t.w2 - 1, sb, b.n); len = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]); }
    len /= (+t.vf || 1);
    L.push(`TL ${a.tag} ${sa} ${b.tag} ${sb} ${fx((t.x ? -1 : 1) * t.z0)} ${fx(len)} 0 0 0 0`);
  });
  if (g === 'perfect') L.push('GN 1');
  if (g === 'real') L.push(`GN ${m.gnd.fast ? 0 : 2} 0 0 0 ${fx(m.gnd.e)} ${fx(m.gnd.s)}`);
  m.sources.forEach(s => {
    const p = plan[s.w - 1], a = (s.ph || 0) * D2R, mg = s.mag ?? 1;
    L.push(`EX 0 ${p.tag} ${segIdx(p.n, s.pos)} 0 ${fx(mg * Math.cos(a))} ${fx(mg * Math.sin(a))}`);
  });
  if (mode === 'sweep') {
    const n = Math.max(2, Math.round(m.sw.n)), st = (m.sw.b - m.sw.a) / (n - 1);
    L.push('PT -1', `FR 0 ${n} 0 0 ${fx(m.sw.a)} ${fx(st)}`, 'XQ 0');
  } else if (mode === 'z') {
    L.push('PT -1', `FR 0 1 0 0 ${fx(m.f)} 0`, 'XQ 0');
  } else {
    L.push(`FR 0 1 0 0 ${fx(m.f)} 0`);
    L.push(g === 'free' ? 'RP 0 61 72 1000 0 0 3 5' : 'RP 0 46 72 1000 0 0 2 5');
  }
  L.push('EN');
  return { text: L.join('\n') + '\n', plan };
}
function segCenter(m, wi, s, n) {
  const w = m.wires[wi], t = (s - 0.5) / n;
  return [w.x1 + (w.x2 - w.x1) * t, w.y1 + (w.y2 - w.y1) * t, w.z1 + (w.z2 - w.z1) * t];
}

/* ================= NEC-Ausgabe lesen ================= */
function parseOut(txt) {
  const L = txt.split('\n'), r = { freqs: [], pat: [], cur: [], pw: {} };
  let cf = null;
  for (let i = 0; i < L.length; i++) {
    const s = L[i];
    let mm = s.match(/FREQUENCY\s*[:=]\s*([-\d.E+]+)\s*MHZ/i);
    if (mm) { cf = { f: +mm[1], inp: [] }; r.freqs.push(cf); continue; }
    if (s.includes('ANTENNA INPUT PARAMETERS')) {
      i += 3;
      for (; i < L.length && L[i].trim(); i++) { const t = L[i].trim().split(/\s+/).map(Number); if (t.length >= 10 && cf) cf.inp.push({ tag: t[0], seg: t[1], r: t[6], x: t[7] }); }
      continue;
    }
    if (s.includes('CURRENTS AND LOCATION')) {
      i += 5; r.cur = [];
      for (; i < L.length && L[i].trim(); i++) { const t = L[i].trim().split(/\s+/).map(Number); if (t.length >= 10) r.cur.push(t[8]); }
      continue;
    }
    if (s.includes('RADIATION PATTERNS')) {
      i += 4;
      for (; i < L.length && L[i].trim(); i++) { const t = L[i].trim().split(/\s+/).slice(0, 5).map(Number); if (t.every(Number.isFinite)) r.pat.push(t); }
      continue;
    }
    if ((mm = s.match(/INPUT POWER\s*=\s*([-\d.E+]+)/))) r.pw.pin = +mm[1];
    if ((mm = s.match(/STRUCTURE LOSS\s*=\s*([-\d.E+]+)/))) r.pw.sl = +mm[1];
    if ((mm = s.match(/NETWORK LOSS\s*=\s*([-\d.E+]+)/))) r.pw.nl = +mm[1];
    if ((mm = s.match(/EFFICIENCY\s*=\s*([-\d.E+]+)/))) r.pw.eff = +mm[1];
  }
  return r;
}
function necError(out) {
  const L = out.split('\n'); const hit = L.findIndex(l => /ERROR|NOT ALLOWED|EXCEEDS/i.test(l));
  if (hit < 0) return L.slice(-6).join('\n').trim();
  return L.slice(hit, hit + 3).join('\n').trim();
}

/* ================= Auswertung ================= */
const gam = (r, x, z0) => { const dr = r + z0, nr = r - z0, d = dr * dr + x * x; return [(nr * dr + x * x) / d, (x * dr - nr * x) / d]; };
const swrOf = (r, x, z0) => { const [a, b] = gam(r, x, z0), g = Math.hypot(a, b); return g >= 1 ? Infinity : (1 + g) / (1 - g); };

function analyzePattern(rows, freeSpace) {
  const dth = freeSpace ? 3 : 2, nth = freeSpace ? 61 : 46, nph = 72, dph = 5;
  const G = [], V = [], H = [];
  for (let t = 0; t < nth; t++) { G.push(new Float32Array(nph).fill(-999)); V.push(new Float32Array(nph).fill(-999)); H.push(new Float32Array(nph).fill(-999)); }
  for (const [th, ph, v, h, tot] of rows) {
    const ti = Math.round(th / dth), pj = Math.round(ph / dph) % nph;
    if (ti >= 0 && ti < nth) { G[ti][pj] = tot; V[ti][pj] = v; H[ti][pj] = h; }
  }
  let gm = -1e9, tm = 0, pm = 0;
  const elA = t => Math.abs(90 - t * dth);
  for (let t = 0; t < nth; t++) for (let p = 0; p < nph; p++) { const v = G[t][p]; if (v > gm + 0.01 || (Math.abs(v - gm) <= 0.01 && elA(t) < elA(tm))) { if (v > gm) gm = v; tm = t; pm = p; } }
  const pb = (pm + nph / 2) % nph;
  const el = t => 90 - t * dth;
  const fb = G[tm][pm] - G[tm][pb];
  // Öffnungswinkel Azimut
  const bw = (arr, i0, step, circ) => {
    const lim = gm - 3; let a = null, b = null; const n = arr.length;
    for (let k = 1; k < n; k++) { const i = circ ? (i0 + k) % n : i0 + k; if (!circ && i >= n) break; if (arr[i] < lim) { const pr = circ ? (i - 1 + n) % n : i - 1; a = (k - 1 + (arr[pr] - lim) / (arr[pr] - arr[i])) * step; break; } if (circ && k > n / 2) break; }
    for (let k = 1; k < n; k++) { const i = circ ? (i0 - k + n) % n : i0 - k; if (!circ && i < 0) break; if (arr[i] < lim) { const pr = circ ? (i + 1) % n : i + 1; b = (k - 1 + (arr[pr] - lim) / (arr[pr] - arr[i])) * step; break; } if (circ && k > n / 2) break; }
    return [a, b];
  };
  const [a1, a2] = bw(G[tm], pm, dph, true);
  const azBW = a1 != null && a2 != null ? a1 + a2 : null;
  const colE = G.map(r => r[pm]);
  const [e1, e2] = bw(colE, tm, dth, false);
  const elBW = e1 != null || e2 != null ? (e1 ?? tm * dth) + (e2 ?? (freeSpace ? 180 : 90) - tm * dth) : null;
  return { G, V, H, gm, tm, pm, pb, dth, dph, nth, nph, elMax: el(tm), azMax: pm * dph, fb, azBW, elBW, free: freeSpace };
}

/* ================= Rechenkern ================= */
const engine = {
  w: null, ready: null, jobs: new Map(), seq: 0, bytes: null, mainRun: null,
  async init() {
    const b64 = $('#wasm').textContent.trim(), bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const ds = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
    this.bytes = new Uint8Array(await new Response(ds).arrayBuffer());
    this.start();
    return this.ready;
  },
  start() {
    const src = $('#wk').textContent;
    try {
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      this.w = new Worker(url);
      this.ready = new Promise((res, rej) => {
        this.w.onmessage = e => {
          const d = e.data;
          if (d.ready) return res();
          const j = this.jobs.get(d.id); if (j) { this.jobs.delete(d.id); j.res(d); }
        };
        this.w.onerror = e => { rej(e); this.fallback(); };
      });
      this.w.postMessage({ wasm: this.bytes.slice() });
    } catch (e) { this.fallback(); }
  },
  fallback() {
    if (this.mainRun) return;
    const fn = new Function($('#wk').textContent + ';return runNec;')(), mod = new WebAssembly.Module(this.bytes);
    this.mainRun = deck => { const t = performance.now(); const r = fn(mod, deck); r.ms = performance.now() - t; return r; };
    this.w = null; this.ready = Promise.resolve();
  },
  async run(deck) {
    if (!this.boot) throw new Error('Rechenkern nicht geladen');
    await this.boot;
    if (this.mainRun) return new Promise(res => setTimeout(() => res(this.mainRun(deck)), 10));
    return this.ready.then(() => new Promise((res, rej) => { const id = ++this.seq; this.jobs.set(id, { res, rej }); this.w.postMessage({ id, deck }); }));
  },
  cancel() {
    if (!this.w) return;
    this.w.terminate(); for (const j of this.jobs.values()) j.rej(new Error('abgebrochen')); this.jobs.clear(); this.start();
  }
};

/* ================= Zustand, Verlauf ================= */
const hist = { a: [], i: -1 };
function commit(opts = {}) {
  if (M.template !== 'free' && TPL[M.template]?.build) applyTemplate(M);
  const s = JSON.stringify(M);
  if (hist.a[hist.i] !== s) { hist.a.splice(hist.i + 1); hist.a.push(s); if (hist.a.length > 150) hist.a.shift(); hist.i = hist.a.length - 1; }
  store.set('antsim.last', M);
  renderAll(opts);
  schedule();
}
function undo(d) {
  const j = hist.i + d; if (j < 0 || j >= hist.a.length) return;
  hist.i = j; M = JSON.parse(hist.a[j]); store.set('antsim.last', M); renderAll(); schedule();
}

/* ================= Rechnen ================= */
const R = { full: null, sweep: null, key: '', swKey: '' };
let tmr = 0, running = false, pending = false, pendSweep = false;
const keyOf = m => JSON.stringify([allWires(m), m.sources, m.loads, m.tls, m.gnd, m.f, m.dens]);
const swKeyOf = m => JSON.stringify([allWires(m), m.sources, m.loads, m.tls, m.gnd, m.sw, m.dens]);
function schedule() { if (!$('#auto').checked) return; clearTimeout(tmr); tmr = setTimeout(() => runAll(true), 380); }
function status(t, cls) { const e = $('#status'); e.textContent = t; e.style.color = cls ? `var(--${cls})` : ''; }
function showMsgs(v) {
  $('#msgs').innerHTML = v.E.map(t => `<div class="msg e">${esc(t)}</div>`).join('') + v.W.map(t => `<div class="msg w">${esc(t)}</div>`).join('');
}
async function runAll(withSweep, onlySweep) {
  if (running) { pending = true; pendSweep = pendSweep || withSweep; return; }
  running = true; $('#bStop').hidden = false;
  try {
    do {
      pending = false;
      const v = validate(M); showMsgs(v);
      if (v.E.length) { status('Modell enthält Fehler, siehe Hinweise.', 'err'); break; }
      if (!onlySweep) { const ok = await doFull(); if (!ok) break; if (pending) continue; }
      if (withSweep && (onlySweep || v.total <= 700)) await doSweep();
      onlySweep = false; withSweep = withSweep || pendSweep; pendSweep = false;
    } while (pending);
  } catch (e) { status(e.message === 'abgebrochen' ? 'Abgebrochen.' : 'Fehler: ' + e.message, 'err'); }
  finally { running = false; $('#bStop').hidden = true; }
}
async function doFull() {
  const m = clone(M), d = buildDeck(m, 'full'), k = keyOf(m);
  status('Rechne Strahlungsdiagramm …');
  const r = await engine.run(d.text);
  $('#deckTxt').textContent = d.text; $('#outTxt').textContent = r.out || r.err;
  const p = parseOut(r.out);
  if (r.code !== 0 || !p.freqs.length || !p.freqs[0].inp.length) { status('NEC meldet einen Fehler.', 'err'); $('#msgs').insertAdjacentHTML('beforeend', `<div class="msg e">NEC: ${esc(necError(r.out || r.err))}</div>`); return false; }
  const pat = analyzePattern(p.pat, m.gnd.t === 'free');
  R.full = { m, plan: d.plan, p, pat, inp: p.freqs[0].inp, ms: r.ms }; R.key = k;
  status(`Fertig: ${validate(m).total} Segmente, ${fmt(r.ms / 1000, 2)} s`, 'ok');
  renderResults();
  return true;
}
async function doSweep() {
  const m = clone(M), d = buildDeck(m, 'sweep');
  status(`Sweep über ${m.sw.n} Frequenzen …`);
  const r = await engine.run(d.text), p = parseOut(r.out);
  if (r.code !== 0 || !p.freqs.length) { status('Sweep: NEC meldet einen Fehler.', 'err'); return; }
  R.sweep = { m, pts: p.freqs.filter(f => f.inp.length).map(f => ({ f: f.f, r: f.inp[0].r, x: f.inp[0].x, all: f.inp })) }; R.swKey = swKeyOf(m);
  status(`Sweep fertig (${fmt(r.ms / 1000, 2)} s)`, 'ok');
  renderSweep();
}
async function tune() {
  const T = TPL[M.template]; if (!T?.tune) return;
  const k = T.tune, def = T.params(M.params).find(q => q.k === k);
  const evalX = async v => {
    const mm = clone(M); mm.params[k] = v; applyTemplate(mm);
    const r = await engine.run(buildDeck(mm, 'z').text), inp = parseOut(r.out).freqs[0]?.inp[0];
    if (!inp) throw new Error('keine Impedanz erhalten');
    return inp.x;
  };
  status('Trimme auf Resonanz …');
  try {
    let x0 = M.params[k], f0 = await evalX(x0), x1 = x0 * (f0 > 0 ? 0.97 : 1.03), f1 = await evalX(x1);
    for (let it = 0; it < 14 && Math.abs(f1) > 0.2; it++) {
      let x2 = Math.abs(f1 - f0) < 1e-9 ? x1 * 1.01 : x1 - f1 * (x1 - x0) / (f1 - f0);
      x2 = clamp(x2, Math.max(def.min, x1 * 0.75), Math.min(def.max, x1 * 1.25));
      x0 = x1; f0 = f1; x1 = x2; f1 = await evalX(x1);
      status(`Trimme … ${def.n} = ${fmt(x1, 3)} m, X = ${fmt(f1, 1)} Ω`);
    }
    M.params[k] = rnd(x1, 0.001); commit(); runAll(true);
  } catch (e) { status('Trimmen fehlgeschlagen: ' + e.message, 'err'); }
}

/* ================= Oberfläche: Vorlagen ================= */
function renderTplList() {
  $('#tplList').innerHTML = Object.entries(TPL).map(([id, t]) =>
    `<button data-t="${id}" aria-pressed="${M.template === id}"><svg viewBox="0 0 44 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="${t.icon}"/></svg><span>${esc(t.n)}</span></button>`).join('');
}
function paramRow(q, v) {
  if (q.type === 'mat') return `<label class="f"><span>${esc(q.n)}</span><select data-pk="${q.k}">${Object.entries(MATS).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x[0]}</option>`).join('')}</select></label>`;
  if (q.type === 'sel') return `<label class="f"><span>${esc(q.n)}</span><select data-pk="${q.k}">${q.opts.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  const lam = C0 / M.f, hint = q.u === 'm' && v > 0 ? ` <small>${fmt(v / lam, 3)} λ</small>` : '';
  return `<div class="prow"><div class="ph"><b>${esc(q.n)}</b><span class="note" data-hint="${q.k}">${q.u ? esc(q.u) : ''}${hint}</span></div>
    <div class="pv"><input type="range" data-pk="${q.k}" min="${q.min}" max="${q.max}" step="${q.st}" value="${v}" aria-label="${esc(q.n)}"><input type="number" data-pk="${q.k}" min="${q.min}" max="${q.max}" step="${q.st}" value="${v}" aria-label="${esc(q.n)} ${esc(q.u)}"></div></div>`;
}
function renderTplBody() {
  const T = TPL[M.template], b = $('#tplBody');
  if (M.template === 'free') {
    b.innerHTML = `<h2 style="font-size:26px">Freie Geometrie</h2><p class="desc">${esc(T.desc)}${M.from ? ` Abgeleitet von der Vorlage „${esc(M.from)}“.` : ''}</p>
    <p class="note">${M.wires.length} Drähte, ${M.sources.length} Quelle(n), ${M.loads.length} Last(en). Bearbeiten unter „Drähte“ und „Speisung &amp; Lasten“.</p>`;
    return;
  }
  b.innerHTML = `<h2 style="font-size:26px">${esc(T.n)}</h2><p class="desc">${esc(T.desc)}</p>
    ${T.params(M.params).map(q => paramRow(q, M.params[q.k])).join('')}
    ${T.info ? `<p class="note" id="tplInfo">${T.info(M.params)}</p>` : ''}
    <div class="row" style="margin-top:10px">
      ${T.tune ? `<button class="btn sm" id="bTune" title="Variiert „${esc(T.params(M.params).find(q => q.k === T.tune).n)}“, bis X = 0 bei der Rechenfrequenz">Auf Resonanz trimmen</button>` : ''}
      <button class="btn sm" id="bRescale" title="Alle Maße für die aktuelle Rechenfrequenz neu vorschlagen">Startwerte für ${fmt(M.f, 3)} MHz</button>
      <button class="btn sm" id="bDetach" title="Drähte übernehmen und frei bearbeiten">Als freie Geometrie bearbeiten</button>
    </div>`;
}
$('#tplList').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) setTemplate(b.dataset.t); });
$('#tplBody').addEventListener('input', e => {
  const k = e.target.dataset.pk; if (!k) return;
  const q = TPL[M.template].params(M.params).find(x => x.k === k);
  let v = e.target.value;
  if (!q.type) { v = parseFloat(String(v).replace(',', '.')); if (!Number.isFinite(v)) return; if (q.int) v = Math.round(v); }
  M.params[k] = v;
  const structural = q.type === 'sel' || k === 'n';
  if (!q.type) $$(`#tplBody [data-pk="${k}"]`).forEach(i => { if (i !== e.target) i.value = v; });
  if (structural) commit(); else { applyTemplate(M); if (q.u === 'm') updHint(k, v); const ti = $('#tplInfo'); if (ti) ti.textContent = TPL[M.template].info(M.params); quickRefresh(); }
});
$('#tplBody').addEventListener('change', e => { if (e.target.dataset.pk) commit({ keepTpl: true }); });
$('#tplBody').addEventListener('click', e => {
  if (e.target.id === 'bTune') tune();
  if (e.target.id === 'bRescale') { M.params = TPL[M.template].def(C0 / M.f); commit(); }
  if (e.target.id === 'bDetach') { detach(); commit(); }
});
function updHint(k, v) { const h = $(`#tplBody [data-hint="${k}"]`); if (h && v > 0) h.innerHTML = `m <small>${fmt(v / (C0 / M.f), 3)} λ</small>`; }
function quickRefresh() { drawGeo(); segInfo(); store.set('antsim.last', M); schedule(); }

/* ================= Oberfläche: Tabellen ================= */
const num = v => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : 0; };
const matSel = (v, a) => `<select ${a}>${Object.entries(MATS).map(([k, x]) => `<option value="${k}"${k === v ? ' selected' : ''}>${x[0]}</option>`).join('')}</select>`;
const inp = (v, a, w = 64) => `<input type="number" step="any" value="${v ?? ''}" ${a} style="width:${w}px">`;
function banner() {
  return M.template === 'free' ? `Freie Geometrie${M.from ? ` (aus „${esc(M.from)}“)` : ''}.`
    : `Werte stammen aus der Vorlage „${esc(TPL[M.template].n)}“. Änderungen hier lösen das Modell von der Vorlage.`;
}
function renderWires() {
  $('#wireBanner').innerHTML = banner();
  const plan = segPlan(M);
  $('#wTab').innerHTML = `<tr><th>#</th><th>X1</th><th>Y1</th><th>Z1</th><th>X2</th><th>Y2</th><th>Z2</th><th>Ø mm</th><th>Seg</th><th>Material</th><th></th></tr>` +
    M.wires.map((w, i) => `<tr><th>${i + 1}</th>${['x1', 'y1', 'z1', 'x2', 'y2', 'z2'].map(k => `<td>${inp(+w[k].toFixed(4), `data-w="${i}" data-k="${k}"`)}</td>`).join('')}
      <td>${inp(w.d, `data-w="${i}" data-k="d"`, 52)}</td><td>${inp(w.n || '', `data-w="${i}" data-k="n" placeholder="${plan[i].n}"`, 46)}</td>
      <td>${matSel(w.m, `data-w="${i}" data-k="m"`)}</td><td><button class="x" data-delw="${i}" aria-label="Draht ${i + 1} löschen">×</button></td></tr>`).join('');
  segInfo();
}
function segInfo() {
  const v = validate(M), lam = C0 / fmax(M);
  $('#segInfo').textContent = `${M.wires.length} Drähte, ${v.total} Segmente. Ziel-Segmentlänge ${fmt(lam / M.dens, 3)} m bei ${fmt(fmax(M), 3)} MHz.`;
}
$('#wTab').addEventListener('change', e => {
  const t = e.target, i = +t.dataset.w, k = t.dataset.k; if (k == null) return;
  detach();
  const w = M.wires[i];
  if (k === 'm') w.m = t.value; else if (k === 'n') w.n = Math.max(0, Math.round(num(t.value))); else w[k] = num(t.value);
  commit();
});
$('#wTab').addEventListener('click', e => { const b = e.target.closest('[data-delw]'); if (!b) return; detach(); const i = +b.dataset.delw; M.wires.splice(i, 1); fixRefs(i); commit(); });
function fixRefs(i) {
  const n = i + 1;
  M.sources = M.sources.filter(s => s.w !== n).map(s => ({ ...s, w: s.w > n ? s.w - 1 : s.w }));
  M.loads = M.loads.filter(s => s.w !== n).map(s => ({ ...s, w: s.w > n ? s.w - 1 : s.w }));
  M.tls = M.tls.filter(t => t.w1 !== n && t.w2 !== n).map(t => ({ ...t, w1: t.w1 > n ? t.w1 - 1 : t.w1, w2: t.w2 > n ? t.w2 - 1 : t.w2 }));
}
$('#bAddW').onclick = () => { detach(); const l = C0 / M.f; M.wires.push(W(-l / 4, 0, 10, l / 4, 0, 10, 2, 'cu')); if (!M.sources.length) M.sources.push(S(M.wires.length, 50)); commit(); };
$('#bAddWc').onclick = () => { detach(); const p = M.wires.at(-1); if (!p) return $('#bAddW').onclick(); M.wires.push(W(p.x2, p.y2, p.z2, p.x2 + (p.x2 - p.x1), p.y2 + (p.y2 - p.y1), p.z2 + (p.z2 - p.z1), p.d, p.m)); commit(); };
$('#bClrW').onclick = () => { detach(); M.wires = []; M.sources = []; M.loads = []; M.tls = []; commit(); };
$('#bMove').onclick = () => { $('#moveBox').hidden = !$('#moveBox').hidden; };
$('#bMoveGo').onclick = () => { detach(); const dx = num($('#mvx').value), dy = num($('#mvy').value), dz = num($('#mvz').value); M.wires.forEach(w => { w.x1 += dx; w.x2 += dx; w.y1 += dy; w.y2 += dy; w.z1 += dz; w.z2 += dz; }); commit(); };
$('#segDens').onchange = e => { M.dens = +e.target.value; commit(); };

function renderFeed() {
  $('#feedBanner').innerHTML = banner();
  const wsel = (v, a) => `<select ${a}>${M.wires.map((_, i) => `<option value="${i + 1}"${i + 1 === v ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>`;
  $('#sTab').innerHTML = `<tr><th>#</th><th>Draht</th><th>Pos %</th><th>U (V)</th><th>Phase °</th><th></th></tr>` + M.sources.map((s, i) =>
    `<tr><th>${i + 1}</th><td>${wsel(s.w, `data-s="${i}" data-k="w"`)}</td><td>${inp(s.pos, `data-s="${i}" data-k="pos"`, 60)}</td><td>${inp(s.mag ?? 1, `data-s="${i}" data-k="mag"`, 56)}</td><td>${inp(s.ph || 0, `data-s="${i}" data-k="ph"`, 60)}</td><td><button class="x" data-dels="${i}" aria-label="Quelle löschen">×</button></td></tr>`).join('');
  $('#lTab').innerHTML = `<tr><th>Draht</th><th>Pos %</th><th>Typ</th><th>R Ω</th><th>L µH</th><th>C pF</th><th>X Ω</th><th></th></tr>` + M.loads.map((l, i) =>
    `<tr><td>${wsel(l.w, `data-l="${i}" data-k="w"`)}</td><td>${inp(l.pos, `data-l="${i}" data-k="pos"`, 54)}</td>
    <td><select data-l="${i}" data-k="t"><option value="ser"${l.t === 'ser' ? ' selected' : ''}>Serie</option><option value="par"${l.t === 'par' ? ' selected' : ''}>Parallel</option><option value="fix"${l.t === 'fix' ? ' selected' : ''}>Fest R+jX</option></select></td>
    <td>${inp(l.R || 0, `data-l="${i}" data-k="R"`, 56)}</td><td>${l.t === 'fix' ? '' : inp(l.L || 0, `data-l="${i}" data-k="L"`, 56)}</td><td>${l.t === 'fix' ? '' : inp(l.C || 0, `data-l="${i}" data-k="C"`, 56)}</td>
    <td>${l.t === 'fix' ? inp(l.X || 0, `data-l="${i}" data-k="X"`, 56) : ''}</td><td><button class="x" data-dell="${i}" aria-label="Last löschen">×</button></td></tr>`).join('');
  $('#tTab').innerHTML = `<tr><th>Draht A</th><th>Pos %</th><th>Draht B</th><th>Pos %</th><th>Z₀ Ω</th><th>Länge m</th><th>VF</th><th>gekreuzt</th><th></th></tr>` + M.tls.map((t, i) =>
    `<tr><td>${wsel(t.w1, `data-t="${i}" data-k="w1"`)}</td><td>${inp(t.p1, `data-t="${i}" data-k="p1"`, 54)}</td><td>${wsel(t.w2, `data-t="${i}" data-k="w2"`)}</td><td>${inp(t.p2, `data-t="${i}" data-k="p2"`, 54)}</td>
    <td>${inp(t.z0, `data-t="${i}" data-k="z0"`, 56)}</td><td>${inp(t.len || 0, `data-t="${i}" data-k="len"`, 60)}</td><td>${inp(t.vf ?? 1, `data-t="${i}" data-k="vf"`, 50)}</td>
    <td style="text-align:center"><input type="checkbox" data-t="${i}" data-k="x"${t.x ? ' checked' : ''} style="width:18px;height:18px"></td><td><button class="x" data-delt="${i}" aria-label="Leitung löschen">×</button></td></tr>`).join('');
}
$('#pFeed').addEventListener('change', e => {
  const t = e.target, k = t.dataset.k; if (!k) return;
  detach();
  const arr = t.dataset.s != null ? M.sources[+t.dataset.s] : t.dataset.l != null ? M.loads[+t.dataset.l] : M.tls[+t.dataset.t];
  if (k === 't') arr.t = t.value; else if (k === 'x') arr.x = t.checked; else arr[k] = num(t.value);
  commit();
});
$('#pFeed').addEventListener('click', e => {
  const b = e.target.closest('[data-dels],[data-dell],[data-delt]'); if (!b) return; detach();
  if (b.dataset.dels != null) M.sources.splice(+b.dataset.dels, 1);
  if (b.dataset.dell != null) M.loads.splice(+b.dataset.dell, 1);
  if (b.dataset.delt != null) M.tls.splice(+b.dataset.delt, 1);
  commit();
});
$('#bAddS').onclick = () => { if (!M.wires.length) return; detach(); M.sources.push(S(1, 50)); commit(); };
$('#bAddL').onclick = () => { if (!M.wires.length) return; detach(); M.loads.push({ w: 1, pos: 50, t: 'ser', R: 0, L: 10, C: 0, X: 0 }); commit(); };
$('#bAddT').onclick = () => { if (M.wires.length < 1) return; detach(); M.tls.push({ w1: 1, p1: 50, w2: Math.min(2, M.wires.length), p2: 50, z0: 50, len: 0, vf: 0.66, x: false }); commit(); };

/* ================= Oberfläche: Frequenz & Boden ================= */
$('#band').innerHTML = '<option value="">– Band wählen –</option>' + BANDS.map((b, i) => `<option value="${i}">${b[0]} (${b[1]}–${b[2]} MHz)</option>`).join('');
$('#soil').innerHTML = SOILS.map(s => `<option value="${s[0]}">${s[1]}${s[2] != null ? ` (εr ${s[2]}, σ ${s[3]})` : ''}</option>`).join('');
function renderEnv() {
  $('#freq').value = M.f; $('#swA').value = M.sw.a; $('#swB').value = M.sw.b; $('#swN').value = M.sw.n; $('#z0').value = M.z0;
  const bi = BANDS.findIndex(b => M.f >= b[1] - 1e-9 && M.f <= b[2] + 1e-9); $('#band').value = bi >= 0 ? bi : '';
  $$('input[name=gnd]').forEach(r => r.checked = r.value === M.gnd.t);
  $('#soilBox').hidden = M.gnd.t !== 'real';
  $('#soil').value = M.gnd.soil; $('#eps').value = M.gnd.e; $('#sig').value = M.gnd.s; $('#fastG').checked = !!M.gnd.fast;
  $('#segDens').value = M.dens;
  const sc = M.scene;
  $$('[data-sc]').forEach(e => { const v = sc[e.dataset.sc]; if (e.type === 'checkbox') e.checked = !!v; else e.value = v; });
  $('#mastBox').hidden = !sc.mast; $('#houseBox').hidden = !sc.house;
  const mp = mountPoint(M); if (document.activeElement !== $('#mountH')) $('#mountH').value = mp ? +mp.z.toFixed(2) : '';
}
$('#pEnv').addEventListener('change', e => {
  const k = e.target.dataset.sc; if (!k) return;
  M.scene[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' ? e.target.value : num(e.target.value);
  if (k === 'md') M.scene.md = clamp(M.scene.md, 5, 400);
  commit();
});
$('#bMount').onclick = () => setMountHeight(num($('#mountH').value));
$('#band').onchange = e => { const b = BANDS[+e.target.value]; if (!b) return; M.f = b[3]; M.sw = { a: b[1], b: b[2], n: M.sw.n }; commit(); if (M.template !== 'free') status(`Tipp: „Startwerte für ${fmt(M.f, 3)} MHz“ passt die Maße der Vorlage an das neue Band an.`); };
$('#freq').onchange = e => { const v = num(e.target.value); if (v > 0) { M.f = v; if (v < M.sw.a || v > M.sw.b) { const w = (M.sw.b - M.sw.a) / 2 || v * 0.02; M.sw.a = +(v - w).toFixed(4); M.sw.b = +(v + w).toFixed(4); } } commit(); };
$('#swA').onchange = e => { M.sw.a = num(e.target.value); commit(); };
$('#swB').onchange = e => { M.sw.b = num(e.target.value); commit(); };
$('#swN').onchange = e => { M.sw.n = clamp(Math.round(num(e.target.value)), 2, 201); commit(); };
$('#z0').onchange = e => { M.z0 = Math.max(1, num(e.target.value)); renderAll(); };
$('#gndRadios').onchange = e => { M.gnd.t = e.target.value; commit(); };
$('#soil').onchange = e => { const s = SOILS.find(x => x[0] === e.target.value); M.gnd.soil = s[0]; if (s[2] != null) { M.gnd.e = s[2]; M.gnd.s = s[3]; } commit(); };
$('#eps').onchange = e => { M.gnd.e = Math.max(1, num(e.target.value)); M.gnd.soil = 'custom'; commit(); };
$('#sig').onchange = e => { M.gnd.s = Math.max(0, num(e.target.value)); M.gnd.soil = 'custom'; commit(); };
$('#fastG').onchange = e => { M.gnd.fast = e.target.checked; commit(); };

/* ================= Ergebnisse ================= */
function renderKpis() {
  const F = R.full, el = $('#kpis');
  if (!F) { el.innerHTML = `<div class="kpi"><small>Ergebnis</small><b>–</b><i>noch nicht gerechnet</i></div>`; return; }
  const z = F.inp[0], s = swrOf(z.r, z.x, M.z0), pt = F.pat, stale = R.key !== keyOf(M);
  const items = [
    ['Impedanz', `${fmt(z.r, 1)} ${z.x < 0 ? '−' : '+'} j${fmt(Math.abs(z.x), 1)}`, `Ω bei ${fmt(F.m.f, 3)} MHz${F.inp.length > 1 ? ` · Quelle 1 von ${F.inp.length}` : ''}`],
    ['SWR', s > 99 ? '> 99' : fmt(s, 2), `bezogen auf ${fmt(M.z0, M.z0 % 1 ? 1 : 0)} Ω`],
    ['Max. Gewinn', fmt(pt.gm, 2), 'dBi', true],
    ['Abstrahlwinkel', `${fmt(pt.elMax, 0)}°`, `Azimut ${fmt(pt.azMax, 0)}°`],
    ['Vor/Rück', fmt(pt.fb, 1), 'dB'],
    ['Öffnungswinkel', pt.azBW ? `${fmt(pt.azBW, 0)}°` : 'rundum', `Elevation ${pt.elBW ? fmt(pt.elBW, 0) + '°' : '–'}`],
    ['Wirkungsgrad', fmt(F.p.pw.eff, 1), `% ${F.m.gnd.t === 'real' ? '(ohne Bodenverluste)' : ''}`]
  ];
  el.innerHTML = items.map(([a, b, c, h]) => `<div class="kpi"${stale ? ' style="opacity:.55" title="Modell wurde geändert, Ergebnis veraltet"' : ''}><small>${a}</small><b${h ? ' class="hi"' : ''}>${b}</b> <i>${c}</i></div>`).join('');
}
function renderResults() { renderKpis(); drawGeo(); drawPatterns(); draw3d(); renderMatch(); drawRange(); }
function renderSweep() { drawSwr(); }

/* ================= Zeichnen: Hilfen ================= */
function prep(cv) {
  const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
  if (!W || !H) return null;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  c.font = '12px "Instrument Sans", system-ui, sans-serif'; c.lineJoin = 'round'; c.lineCap = 'round';
  return { c, W, H };
}
const mix = (a, b, t) => { const p = s => s.match(/[\d.]+/g).map(Number), A = p(a), B = p(b); return `rgb(${A.slice(0, 3).map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };

/* ---- 3D-Kamera ---- */
function makeCam(fig, draw, def) {
  const cam = { ...def };
  let drag = null; const pts = new Map();
  fig.addEventListener('pointerdown', e => { fig.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, z: cam.zoom, d: null }; if (pts.size === 2) { const [a, b] = [...pts.values()]; drag.d = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  fig.addEventListener('pointermove', e => {
    if (!drag || !pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && drag.d) { const [a, b] = [...pts.values()]; cam.zoom = clamp(drag.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.d, 0.2, 20); }
    else { cam.yaw = drag.yaw - (e.clientX - drag.x) * 0.01; cam.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.01, -0.2, Math.PI / 2); }
    draw();
  });
  const up = e => { pts.delete(e.pointerId); if (!pts.size) drag = null; };
  fig.addEventListener('pointerup', up); fig.addEventListener('pointercancel', up);
  fig.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.0015), 0.2, 20); draw(); }, { passive: false });
  fig.addEventListener('dblclick', () => { Object.assign(cam, def); draw(); });
  return cam;
}
function projector(cam, W, H, ctr, ext) {
  const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const s = Math.min(W, H) * 0.42 / (ext || 1) * cam.zoom;
  return (x, y, z) => {
    x -= ctr[0]; y -= ctr[1]; z -= ctr[2];
    const x1 = x * cy - y * sy, y1 = x * sy + y * cy;
    return [W / 2 + x1 * s, H / 2 - (z * cp + y1 * sp) * s, y1 * cp - z * sp];
  };
}

/* ---- Geometrie ---- */
const camGeo = makeCam($('#figGeo'), () => drawGeo(), { yaw: -0.65, pitch: 0.42, zoom: 1 });
function drawGeo() {
  const g = prep($('#cGeo')); if (!g) return;
  const { c, W, H } = g, m = M;
  if (!m.wires.length) { c.fillStyle = col('--mute'); c.fillText('Keine Drähte – Vorlage wählen oder Drähte eingeben.', 16, 40); $('#lgGeo').textContent = ''; return; }
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const ext3 = p => p.forEach((v, i) => { mn[i] = Math.min(mn[i], v); mx[i] = Math.max(mx[i], v); });
  m.wires.forEach(w => [[w.x1, w.y1, w.z1], [w.x2, w.y2, w.z2]].forEach(ext3));
  const amn = [...mn], amx = [...mx], gnd = m.gnd.t !== 'free';
  const mastW = mastWire(m), house = gnd && m.scene?.house ? houseFaces(m) : null;
  if (mastW) ext3([mastW.x1, mastW.y1, 0]);
  if (house) house.forEach(f => f.pts.forEach(ext3));
  if (gnd) mn[2] = Math.min(mn[2], 0);
  const ctr = mn.map((v, i) => (v + mx[i]) / 2), ext = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2], 0.1) * 0.62;
  const pr = projector(camGeo, W, H, ctr, ext), ink = col('--ink'), mute = col('--mute'), acc = col('--acc'), gridc = col('--grid'), c2 = col('--c2');
  // Boden
  if (gnd) {
    const sx = Math.max(mx[0] - mn[0], mx[1] - mn[1], 1) * 0.75, st = niceStep(sx / 4);
    const x0 = Math.floor((ctr[0] - sx) / st) * st, y0 = Math.floor((ctr[1] - sx) / st) * st;
    c.strokeStyle = gridc; c.lineWidth = 1;
    for (let x = x0; x <= ctr[0] + sx; x += st) { const a = pr(x, y0, 0), b = pr(x, ctr[1] + sx, 0); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    for (let y = y0; y <= ctr[1] + sx; y += st) { const a = pr(x0, y, 0), b = pr(ctr[0] + sx, y, 0); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.fillStyle = mute; const lp = pr(x0, y0, 0); c.fillText(`Raster ${fmt(st, st < 1 ? 2 : 0)} m`, lp[0] + 4, lp[1] - 4);
  }
  // Haus und Mast (Szene)
  if (house) drawHouse(c, pr, house);
  if (mastW && !m.scene.msim) { const a = pr(mastW.x1, mastW.y1, mastW.z1), b = pr(mastW.x2, mastW.y2, mastW.z2); c.strokeStyle = mix(col('--mute'), col('--bg'), 0.35); c.lineWidth = 5; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  // Achsen
  const al = ext * 0.35, o = pr(0, 0, 0);
  [['x', [al, 0, 0]], ['y', [0, al, 0]], ['z', [0, 0, al]]].forEach(([n, v]) => { const p = pr(...v); c.strokeStyle = mute; c.lineWidth = 1; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(o[0], o[1]); c.lineTo(p[0], p[1]); c.stroke(); c.setLineDash([]); c.fillStyle = mute; c.fillText(n, p[0] + 3, p[1] - 3); });
  // Ströme
  const F = R.full, curOk = F && R.key === keyOf(M) && F.p.cur.length;
  const plan = segPlan(m); let imax = 0; if (curOk) F.p.cur.forEach(v => imax = Math.max(imax, v));
  const order = allWires(m).map((w, i) => ({ w, i, d: (pr(w.x1, w.y1, w.z1)[2] + pr(w.x2, w.y2, w.z2)[2]) / 2 })).sort((a, b) => b.d - a.d);
  for (const { w, i } of order) {
    const n = plan[i].n;
    for (let s = 0; s < n; s++) {
      const t0 = s / n, t1 = (s + 1) / n;
      const a = pr(w.x1 + (w.x2 - w.x1) * t0, w.y1 + (w.y2 - w.y1) * t0, w.z1 + (w.z2 - w.z1) * t0), b = pr(w.x1 + (w.x2 - w.x1) * t1, w.y1 + (w.y2 - w.y1) * t1, w.z1 + (w.z2 - w.z1) * t1);
      const iv = curOk ? (F.p.cur[plan[i].start + s] || 0) / (imax || 1) : null;
      c.strokeStyle = iv == null ? ink : mix(c2, acc, Math.sqrt(iv)); c.lineWidth = iv == null ? 2 : 1.5 + 3 * iv;
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      if ($('#showSeg').checked) { c.fillStyle = mute; c.fillRect(a[0] - 1.5, a[1] - 1.5, 3, 3); }
    }
  }
  const mark = (wi, pos, fn) => { const p = plan[wi - 1]; if (!p) return; const sc = segCenter(m, wi - 1, segIdx(p.n, pos), p.n); fn(pr(...sc)); };
  m.tls.forEach(t => { let a, b; mark(t.w1, t.p1, q => a = q); mark(t.w2, t.p2, q => b = q); if (a && b) { c.strokeStyle = col('--c3'); c.setLineDash([5, 4]); c.lineWidth = 2; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.setLineDash([]); } });
  m.loads.forEach(l => mark(l.w, l.pos, q => { c.fillStyle = ink; c.fillRect(q[0] - 4.5, q[1] - 4.5, 9, 9); }));
  m.sources.forEach(s => mark(s.w, s.pos, q => { c.fillStyle = acc; c.beginPath(); c.arc(q[0], q[1], 6, 0, 7); c.fill(); c.strokeStyle = col('--bg'); c.lineWidth = 2; c.stroke(); }));
  const v = validate(m);
  const mp = mountPoint(m);
  $('#lgGeo').innerHTML = `<b>${fmt(amx[0] - amn[0], 2)} × ${fmt(amx[1] - amn[1], 2)} × ${fmt(amx[2] - amn[2], 2)} m</b> · ${m.wires.length} Drähte · ${v.total} Segmente · höchster Punkt ${fmt(amx[2], 2)} m${mastW ? ` · Mast ${fmt(mp.z, 1)} m${m.scene.msim ? ' (mitgerechnet)' : ''}` : ''}${curOk ? ` · I<sub>max</sub> ${fmt(imax * 1000, 1)} mA/V` : ''}`;
}
function houseFaces(m) {
  const sc = m.scene, mp = mountPoint(m) || { x: 0, y: 0 }, a = sc.haz * D2R;
  const u = [Math.cos(a), Math.sin(a)], v = [-Math.sin(a), Math.cos(a)];
  const C = [mp.x + u[0] * sc.hdist, mp.y + u[1] * sc.hdist], hd = sc.hd / 2, hw = sc.hw / 2, H = sc.hh, T = sc.hh + Math.max(0, sc.hr);
  const P = (du, dv, z) => [C[0] + u[0] * du + v[0] * dv, C[1] + u[1] * du + v[1] * dv, z];
  const q = [P(-hd, -hw, 0), P(hd, -hw, 0), P(hd, hw, 0), P(-hd, hw, 0)];
  const up = p => [p[0], p[1], H], r1 = P(0, -hw, T), r2 = P(0, hw, T);
  const f = [];
  for (let i = 0; i < 4; i++) { const a1 = q[i], b1 = q[(i + 1) % 4]; f.push({ k: 'wall', pts: [a1, b1, up(b1), up(a1)] }); }
  f.push({ k: 'wall', pts: [up(q[0]), up(q[1]), r1] }, { k: 'wall', pts: [up(q[2]), up(q[3]), r2] });
  f.push({ k: 'roof', pts: [up(q[1]), up(q[2]), r2, r1] }, { k: 'roof', pts: [up(q[3]), up(q[0]), r1, r2] });
  return f;
}
function drawHouse(c, pr, faces) {
  const bg = col('--bg'), mute = col('--mute'), wall = mix(bg, mute, 0.18), roof = mix(bg, col('--acc'), 0.28);
  faces.map(f => { const s = f.pts.map(p => pr(...p)); return { f, s, d: s.reduce((a, p) => a + p[2], 0) / s.length }; })
    .sort((a, b) => b.d - a.d).forEach(({ f, s }) => {
      c.beginPath(); s.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath();
      c.globalAlpha = 0.9; c.fillStyle = f.k === 'roof' ? roof : wall; c.fill(); c.globalAlpha = 1;
      c.strokeStyle = mute; c.lineWidth = 1; c.stroke();
    });
}
function niceStep(x) { const p = 10 ** Math.floor(Math.log10(x)), f = x / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }

/* ---- Polardiagramme ---- */
let REF = null;
const arrl = d => Math.pow(0.89, -Math.max(d, -60) / 2); // d ≤ 0 relativ zum Maximum
function polar(cv, o) {
  const g = prep(cv); if (!g) return; const { c, W, H } = g;
  const half = o.half, cx = W / 2, cy = half ? H - 34 : H / 2 + 8;
  const Rr = half ? Math.min(W / 2 - 28, H - 70) : Math.min(W, H) / 2 - 34;
  const P = o.az ? (a, r) => [cx - r * Math.sin(a * D2R), cy - r * Math.cos(a * D2R)] : (a, r) => [cx + r * Math.cos(a * D2R), cy - r * Math.sin(a * D2R)];
  const gridc = col('--grid'), mute = col('--mute'), lim = half ? [0, 180] : [0, 360];
  c.lineWidth = 1;
  [0, -3, -6, -10, -20, -30].forEach(d => {
    const r = Rr * arrl(d); c.strokeStyle = d === 0 ? mute : gridc; c.beginPath();
    for (let a = lim[0]; a <= lim[1]; a += 2) { const p = P(a, r); a === lim[0] ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); }
    c.stroke(); if (d) { c.fillStyle = mute; const p = P(o.az ? 0 : 90, r); c.fillText(`${d}`, p[0] + 3, p[1] + 12); }
  });
  for (let a = lim[0]; a < lim[1] + (half ? 1 : 0); a += 30) {
    const p = P(a, Rr), q = P(a, Rr + 14); c.strokeStyle = gridc; c.beginPath(); c.moveTo(cx, cy); c.lineTo(p[0], p[1]); c.stroke();
    c.fillStyle = mute; c.textAlign = 'center'; c.textBaseline = 'middle';
    const lab = o.az ? a : half ? (a <= 90 ? a : 180 - a) : (a <= 90 ? a : a <= 270 ? 180 - a : a - 360);
    c.fillText(`${lab}°`, q[0], q[1]);
  }
  c.textAlign = 'start'; c.textBaseline = 'alphabetic';
  for (const s of o.series) {
    if (!s.pts.length) continue;
    c.strokeStyle = s.col; c.lineWidth = s.w || 2; c.setLineDash(s.dash || []); c.beginPath();
    let first = true;
    for (const [a, d] of s.pts) { const p = P(a, Rr * (d <= -900 ? 0 : arrl(Math.min(0, d - o.gm)))); first ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); first = false; }
    if (s.close) c.closePath(); c.stroke(); c.setLineDash([]);
  }
  if (o.mark != null) { const p = P(o.mark, Rr); c.fillStyle = col('--acc'); c.beginPath(); c.arc(p[0], p[1], 4, 0, 7); c.fill(); }
}
function patCuts(pt, azElIdx) {
  const { G, V, H, pm, pb, dth, nth, nph, dph, free } = pt;
  const elCut = A => { const f = [], b = []; for (let t = 0; t < nth; t++) { const e = 90 - t * dth; f.push([e, A[t][pm]]); b.push([180 - e, A[t][pb]]); } return f.reverse().concat(b); };
  const ti = azElIdx;
  const azCut = A => { const r = []; for (let p = 0; p <= nph; p++) r.push([p * dph, A[ti][p % nph]]); return r; };
  return { elCut, azCut, free };
}
function drawPatterns() {
  const F = R.full; if (!F) return;
  const pt = F.pat, pol = $('#showPol').checked;
  // Elevationsauswahl befüllen
  const sel = $('#azEl'), cur = sel.value;
  sel.innerHTML = '<option value="max">Max.-Winkel</option>' + Array.from({ length: pt.nth }, (_, t) => 90 - t * pt.dth).filter(e => (pt.free ? e > -90 : e >= 0) && e < 90).map(e => `<option value="${e}">${e}°</option>`).join('');
  sel.value = [...sel.options].some(o => o.value === cur) ? cur : 'max';
  const ti = sel.value === 'max' ? pt.tm : Math.round((90 - +sel.value) / pt.dth);
  const k = patCuts(pt, ti), acc = col('--acc'), c2 = col('--c2'), c3 = col('--c3'), mute = col('--mute');
  const ser = cut => {
    const s = [{ pts: cut(pt.G), col: acc, w: 2.5 }];
    if (pol) { s.push({ pts: cut(pt.V), col: c2, dash: [6, 4], w: 1.5 }, { pts: cut(pt.H), col: c3, dash: [2, 4], w: 1.5 }); }
    return s;
  };
  const se = ser(k.elCut), sa = ser(k.azCut);
  if (REF) { se.unshift({ pts: REF.el, col: mute, dash: [6, 5], w: 1.5 }); sa.unshift({ pts: REF.az, col: mute, dash: [6, 5], w: 1.5 }); }
  const gmRef = Math.max(pt.gm, REF ? REF.gm : -999);
  polar($('#cEl'), { half: !pt.free, series: se, gm: gmRef, mark: pt.elMax });
  polar($('#cAz'), { az: true, series: sa, gm: gmRef, mark: ti === pt.tm ? pt.azMax : null });
  const gAz = Math.max(...pt.G[ti]);
  $('#lgEl').innerHTML = `<b>Elevation</b> bei Azimut ${pt.azMax}° / ${(pt.azMax + 180) % 360}°<br>max. ${fmt(pt.gm, 2)} dBi bei ${fmt(pt.elMax, 0)}°${REF ? `<br>Referenz: ${fmt(REF.gm, 2)} dBi` : ''}`;
  $('#lgAz').innerHTML = `<b>Azimut</b> bei ${fmt(90 - ti * pt.dth, 0)}° Elevation<br>max. ${fmt(gAz, 2)} dBi · V/R ${fmt(pt.fb, 1)} dB`;
}
$('#showPol').onchange = drawPatterns; $('#azEl').onchange = drawPatterns;
$('#bRef').onclick = () => { const F = R.full; if (!F) return; const k = patCuts(F.pat, F.pat.tm); REF = { el: k.elCut(F.pat.G), az: k.azCut(F.pat.G), gm: F.pat.gm }; drawPatterns(); };
$('#bRefClr').onclick = () => { REF = null; drawPatterns(); };

/* ---- 3D-Diagramm ---- */
const cam3 = makeCam($('#fig3d'), () => draw3d(), { yaw: -0.65, pitch: 0.38, zoom: 1 });
function draw3d() {
  const g = prep($('#c3d')); if (!g) return; const { c, W, H } = g, F = R.full;
  if (!F) { c.fillStyle = col('--mute'); c.fillText('Noch nicht gerechnet.', 16, 40); return; }
  const pt = F.pat, rng = 30, pr = projector(cam3, W, H, [0, 0, pt.free ? 0 : 0.35], 1.05);
  const acc = col('--acc'), c2 = col('--c2'), bg = col('--bg'), mute = col('--mute'), gridc = col('--grid');
  const P = (t, p) => { const th = t * pt.dth * D2R, ph = p * pt.dph * D2R, r = Math.max(0, (pt.G[t][p % pt.nph] - pt.gm + rng) / rng); return [r * Math.sin(th) * Math.cos(ph), r * Math.sin(th) * Math.sin(ph), r * Math.cos(th), r]; };
  if (!pt.free) { c.strokeStyle = gridc; c.lineWidth = 1; [0.5, 1].forEach(r => { c.beginPath(); for (let a = 0; a <= 360; a += 6) { const q = pr(r * Math.cos(a * D2R), r * Math.sin(a * D2R), 0); a ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke(); }); }
  const quads = [];
  for (let t = 0; t < pt.nth - 1; t++) for (let p = 0; p < pt.nph; p++) {
    const v = [P(t, p), P(t + 1, p), P(t + 1, p + 1), P(t, p + 1)], s = v.map(q => pr(q[0], q[1], q[2]));
    quads.push({ s, d: s.reduce((a, q) => a + q[2], 0) / 4, r: v.reduce((a, q) => a + q[3], 0) / 4 });
  }
  quads.sort((a, b) => b.d - a.d);
  c.lineWidth = 0.5;
  for (const q of quads) {
    if (q.r <= 0.001) continue;
    c.fillStyle = mix(c2, acc, clamp(q.r, 0, 1)); c.strokeStyle = bg;
    c.beginPath(); q.s.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); c.stroke();
  }
  const o = pr(0, 0, 0);[['x', [1.15, 0, 0]], ['y', [0, 1.15, 0]], ['z', [0, 0, 1.15]]].forEach(([n, v]) => { const p = pr(...v); c.strokeStyle = mute; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(o[0], o[1]); c.lineTo(p[0], p[1]); c.stroke(); c.setLineDash([]); c.fillStyle = mute; c.fillText(n, p[0] + 3, p[1]); });
  $('#lg3d').innerHTML = `<b>${fmt(pt.gm, 2)} dBi</b> max. · Elevation ${fmt(pt.elMax, 0)}° · Azimut ${pt.azMax}°`;
}

/* ---- Liniendiagramme (Sweep) ---- */
function lineChart(cv, o) {
  const g = prep(cv); if (!g) return; const { c, W, H } = g;
  const L = 46, Rp = 14, T = 52, B = 30, pw = W - L - Rp, ph = H - T - B;
  const x0 = o.x[0], x1 = o.x.at(-1), X = x => L + (x - x0) / (x1 - x0 || 1) * pw, Y = y => T + (1 - (y - o.ylo) / (o.yhi - o.ylo || 1)) * ph;
  const mute = col('--mute'), gridc = col('--grid');
  if (o.band) { c.fillStyle = col('--grid'); o.band.forEach(([a, b]) => c.fillRect(X(a), T, X(b) - X(a), ph)); }
  c.strokeStyle = gridc; c.fillStyle = mute; c.lineWidth = 1;
  const ys = niceStep((o.yhi - o.ylo) / 5);
  for (let y = Math.ceil(o.ylo / ys) * ys; y <= o.yhi + 1e-9; y += ys) { c.beginPath(); c.moveTo(L, Y(y)); c.lineTo(W - Rp, Y(y)); c.stroke(); c.fillText(fmt(y, ys < 1 ? 1 : 0), 4, Y(y) + 4); }
  const xs = niceStep((x1 - x0) / (W < 520 ? 3 : 6));
  c.textAlign = 'center';
  for (let x = Math.ceil(x0 / xs) * xs; x <= x1 + 1e-9; x += xs) { c.beginPath(); c.moveTo(X(x), T); c.lineTo(X(x), T + ph); c.stroke(); c.fillText(fmt(x, xs < 0.01 ? 3 : xs < 0.1 ? 2 : xs < 1 ? 1 : 0), X(x), H - 10); }
  c.textAlign = 'start';
  if (o.hl) o.hl.forEach(([y, lab]) => { c.strokeStyle = mute; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(L, Y(y)); c.lineTo(W - Rp, Y(y)); c.stroke(); c.setLineDash([]); if (lab) c.fillText(lab, W - Rp - c.measureText(lab).width - 2, Y(y) - 4); });
  c.save(); c.beginPath(); c.rect(L, T, pw, ph); c.clip();
  for (const s of o.series) { const sx = s.x || o.x; c.strokeStyle = s.col; c.lineWidth = s.w || 2; c.setLineDash(s.dash || []); c.beginPath(); s.y.forEach((y, i) => { const p = [X(sx[i]), Y(clamp(y, o.ylo - 1e6, o.yhi + 1e6))]; i ? c.lineTo(...p) : c.moveTo(...p); }); c.stroke(); c.setLineDash([]); }
  c.restore();
  if (o.xlab) { c.fillStyle = mute; c.textAlign = 'end'; c.fillText(o.xlab, W - Rp, H - 24); c.textAlign = 'start'; }
  if (o.mark != null && o.mark >= x0 && o.mark <= x1) { c.strokeStyle = col('--acc'); c.lineWidth = 1; c.beginPath(); c.moveTo(X(o.mark), T); c.lineTo(X(o.mark), T + ph); c.stroke(); }
}
function drawSmith(cv, pts, z0) {
  const g = prep(cv); if (!g) return; const { c, W, H } = g;
  const cx = W / 2, cy = H / 2 + 6, Rr = Math.min(W, H) / 2 - 22, gridc = col('--grid'), mute = col('--mute');
  const G = (u, v) => [cx + u * Rr, cy - v * Rr];
  c.save(); c.beginPath(); c.arc(cx, cy, Rr, 0, 7); c.clip(); c.strokeStyle = gridc; c.lineWidth = 1;
  [0.2, 0.5, 1, 2, 5].forEach(r => { const ce = G(r / (1 + r), 0); c.beginPath(); c.arc(ce[0], ce[1], Rr / (1 + r), 0, 7); c.stroke(); });
  [0.2, 0.5, 1, 2, 5].forEach(x => [x, -x].forEach(xx => { const ce = G(1, 1 / xx); c.beginPath(); c.arc(ce[0], ce[1], Math.abs(Rr / xx), 0, 7); c.stroke(); }));
  c.beginPath(); c.moveTo(cx - Rr, cy); c.lineTo(cx + Rr, cy); c.stroke();
  const g2 = 1 / 3; c.strokeStyle = mute; c.setLineDash([4, 4]); c.beginPath(); c.arc(cx, cy, Rr * g2, 0, 7); c.stroke(); c.setLineDash([]);
  c.restore();
  c.strokeStyle = mute; c.beginPath(); c.arc(cx, cy, Rr, 0, 7); c.stroke();
  c.fillStyle = mute; c.fillText('SWR 2', cx + Rr * g2 + 3, cy - 3);
  if (!pts.length) return;
  c.strokeStyle = col('--acc'); c.lineWidth = 2.2; c.beginPath();
  pts.forEach((p, i) => { const [u, v] = gam(p.r, p.x, z0), q = G(u, v); i ? c.lineTo(...q) : c.moveTo(...q); }); c.stroke();
  [[pts[0], 'Start'], [pts.at(-1), 'Ende']].forEach(([p, l]) => { const [u, v] = gam(p.r, p.x, z0), q = G(u, v); c.fillStyle = col('--ink'); c.beginPath(); c.arc(q[0], q[1], 3.5, 0, 7); c.fill(); c.fillText(l, q[0] + 6, q[1] - 4); });
}
function drawSwr() {
  const S = R.sweep; if (!S || !S.pts.length) { const g = prep($('#cSwr')); if (g) { g.c.fillStyle = col('--mute'); g.c.fillText('Noch kein Sweep. Auf „Sweep“ klicken.', 16, 40); } $('#swTab').innerHTML = ''; return; }
  const z0 = M.z0, x = S.pts.map(p => p.f), sw = S.pts.map(p => swrOf(p.r, p.x, z0));
  const smax = clamp(Math.ceil(Math.max(3, Math.min(10, Math.max(...sw.filter(Number.isFinite))))), 3, 10);
  let bi = 0; sw.forEach((v, i) => { if (v < sw[bi]) bi = i; });
  // 2:1-Bereich
  const band = []; let st = null;
  sw.forEach((v, i) => { if (v <= 2 && st == null) st = i; if ((v > 2 || i === sw.length - 1) && st != null) { band.push([x[st], x[v <= 2 ? i : i - 1]]); st = null; } });
  lineChart($('#cSwr'), { x, ylo: 1, yhi: smax, series: [{ y: sw.map(v => Math.min(v, smax + 1)), col: col('--acc'), w: 2.5 }], hl: [[2, '2:1'], [1.5, '1,5:1']], band, mark: M.f });
  const bwTxt = band.length ? band.map(([a, b]) => `${fmt(a, 3)}–${fmt(b, 3)} MHz`).join(', ') : 'nirgends';
  $('#lgSwr').innerHTML = `<b>SWR</b> (Z₀ ${fmt(z0, z0 % 1 ? 1 : 0)} Ω) · min. ${fmt(sw[bi], 2)} bei ${fmt(x[bi], 3)} MHz<br>SWR ≤ 2: ${bwTxt}`;
  const rs = S.pts.map(p => p.r), xs = S.pts.map(p => p.x);
  const lo = Math.min(0, ...rs, ...xs), hi = Math.max(...rs, ...xs);
  const lo2 = Math.max(lo, -4 * Math.max(z0, 50) * 2), hi2 = Math.min(hi, 8 * Math.max(z0, 50) * 2);
  lineChart($('#cRX'), { x, ylo: lo2, yhi: hi2 === lo2 ? lo2 + 1 : hi2, series: [{ y: rs, col: col('--c2') }, { y: xs, col: col('--c3'), dash: [6, 4] }], hl: [[0, '']], mark: M.f });
  drawSmith($('#cSmith'), S.pts, z0);
  $('#lgSmith').innerHTML = `<b>Smith-Diagramm</b> normiert auf ${fmt(z0, z0 % 1 ? 1 : 0)} Ω`;
  $('#swTab').innerHTML = `<tr><th>MHz</th><th>R Ω</th><th>X Ω</th><th>SWR</th></tr>` + S.pts.map((p, i) =>
    `<tr${i === bi ? ' style="color:var(--acc);font-weight:600"' : ''}><td>${fmt(p.f, 3)}</td><td>${fmt(p.r, 1)}</td><td>${fmt(p.x, 1)}</td><td>${sw[i] > 99 ? '> 99' : fmt(sw[i], 2)}</td></tr>`).join('');
}

/* ---- Anpassung ---- */
function lmatch(Rl, Xl, Z0) {
  const sols = [];
  if (Math.abs(Rl - Z0) < 1e-6 * Z0) { if (Math.abs(Xl) > 1e-6) sols.push({ topo: 'ser', Xs: -Xl, B: 0 }); return sols; }
  if (Rl > Z0) {
    const d = Rl * Rl + Xl * Xl, rt = Math.sqrt(Rl / Z0) * Math.sqrt(d - Z0 * Rl);
    [1, -1].forEach(sg => { const B = (Xl + sg * rt) / d, Xs = 1 / B + Xl * Z0 / Rl - Z0 / (B * Rl); sols.push({ topo: 'shuntLoad', B, Xs }); });
  } else {
    [1, -1].forEach(sg => { const Xs = sg * Math.sqrt(Rl * (Z0 - Rl)) - Xl, B = sg * Math.sqrt((Z0 - Rl) / Rl) / Z0; sols.push({ topo: 'shuntSrc', B, Xs }); });
  }
  return sols;
}
const partX = (X, w) => X > 0 ? `Spule ${fmt(X / w * 1e6, 3)} µH` : `Kondensator ${fmt(-1 / (w * X) * 1e12, 1)} pF`;
const partB = (B, w) => B > 0 ? `Kondensator ${fmt(B / w * 1e12, 1)} pF` : `Spule ${fmt(-1 / (w * B) * 1e6, 3)} µH`;
function renderMatch() {
  const F = R.full, el = $('#matchBody'); if (!F) { el.innerHTML = '<p class="note">Noch nicht gerechnet.</p>'; return; }
  const w = 2 * Math.PI * F.m.f * 1e6, z0 = M.z0;
  el.innerHTML = F.inp.map((z, i) => {
    const [gr, gi] = gam(z.r, z.x, z0), gm = Math.hypot(gr, gi), s = swrOf(z.r, z.x, z0);
    const rl = -20 * Math.log10(gm), ml = -10 * Math.log10(1 - gm * gm);
    const sols = lmatch(z.r, z.x, z0);
    return `<div class="box"><h3>Quelle ${i + 1}: ${fmt(z.r, 2)} ${z.x < 0 ? '−' : '+'} j${fmt(Math.abs(z.x), 2)} Ω bei ${fmt(F.m.f, 3)} MHz</h3>
      <table class="res"><tr><td>Reflexionsfaktor |Γ|</td><td>${fmt(gm, 3)}</td></tr><tr><td>SWR (Z₀ ${fmt(z0, z0 % 1 ? 1 : 0)} Ω)</td><td>${s > 99 ? '> 99' : fmt(s, 2)}</td></tr>
      <tr><td>Rückflussdämpfung</td><td>${Number.isFinite(rl) ? fmt(rl, 1) + ' dB' : '∞'}</td></tr><tr><td>Fehlanpassungsverlust</td><td>${fmt(ml, 2)} dB</td></tr></table>
      <h3 style="margin-top:14px">L-Glied auf ${fmt(z0, z0 % 1 ? 1 : 0)} Ω</h3>
      ${sols.length ? sols.map((q, j) => `<p><b>Lösung ${j + 1}:</b> ${q.topo === 'ser' ? `nur in Reihe: ${partX(q.Xs, w)}` : q.topo === 'shuntLoad'
        ? `parallel zur Antenne: ${partB(q.B, w)}, dann in Reihe zum Sender: ${partX(q.Xs, w)}`
        : `in Reihe zur Antenne: ${partX(q.Xs, w)}, dann parallel auf der Senderseite: ${partB(q.B, w)}`}</p>`).join('') : '<p>Bereits angepasst.</p>'}
      <p class="note">Ideale, verlustfreie Bauteile. Gilt nur für diese Frequenz und direkt am Speisepunkt (ohne Speiseleitung).</p></div>`;
  }).join('');
}


/* ================= Reichweite (Abstrahlwinkel → Sprungentfernung) ================= */
const RE = 6371;
// Einsprung-Entfernung für eine Reflexion in Höhe h (km) bei Elevation el (°), Spiegelmodell
function hopDist(el, h) { const d = el * D2R; return 2 * RE * (Math.PI / 2 - d - Math.asin(RE * Math.cos(d) / (RE + h))); }
// Gewinn in Hauptrichtung über der Entfernung: [[km, dBi], …] aufsteigend
function distCurve(front, h, hops) {
  return front.filter(([el]) => el >= 0.5).map(([el, g]) => [hops * hopDist(el, h), g]).sort((a, b) => a[0] - b[0]);
}
const frontOf = pt => pt.free ? null : Array.from({ length: pt.nth }, (_, t) => [90 - t * pt.dth, pt.G[t][pt.pm]]);
const backOf = pt => pt.free ? null : Array.from({ length: pt.nth }, (_, t) => [90 - t * pt.dth, pt.G[t][pt.pb]]);
function gainAt(pt, el, az) { // bilinear im NEC-Raster
  const tt = clamp((90 - el) / pt.dth, 0, pt.nth - 1), pp = ((az % 360) + 360) % 360 / pt.dph;
  const t0 = Math.floor(tt), t1 = Math.min(t0 + 1, pt.nth - 1), p0 = Math.floor(pp) % pt.nph, p1 = (p0 + 1) % pt.nph, ft = tt - t0, fp = pp - Math.floor(pp);
  const g = (t, p) => Math.max(pt.G[t][p], pt.gm - 60);
  return (g(t0, p0) * (1 - fp) + g(t0, p1) * fp) * (1 - ft) + (g(t1, p0) * (1 - fp) + g(t1, p1) * fp) * ft;
}
const rgbOf = s => s.match(/[\d.]+/g).slice(0, 3).map(Number);
function heatCol(t, A, B, C) { // 0 = schwach (A) … 0,5 (B) … 1 = Maximum (C)
  const [P, Q, u] = t < 0.5 ? [A, B, t * 2] : [B, C, (t - 0.5) * 2];
  return P.map((v, i) => Math.round(v + (Q[i] - v) * u));
}
const RNG = 30; // dB Dynamik der Karte
function drawRange() {
  const F = R.full, gm = $('#cMap'), g = prep(gm); if (!g) return; const { c, W, H } = g;
  const h = +$('#rgLayer').value, hops = +$('#rgHops').value;
  if (!F) { c.fillStyle = col('--mute'); c.fillText('Noch nicht gerechnet.', 16, 40); prep($('#cDist')); return; }
  const pt = F.pat;
  if (pt.free) { c.fillStyle = col('--mute'); c.fillText('Die Reichweitenkarte braucht einen Boden (ideal oder real).', 16, 40); const g2 = prep($('#cDist')); $('#lgMap').textContent = ''; $('#lgDist').textContent = ''; return; }
  const cx = W / 2, cy = H / 2 + 24, Rr = Math.min(W, H - 48) / 2 - 30;
  const dmax0 = hops * hopDist(0, h), step = dmax0 > 6000 ? 2000 : 1000, dmax = Math.ceil(dmax0 / step) * step;
  // Elevation aus Entfernung: Tabelle (monoton fallend)
  const tab = []; for (let e = 0; e <= 90; e += 0.25) tab.push([e, hops * hopDist(e, h)]);
  const elOf = d => { if (d >= tab[0][1]) return null; let lo = 0, hi = tab.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (tab[mid][1] > d) lo = mid; else hi = mid; } const [e0, d0] = tab[lo], [e1, d1] = tab[hi]; return e0 + (e1 - e0) * (d - d0) / (d1 - d0 || 1); };
  const A = rgbOf(col('--bg')), B = rgbOf(col('--c2')), C = rgbOf(col('--acc'));
  const dpr = window.devicePixelRatio || 1, n = Math.max(60, Math.round(2 * Rr * dpr / 2)), off = Object.assign(document.createElement('canvas'), { width: n, height: n }), oc = off.getContext('2d'), img = oc.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const dx = (i + 0.5) / n * 2 - 1, dy = (j + 0.5) / n * 2 - 1, rr = Math.hypot(dx, dy); if (rr > 1) continue;
    const el = elOf(rr * dmax); if (el == null) continue;
    const az = Math.atan2(-dx, -dy) / D2R, t = clamp((gainAt(pt, el, az) - pt.gm + RNG) / RNG, 0, 1);
    const k = (j * n + i) * 4, [r, gg, b] = heatCol(t, A, B, C); img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = t <= 0 ? 0 : 255;
  }
  oc.putImageData(img, 0, 0);
  c.imageSmoothingEnabled = true; c.drawImage(off, cx - Rr, cy - Rr, 2 * Rr, 2 * Rr);
  const mute = col('--mute'), gridc = col('--grid');
  c.lineWidth = 1; c.strokeStyle = mute; c.globalAlpha = 0.6;
  for (let d = step; d <= dmax; d += step) { c.beginPath(); c.arc(cx, cy, Rr * d / dmax, 0, 7); c.stroke(); }
  for (let a = 0; a < 360; a += 30) { const p = [cx - Rr * Math.sin(a * D2R), cy - Rr * Math.cos(a * D2R)]; c.beginPath(); c.moveTo(cx, cy); c.lineTo(p[0], p[1]); c.stroke(); }
  c.globalAlpha = 1; c.fillStyle = mute; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let a = 0; a < 360; a += 30) { const p = [cx - (Rr + 14) * Math.sin(a * D2R), cy - (Rr + 14) * Math.cos(a * D2R)]; c.fillText(`${a}°`, p[0], p[1]); }
  c.textAlign = 'start'; c.textBaseline = 'alphabetic';
  for (let d = step; d <= dmax; d += step) { const r = Rr * d / dmax; c.fillStyle = col('--ink'); c.fillText(`${(d / 1000).toLocaleString('de-DE')}k km`, cx + 4, cy - r + 14); }
  c.fillStyle = col('--acc'); c.beginPath(); c.arc(cx, cy, 3.5, 0, 7); c.fill();
  const dm = hops * hopDist(pt.elMax, h);
  $('#lgMap').innerHTML = `<b>Reichweitenkarte</b> · ${hops} Sprung${hops > 1 ? 'e' : ''} über ${h} km<br>Maximum ${fmt(pt.gm, 1)} dBi bei ${fmt(pt.elMax, 0)}° → ca. ${fmt(Math.round(dm / 10) * 10, 0)} km, Azimut ${pt.azMax}°`;
  $('#rgScale').innerHTML = `<span style="display:inline-block;width:120px;height:10px;border-radius:3px;vertical-align:middle;background:linear-gradient(90deg,var(--bg),var(--c2),var(--acc));border:1px solid var(--line)"></span> −${RNG} dB … Maximum`;
  // Gewinn über Entfernung in Haupt- und Gegenrichtung
  const fr = distCurve(frontOf(pt), h, hops), bk = distCurve(backOf(pt), h, hops);
  const yhi = Math.ceil(pt.gm + 1), ylo = Math.floor(pt.gm - RNG);
  lineChart($('#cDist'), { x: [0, dmax], ylo, yhi, xlab: 'km', series: [{ x: fr.map(q => q[0]), y: fr.map(q => Math.max(q[1], ylo - 5)), col: col('--acc'), w: 2.5 }, { x: bk.map(q => q[0]), y: bk.map(q => Math.max(q[1], ylo - 5)), col: col('--mute'), dash: [6, 4], w: 1.5 }] });
  $('#lgDist').innerHTML = `<b>Gewinn über Entfernung</b> in dBi<br><b style="color:var(--acc)">—</b> Hauptrichtung ${pt.azMax}° · <b style="color:var(--mute)">- -</b> Gegenrichtung ${(pt.azMax + 180) % 360}°`;
}
$('#rgLayer').onchange = () => { drawRange(); drawCmp(); }; $('#rgHops').onchange = () => { drawRange(); drawCmp(); };

/* ================= Vergleich mehrerer Antennen ================= */
const CMP_COLS = ['--acc', '--c2', '--c3', '--c4', '--c5'];
let CMP = (store.get('antsim.cmp') || []).filter(e => e && e.el);
const saveCmp = () => store.set('antsim.cmp', CMP);
const waitIdle = async () => { while (running) await new Promise(r => setTimeout(r, 120)); };
async function addCompare() {
  if (CMP.length >= 5) { status('Höchstens 5 Modelle im Vergleich. Erst eines entfernen.', 'warn'); return; }
  const v = validate(M); if (v.E.length) { status('Modell enthält Fehler, siehe Hinweise.', 'err'); return; }
  await waitIdle(); running = true; $('#bStop').hidden = false;
  try {
    if (!R.full || R.key !== keyOf(M)) { if (!(await doFull())) return; }
    if (!R.sweep || R.swKey !== swKeyOf(M)) await doSweep();
  } catch (e) { status('Fehler: ' + e.message, 'err'); return; }
  finally { running = false; $('#bStop').hidden = true; if (pending) runAll(pendSweep); }
  const F = R.full, pt = F.pat, k = patCuts(pt, pt.tm), z = F.inp[0], m = F.m;
  const used = new Set(CMP.map(e => e.ci)), ci = [0, 1, 2, 3, 4].find(i => !used.has(i));
  const sw = R.sweep && R.swKey === swKeyOf(M) ? R.sweep.pts.map(p => ({ f: p.f, r: p.r, x: p.x })) : null;
  CMP.push({ ci, on: true, name: `${m.name || TPL[m.template]?.n || 'Modell'}`, m: clone(M), f: m.f, z0: M.z0, free: pt.free,
    gm: pt.gm, elMax: pt.elMax, azMax: pt.azMax, fb: pt.fb, azBW: pt.azBW, r: z.r, x: z.x, eff: F.p.pw.eff,
    el: k.elCut(pt.G), az: k.azCut(pt.G), front: frontOf(pt), sw });
  saveCmp(); renderCmp(); status(`„${CMP.at(-1).name}“ zum Vergleich hinzugefügt (${CMP.length}/5).`, 'ok');
}
function bw2(e) {
  if (!e.sw) return '–';
  const ok = e.sw.filter(p => swrOf(p.r, p.x, e.z0) <= 2);
  if (!ok.length) return 'keine';
  const a = ok[0].f, b = ok.at(-1).f;
  return `${fmt((b - a) * 1000, 0)} kHz`;
}
function renderCmp() {
  const t = $('#cmpTab');
  if (!CMP.length) { t.innerHTML = ''; drawCmp(); return; }
  t.innerHTML = `<tr><th></th><th>Modell</th><th>MHz</th><th>Gewinn</th><th>Winkel</th><th>V/R</th><th>Öffnung</th><th>Impedanz Ω</th><th>SWR</th><th>SWR ≤ 2</th><th></th></tr>` + CMP.map((e, i) => {
    const s = swrOf(e.r, e.x, e.z0);
    return `<tr><td><input type="checkbox" data-ci="${i}" data-k="on"${e.on ? ' checked' : ''} aria-label="anzeigen" style="width:18px;height:18px;accent-color:var(${CMP_COLS[e.ci]})"></td>
      <td><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:var(${CMP_COLS[e.ci]});vertical-align:middle;margin-inline-end:6px"></span><input type="text" data-ci="${i}" data-k="name" value="${esc(e.name)}" style="width:170px;min-height:30px;padding:2px 6px;font-size:14px"></td>
      <td>${fmt(e.f, 3)}</td><td><b>${fmt(e.gm, 2)}</b> dBi</td><td>${fmt(e.elMax, 0)}°</td><td>${fmt(e.fb, 1)} dB</td><td>${e.azBW ? fmt(e.azBW, 0) + '°' : 'rundum'}</td>
      <td>${fmt(e.r, 1)} ${e.x < 0 ? '−' : '+'} j${fmt(Math.abs(e.x), 1)}</td><td>${s > 99 ? '> 99' : fmt(s, 2)} <small class="note">(${fmt(e.z0, 0)} Ω)</small></td><td>${bw2(e)}</td>
      <td><button class="btn sm" data-ci="${i}" data-k="load" title="Dieses Modell wieder bearbeiten">Laden</button> <button class="x" data-ci="${i}" data-k="del" aria-label="Entfernen">×</button></td></tr>`;
  }).join('');
  drawCmp();
}
$('#cmpTab').addEventListener('change', e => { const i = e.target.dataset.ci, k = e.target.dataset.k; if (i == null) return; const en = CMP[+i]; if (k === 'on') en.on = e.target.checked; if (k === 'name') en.name = e.target.value.trim() || en.name; saveCmp(); drawCmp(); });
$('#cmpTab').addEventListener('click', e => {
  const b = e.target.closest('button[data-ci]'); if (!b) return; const i = +b.dataset.ci;
  if (b.dataset.k === 'del') { CMP.splice(i, 1); saveCmp(); renderCmp(); }
  if (b.dataset.k === 'load') { M = Object.assign(newModel(), clone(CMP[i].m)); commit(); $$('.views .tab').find(t => t.dataset.p === 'vPat').click(); }
});
$('#bCmpAdd').onclick = addCompare;
$('#bCmpClr').onclick = () => { CMP = []; saveCmp(); renderCmp(); };
function drawCmp() {
  const vis = CMP.filter(e => e.on), empty = (id, txt) => { const g = prep($(id)); if (g) { g.c.fillStyle = col('--mute'); g.c.fillText(txt, 16, 40); } };
  ['#lgEl2', '#lgAz2', '#lgSwr2', '#lgDist2'].forEach(id => $(id).innerHTML = '');
  if (!vis.length) { ['#cEl2', '#cAz2', '#cSwr2', '#cDist2'].forEach(id => empty(id, CMP.length ? 'Alle Modelle ausgeblendet.' : 'Noch keine Modelle im Vergleich.')); return; }
  const gm = Math.max(...vis.map(e => e.gm)), half = vis.every(e => !e.free);
  const ser = key => vis.map(e => ({ pts: e[key], col: col(CMP_COLS[e.ci]), w: 2.2 }));
  polar($('#cEl2'), { half, series: ser('el'), gm });
  polar($('#cAz2'), { az: true, series: ser('az'), gm });
  $('#lgEl2').innerHTML = `<b>Elevation</b> (Hauptrichtung)<br>Skala: 0 dB = ${fmt(gm, 2)} dBi`;
  $('#lgAz2').innerHTML = `<b>Azimut</b> beim besten Abstrahlwinkel`;
  // SWR
  const ws = vis.filter(e => e.sw && e.sw.length > 1);
  if (ws.length) {
    const fa = Math.min(...ws.map(e => e.sw[0].f)), fb = Math.max(...ws.map(e => e.sw.at(-1).f));
    lineChart($('#cSwr2'), { x: [fa, fb], ylo: 1, yhi: 4, hl: [[2, '2:1']], series: ws.map(e => ({ x: e.sw.map(p => p.f), y: e.sw.map(p => Math.min(swrOf(p.r, p.x, e.z0), 5)), col: col(CMP_COLS[e.ci]), w: 2.2 })) });
    $('#lgSwr2').innerHTML = `<b>SWR</b> über der Frequenz (jeweils eigenes Z₀)`;
  } else empty('#cSwr2', 'Kein Sweep vorhanden.');
  // Gewinn über Entfernung
  const gs = vis.filter(e => e.front);
  if (gs.length) {
    const h = +$('#rgLayer').value, hops = +$('#rgHops').value, dmax = Math.ceil(hops * hopDist(0, h) / 1000) * 1000, ylo = Math.floor(gm - RNG);
    lineChart($('#cDist2'), { x: [0, dmax], ylo, yhi: Math.ceil(gm + 1), xlab: 'km', series: gs.map(e => { const q = distCurve(e.front, h, hops); return { x: q.map(a => a[0]), y: q.map(a => Math.max(a[1], ylo - 5)), col: col(CMP_COLS[e.ci]), w: 2.2 }; }) });
    $('#lgDist2').innerHTML = `<b>Gewinn über Entfernung</b> in dBi, Hauptrichtung<br>${hops} Sprung${hops > 1 ? 'e' : ''} über ${h} km (Einstellung unter „Reichweite“)`;
  } else empty('#cDist2', 'Entfernungsvergleich nur über Boden.');
}

/* ================= Import / Export ================= */
function evalExpr(src, vars) {
  let i = 0; const s = src.replace(/\s+/g, '');
  const peek = () => s[i], num = () => { const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?/); if (!m) throw Error('Zahl erwartet in „' + src + '“'); i += m[0].length; return +m[0]; };
  const fns = { sin: x => Math.sin(x * D2R), cos: x => Math.cos(x * D2R), tan: x => Math.tan(x * D2R), atn: x => Math.atan(x) / D2R, sqr: Math.sqrt, sqrt: Math.sqrt, abs: Math.abs, log: Math.log10, ln: Math.log, exp: Math.exp, int: Math.trunc };
  const atom = () => {
    const c = peek();
    if (c === '(') { i++; const v = expr(); i++; return v; }
    if (c === '-') { i++; return -factor(); }
    if (c === '+') { i++; return factor(); }
    const m = s.slice(i).match(/^[A-Za-z_][\w]*/);
    if (m) { i += m[0].length; const n = m[0].toLowerCase(); if (peek() === '(' && fns[n]) { i++; const v = expr(); i++; return fns[n](v); } if (n === 'pi') return Math.PI; if (n in vars) return vars[n]; throw Error('Unbekannte Variable „' + m[0] + '“'); }
    return num();
  };
  const factor = () => { let v = atom(); while (peek() === '^') { i++; v = v ** factor(); } return v; };
  const term = () => { let v = factor(); while (peek() === '*' || peek() === '/') { const o = s[i++], r = factor(); v = o === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (peek() === '+' || peek() === '-') { const o = s[i++], r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const v = expr(); if (i < s.length) throw Error('Ausdruck nicht lesbar: „' + src + '“'); return v;
}
function nearestMat(sig) { let best = 'cu', bd = 1e9; for (const [k, v] of Object.entries(MATS)) if (v[1]) { const d = Math.abs(Math.log(v[1] / sig)); if (d < bd) { bd = d; best = k; } } return best; }
function importNec(txt) {
  const m = newModel(), vars = {}, warn = []; m.template = 'free'; m.from = 'NEC-Import'; m.gnd = { t: 'free', soil: 'custom', e: 13, s: 0.005, fast: false };
  const tagW = {}, ev = x => evalExpr(x, vars);
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/'.*$/, '').trim(); if (!line) continue;
    const card = line.slice(0, 2).toUpperCase(), rest = line.slice(2).trim();
    const f = rest.split(/[\s,]+/).filter(Boolean);
    try {
      if (card === 'CM') { if (!m.name) m.name = rest.slice(0, 80); }
      else if (card === 'SY') rest.split(',').forEach(a => { const k = a.indexOf('='); if (k > 0) vars[a.slice(0, k).trim().toLowerCase()] = ev(a.slice(k + 1)); });
      else if (card === 'GW') {
        const tag = Math.round(ev(f[0])), ns = Math.round(ev(f[1])), c = f.slice(2, 9).map(ev);
        let rad = c[6]; if (!(rad > 0)) { rad = 0.001; warn.push('GW ohne Radius (GC?) – 1 mm angenommen.'); }
        m.wires.push(W(c[0], c[1], c[2], c[3], c[4], c[5], rad * 2000, 'ideal', ns));
        (tagW[tag] = tagW[tag] || []).push(m.wires.length);
      }
      else if (card === 'GS') { const k = ev(f[2]); m.wires.forEach(w => { ['x1', 'y1', 'z1', 'x2', 'y2', 'z2'].forEach(q => w[q] *= k); w.d *= k; }); }
      else if (['GM', 'GA', 'GH', 'GR', 'GX', 'SP', 'SM', 'SC', 'GC'].includes(card)) warn.push(`Karte ${card} wird nicht unterstützt und wurde übersprungen.`);
      else if (card === 'GN') { const t = Math.round(ev(f[0])); if (t === -1) m.gnd.t = 'free'; else if (t === 1) m.gnd.t = 'perfect'; else { m.gnd.t = 'real'; m.gnd.e = ev(f[4]); m.gnd.s = ev(f[5]); m.gnd.fast = t === 0; } if (f[1] && ev(f[1]) > 0) warn.push('Radialnetz-Näherung (GN NRADL) nicht unterstützt.'); }
      else if (card === 'EX') {
        const t = Math.round(ev(f[0])); if (t !== 0 && t !== 5) { warn.push('Nur Spannungsquellen (EX 0) werden übernommen.'); continue; }
        const wn = tagW[Math.round(ev(f[1]))]?.[0]; if (!wn) { warn.push('EX verweist auf unbekannten Tag.'); continue; }
        const seg = Math.round(ev(f[2])), ns = m.wires[wn - 1].n, vr = f[4] ? ev(f[4]) : 1, vi = f[5] ? ev(f[5]) : 0;
        m.sources.push(S(wn, +((seg - 0.5) / ns * 100).toFixed(3), +Math.hypot(vr, vi).toFixed(6), +(Math.atan2(vi, vr) / D2R).toFixed(3)));
      }
      else if (card === 'LD') {
        const t = Math.round(ev(f[0])), tag = Math.round(ev(f[1])), s1 = Math.round(ev(f[2] || '0')), s2 = Math.round(ev(f[3] || '0')), v = f.slice(4, 7).map(x => x ? ev(x) : 0);
        const ws = tag === 0 ? m.wires.map((_, i) => i + 1) : (tagW[tag] || []);
        if (t === 5) { ws.forEach(wn => m.wires[wn - 1].m = nearestMat(v[0])); continue; }
        if (t === 2 || t === 3) { warn.push('Verteilte Lasten (LD 2/3) nicht unterstützt.'); continue; }
        if (!ws.length) continue;
        const wn = ws[0], ns = m.wires[wn - 1].n, a = s1 || 1, b = s2 || (s1 || ns);
        if (b - a > 10) warn.push('LD über viele Segmente: nur als Einzellasten übernommen.');
        for (let sg = a; sg <= Math.min(b, a + 10); sg++) {
          const pos = +((sg - 0.5) / ns * 100).toFixed(3);
          if (t === 4) m.loads.push({ w: wn, pos, t: 'fix', R: v[0], X: v[1], L: 0, C: 0 });
          else m.loads.push({ w: wn, pos, t: t === 1 ? 'par' : 'ser', R: v[0], L: +(v[1] * 1e6).toPrecision(6), C: +(v[2] * 1e12).toPrecision(6), X: 0 });
        }
      }
      else if (card === 'TL') {
        const a = tagW[Math.round(ev(f[0]))]?.[0], b = tagW[Math.round(ev(f[2]))]?.[0]; if (!a || !b) { warn.push('TL mit unbekanntem Tag übersprungen.'); continue; }
        const z = ev(f[4]); m.tls.push({ w1: a, p1: +((ev(f[1]) - 0.5) / m.wires[a - 1].n * 100).toFixed(3), w2: b, p2: +((ev(f[3]) - 0.5) / m.wires[b - 1].n * 100).toFixed(3), z0: Math.abs(z), len: f[5] ? ev(f[5]) : 0, vf: 1, x: z < 0 });
      }
      else if (card === 'FR') { const n = Math.round(ev(f[1])), fs = ev(f[4]), st = f[5] ? ev(f[5]) : 0; m.f = fs; if (n > 1) m.sw = { a: fs, b: fs + st * (n - 1), n: Math.min(n, 201) }; else m.sw = { a: +(fs * 0.98).toFixed(4), b: +(fs * 1.02).toFixed(4), n: 21 }; }
      else if (card === 'EN') break;
    } catch (e) { warn.push(`${card}: ${e.message}`); }
  }
  if (Object.keys(vars).length) warn.push('SY-Variablen ausgewertet (Winkelfunktionen in Grad wie bei 4nec2).');
  return { m, warn };
}
/* MMANA-GAL (.maa): Aufbau nach der Formatbeschreibung von OpenNEC (docs/MAA file format.md).
   Variante A: Titel, Frequenz, Zeile "Drähte Lasten Quellen", Drähte …
   Variante B: [Titel], [*], Frequenz, ***Wires***, Anzahl, Drähte …
   Danach optional ***Source***, ***Load***, ***Segmentation***, ***G/H/M/R/AzEl/X***, ###Comment### */
const isMaa = t => /\*\*\*\s*(wires|source|load)\s*\*\*\*/i.test(t);
function importMaa(txt) {
  const m = newModel(), warn = []; m.template = 'free'; m.from = 'MMANA-Import'; m.gnd = { t: 'free', soil: 'avg', e: 13, s: 0.005, fast: false };
  const L = txt.split(/\r?\n/).map(l => l.trim()), tok = l => (l || '').split(/[\s,;]+/).filter(Boolean);
  const isNum = t => /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(t || '');
  const hdr = l => { const x = /^\*{3}\s*(.+?)\s*\*{3}$/.exec(l || ''); return x ? x[1].toLowerCase() : null; };
  let i = 0;
  const next = () => { while (i < L.length && !L[i]) i++; return L[i]; };
  // Titel und Frequenz
  let l0 = next();
  if (l0 !== '*' && !(tok(l0).length === 1 && isNum(tok(l0)[0]))) { m.name = l0.slice(0, 80); i++; }
  while (next() === '*') i++;
  const f = parseFloat(tok(next())[0]); i++;
  if (!(f > 0)) throw Error('MMANA: Frequenzzeile nicht gefunden.');
  m.f = f; m.sw = { a: +(f * 0.98).toFixed(4), b: +(f * 1.02).toFixed(4), n: 21 };
  // Drähte
  let nw;
  if (hdr(next()) === 'wires') { i++; nw = parseInt(tok(next())[0]); i++; }
  else { const c = tok(next()); nw = parseInt(c[0]); i++; }
  if (!(nw > 0)) throw Error('MMANA: Drahtanzahl nicht gefunden.');
  for (let k = 0; k < nw; k++) {
    const t = tok(next()).map(Number); i++;
    if (t.length < 7 || t.slice(0, 7).some(v => !Number.isFinite(v))) throw Error(`MMANA: Draht ${k + 1} nicht lesbar.`);
    m.wires.push(W(t[0], t[1], t[2], t[3], t[4], t[5], t[6] * 2000, 'ideal', t[7] > 0 ? Math.round(t[7]) : 0));
  }
  // Positionsangaben wie w2c, w3c-1, w5b, w6e2 erst nach Segmentplanung auflösen
  const pendS = [], pendL = [];
  const desig = s => { const x = /^[wv](\d+)([cbe])([-+]?\d+)?$/i.exec(s); return x ? { w: +x[1], at: x[2].toLowerCase(), off: +(x[3] || 0) } : null; };
  let gl = null;
  while (i < L.length) {
    const h = hdr(L[i]);
    if (/^#{3}\s*comment/i.test(L[i])) break;
    if (!h) { i++; continue; }
    i++;
    if (h === 'source' || h === 'load') {
      const n = parseInt(tok(next())[0]) || 0; i++;
      for (let k = 0; k < n; k++) {
        const t = tok(next()); i++;
        const d = desig(t[0]);
        if (h === 'source') {
          if (d) pendS.push({ d, ph: +t[1] || 0, mag: t[2] != null ? +t[2] : 1 });
          else if (isNum(t[0])) pendS.push({ d: { w: +t[0], seg: +t[1] }, mag: t[2] != null ? +t[2] : 1, ph: +t[3] || 0 });
        } else {
          if (d) pendL.push({ d, typ: +t[1], v: t.slice(2, 5).map(Number) });
          else if (isNum(t[0])) pendL.push({ d: { w: +t[0], seg: +t[1] }, typ: 'rxlc', v: t.slice(2, 6).map(Number) });
        }
      }
    } else if (h.startsWith('g/h/m/r')) { gl = tok(next()).map(Number); i++; }
  }
  // Boden, Höhe, Bezugsimpedanz
  if (gl) {
    const [gt, H, , Z] = gl;
    if (gt === 1) m.gnd.t = 'perfect'; else if (gt === 2 || gt === -1) m.gnd.t = 'real';
    if (m.gnd.t !== 'free' && H > 0) { m.wires.forEach(w => { w.z1 += H; w.z2 += H; }); warn.push(`Aufbauhöhe aus MMANA (${fmt(H, 2)} m) zu allen z-Werten addiert.`); }
    if (m.gnd.t === 'real') warn.push('MMANA speichert keine Bodenwerte: „Durchschnittlicher Boden“ angesetzt, bitte unter „Frequenz & Boden“ anpassen.');
    if (Z > 0) m.z0 = Z;
  }
  const plan = segPlan(m), seg = (d) => {
    const p = plan[d.w - 1]; if (!p) return null;
    const n = p.n; let s;
    if (d.seg != null) s = d.seg;
    else s = d.at === 'b' ? 1 + d.off : d.at === 'e' ? n - Math.abs(d.off) : Math.round((n + 1) / 2) + d.off;
    s = clamp(s, 1, n); return { w: d.w, pos: +((s - 0.5) / n * 100).toFixed(3) };
  };
  pendS.forEach(q => { const r = seg(q.d); if (r) m.sources.push(S(r.w, r.pos, q.mag, q.ph)); else warn.push('Quelle auf unbekanntem Draht übersprungen.'); });
  const om = 2 * Math.PI * m.f * 1e6;
  pendL.forEach(q => {
    const r = seg(q.d); if (!r) { warn.push('Last auf unbekanntem Draht übersprungen.'); return; }
    const v = q.v.map(x => Number.isFinite(x) ? x : 0);
    if (q.typ === 0) { const R = v[2] > 0 && v[0] > 0 ? om * v[0] * 1e-6 / v[2] : 0; m.loads.push({ w: r.w, pos: r.pos, t: 'ser', R: +R.toPrecision(6), L: v[0], C: v[1], X: 0 }); }
    else if (q.typ === 1) m.loads.push({ w: r.w, pos: r.pos, t: 'fix', R: v[0], X: v[1], L: 0, C: 0 });
    else if (q.typ === 'rxlc') m.loads.push({ w: r.w, pos: r.pos, t: 'ser', R: v[0], L: v[2], C: v[3], X: 0 });
    else warn.push(`Lasttyp ${q.typ} wird nicht unterstützt und wurde übersprungen.`);
  });
  if (pendL.length) warn.push('MMANA-Lasten: Typ 0 als L (µH), C (pF) mit Güte Q in Reihe, Typ 1 als R + jX übernommen. Bitte Werte prüfen.');
  warn.push('Leitermaterial wird aus MMANA nicht übernommen (verlustfrei angesetzt), MMANA-Segmentierung durch die eigene ersetzt.');
  return { m, warn };
}
function modal(html) { $('#dlg').innerHTML = html + `<div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-close>Schließen</button></div>`; $('#modal').classList.add('on'); $('#dlg').querySelector('button,textarea,input')?.focus(); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.hasAttribute('data-close')) $('#modal').classList.remove('on'); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') $('#modal').classList.remove('on');
  if ((e.ctrlKey || e.metaKey) && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
    if (e.key === 'z') { e.preventDefault(); undo(-1); } if (e.key === 'y') { e.preventDefault(); undo(1); }
  }
});
async function copy(txt, btn) { try { await navigator.clipboard.writeText(txt); if (btn) { const o = btn.textContent; btn.textContent = 'Kopiert ✓'; setTimeout(() => btn.textContent = o, 1400); } } catch { status('Kopieren nicht möglich – bitte Text markieren und kopieren.', 'warn'); } }
function download(name, txt) { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = name; document.body.append(a); a.click(); a.remove(); } catch { } }
const fileBase = () => (M.name || TPL[M.template]?.n || 'antenne').replace(/[^\wäöüÄÖÜß-]+/g, '_').slice(0, 40);
$('#bSave').onclick = () => {
  const deck = buildDeck(M, 'full').text, json = JSON.stringify(M, null, 1);
  modal(`<h2>Speichern und Exportieren</h2>
    <h3>NEC-Datei (.nec)</h3><p class="note">Lesbar von 4nec2, EZNEC (Import), xnec2c, NEC-2/nec2c.</p>
    <textarea id="exNec" readonly>${esc(deck)}</textarea>
    <div class="row" style="margin-top:6px"><button class="btn sm" id="cpNec">Kopieren</button><button class="btn sm" id="dlNec">Herunterladen</button></div>
    <h3>Projektdatei (.json)</h3><p class="note">Enthält auch die Vorlagen-Parameter. Über „Öffnen / Import“ wieder ladbar.</p>
    <textarea id="exJson" readonly style="min-height:140px">${esc(json)}</textarea>
    <div class="row" style="margin-top:6px"><button class="btn sm" id="cpJson">Kopieren</button><button class="btn sm" id="dlJson">Herunterladen</button></div>
    <p class="note">Falls Herunterladen in dieser Ansicht blockiert ist: Kopieren und als Datei speichern.</p>`);
  $('#cpNec').onclick = e => copy(deck, e.target); $('#dlNec').onclick = () => download(fileBase() + '.nec', deck);
  $('#cpJson').onclick = e => copy(json, e.target); $('#dlJson').onclick = () => download(fileBase() + '.json', json);
};
$('#bOpen').onclick = () => {
  modal(`<h2>Öffnen / Importieren</h2><p>NEC-Datei (.nec, aus 4nec2, EZNEC-Export, Antenna Magic, xnec2c …), MMANA-GAL-Datei (.maa) oder Projektdatei (.json) wählen, oder den Inhalt einfügen.</p>
    <input type="file" id="imFile" accept=".nec,.nec2,.txt,.json,.maa,.mma">
    <textarea id="imTxt" placeholder="CM Beispiel&#10;GW 1 21 0 -5 10 0 5 10 0.001&#10;GE 1&#10;GN 1&#10;EX 0 1 11 0 1 0&#10;FR 0 1 0 0 14.2 0&#10;EN" style="margin-top:8px"></textarea>
    <div class="row" style="margin-top:6px"><button class="btn pri" id="imGo">Übernehmen</button></div><div id="imMsg"></div>`);
  $('#imFile').onchange = async e => { const f = e.target.files[0]; if (f) $('#imTxt').value = await f.text(); };
  $('#imGo').onclick = () => {
    const t = $('#imTxt').value.trim(); if (!t) return;
    try {
      if (t.startsWith('{')) { const m = Object.assign(newModel(), JSON.parse(t)); M = m; commit(); $('#modal').classList.remove('on'); return; }
      const { m, warn } = isMaa(t) ? importMaa(t) : importNec(t);
      if (!m.wires.length) { $('#imMsg').innerHTML = '<div class="msg e">Keine Drähte gefunden (weder NEC-GW-Karten noch MMANA-Drähte).</div>'; return; }
      M = m; commit(); runAll(true);
      $('#imMsg').innerHTML = `<div class="msg i">${m.wires.length} Drähte, ${m.sources.length} Quelle(n), ${m.loads.length} Last(en) übernommen.</div>` + [...new Set(warn)].map(w => `<div class="msg w">${esc(w)}</div>`).join('');
    } catch (e) { $('#imMsg').innerHTML = `<div class="msg e">${esc(e.message)}</div>`; }
  };
};
const b64u = { enc: b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), dec: s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) };
async function packModel(m) { const s = new Blob([JSON.stringify(m)]).stream().pipeThrough(new CompressionStream('deflate-raw')); return 'm' + b64u.enc(new Uint8Array(await new Response(s).arrayBuffer())); }
async function unpackModel(h) { const s = new Blob([b64u.dec(h.slice(1))]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return JSON.parse(await new Response(s).text()); }
$('#bShare').onclick = async () => {
  const h = await packModel(M), url = location.href.split('#')[0] + '#' + h;
  try { history.replaceState(null, '', '#' + h); } catch { }
  modal(`<h2>Link teilen</h2><p>Dieser Link enthält das komplette Modell. Wer ihn öffnet, sieht genau diese Antenne.</p>
    <textarea readonly style="min-height:110px">${esc(url)}</textarea><div class="row" style="margin-top:6px"><button class="btn sm" id="cpUrl">Link kopieren</button><button class="btn sm" id="cpHash">Nur Modell-Code kopieren</button></div>
    <p class="note">Wird die Seite eingebettet angezeigt, kann die Adresse oben abweichen. Dann die öffentliche Adresse der Seite nehmen und „#“ plus Modell-Code anhängen.</p>`);
  $('#cpUrl').onclick = e => copy(url, e.target); $('#cpHash').onclick = e => copy('#' + h, e.target);
};
$('#bHelp').onclick = () => modal(`<h2>Hilfe</h2>
  <p>Der Simulator rechnet mit <b>NEC-2</b> (Numerical Electromagnetics Code, Momentenmethode für dünne Drähte), genauer mit <b>nec2c</b>, als WebAssembly direkt im Browser. Es werden keine Daten an einen Server geschickt.</p>
  <h3>So geht’s</h3><ol><li>Unter „Antenne“ eine Vorlage wählen und die Maße mit den Reglern einstellen. Mit „automatisch“ wird nach jeder Änderung neu gerechnet.</li>
  <li>Unter „Frequenz &amp; Boden“ Band, Bezugsimpedanz und Boden einstellen.</li><li>„Auf Resonanz trimmen“ verändert die Hauptlänge, bis der Blindanteil X bei der Rechenfrequenz null ist.</li>
  <li>Für eigene Konstruktionen „Als freie Geometrie bearbeiten“ oder direkt Drähte eingeben. Traps und Verlängerungsspulen unter „Speisung &amp; Lasten“.</li>
  <li>„Speichern / Export“ liefert eine .nec-Datei für 4nec2, EZNEC (Import) oder xnec2c. „Link teilen“ verschickt das Modell als Adresse.</li></ol>
  <h3>Mast, Reichweite, Vergleich</h3><ul>
  <li><b>Mast &amp; Haus</b> (unter „Frequenz &amp; Boden“): „Antenne auf diese Höhe setzen“ hebt oder senkt die Antenne, sodass ihr Montagepunkt auf der Mastspitze sitzt. Der Mast kann als geerdetes Stahlrohr mitgerechnet werden, das Haus ist nur Kulisse.</li>
  <li><b>Reichweite:</b> rechnet jeden Abstrahlwinkel in die Sprungentfernung über die E- oder F2-Schicht um. So sieht man, ob eine Antenne eher Europa (steil) oder DX (flach) bedient.</li>
  <li><b>Vergleich:</b> Modell einstellen, „Aktuelles Modell hinzufügen“, nächstes Modell einstellen, wieder hinzufügen. Bis zu fünf Antennen werden überlagert.</li>
  <li><b>Andere Programme:</b> Austausch mit EZNEC, 4nec2, Antenna Magic und anderen über .nec-Dateien; MMANA-GAL-Dateien (.maa) lassen sich direkt öffnen.</li></ul>
  <h3>Koordinaten</h3><p>x und y waagerecht, z = Höhe über Boden, alles in Metern. Azimut 0° zeigt in +x-Richtung, 90° in +y-Richtung. Elevation 0° ist der Horizont.</p>
  <h3>Grenzen von NEC-2</h3><ul>
  <li>Drähte dürfen nicht in oder unter dem Boden liegen. Bodennahe Radials etwas anheben (einige cm); eingegrabene Radials lassen sich nicht rechnen.</li>
  <li>Eine Antenne, die mit dem Fußpunkt direkt den realen Boden berührt (ohne Radials), wird mit verlustfreiem Erdanschluss gerechnet. Der Wirkungsgrad wirkt dann zu gut.</li>
  <li>Drahtisolierung wird nicht berücksichtigt, isolierte Drähte sind in der Praxis etwas kürzer.</li>
  <li>Segmente sollten kürzer als 0,1 λ und deutlich länger als der Drahtradius sein. An Verbindungsstellen ähnliche Segmentlängen verwenden. Die automatische Segmentierung sorgt dafür.</li>
  <li>Sehr kleine Winkel zwischen Drähten und Drahtabstände von wenigen Drahtdurchmessern führen zu Fehlern.</li>
  <li>Der Wirkungsgrad enthält Leiter- und Lastverluste. Bodenverluste über realem Boden zeigen sich im Gewinn (dBi), nicht im Wirkungsgrad.</li></ul>
  <h3>Bodenwerte</h3><p>Die Bodenarten sind Richtwerte aus gängigen Tabellen. Wer genaue Werte für seinen Standort hat, trägt sie unter „Eigene Werte“ ein.</p>
  <h3>Herkunft</h3><p>NEC-2: Lawrence Livermore National Laboratory (G. J. Burke, A. J. Poggio), gemeinfrei. nec2c: C-Übersetzung von Neoklis Kyriazis (5B4AZ), GNU GPL v3. Für den Browser angepasst und als WebAssembly übersetzt.</p>`);

/* ================= Meine Modelle ================= */
function renderStore() {
  const all = store.get('antsim.models') || {};
  $('#mList').innerHTML = Object.keys(all).length ? Object.keys(all).sort().map(k => `<option>${esc(k)}</option>`).join('') : '<option value="">– noch keine –</option>';
  $('#mName').value = M.name || '';
}
$('#mName').onchange = e => { M.name = e.target.value.trim(); store.set('antsim.last', M); };
$('#bStore').onclick = () => { const n = $('#mName').value.trim() || TPL[M.template]?.n || 'Modell'; M.name = n; const all = store.get('antsim.models') || {}; all[n] = M; store.set('antsim.models', all); renderStore(); status(`„${n}“ gespeichert.`, 'ok'); };
$('#bLoadM').onclick = () => { const all = store.get('antsim.models') || {}, m = all[$('#mList').value]; if (m) { M = Object.assign(newModel(), clone(m)); commit(); } };
$('#bDelM').onclick = () => { const all = store.get('antsim.models') || {}, k = $('#mList').value; if (k in all) { delete all[k]; store.set('antsim.models', all); renderStore(); } };

/* ================= Tabs, Gesamtdarstellung ================= */
$$('.tabs').forEach(tb => tb.addEventListener('click', e => {
  const b = e.target.closest('.tab'); if (!b) return;
  tb.querySelectorAll('.tab').forEach(t => { t.setAttribute('aria-selected', t === b); $('#' + t.dataset.p).classList.toggle('on', t === b); });
  requestAnimationFrame(redrawVisible);
}));
function redrawVisible() { drawGeo(); drawPatterns(); draw3d(); drawSwr(); drawRange(); drawCmp(); }
function renderAll() {
  renderTplList(); renderTplBody(); renderWires(); renderFeed(); renderEnv(); renderStore();
  renderKpis(); drawGeo(); drawSwr(); renderMatch(); showMsgs(validate(M));
  $('#bUndo').disabled = hist.i <= 0; $('#bRedo').disabled = hist.i >= hist.a.length - 1;
}
$('#bUndo').onclick = () => undo(-1); $('#bRedo').onclick = () => undo(1);
$('#bRun').onclick = () => runAll(false);
$('#bSweep').onclick = () => { $$('.views .tab').find(t => t.dataset.p === 'vSwr').click(); runAll(true, true); };
$('#bStop').onclick = () => engine.cancel();
$('#auto').onchange = e => { if (e.target.checked) schedule(); };
$('#showSeg').onchange = drawGeo;
$('#bCopyDeck').onclick = e => copy($('#deckTxt').textContent, e.target);
$('#bCopyOut').onclick = e => copy($('#outTxt').textContent, e.target);
const roFigs = new ResizeObserver(() => redrawVisible()); $$('.fig').forEach(f => roFigs.observe(f));
new MutationObserver(redrawVisible).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', redrawVisible);
$('.runbar').insertAdjacentHTML('afterbegin', '<div id="msgs" style="flex-basis:100%"></div>');

/* ================= Start ================= */
(async () => {
  let m = null;
  if (location.hash.length > 3 && location.hash[1] === 'm') { try { m = await unpackModel(location.hash.slice(1)); } catch { } }
  if (!m) m = store.get('antsim.last');
  if (m && m.wires) M = Object.assign(newModel(), m); else { M.params = TPL.dipole.def(C0 / M.f); applyTemplate(M); }
  if (M.template !== 'free' && TPL[M.template] && !M.params) M.params = TPL[M.template].def(C0 / M.f);
  engine.boot = engine.init();
  commit(); renderCmp();
  try { await engine.boot; status('Rechenkern bereit.', 'ok'); }
  catch (e) { status('Rechenkern konnte nicht geladen werden: ' + e.message, 'err'); }
})();
}
