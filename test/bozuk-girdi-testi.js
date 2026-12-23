// Bozuk girdi: her işleme tür karışık alanlar gönderilir; hiçbir işlem hata fırlatmamalı, durum bozulmamalı.
// Kullanım: node test/bozuk-girdi-testi.js
const A = require('../app/motor/denge.js');
const O = require('../app/oyun.js');
let gecti = 0, kaldi = 0;
const kontrol = (ad, k, m) => { k ? gecti++ : kaldi++; console.log(`${k ? 'GEÇTİ' : 'KALDI'}  ${ad}${k ? '' : '  → ' + JSON.stringify(m)}`); };

const DEGER = [undefined, null, true, false, 0, -1, 1.5, 1e308, -1e308, NaN, '', ' ', 'x'.repeat(5000), '__proto__', 'constructor', 'toString', 'hasOwnProperty',
  {}, [], [1], { __proto__: { ok: true } }, JSON.parse('{"__proto__":{"kirli":1}}'), '1', '21', 'true', 'lepistes', 'tank', 'su', 'yem', 'ergin', 'dik', 'sat', 'aralik', 1, 2, 3, 14, 21, 200];
const ALAN = ['tur', 'adet', 'grup', 'anahtar', 'deger', 'id', 'ad', 'secim', 'yuzde', 'onay', 'miktar'];
const ISLEM = ['baslat', 'isim', 'ayar', 'bakim', 'satinAl', 'sat', 'dekor', 'bitki', 'kesik', 'ekipman', 'bilinmeyen', '__proto__'];

let rnd = 12345; const r = (n) => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Anne' });
s.oyun.inci = 5000;
for (let i = 0; i < 288 * 3; i++) { A.adim(s); O.adimSonrasi(s); }
let firlatan = [], deneme = 0;
for (const islem of ISLEM) for (let k = 0; k < 400; k++) {
  const m = { islem };
  for (const a of ALAN) if (r(3)) m[a] = DEGER[r(DEGER.length)];
  if (islem === 'isim' && r(2)) m.id = s.b[r(s.b.length)]?.id;
  deneme++;
  try { const c = O.islem(s, m); if (!c || typeof c !== 'object') firlatan.push({ m, c }); } catch (e) { firlatan.push({ islem, m: JSON.stringify(m).slice(0, 200), hata: e.message }); }
}
kontrol(`${deneme} bozuk işlemin hiçbiri hata fırlatmadı`, firlatan.length === 0, firlatan.slice(0, 3));
kontrol('prototip kirlenmedi', ({}).kirli === undefined && ({}).ok === undefined, null);
const sayi = (v) => typeof v === 'number' && Number.isFinite(v);
kontrol('inci, yıldız ve hacim hâlâ sonlu sayı', sayi(s.oyun.inci) && s.oyun.inci >= 0 && sayi(s.oyun.yildiz) && sayi(s.V), { inci: s.oyun.inci, yildiz: s.oyun.yildiz, V: s.V });
kontrol('balıklar geçerli (tür, kütle)', s.b.every(b => A.TUR[b.t] && sayi(b.m) && b.m > 0), s.b.find(b => !A.TUR[b.t] || !sayi(b.m)));
let sonra = null; try { for (let i = 0; i < 288; i++) { A.adim(s); O.adimSonrasi(s); } JSON.stringify(s); } catch (e) { sonra = e.message; }
kontrol('bir gün daha simülasyon ve kayıt sorunsuz', sonra === null, sonra);
console.log(`\nSonuç: ${gecti}/${gecti + kaldi} geçti`);
process.exit(kaldi ? 1 : 0);
