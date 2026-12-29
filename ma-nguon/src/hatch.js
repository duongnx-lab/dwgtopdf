import { flatten } from './geom.js';
// Kẻ mẫu tô (ANSI31, AR-CONC...) trong vùng kín theo quy tắc chẵn-lẻ
export function hatchLines(loops, defs) {
  const seg = []; for (const l of loops) for (const c of flatten(l, 6)) { for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; if (p[0] !== q[0] || p[1] !== q[1]) seg.push([p[0], p[1], q[0], q[1]]); } }
  const out = []; if (!seg.length) return out; let budget = 400000; const ox = seg[0][0], oy = seg[0][1];
  for (const d of defs) { const c = Math.cos(d.angle), s = Math.sin(d.angle), bx = (d.base?.x || 0), by = (d.base?.y || 0); const sp = -s * d.offset.x + c * d.offset.y, sh = c * d.offset.x + s * d.offset.y; if (Math.abs(sp) < 1e-12) continue;
    const S = []; let lo = 1 / 0, hi = -1 / 0; for (const g of seg) { const u0 = c * (g[0] - bx) + s * (g[1] - by), v0 = -s * (g[0] - bx) + c * (g[1] - by), u1 = c * (g[2] - bx) + s * (g[3] - by), v1 = -s * (g[2] - bx) + c * (g[3] - by); if (v0 !== v1) S.push(v0 < v1 ? [v0, u0, v1, u1] : [v1, u1, v0, u0]); lo = Math.min(lo, v0, v1); hi = Math.max(hi, v0, v1); }
    let k0 = Math.ceil(Math.min(lo / sp, hi / sp)), k1 = Math.floor(Math.max(lo / sp, hi / sp)); if (k1 - k0 > 20000) { out.over = 1; continue; } S.sort((a, b) => a[0] - b[0]);
    const L = d.dashLengths?.filter(x => isFinite(x)) || [], per = L.reduce((a, x) => a + Math.abs(x), 0), asc = sp > 0; let act = [], pi = 0;
    for (let q = 0; q <= k1 - k0; q++) { const k = asc ? k0 + q : k1 - q, v = k * sp; while (pi < S.length && S[pi][0] <= v) act.push(S[pi++]); const X = []; let dead = 0; for (const g of act) { if (v < g[2]) X.push(g[1] + (g[3] - g[1]) * (v - g[0]) / (g[2] - g[0])); else dead++; } if (dead > 32) act = act.filter(g => v < g[2]); X.sort((a, b) => a - b);
      const org = k * sh; const P = (a, b) => { out.push(0, bx + c * a - s * v, by + s * a + c * v, 1, bx + c * b - s * v, by + s * b + c * v); };
      for (let i = 0; i + 1 < X.length; i += 2) { const a = X[i], b = X[i + 1]; if (b - a < 1e-12) continue; if (!per) { P(a, b); if (--budget < 0) { out.over = 1; return out; } continue; } let x = org + Math.floor((a - org) / per) * per; if ((b - a) / per * L.length > budget) { P(a, b); out.over = 1; continue; } while (x < b) for (const l of L) { const w = Math.abs(l); if (l >= 0) { const p = Math.max(x, a), r = Math.min(x + w, b); if (r > p || (l === 0 && x >= a && x <= b)) { P(p, l === 0 ? p + per * .002 : r); budget--; } } x += w; if (x >= b) break; } if (budget < 0) { out.over = 1; return out; } } } }
  return out;
}
