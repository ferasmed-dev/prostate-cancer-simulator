// Hand-drawn SVG schematic: the prostate in axial section (anterior up, rectum below) with its zones,
// the tumour, local extension, treatments and a distant-spread panel. Pure rendering from a plain
// description produced by the model.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const f1 = (x) => x.toFixed(1);
const RANK = { T1c: 0, T2a: 1, T2b: 2, T2c: 3, T3a: 4, T3b: 5, T4: 6 };

const CX = 168; const CY = 146; // gland centre
/** Outline of a real prostate cut across its middle, relative to the gland centre. Human Reference Atlas 3D model
 *  (Visible Human; HuBMAP, CC BY 4.0), widened slightly to the usual chestnut proportions. */
const OUTLINE = [[-103.0, -21.7], [-102.5, -34.2], [-100.5, -45.7], [-97.0, -55.6], [-91.6, -63.9], [-85.7, -68.8], [-71.0, -76.1], [-35.7, -79.3], [-7.2, -89.0], [-0.1, -88.1], [7.9, -89.0], [34.1, -78.8], [45.5, -77.6], [63.4, -77.6], [73.3, -75.7], [80.9, -72.4], [91.2, -64.8], [96.6, -57.3], [100.7, -47.6], [103.0, -36.1], [102.8, -11.4], [95.7, 22.0], [92.1, 34.3], [82.3, 52.0], [74.4, 61.6], [61.0, 71.8], [46.7, 77.2], [26.4, 80.3], [-9.3, 81.0], [-31.2, 79.9], [-52.4, 75.5], [-63.5, 70.0], [-71.8, 63.4], [-79.0, 55.6], [-90.3, 36.7], [-100.6, -3.1]];
function glandPath(s = 1) {
  const q = OUTLINE.map(([x, y]) => [CX + x * s, CY + y * s]); const n = q.length;
  let d = `M${f1(q[0][0])} ${f1(q[0][1])}`;
  for (let i = 0; i < n; i++) {
    const A = q[(i + n - 1) % n]; const B = q[i]; const C = q[(i + 1) % n]; const D = q[(i + 2) % n];
    d += `C${f1(B[0] + (C[0] - A[0]) / 6)} ${f1(B[1] + (C[1] - A[1]) / 6)} ${f1(C[0] - (D[0] - B[0]) / 6)} ${f1(C[1] - (D[1] - B[1]) / 6)} ${f1(C[0])} ${f1(C[1])}`;
  }
  return `${d}Z`;
}
// The drawing is rebuilt on every step, so the picture is kept and moved instead of loading again.
let picture = null;
function placePicture(host) {
  const g = host.querySelector('[data-prostate]');
  if (!g) return;
  if (!picture) {
    picture = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    const at = { href: new URL('../assets/prostate.webp', import.meta.url).href, x: CX - 103, y: CY - 91, width: 206, height: 172, preserveAspectRatio: 'none' };
    for (const [k, v] of Object.entries(at)) picture.setAttribute(k, v);
  }
  g.append(picture);
}

function fmt(lang, v, d) { return new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: d }).format(v); }

function metsPanel(d, T, x0, y0) {
  const m = clamp(d.mets ?? 0, 0, 1);
  const op = (0.08 + 0.9 * m).toFixed(2);
  const parts = [`<text class="region" x="${x0}" y="${y0 - 12}">${esc(T.ui.pros.mets)}</text>`];
  ['bone', 'nodes', 'liver', 'lung'].forEach((k, i) => {
    const y = y0 + i * 30;
    // bone first (≈ 90 % of metastatic disease, osteoblastic), viscera late
    const lit = k === 'bone' ? op : k === 'nodes' ? (d.nodes ? 0.95 : op) : (0.08 + 0.9 * m * m * 0.6).toFixed(2);
    parts.push(`<circle class="met-dot" cx="${x0 + 8}" cy="${y}" r="8" opacity="${lit}"/><text class="lab small" x="${x0 + 22}" y="${y + 4}">${esc(T.ui.organ[k])}</text>`);
  });
  if (!d.metsFixed) parts.push(`<text class="lab val" x="${x0}" y="${y0 + 122}">${esc(T.ui.pros.pM)} ${Math.round(m * 100)}%</text>`);
  return parts.join('');
}

