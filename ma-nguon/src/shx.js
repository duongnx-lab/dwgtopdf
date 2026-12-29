// Đọc font nét AutoCAD .shx (shapes 1.0/1.1, unifont 1.0) và chuyển mỗi ký tự thành đường nét.
const OCT = [[1,0],[1,.5],[1,1],[.5,1],[0,1],[-.5,1],[-1,1],[-1,.5],[-1,0],[-1,-.5],[-1,-1],[-.5,-1],[0,-1],[.5,-1],[1,-1],[1,-.5]];
const s8 = v => v > 127 ? v - 256 : v;
export class Shx {
  constructor(buf) {
    const b = this.b = new Uint8Array(buf); const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    let i = b.indexOf(0x1A); const head = String.fromCharCode(...b.subarray(0, Math.max(i, 0)));
    if (!/^AutoCAD-86/.test(head)) throw new Error('Không phải file SHX');
    this.shapes = new Map(); this.cache = new Map(); this.kind = /unifont/i.test(head) ? 'uni' : /bigfont/i.test(head) ? 'big' : 'std'; i++;
    if (this.kind === 'std') {
      i += 4; const n = dv.getUint16(i, true); i += 2; const t = [];
      for (let k = 0; k < n; k++, i += 4) t.push([dv.getUint16(i, true), dv.getUint16(i + 2, true)]);
      for (const [c, l] of t) { this.shapes.set(c, [i, l]); i += l; }
    } else if (this.kind === 'uni') {
      const n = dv.getUint16(i, true); i += 4 - 2; // số ký tự (2 byte cao luôn bằng 0)
      i += 2; const l0 = dv.getUint16(i, true); i += 2; this.shapes.set(0, [i, l0]); i += l0;
      for (let k = 1; k < n && i + 4 <= b.length; k++) { const c = dv.getUint16(i, true), l = dv.getUint16(i + 2, true); i += 4; this.shapes.set(c, [i, l]); i += l; }
    } else throw new Error('Chưa hỗ trợ bigfont');
    const s0 = this.shapes.get(0); this.above = 1; this.below = 0; this.isFont = !!s0;
    if (s0) { let p = s0[0]; const e = p + s0[1]; while (p < e && b[p]) p++; p++; this.above = b[p] || 1; this.below = b[p + 1] || 0; }
  }
  has(c) { return this.shapes.has(c); }
  // -> {p: đường nét đơn vị chiều cao chữ = 1, adv}
  glyph(c) {
    let g = this.cache.get(c); if (g !== undefined) return g;
    if (!this.shapes.has(c)) { this.cache.set(c, null); return null; }
    const st = { x: 0, y: 0, pen: true, sc: 1, stack: [], ops: [], started: false };
    try { this.run(c, st, 0); } catch { /* ký tự hỏng: giữ phần đã đọc */ }
    const k = 1 / this.above; for (let i = 0; i < st.ops.length;) { const n = st.ops[i++] === 2 ? 6 : 2; for (let j = 0; j < n; j++) st.ops[i++] *= k; }
    g = { p: st.ops, adv: st.x * k, stroke: true }; this.cache.set(c, g); return g;
  }
  run(c, s, depth) {
    const sh = this.shapes.get(c); if (!sh || depth > 12) return; const b = this.b; let i = sh[0]; const end = i + sh[1];
    while (i < end && b[i]) i++; i++; // bỏ tên
    const line = (dx, dy) => { dx *= s.sc; dy *= s.sc; if (s.pen && !s.started) { s.ops.push(0, s.x, s.y); s.started = true; } s.x += dx; s.y += dy; if (s.pen) s.ops.push(1, s.x, s.y); else s.started = false; };
    const arc = (cx, cy, r, a0, sw) => {
      if (s.pen && !s.started) { s.ops.push(0, s.x, s.y); s.started = true; }
      const n = Math.max(1, Math.ceil(Math.abs(sw) / (Math.PI / 4) - 1e-6)), d = sw / n, h = 4 / 3 * Math.tan(d / 4) * r; let a = a0;
      for (let k = 0; k < n; k++) { const e = a + d; const x0 = cx + r * Math.cos(a), y0 = cy + r * Math.sin(a), x1 = cx + r * Math.cos(e), y1 = cy + r * Math.sin(e);
        if (s.pen) s.ops.push(2, x0 - h * Math.sin(a), y0 + h * Math.cos(a), x1 + h * Math.sin(e), y1 - h * Math.cos(e), x1, y1); a = e; s.x = x1; s.y = y1; }
      if (!s.pen) s.started = false;
    };
    const bulge = (dx, dy, bl) => {
      if (!bl) return line(dx, dy); dx *= s.sc; dy *= s.sc; const q = bl / 127, L = Math.hypot(dx, dy); if (!L) return;
      const th = 4 * Math.atan(q), r = L / (2 * Math.sin(th / 2)), h = r * Math.cos(th / 2);
      const mx = s.x + dx / 2, my = s.y + dy / 2, cx = mx - dy / L * h, cy = my + dx / L * h; arc(cx, cy, Math.abs(r), Math.atan2(s.y - cy, s.x - cx), th);
    };
    let skip = false; // lệnh 14: chỉ áp dụng cho chữ đứng
    const sk = f => { if (skip) skip = false; else f(); };
    while (i < end) {
      const v = b[i++];
      if (v > 15) { const L = v >> 4, o = OCT[v & 15]; sk(() => line(L * o[0], L * o[1])); continue; }
      switch (v) {
        case 0: return;
        case 1: sk(() => { s.pen = true; }); break;
        case 2: sk(() => { s.pen = false; s.started = false; }); break;
        case 3: { const d = b[i++]; sk(() => { s.sc /= d || 1; }); break; }
        case 4: { const d = b[i++]; sk(() => { s.sc *= d || 1; }); break; }
        case 5: sk(() => s.stack.push([s.x, s.y])); break;
        case 6: sk(() => { const q = s.stack.pop(); if (q) { [s.x, s.y] = q; s.started = false; } }); break;
        case 7: { let n; if (this.kind === 'uni') { n = b[i] << 8 | b[i + 1]; i += 2; } else n = b[i++]; sk(() => this.run(n, s, depth + 1)); break; }
        case 8: { const x = s8(b[i++]), y = s8(b[i++]); sk(() => line(x, y)); break; }
        case 9: { const L = []; while (i < end) { const x = s8(b[i++]), y = s8(b[i++]); if (!x && !y) break; L.push([x, y]); } sk(() => L.forEach(q => line(...q))); break; }
        case 10: { const r = b[i++], f = s8(b[i++]); sk(() => { const neg = f < 0, a = Math.abs(f), st = (a >> 4) & 7; let n = a & 7; if (!n) n = 8; const R = r * s.sc, a0 = st * Math.PI / 4; arc(s.x - R * Math.cos(a0), s.y - R * Math.sin(a0), R, a0, (neg ? -1 : 1) * n * Math.PI / 4); }); break; }
        case 11: { const so = b[i++], eo = b[i++], rh = b[i++], rl = b[i++], f = s8(b[i++]); sk(() => {
          const neg = f < 0, a = Math.abs(f), st = (a >> 4) & 7; let n = a & 7; if (!n) n = 8; const R = (rh * 256 + rl) * s.sc, Q = Math.PI / 4, sg = neg ? -1 : 1;
          const a0 = st * Q + sg * so / 256 * Q; let a1 = st * Q + sg * (n - (eo ? 1 : 0)) * Q + sg * eo / 256 * Q;
          arc(s.x - R * Math.cos(a0), s.y - R * Math.sin(a0), R, a0, a1 - a0); }); break; }
        case 12: { const x = s8(b[i++]), y = s8(b[i++]), q = s8(b[i++]); sk(() => bulge(x, y, q)); break; }
        case 13: { const L = []; while (i < end) { const x = s8(b[i++]), y = s8(b[i++]); if (!x && !y) break; L.push([x, y, s8(b[i++])]); } sk(() => L.forEach(q => bulge(...q))); break; }
        case 14: skip = true; break;
      }
    }
  }
}
