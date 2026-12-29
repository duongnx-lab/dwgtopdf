import { unzlibSync } from 'fflate';
// 255 màu chuẩn AutoCAD
export const ACI = (() => { const t = [[0, 0, 0], [255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255], [0, 0, 255], [255, 0, 255], [0, 0, 0], [128, 128, 128], [192, 192, 192]]; const V = [255, 165, 127, 76, 38]; for (let i = 10; i < 250; i++) { const h = (Math.floor(i / 10) - 1) * 15, v = V[(i % 10) >> 1], s = i % 2 ? .5 : 1; const f = n => { const k = (n + h / 60) % 6; return Math.floor(v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))); }; t.push([f(5), f(3), f(1)]); } return t.concat([[51, 51, 51], [80, 80, 80], [105, 105, 105], [130, 130, 130], [190, 190, 190], [255, 255, 255]]); })();
export function parseCtb(buf) {
  const u = new Uint8Array(buf); let z = -1; for (let i = 40; i < 90; i++) if (u[i] === 0x78 && (u[i] * 256 + u[i + 1]) % 31 === 0) { z = i; break; } if (z < 0) throw new Error('File CTB không đúng định dạng');
  const s = new TextDecoder('latin1').decode(unzlibSync(u.subarray(z))); const L = s.split(/\r?\n/), st = [], tb = []; let path = [];
  for (const q of L) { const l = q.trim(); if (l.endsWith('{')) path.push(l.slice(0, -1)); else if (l === '}') path.pop(); else { const m = /^([^=]+)="?(.*)$/.exec(l); if (!m) continue; if (path[0] === 'plot_style' && path.length === 2) (st[+path[1]] ||= {})[m[1]] = m[2]; else if (path[0] === 'custom_lineweight_table') tb[+m[1]] = parseFloat(m[2]); } }
  if (!st.length) throw new Error('File CTB không có kiểu in'); return st.map(o => { const c = (parseInt(o.color) || 0) >>> 0; return { rgb: +o.color === -1 || o.color === undefined ? null : [c >> 16 & 255, c >> 8 & 255, c & 255], lw: +o.lineweight > 0 ? tb[+o.lineweight - 1] ?? null : null, screen: o.screen === undefined ? 100 : +o.screen }; });
}
// mode: mono | color | gray | ctb. Trả về hàm: item -> {c:[r,g,b] 0..1, lw: mm}
export function styler(mode, ctb, lwk = 1) {
  const W = [1, 1, 1], K = [0, 0, 0], cache = new Map(); const nm = a => a.map(x => x / 255);
  return it => { if (it.white) return { c: W, lw: 0 }; const mm = it.lw / 100; let c, lw = mm;
    const own = it.rgb !== undefined ? nm([it.rgb >> 16 & 255, it.rgb >> 8 & 255, it.rgb & 255]) : null, key = it.c;
    if (own) c = own[0] > .98 && own[1] > .98 && own[2] > .98 ? K : own;
    else { c = cache.get(key); if (!c) { c = nm(ACI[key] || K); if (mode === 'mono') c = K; else if (mode === 'ctb' && ctb) { const s = ctb[key - 1]; if (s) { if (s.rgb) c = nm(s.rgb); if (s.screen < 100) c = c.map(v => 1 - (1 - v) * s.screen / 100); } } else if (key === 255) c = K; cache.set(key, c); } }
    if (mode === 'ctb' && ctb && !own) { const s = ctb[key - 1]; if (s?.lw != null) lw = s.lw; }
    if (mode === 'gray' || (own && mode === 'mono' && lwk < 0)) { const g = c[0] * .299 + c[1] * .587 + c[2] * .114; c = [g, g, g]; }
    return { c, lw: Math.max(.06, lw * Math.abs(lwk)) }; };
}