function prostateView(d, T, lang) {
  const P = T.ui.pros;
  const K = 0.92; // gland drawing scale
  const X = (x) => CX + (x - CX) * K; const Y = (y) => CY + (y - CY) * K;
  const TX = CX - 54; const TY = CY + 38; // tumour / index lesion site (left posterolateral peripheral zone, unscaled)
  const parts = [];
  const below = []; // one line of text under the rectum
  parts.push(`<rect class="pelvis" x="0" y="0" width="480" height="340" rx="8"/>`);
  parts.push(`<text class="region" x="14" y="22">${esc(P.anterior)}</text><text class="region" x="14" y="332">${esc(P.posterior)}</text>`);
  // radiotherapy beams first, so every label sits on top of them
  if (d.rt) {
    for (const a of [-150, -30, 30, 150, 90]) {
      const rad = (a * Math.PI) / 180;
      parts.push(`<line class="beam" x1="${f1(CX + Math.cos(rad) * 150)}" y1="${f1(CY + Math.sin(rad) * 130)}" x2="${f1(CX + Math.cos(rad) * 60)}" y2="${f1(CY + Math.sin(rad) * 44)}"/>`);
    }
    below.push(P.rt);
  }
  // rectum
  const rk = d.stage && RANK[d.stage] >= 6;
  parts.push(`<path class="rectum${rk ? ' invaded' : ''}" d="M${CX - 66} ${CY + 92} C${CX - 66} ${CY + 78} ${CX + 66} ${CY + 78} ${CX + 66} ${CY + 92} L${CX + 66} ${CY + 122} C${CX + 66} ${CY + 140} ${CX - 66} ${CY + 140} ${CX - 66} ${CY + 122}Z"/>`);
  parts.push(`<path class="rectum-l" d="M${CX - 48} ${CY + 104} Q${CX - 20} ${CY + 92} ${CX} ${CY + 98} T${CX + 48} ${CY + 104} Q${CX + 24} ${CY + 126} ${CX} ${CY + 122} T${CX - 48} ${CY + 104}Z"/>`);
  parts.push(`<text class="lab small" style="fill:#fff;font-weight:600" x="${CX}" y="${CY + 116}" text-anchor="middle">${esc(P.rectum)}</text>`);
  // seminal vesicles (posterolateral, at the base)
  const sv = d.stage && RANK[d.stage] >= 5;
  for (const side of [-1, 1]) parts.push(`<ellipse class="sv${sv && side === -1 ? ' invaded' : ''}" cx="${CX + side * 98}" cy="${CY + 84}" rx="28" ry="11" transform="rotate(${side * -18} ${CX + side * 98} ${CY + 84})"/>`);
  parts.push(`<text class="lab small" x="${CX + 76}" y="${CY + 116}">${esc(P.sv)}</text>`);
  // pelvic lymph nodes
  for (const [x, y] of [[24, 112], [28, 136], [300, 108], [304, 128]]) parts.push(`<circle class="node${d.nodes ? ' pos' : ''}" cx="${x}" cy="${y}" r="7"/>`);
  parts.push(`<text class="lab small" x="12" y="74">${esc(P.nodes)}</text>`);

  if (d.removed) {
    parts.push(`<path class="gland removed" d="${glandPath(K)}"/><text class="lab" x="${CX}" y="${CY - 44}" text-anchor="middle">${esc(P.removed)}</text>`);
    parts.push(`<path class="anastomosis" d="M${CX - 16} ${CY - 6} q16 -10 32 0"/><text class="lab small" x="${CX + 22}" y="${CY - 2}">${esc(P.anastomosis)}</text>`);
    if (d.V > 0.02) {
      const r = clamp(Math.cbrt(d.V) * 12, 3, 30);
      parts.push(`<circle class="tumour residual" cx="${X(TX)}" cy="${Y(TY)}" r="${f1(r)}"/><text class="lab small halo" x="${X(TX)}" y="${f1(Y(TY) - r - 6)}" text-anchor="middle">${esc(P.residual)}</text>`);
    }
  } else {
    const g = [];
    g.push(`<path class="gland" d="${glandPath()}"/>`);
    // cut face: peripheral, transition and central zones, anterior stroma, urethra and ejaculatory ducts
    g.push('<g data-prostate></g>');
    // tumour (peripheral zone, left posterolateral)
    let tr = 0;
    if (!d.hideTumour && d.V > 0.002 && !d.lesion) {
      tr = clamp(Math.cbrt(d.V) * 15, 3, 54);
      g.push(`<circle class="tumour" cx="${TX}" cy="${TY}" r="${f1(tr)}"/>`);
      if (d.stage && RANK[d.stage] >= 4) g.push(`<path class="breach" d="M${f1(TX - tr * 0.7)} ${f1(TY + tr * 0.7)} l-6 8 l6 3 l-5 9M${f1(TX + tr * 0.2)} ${f1(TY + tr)} l2 9 l-5 2 l3 9"/>`);
      if (d.focal) g.push(`<ellipse class="focal-zone" cx="${TX}" cy="${TY}" rx="${f1(tr + 14)}" ry="${f1(tr + 10)}"/>`);
    }
    let sz = 0;
    if (d.lesion) {
      sz = { 1: 0, 2: 6, 3: 10, 4: 14, 5: 22 }[d.lesion];
      if (sz) g.push(`<circle class="lesion p${d.lesion}" cx="${TX}" cy="${TY}" r="${sz}"/>`);
    }
    if (d.cores) {
      for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
        const x = CX + side * (30 + (i % 3) * 26); const y = CY + 18 + Math.floor(i / 3) * 24;
        g.push(`<line class="core" x1="${x - 5}" y1="${y + 9}" x2="${x + 5}" y2="${y - 9}"/>`);
      }
      if (d.cores === 'targeted') for (const k of [-1, 0, 1]) g.push(`<line class="core target" x1="${TX + k * 7 - 6}" y1="${TY + 12}" x2="${TX + k * 7 + 6}" y2="${TY - 12}"/>`);
    }
    if (d.brachy) {
      for (let i = 0; i < 22; i++) {
        const a = i * 2.39996; const rr = 18 + (i * 37 % 70);
        const x = CX + Math.cos(a) * rr * 1.15; const y = CY + 4 + Math.sin(a) * rr * 0.7;
        g.push(`<rect class="seed" x="${f1(x - 3)}" y="${f1(y - 1.2)}" width="6" height="2.4" rx="1" transform="rotate(${(i * 47) % 180} ${f1(x)} ${f1(y)})"/>`);
      }
      below.push(P.brachy);
    }
    parts.push(`<g transform="translate(${CX} ${CY}) scale(${K}) translate(${-CX} ${-CY})">${g.join('')}</g>`);
    // labels (outside the scaled group so text keeps its size)
    const lx = X(CX + 106) + 10;
    const lab = (y, ty, tx, text) => `<line class="leader" x1="${f1(lx - 2)}" y1="${f1(y - 4)}" x2="${f1(X(tx))}" y2="${f1(Y(ty))}"/><text class="lab small halo" x="${f1(lx)}" y="${f1(y)}">${esc(text)}</text>`;
    parts.push(lab(CY - 62, CY - 22, CX + 48, P.tz), lab(CY + 2, CY + 20, CX + 36, P.cz), lab(CY + 46, CY + 50, CX + 68, P.pz));
    parts.push(`<text class="lab small halo" x="${CX}" y="${f1(Y(CY - 88) - 8)}" text-anchor="middle">${esc(P.urethra)}</text>`);
    if (d.lesion) parts.push(`<text class="lab val halo" x="${f1(X(TX) - Math.max(sz, 4) - 6)}" y="${f1(Y(TY) + 4)}" text-anchor="end">PI-RADS ${d.lesion}</text>`);
    if (tr && d.focal) parts.push(`<text class="lab small halo" x="${f1(X(TX))}" y="${f1(Y(TY - tr - 14) - 4)}" text-anchor="middle">${esc(P.focal)}</text>`);
    if (d.cores) {
      below.push(`${d.cores === 'targeted' ? P.coresTargeted : P.coresSystematic} · ${T.opt[d.route]}`);
      if (d.route === 'transrectal') parts.push(`<line class="needle" x1="${CX - 24}" y1="${CY + 108}" x2="${f1(X(TX) + 8)}" y2="${f1(Y(TY) + 6)}"/>`);
      else parts.push(`<line class="needle" x1="${CX - 150}" y1="${CY + 140}" x2="${f1(X(TX) - 4)}" y2="${f1(Y(TY) + 8)}"/>`);
    }
  }
  if (below.length) parts.push(`<text class="lab small halo" x="${CX}" y="316" text-anchor="middle">${esc(below.join(' · '))}</text>`);
  if (d.surveillance) parts.push(`<g class="eye" transform="translate(30 44)"><ellipse rx="12" ry="7"/><circle r="3"/></g><text class="lab small" x="48" y="48">${esc(P.surveillance)}</text>`);
  // badges: PSA, stage, testosterone
  const bx = 214; const by = 12;
  if (d.psa !== undefined) parts.push(`<rect class="badge" x="${bx}" y="${by}" width="120" height="24" rx="12"/><text class="lab val" x="${bx + 60}" y="${by + 16}" text-anchor="middle">PSA ${esc(fmt(lang, d.psa, d.psa < 1 ? 2 : d.psa < 100 ? 1 : 0))}</text>`);
  if (d.stage) parts.push(`<rect class="badge stage" x="${bx - 72}" y="${by}" width="62" height="24" rx="12"/><text class="lab val" x="${bx - 41}" y="${by + 16}" text-anchor="middle">${esc(d.stage === 'M1' ? 'M1' : 'c' + d.stage)}</text>`);
  if (d.adt) parts.push(`<rect class="badge adt" x="380" y="246" width="90" height="40" rx="8"/><text class="lab small" x="425" y="262" text-anchor="middle">${esc(P.adt)}</text><text class="lab val" x="425" y="278" text-anchor="middle">${esc(P.testo(fmt(lang, d.testo ?? 20, 0)))}</text>`);
  parts.push(metsPanel(d, T, 398, 72));
  return { viewBox: '0 0 480 340', body: parts.join('') };
}

export function renderSchematic(host, desc, T, lang, title) {
  const r = prostateView(desc, T, lang);
  host.innerHTML = `<svg class="schem ${desc.kind}" viewBox="${r.viewBox}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${r.body}</svg>`;
  placePicture(host);
}
