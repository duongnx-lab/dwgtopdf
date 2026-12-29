// Giải mã hình vẽ lưu sẵn (proxy graphics) của phần mềm khác: ADS Civil, Nova, Civil 3D...
const RGB = 0xC2;
class Bits { constructor(u, o) { this.u = u; this.p = o * 8; this.f = new DataView(new ArrayBuffer(8)); } bit() { const v = this.u[this.p >> 3] >> (7 - (this.p & 7)) & 1; this.p++; return v; } byte() { let v = 0; for (let i = 0; i < 8; i++) v = v << 1 | this.bit(); return v; }
  rd() { for (let i = 0; i < 8; i++) this.f.setUint8(i, this.byte()); return this.f.getFloat64(0, true); } rs() { const a = this.byte(); return a | this.byte() << 8; } rl() { const a = this.rs(); return (a | this.rs() << 16) >>> 0; } bb() { return this.bit() << 1 | this.bit(); }
  bs() { const c = this.bb(); return c === 0 ? this.rs() : c === 1 ? this.byte() : c === 2 ? 0 : 256; } bl() { const c = this.bb(); return c === 0 ? this.rl() : c === 1 ? this.byte() : 0; } bd() { const c = this.bb(); return c === 0 ? this.rd() : c === 1 ? 1 : 0; }
  dd(d) { const c = this.bb(); if (c === 0) return d; if (c === 3) return this.rd(); this.f.setFloat64(0, d, true); if (c === 1) { for (let i = 0; i < 4; i++) this.f.setUint8(i, this.byte()); } else { this.f.setUint8(4, this.byte()); this.f.setUint8(5, this.byte()); for (let i = 0; i < 4; i++) this.f.setUint8(i, this.byte()); } return this.f.getFloat64(0, true); } }
