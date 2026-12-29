import { Shx } from './shx.js'; import { Ttf } from './ttf.js';
import { METRICS } from './metrics.js'; import { detect, tcvnToUni, vniToUni, toByte, uniToTcvn, cp1258ToByte } from './enc.js';
const base = f => (f || '').replace(/^.*[\\/]/, '').trim().toLowerCase();
// tên kiểu chữ (\f trong MTEXT) -> tên file
const FACES = { 'arial': 'arial', 'arial narrow': 'arialn', 'arial black': 'ariblk', 'times new roman': 'times', 'calibri': 'calibri', 'calibri light': 'calibril', 'cambria': 'cambria', 'tahoma': 'tahoma', 'verdana': 'verdana', 'courier new': 'cour', 'segoe ui': 'segoeui', 'consolas': 'consola', 'century gothic': 'gothic', 'swis721 cn bt': 'swissc', 'romans': 'romans.shx' };
const VNF = { 'time': 'time', 'arial': 'arial', 'arial narrow': 'arialn', 'avant': 'avan', 'black': 'black', 'bodoni': 'bodo', 'courier': 'cour', 'century schoolbook': 'centn', 'helvetins': 'hels', 'arial narrow b': 'arianb', 'university': 'univ', 'southern': 'southn' };
const WIN = { arial: ['arial', 'arialbd', 'ariali', 'arialbi'], times: ['times', 'timesbd', 'timesi', 'timesbi'], calibri: ['calibri', 'calibrib', 'calibrii', 'calibriz'], tahoma: ['tahoma', 'tahomabd', 'tahoma', 'tahomabd'], verdana: ['verdana', 'verdanab', 'verdanai', 'verdanaz'], cour: ['cour', 'courbd', 'couri', 'courbi'], cambria: ['cambria', 'cambriab', 'cambriai', 'cambriaz'], arialn: ['arialn', 'arialnb', 'arialni', 'arialnbi'], segoeui: ['segoeui', 'segoeuib', 'segoeuii', 'segoeuiz'] };
export function faceToFile(face, b, i) {
  const f = face.trim().toLowerCase(); const k = (b ? 1 : 0) + (i ? 2 : 0);
  if (/\.(shx|ttf|ttc|otf)$/.test(f)) return f;
  if (f.startsWith('.vn')) { let r = f.slice(3).trim(), h = false; if (r !== 'black' && r.endsWith('h')) { h = true; r = r.slice(0, -1).trim(); } const s = VNF[r] || r.replace(/\s/g, ''); return (h ? 'vh' : 'vn') + (k && s === 'arialn' ? 'arian' : s) + ['', 'b', 'i', 'bi'][k] + '.ttf'; }
  const s = FACES[f] || f; if (s.endsWith('.shx')) return s; return (WIN[s] ? WIN[s][k] : s) + '.ttf';
}
// bảng bề rộng + font thay thế cùng dáng cho các font hay gặp
function likeOf(st, b) { const B = b ? 'B' : ''; if (/^v[nh]aria(ln|n)/.test(st)) return ['vnarialn' + B, 'sans' + B]; if (/^arialn/.test(st)) return ['arialn' + B, 'sans' + B]; if (/^v[nh]?avan/.test(st) || /^gothic/.test(st)) return ['avant' + B, 'geo' + B]; if (/hels|helvetins|helvs/.test(st)) return ['cond', 'cond']; if (/black|ariblk/.test(st)) return ['heavy', 'heavy']; if (/^v[nh]?cent/.test(st)) return ['cent', 'serif' + B]; if (/^cambria/.test(st)) return ['cambria' + B, 'serif' + B]; if (/^(tahoma|verdana|segoeui)/.test(st)) return [/^[a-z]+?(?=b|bd|i|z|$)/.exec(st)[0].replace(/^(tahoma|verdana|segoeui).*/, '$1') + B, 'hum' + B]; if (/^cour|^v[nh]cour/.test(st)) return ['cour', 'sans' + B]; return [null, /^calibri/.test(st) ? 'calibri' + B : null]; }
// chiều cao chữ hoa thật của Arial, Times, Calibri: font thay thế có cùng bề rộng nhưng chữ hoa thấp hơn một chút
const CAP = f => f.startsWith('sans') ? .7158 : f.startsWith('serif') ? .6621 : 0;
const baseCh = u => { const d = u.normalize('NFD'); return d.includes('\u031B') ? ({ o: 'ơ', O: 'Ơ', u: 'ư', U: 'Ư' }[d[0]] || d[0]) : d[0]; };
const MI = new Map([...Array(95)].map((_, i) => [String.fromCharCode(32 + i), i])); [...'ơƠưƯđĐ'].forEach((c, i) => MI.set(c, 95 + i));
export class Fonts {
  constructor() { this.files = new Map(); this.fb = {}; this.specs = new Map(); this.report = new Map(); this.styleEnc = new Map(); this.marks = new Map(); }
  addFile(name, buf) { const n = base(name); try { const f = /\.shx$/.test(n) ? new Shx(buf) : new Ttf(buf); if (f instanceof Shx && !f.isFont) { this.marks.set(n, f); return true; } this.files.set(n, f); for (const a of f.name || []) this.files.set('@' + a.toLowerCase(), f); this.specs.clear(); return true; } catch { return false; } }
  addFallback(k, buf) { this.fb[k] = new Ttf(buf); }
  find(n) { return this.files.get(n) || (!/\.\w{3}$/.test(n) && (this.files.get(n + '.shx') || this.files.get(n + '.ttf'))) || null; }
  // ký hiệu trong kiểu nét; vài ký hiệu cơ bản vẽ sẵn để không cần file ltypeshp.shx
  mark(file, n) { const f = this.marks.get(file) || this.marks.get(file + '.shx'); const g = f?.glyph(n); if (g?.p.length) return { ...g, sx: 1, u: '' };
    if (!/^ltypeshp/.test(file)) return null; const k = 4 / 3 * Math.tan(Math.PI / 8); const p = { 130: [0, 0, 1, 1, 0, -1], 131: [0, 0, 0, 1, 1, 1, 1, 2, 0], 134: [0, 0, 0, 1, -1, 2, 2, -.625, 2.375, -.116, 2.586, .414, 2.586, 2, .945, 2.586, 1.453, 2.375, 1.828, 2, 2, 2.203, 1.625, 2.414, 1.116, 2.414, .586, 2, 2.414, .055, 2.203, -.453, 1.828, -.828, 1, .828, -2.828], 132: [0, 0, 0, 1, 0, 1, 1, 2, 1, 1, 2, -1, 1, 0, -1, 1, 0, 0], 133: [0, 0, 0, 2, 0, k, 1 - k, 1, 1, 1, 2, 1 + k, 1, 2, k, 2, 0, 2, 2, -k, 1 + k, -1, 1, -1, 2, 1 - k, -1, 0, -k, 0, 0] }[n]; return p ? { p, adv: 0, stroke: true, sx: 1, u: '' } : null; }
  spec(font, big, face) {
    let n = base(font) || (face ? faceToFile(face) : 'txt.shx'); if (!/\.\w{3}$/.test(n)) n += '.shx';
    const key = n; let s = this.specs.get(key); if (s) return s;
    const own = this.find(n), main = own || (face && this.files.get('@' + face.toLowerCase())) || null; const st = n.replace(/\.\w+$/, ''), shx = /\.shx$/.test(n), nm = main?.name?.[0] || '';
    let legacy = null, caps = false;
    if (/^(1?vni)/.test(st) || /^VNI/i.test(nm)) legacy = 'vni';
    else if (!shx && (/^\.?v[nh]/.test(st) || /^\.Vn/i.test(nm))) { legacy = 'tcvn'; caps = /^\.?vh/.test(st) || /^\.Vn.*H( |$)/.test(nm) || (/^\.vn.*h$/.test(st) && !/black$/.test(st)); }
    else if (shx && /^(vn|tcvn|hoat|tv|vhs|bk_hcm)/.test(st)) { legacy = 'tcvn'; caps = /(h|bif|iup|u)$/.test(st) && !/vnarial$/.test(st); }
    const serif = /tim|roman|cent|bodo|cambria/.test(st) && !shx, bold = !shx && /(b|bd|bi|black|bz|z)$/.test(st) && !/^(vnarab)/.test(st);
    const [mk, fk] = shx ? [] : likeOf(st, bold); const met = mk && METRICS[mk] || null, fn = fk || (serif ? (bold ? 'serifB' : 'serif') : (bold ? 'sansB' : 'sans')), fb = this.fb[fn] || this.fb.sans;
    const narrow = shx ? .95 : !met && CAP(fn) ? fb.cap / CAP(fn) : 1;
    s = { key, file: n, main, shx, legacy, caps, fb, met, sl: new Map(), narrow, italic: !shx && /(i|bi)$/.test(st) && !own && !/tahi/.test(st) }; this.specs.set(key, s); return s;
  }
  note(spec, conv, bad) { let r = this.report.get(spec.file); if (!r) this.report.set(spec.file, r = { file: spec.file, found: !!spec.main, legacy: spec.legacy, n: 0, conv: 0, bad: 0, sample: '' }); r.n++; if (conv) r.conv++; if (bad) { r.bad += bad; } return r; }
  // Chuỗi -> danh sách ký tự đã có đường nét. toks: mảng ký tự hoặc {u:'°'} (ký hiệu %%)
  shape(toks, spec, styleKey, known, force) { let lack = 0;
    const raw = toks.map(t => typeof t === 'string' ? t : '').join(''); let d = detect(raw), conv = false, bad = 0; if (known && known !== 'ascii' && d !== 'ascii') d = known; const uniAll = d === 'unicode';
    let mode = 'uni';
    if (spec.legacy === 'tcvn') mode = uniAll ? 'uni' : 'tcvn'; else if (spec.legacy === 'vni') mode = uniAll ? 'uni' : 'vni';
    else { if (d === 'maybe') d = this.styleEnc.get(styleKey) || 'unicode'; if (d === 'tcvn' || d === 'vni') mode = d; }
    const L = []; const slant = q => { if (!spec.italic) return q; let p = spec.sl.get(q); if (!p) { p = q.slice(); for (let i = 0; i < p.length;) { const t = p[i++], n = t === 2 ? 3 : t === 3 ? 0 : 1; for (let j = 0; j < n; j++, i += 2) p[i] += p[i + 1] * .21; } spec.sl.set(q, p); } return p; };
    const R0 = spec.main, fbk = u => { const g = spec.fb.glyph(u.codePointAt(0)) || this.fb.sans.glyph(u.codePointAt(0)); if (!g) { if (u.trim()) bad++; return { p: [], adv: .4, stroke: false, sx: 1 }; } let sx = spec.narrow; const b = baseCh(u), k = MI.get(b);
      if (spec.met && k !== undefined && spec.met.w[k] && g.adv) sx = spec.met.w[k] / 1000 / spec.met.cap / g.adv; else if (force && R0) { const h = R0.glyph(b.codePointAt(0)); if (h && h.adv && g.adv) sx = Math.min(1.5, Math.max(.6, h.adv / g.adv)); }
      return { p: slant(g.p), adv: g.adv, stroke: false, sx }; };
    const M = force ? null : spec.main, shx = M instanceof Shx;
    const put = (u, cands) => { let g = null; if (M) for (const c of cands) if (c != null && (g = M.glyph(c))) break; const U = spec.caps ? u.toUpperCase() : u; if (g) L.push({ p: g.stroke ? g.p : slant(g.p), adv: g.adv, stroke: g.stroke, sx: 1, u: U }); else { if (M && /\p{L}/u.test(u)) lack++; L.push({ ...fbk(spec.caps ? u.toUpperCase() : u), u: spec.caps ? u.toUpperCase() : u }); } };
    const uni1 = u => { const c = u.codePointAt(0); if (shx) { const t = c > 0x7F && spec.legacy !== 'vni' ? uniToTcvn(u) : null;
        if (M.kind === 'uni') put(u, [c]); else put(u, c < 0x80 ? [c] : spec.legacy === 'tcvn' && (u === u.toLowerCase() || spec.caps) ? [t] : []); }
      else if (spec.legacy) put(u, c < 0x80 ? [c] : []); else put(u, [c]); };
    const sym = u => { const alt = { '°': shx ? [M.kind === 'uni' ? 0xB0 : 127, 256] : [0xB0], '±': shx ? [M.kind === 'uni' ? 0xB1 : 128, 257] : [0xB1], 'Ø': shx ? [M.kind === 'uni' ? 0x2205 : 129, 258, M.kind === 'uni' ? 0xD8 : null] : spec.legacy ? [] : [0xD8] }[u]; put(u, alt || [u.codePointAt(0)]); };
    for (let i = 0; i < toks.length; i++) { const t = toks[i]; if (typeof t !== 'string') { sym(t.u); continue; }
      const c = t.codePointAt(0); if (c < 32) continue; if (c === 0xA0) { put(' ', [32]); continue; }
      if (mode === 'uni' || c < 0x80 && mode !== 'vni') { if (mode === 'uni' || !M) uni1(t); else put(t, [c]); continue; }
      const by = toByte(t);
      if (by === null) { uni1(t); continue; }
      if (mode === 'tcvn') { const u = tcvnToUni(t); if (u !== t) conv = true; if (spec.legacy === 'tcvn' && M) { let x = by; put(u, shx && M.kind === 'uni' ? [u.codePointAt(0), x] : [x]); } else uni1(u); continue; }
      const nx = toks[i + 1], pr = typeof nx === 'string' ? vniToUni(t + nx) : ''; const two = pr.length === 1;
      if (M && spec.legacy === 'vni') { put(two ? pr : vniToUni(t), [by]); if (two) L[L.length - 1].u = pr; if (two) { put('', [toByte(nx)]); L[L.length - 1].u = ''; i++; } }
      else { conv = true; uni1(two ? pr : vniToUni(t)); if (two) i++; } }
    if (lack && !force) return this.shape(toks, spec, styleKey, known, true); // thiếu chữ có dấu: cả chuỗi dùng chung một font, không trộn hai kiểu chữ
    if (force) L.forced = true; const r = this.note(spec, conv, bad); if (!r.sample && /[^\x00-\x7F]/.test(raw)) r.sample = L.map(g => g.u).join('').slice(0, 60); return L;
  }
}
