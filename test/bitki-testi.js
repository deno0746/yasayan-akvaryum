// 5. aşama bitki kuralları. Kullanım: node test/bitki-testi.js
const A = require('../app/motor/denge.js');
const O = require('../app/oyun.js');
const B = require('../app/bitki.js');
let gecti = 0, kaldi = 0;
const kontrol = (ad, k, m) => { k ? gecti++ : kaldi++; console.log(`${k ? 'GEÇTİ' : 'KALDI'}  ${ad}${k ? '' : '  → ' + JSON.stringify(m)}`); };
const toplam = (s) => s.oyun.bitkiler.reduce((t, p) => t + p.m, 0);

// 1) Bir yıl: kütle hep motorla aynı, bitkiler çoğalır, sınırı aşmaz
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'X' });
  let enFark = 0, enCok = 0; const filizler = new Set();
  for (let g = 1; g <= 365; g++) {
    for (let i = 0; i < 288; i++) { A.adim(s); O.adimSonrasi(s); }
    if (g % 7 === 0) O.islem(s, { islem: 'bakim', tur: 'su', yuzde: 25 });
    enFark = Math.max(enFark, Math.abs(toplam(s) - s.bitki)); enCok = Math.max(enCok, s.oyun.bitkiler.length);
    for (const e of s.olay.slice(0, 60)) if (/filiz|sap uzattı/.test(e.m)) filizler.add(e.t + e.m);
  }
  kontrol(`bir yıl boyunca bitki kütlesi motorla aynı (en büyük fark ${enFark.toFixed(4)})`, enFark < .01, enFark);
  kontrol(`bitkiler çoğaldı (8 → en çok ${enCok})`, enCok > 12, enCok);
  kontrol(`sınırı aşmadı (${enCok} ≤ ${B.sinir(s)})`, enCok <= B.sinir(s), enCok);
  kontrol(`yeni filizler günlüğe yazıldı (${filizler.size} kayıt)`, filizler.size >= 8, [...filizler].slice(0, 3));
  kontrol('bitkiler albümde', Object.keys(s.oyun.album).some(k => k.startsWith('bitki:')), s.oyun.album);
}
// 2) Gövdeli: budayınca dal kesilir; dik ya da sat; 3 günde kurur
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'X' }); s.oyun.inci = 500;
  let m = O.islem(s, { islem: 'bitki', tur: 'govdeli' }); O.islem(s, { islem: 'bitki', tur: 'govdeli' }); O.islem(s, { islem: 'bitki', tur: 'govdeli' });
  kontrol('gövdeli bitki satın alındı, inci düştü', m.ok && s.oyun.inci < 500, m);
  s.bitki = 420; O.adimSonrasi(s);
  const n0 = s.oyun.bitkiler.length;
  m = O.islem(s, { islem: 'bakim', tur: 'budama' });
  kontrol(`budayınca dal kesildi (${s.oyun.kesik?.n})`, m.ok && s.oyun.kesik?.n > 0 && Math.abs(toplam(s) - s.bitki) < .01, { m, k: s.oyun.kesik });
  m = O.islem(s, { islem: 'kesik', secim: 'yak' }); kontrol('geçersiz seçim reddedilir', !m.ok, m);
  const b0 = s.bitki;
  m = O.islem(s, { islem: 'kesik', secim: 'dik' });
  kontrol('dallar dikildi: bitki sayısı ve kütle arttı', m.ok && s.oyun.bitkiler.length > n0 && s.bitki > b0 && Math.abs(toplam(s) - s.bitki) < .01, m);
  O.islem(s, { islem: 'bakim', tur: 'budama' });
  if (s.oyun.kesik) { const i0 = s.oyun.inci; m = O.islem(s, { islem: 'kesik', secim: 'sat' }); kontrol('dallar satıldı, inci geldi', m.ok && s.oyun.inci > i0, m); }
  else kontrol('ikinci budamada dal yok (kütle az)', true);
  s.bitki = 420; O.adimSonrasi(s); O.islem(s, { islem: 'bakim', tur: 'budama' });
  const g0 = A.gunNo(s); for (let i = 0; i < 288 * 4; i++) { A.adim(s); O.adimSonrasi(s); }
  kontrol('dikilmeyen dal 3 günde kurudu', !s.oyun.kesik && A.gunNo(s) - g0 >= 3, s.oyun.kesik);
}
// 3) Tank dolunca bitki alınamaz
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'X' }); s.oyun.inci = 5000;
  let son; for (let i = 0; i < 60; i++) { son = O.islem(s, { islem: 'bitki', tur: 'kripto' }); if (!son.ok) break; }
  kontrol(`dolunca reddedilir (${s.oyun.bitkiler.length} bitki): "${son.hata}"`, !son.ok && /yer/.test(son.hata) && s.oyun.bitkiler.length <= B.sinir(s), son);
}
console.log(`\nSonuç: ${gecti}/${gecti + kaldi} geçti`); process.exit(kaldi ? 1 : 0);