export const hexBytes = h => { const n = h.length >> 1, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = parseInt(h.substr(i * 2, 2), 16); return u; };
export function decodeProxy(hex, layers, ltypes, r2010, emit) {
  const u = hexBytes(hex), d = new DataView(u.buffer); let i = 8; const st = { color: 256, rgb: undefined, layer: null, lt: null, lw: null, lts: 1, fill: false }; const ms = [];
  const V = o => ({ x: d.getFloat64(o, true), y: d.getFloat64(o + 8, true), z: d.getFloat64(o + 16, true) }), F = o => d.getFloat64(o, true), U = o => d.getUint32(o, true), S = o => d.getInt32(o, true);
  const str8 = o => { let e = o; while (u[e]) e++; const s = String.fromCharCode(...u.subarray(o, e)); return [s, o + ((e - o + 4) & ~3)]; };
  const str16 = o => { let e = o, s = ''; while (e + 1 < u.length) { const c = d.getUint16(e, true); if (!c) break; s += String.fromCharCode(c); e += 2; } return [s, o + ((e - o + 2 + 3) & ~3)]; };
  const out = (type, a) => emit({ type, ...a }, { ...st }, ms[ms.length - 1] || null);
  while (i + 8 <= u.length) { const sz = U(i), t = U(i + 4), o = i + 8, e = i + sz; if (sz < 8 || e > u.length) break; let drew = true;
    try { switch (t) {
      case 2: out('circle', { c: V(o), r: F(o + 24), n: V(o + 32) }); break;
      case 3: case 5: { const a = V(o), b = V(o + 24), c = V(o + 48); out(t === 3 ? 'circle3' : 'arc3', { a, b, c }); break; }
      case 4: out('arc', { c: V(o), r: F(o + 24), n: V(o + 32), s: V(o + 56), sw: F(o + 80) }); break;
      case 6: case 7: case 32: { const n = U(o), p = []; for (let k = 0; k < n; k++) p.push(V(o + 4 + k * 24)); out(t === 7 ? 'polygon' : 'polyline', { p }); break; }
      case 9: { const n = U(o), p = []; let q = o + 4; for (let k = 0; k < n; k++, q += 24) p.push(V(q)); const fe = U(q); q += 4; const f = []; for (let r = 0; r < fe;) { const c = Math.abs(S(q)); q += 4; const a = []; for (let k = 0; k < c; k++, q += 4) a.push(p[U(q)]); f.push(a); r += 1 + c; }
        const ef = U(q); q += 4; const ec = f.reduce((a, b) => a + b.length, 0); const tr = (fl, c, keys) => { const r = {}; for (const [bit, k, w] of keys) if (fl & bit) { r[k] = []; for (let j = 0; j < c; j++, q += w) r[k].push(w === 4 ? U(q) : 0); } return r; }; let et = {}, ft = {}; if (ef & 0xFFFF) et = tr(ef, ec, [[1, 'c', 4], [2, 'l', 4], [4, 't', 4], [32, 'm', 4], [64, 'v', 4]]); if (q + 4 <= e) { const ff = U(q); q += 4; if (ff & 0xFFFF) ft = tr(ff, f.length, [[1, 'c', 4], [2, 'l', 4], [32, 'm', 4], [128, 'n', 24], [64, 'v', 4]]); }
        out('shell', { f, ft, et }); break; }
      case 10: case 36: { const s = (t === 36 ? str16 : str8)(o + 96)[0]; out('text', { p: V(o), n: V(o + 24), dir: V(o + 48), h: F(o + 72), w: F(o + 80), ob: F(o + 88), s }); break; }
      case 11: case 38: { const rd = t === 38 ? str16 : str8; let [s, q] = rd(o + 72); q += 8; const h = F(q), w = F(q + 8), ob = F(q + 16); q += 32; const back = U(q), up = U(q + 4), un = U(q + 12); q += 20; let face = '', b = 0, it = 0, font; if (t === 38) { b = U(q); it = U(q + 4); q += 16; [face, q] = rd(q); } [font, q] = rd(q); out('text', { p: V(o), n: V(o + 24), dir: V(o + 48), h, w, ob, s, font, face, b, it, back, up, un }); break; }
      case 33: { const b = new Bits(u, o); b.rl(); const fl = b.bs(); const g = {}; if (fl & 4) g.w = b.bd(); if (fl & 8) b.bd(); if (fl & 2) b.bd(); if (fl & 1) g.n = { x: b.bd(), y: b.bd(), z: b.bd() }; g.closed = !!(fl & 512); const n = b.bl(); let nb = 0, nv = 0, nw = 0; if (n > 0 && n < 1e6) { if (fl & 16) nb = b.bl(); if (r2010) { if (fl & 1024) nv = b.bl(); } if (fl & 32) nw = b.bl(); let x = b.rd(), y = b.rd(); g.p = [{ x, y }]; for (let k = 1; k < n; k++) { x = b.dd(x); y = b.dd(y); g.p.push({ x, y }); } for (let k = 0; k < nb; k++) g.p[k].bulge = b.bd(); for (let k = 0; k < nv; k++) b.bl(); for (let k = 0; k < nw; k++) { const a = b.bd(), c = b.bd(); if (g.p[k]) { g.p[k].startWidth = a; g.p[k].endWidth = c; } } out('lwpoly', g); } break; }
      case 44: out('ellipse', { c: V(o), n: V(o + 24), a: F(o + 48), b: F(o + 56), s: F(o + 64), e: F(o + 72), rot: F(o + 80) }); break;
      default: drew = false;
        if (t === 14) { st.color = U(o); st.rgb = undefined; if (st.color > 256) st.color = 256; }
        else if (t === 16) st.layer = layers[U(o)] ?? null;
        else if (t === 18) { const k = U(o); st.lt = k === 32766 ? 'ByBlock' : k >= 32767 ? null : ltypes[k + 2] ?? null; }
        else if (t === 20) st.fill = !!U(o);
        else if (t === 22) { const v = U(o), m = v >>> 24; st.rgb = undefined; if (m === RGB) st.rgb = v & 0xFFFFFF; else if (m === 0xC0) st.color = 256; else if (m === 0xC1) st.color = 0; else if (m === 0xC3) st.color = v & 0xFF; }
        else if (t === 23) { const v = S(o); st.lw = v; }
        else if (t === 24) st.lts = F(o) || 1;
        else if (t === 29 || t === 30) { const m = []; for (let k = 0; k < 16; k++) m.push(F(o + k * 8)); const c = [m[0], m[4], m[1], m[5], m[3], m[7]]; ms.push(c); }
        else if (t === 31) ms.pop(); }
    } catch { /* bỏ qua đoạn hỏng */ }
    if (drew) st.fill = false; i = e; }
}
