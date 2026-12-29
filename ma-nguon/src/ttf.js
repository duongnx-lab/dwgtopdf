// Bộ đọc TrueType tối giản: lấy đường viền chữ, bề rộng, bảng mã (kể cả font .Vn cũ dạng symbol).
export class Ttf {
  constructor(buf) {
    this.u8 = new Uint8Array(buf); const d = this.d = new DataView(this.u8.buffer, this.u8.byteOffset, this.u8.byteLength);
    let o = 0; if (d.getUint32(0) === 0x74746366) o = d.getUint32(12);
    this.t = {}; const n = d.getUint16(o + 4); for (let i = 0; i < n; i++) { const p = o + 12 + i * 16; this.t[String.fromCharCode(...this.u8.subarray(p, p + 4))] = [d.getUint32(p + 8), d.getUint32(p + 12)]; }
    if (!this.t.glyf || !this.t.loca) throw new Error('Font không có đường viền TrueType');
    this.upm = d.getUint16(this.t.head[0] + 18); this.locL = d.getInt16(this.t.head[0] + 50); this.nG = d.getUint16(this.t.maxp[0] + 4);
    this.nH = d.getUint16(this.t.hhea[0] + 34); this.maps = []; this.cache = new Map(); this.cmap();
    this.name = this.names(); const H = this.gid(72) || this.gid(65); const g = H && this.outline(H);
    let top = 0; if (g) for (let i = 0; i < g.length;) { const k = g[i++]; const m = k === 2 ? 6 : k === 3 ? 0 : 2; for (let j = 1; j < m; j += 2) top = Math.max(top, g[i + j]); i += m; }
    this.cap = top > .3 ? top : .716;
  }
  names() { const t = this.t.name; if (!t) return []; const d = this.d, n = d.getUint16(t[0] + 2), so = t[0] + d.getUint16(t[0] + 4), r = new Set();
    for (let i = 0; i < n; i++) { const p = t[0] + 6 + i * 12, pid = d.getUint16(p), id = d.getUint16(p + 6); if (![1, 4, 6].includes(id)) continue; const l = d.getUint16(p + 8), o = so + d.getUint16(p + 10); let s = '';
      if (pid === 1) for (let k = 0; k < l; k++) s += String.fromCharCode(this.u8[o + k]); else for (let k = 0; k + 1 < l; k += 2) s += String.fromCharCode(d.getUint16(o + k)); r.add(s); } return [...r]; }
  cmap() { const d = this.d, t = this.t.cmap; if (!t) return; const n = d.getUint16(t[0] + 2), L = [];
    for (let i = 0; i < n; i++) { const p = t[0] + 4 + i * 8, pid = d.getUint16(p), enc = d.getUint16(p + 2), o = t[0] + d.getUint32(p + 4), f = d.getUint16(o); L.push({ pid, enc, o, f }); }
    const pr = m => m.pid === 3 && m.enc === 10 ? 0 : m.pid === 3 && m.enc === 1 ? 1 : m.pid === 0 ? 2 : m.pid === 3 ? 3 : 9;
    this.maps = L.filter(m => [4, 6, 12, 0].includes(m.f) && m.pid !== 1).sort((a, b) => pr(a) - pr(b)); this.symbol = !this.maps.some(m => pr(m) < 2); }
  look(m, c) { const d = this.d, o = m.o;
    if (m.f === 4) { const sc = d.getUint16(o + 6) / 2; for (let i = 0; i < sc; i++) { const e = d.getUint16(o + 14 + i * 2); if (c > e) continue; const sp = o + 16 + sc * 2 + i * 2, st = d.getUint16(sp); if (c < st) return 0; const dl = d.getUint16(sp + sc * 2), rp = sp + sc * 4, ro = d.getUint16(rp); if (!ro) return (c + dl) & 0xFFFF; const g = d.getUint16(rp + ro + (c - st) * 2); return g ? (g + dl) & 0xFFFF : 0; } return 0; }
    if (m.f === 12) { const n = d.getUint32(o + 12); let a = 0, b = n - 1; while (a <= b) { const k = a + b >> 1, p = o + 16 + k * 12; if (c < d.getUint32(p)) b = k - 1; else if (c > d.getUint32(p + 4)) a = k + 1; else return d.getUint32(p + 8) + c - d.getUint32(p); } return 0; }
    if (m.f === 6) { const f = d.getUint16(o + 6); return c >= f && c < f + d.getUint16(o + 8) ? d.getUint16(o + 10 + (c - f) * 2) : 0; }
    return c < 256 ? this.u8[o + 6 + c] : 0; }
  gid(c) { const g = this.gid0(c); return g || ({ 0xB7: this.gid0(0x2219), 0xAF: this.gid0(0x2C9), 0xB5: this.gid0(0x3BC), 0xAD: this.gid0(0x2010) }[c] || 0); }
  gid0(c) { for (const m of this.maps) { let g = this.look(m, c); if (!g && this.symbol && c < 256) g = this.look(m, 0xF000 + c); if (g) return g; } return 0; }
  adv(g) { const p = this.t.hmtx[0]; return this.d.getUint16(p + Math.min(g, this.nH - 1) * 4) / this.upm; }
  loc(g) { const p = this.t.loca[0]; return this.locL ? [this.d.getUint32(p + g * 4), this.d.getUint32(p + g * 4 + 4)] : [this.d.getUint16(p + g * 2) * 2, this.d.getUint16(p + g * 2 + 2) * 2]; }
  contours(g, depth = 0) { if (g >= this.nG || depth > 6) return []; const [a, z] = this.loc(g); if (a === z) return []; const d = this.d; let p = this.t.glyf[0] + a; const nc = d.getInt16(p); p += 10;
    if (nc >= 0) { const ends = []; for (let i = 0; i < nc; i++, p += 2) ends.push(d.getUint16(p)); p += 2 + d.getUint16(p); const n = nc ? ends[nc - 1] + 1 : 0, fl = []; while (fl.length < n) { const f = this.u8[p++]; fl.push(f); if (f & 8) { let r = this.u8[p++]; while (r--) fl.push(f); } }
      const co = (sb, sm) => { let v = 0; return fl.slice(0, n).map(f => { if (f & sb) { const x = this.u8[p++]; v += f & sm ? x : -x; } else if (!(f & sm)) { v += d.getInt16(p); p += 2; } return v; }); };
      const xs = co(2, 16), ys = co(4, 32), out = []; let s = 0; for (const e of ends) { const c = []; for (let i = s; i <= e; i++) c.push([xs[i], ys[i], fl[i] & 1]); s = e + 1; out.push(c); } return out; }
    const out = []; let f; do { f = d.getUint16(p); const gi = d.getUint16(p + 2); p += 4; let e = 0, h = 0; if (f & 1) { if (f & 2) { e = d.getInt16(p); h = d.getInt16(p + 2); } p += 4; } else { if (f & 2) { e = d.getInt8(p); h = d.getInt8(p + 1); } p += 2; }
      let A = 1, B = 0, C = 0, D = 1; const q = () => { const v = d.getInt16(p) / 16384; p += 2; return v; }; if (f & 8) A = D = q(); else if (f & 64) { A = q(); D = q(); } else if (f & 128) { A = q(); B = q(); C = q(); D = q(); }
      for (const c of this.contours(gi, depth + 1)) out.push(c.map(([x, y, on]) => [A * x + C * y + e, B * x + D * y + h, on])); } while (f & 32); return out; }
  outline(g) { const k = 1 / this.upm, o = []; for (const c of this.contours(g)) { if (c.length < 2) continue; const n = c.length; let i0 = c.findIndex(q => q[2]), st; if (i0 < 0) { st = [(c[0][0] + c[n - 1][0]) / 2, (c[0][1] + c[n - 1][1]) / 2]; i0 = n - 1; } else st = c[i0];
      let x = st[0], y = st[1], q = null; o.push(0, x * k, y * k); const quad = (a, X, Y) => { o.push(2, (x + 2 * a[0]) / 3 * k, (y + 2 * a[1]) / 3 * k, (X + 2 * a[0]) / 3 * k, (Y + 2 * a[1]) / 3 * k, X * k, Y * k); x = X; y = Y; };
      for (let j = 1; j <= n; j++) { const p = c[(i0 + j) % n]; if (p[2]) { if (q) { quad(q, p[0], p[1]); q = null; } else { x = p[0]; y = p[1]; o.push(1, x * k, y * k); } } else { if (q) quad(q, (q[0] + p[0]) / 2, (q[1] + p[1]) / 2); q = p; } }
      if (q) quad(q, st[0], st[1]); o.push(3); } return o; }
  // đơn vị: chiều cao chữ hoa = 1 (đúng cách AutoCAD tính chiều cao chữ TrueType)
  glyph(c) { let g = this.cache.get(c); if (g !== undefined) return g; const id = this.gid(c); if (!id) { this.cache.set(c, null); return null; } const k = 1 / this.cap, p = this.outline(id); for (let i = 0; i < p.length;) { const t = p[i++], n = t === 2 ? 6 : t === 3 ? 0 : 2; for (let j = 0; j < n; j++) p[i++] *= k; } g = { p, adv: this.adv(id) * k, stroke: false }; this.cache.set(c, g); return g; }
}
