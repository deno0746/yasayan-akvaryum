// Ekran görüntüsü için hazır kayıt: node test/hazir-kayit.js <veri-klasörü> <gün>
// Bakımlı oyuncu: lepistesle başlar, açılan türlerden uyumlu olanları alır.
const fs = require('fs'), path = require('path');
const A = require('../app/motor/denge.js'), O = require('../app/oyun.js');
const [, , klasor, gunS = '60'] = process.argv;
const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Şirin' });
const al = new Set();
for (let g = 1; g <= +gunS; g++) {
  for (let i = 0; i < 288; i++) { A.adim(s); O.adimSonrasi(s); }
  if (g % 7 === 0) { A.suDegistir(s, 25); A.camSil(s); }
  if (g % 30 === 0) { A.filtreTemizle(s); A.bitkiBuda(s); }
  if (s.b.some(b => b.ich > 3) && s.ilac <= 0) { A.ilacVer(s); s.isitici.ayar = 30; }
  if (s.ilac <= 0 && !s.b.some(b => b.ich > 0)) s.isitici.ayar = 25;
  const tv = A.tavsiye(s).map(x => x[1]).join(' ');
  if (/çoğu aç/.test(tv)) s.oto.cimdik = Math.min(5, s.oto.cimdik + 1); else if (/Dipte yenmemiş/.test(tv)) s.oto.cimdik = Math.max(1, s.oto.cimdik - 1);
  s.oto.tablet = s.b.some(b => b.t === 'copcu' || b.t === 'corydoras') ? 1 : 0;
  for (const k of O.KATALOG) { if (k.sira > s.oyun.acilan || al.has(k.id) || k.id === 'melek') continue; const c = O.islem(s, { islem: 'satinAl', tur: k.id, adet: k.adet[Math.min(1, k.adet.length - 1)] }); if (c.ok || c.uyari) al.add(k.id); }
}
fs.mkdirSync(klasor, { recursive: true });
fs.writeFileSync(path.join(klasor, 'akvaryum.json'), JSON.stringify({ surum: 1, kayitZamani: Date.now(), birikim: 0, durum: s }));
const c = {}; for (const b of s.b) c[b.t] = (c[b.t] || 0) + 1;
console.log(`gün ${A.gunNo(s)}, açılan ${s.oyun.acilan}, canlı`, c, 'salyangoz', Math.round(s.sal.n));
