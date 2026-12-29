// Bảng mã tiếng Việt cũ (TCVN3/ABC, VNI) <-> Unicode, và nhận biết bảng mã.
const T = {
  0xA1:'Ă',0xA2:'Â',0xA3:'Ê',0xA4:'Ô',0xA5:'Ơ',0xA6:'Ư',0xA7:'Đ',0xA8:'ă',0xA9:'â',0xAA:'ê',0xAB:'ô',0xAC:'ơ',0xAD:'ư',0xAE:'đ',
  0xB5:'à',0xB6:'ả',0xB7:'ã',0xB8:'á',0xB9:'ạ',0xBB:'ằ',0xBC:'ẳ',0xBD:'ẵ',0xBE:'ắ',0xC6:'ặ',0xC7:'ầ',0xC8:'ẩ',0xC9:'ẫ',0xCA:'ấ',0xCB:'ậ',
  0xCC:'è',0xCE:'ẻ',0xCF:'ẽ',0xD0:'é',0xD1:'ẹ',0xD2:'ề',0xD3:'ể',0xD4:'ễ',0xD5:'ế',0xD6:'ệ',0xD7:'ì',0xD8:'ỉ',0xDC:'ĩ',0xDD:'í',0xDE:'ị',
  0xDF:'ò',0xE1:'ỏ',0xE2:'õ',0xE3:'ó',0xE4:'ọ',0xE5:'ồ',0xE6:'ổ',0xE7:'ỗ',0xE8:'ố',0xE9:'ộ',0xEA:'ờ',0xEB:'ở',0xEC:'ỡ',0xED:'ớ',0xEE:'ợ',
  0xEF:'ù',0xF1:'ủ',0xF2:'ũ',0xF3:'ú',0xF4:'ụ',0xF5:'ừ',0xF6:'ử',0xF7:'ữ',0xF8:'ứ',0xF9:'ự',0xFA:'ỳ',0xFB:'ỷ',0xFC:'ỹ',0xFD:'ý',0xFE:'ỵ' };
export const TCVN = T;
const U2T = new Map(Object.entries(T).map(([k, v]) => [v, +k]));
// chữ hoa có dấu không có mã riêng trong TCVN3: dùng mã chữ thường
export const uniToTcvn = ch => { const c = ch.codePointAt(0); if (c < 0x80) return c; return U2T.get(ch) ?? U2T.get(ch.toLowerCase()) ?? null; };

// Ký tự mà Windows-1258/1252 đã đổi khác Latin-1 -> trả về mã byte gốc
const B = { 'Ă':0xC3,'ă':0xE3,'Đ':0xD0,'đ':0xF0,'Ơ':0xD5,'ơ':0xF5,'Ư':0xDD,'ư':0xFD,'\u0300':0xCC,'\u0309':0xD2,'\u0303':0xDE,'\u0301':0xEC,'\u0323':0xF2,'₫':0xFE,
  '€':0x80,'‚':0x82,'ƒ':0x83,'„':0x84,'…':0x85,'†':0x86,'‡':0x87,'ˆ':0x88,'‰':0x89,'Š':0x8A,'‹':0x8B,'Œ':0x8C,'‘':0x91,'’':0x92,'“':0x93,'”':0x94,'•':0x95,'–':0x96,'—':0x97,'˜':0x98,'™':0x99,'š':0x9A,'›':0x9B,'œ':0x9C,'Ÿ':0x9F };
export const toByte = ch => { const c = ch.codePointAt(0); return c <= 0xFF ? c : (B[ch] ?? null); };
export const cp1258ToByte = B;

// ---- VNI Windows
const V = {};
const add = (b, marks, out) => { const o = [...out]; [...marks].forEach((m, i) => { V[b + m] = o[i]; V[b.toUpperCase() + m] = o[i].toUpperCase(); V[b.toUpperCase() + m.toUpperCase()] = o[i].toUpperCase(); }); };
add('a', 'ùøûõïâáàåãäêéèúüë', 'áàảãạâấầẩẫậăắằẳẵặ');
add('e', 'ùøûõïâáàåãä', 'éèẻẽẹêếềểễệ');
add('o', 'ùøûõïâáàåãä', 'óòỏõọôốồổỗộ');
add('ô', 'ùøûõï', 'ớờởỡợ'); add('u', 'ùøûõï', 'úùủũụ'); add('ö', 'ùøûõï', 'ứừửữự'); add('y', 'ùøûõ', 'ýỳỷỹ');
const V1 = { 'ô':'ơ','ö':'ư','í':'í','ì':'ì','æ':'ỉ','ó':'ĩ','ò':'ị','î':'ỵ','ñ':'đ','Ô':'Ơ','Ö':'Ư','Í':'Í','Ì':'Ì','Æ':'Ỉ','Ó':'Ĩ','Ò':'Ị','Î':'Ỵ','Ñ':'Đ' };
export function vniToUni(s) { let o = ''; for (let i = 0; i < s.length; i++) { const p = V[s.substr(i, 2)]; if (p) { o += p; i++; } else o += V1[s[i]] ?? s[i]; } return o; }
export function tcvnToUni(s) { let o = ''; for (const ch of s) { const b = toByte(ch); o += (b !== null && T[b]) || ch; } return o; }

const STRONG = /[¡¢£¤¥¦¨ª«¬\u00AD®¶¸¹»¼½¾ÆÇËÎÏÑÖÜÞßäåæçëîïñö÷øûüþ]/;
const WEAK = /[A-Za-z\u00A1-\u00FE][§©µ·×Ø]|[§©µ·×Ø][A-Za-z\u00A1-\u00FE]|^§[A-Za-z]/;
const VNI = /[aeoAEO][âåäêëÂÅÄÊË]|[aeouAEOUôöÔÖ][ùøûïÙØÛÏ]|[öÖñÑ][a-zA-Z]/;
// 'ascii' | 'unicode' | 'tcvn' | 'vni' | 'mơ hồ' (maybe)
export function detect(s) {
  let hi = false, uni = false;
  for (const ch of s) { const c = ch.codePointAt(0); if (c > 0x7F) hi = true; if (c > 0xFF && !(ch in B)) uni = true; }
  if (!hi) return 'ascii';
  if (uni) return 'unicode';
  if (/[ĂăĐđƠơƯư]/.test(s) && !STRONG.test(s)) return 'unicode';
  if (VNI.test(s) && !/[¸µ¶·¹®§«¬\u00AD©ª¨]/.test(s)) return 'vni';
  if (STRONG.test(s) || WEAK.test(s)) return 'tcvn';
  if (/^[\x00-\x7F°±²³·×Øµ]*$/.test(s)) return 'ascii';
  return 'maybe';
}
