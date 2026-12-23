// 5. aşama kuralları: kalıtım, kapıda bekleyen efsanevi, nadir satışta onay. Kullanım: node test/efsane-testi.js
const A = require('../app/motor/denge.js');
const O = require('../app/oyun.js');
let gecti = 0, kaldi = 0;
const kontrol = (ad, k, m) => { k ? gecti++ : kaldi++; console.log(`${k ? 'GEÇTİ' : 'KALDI'}  ${ad}${k ? '' : '  → ' + JSON.stringify(m)}`); };
const gunGec = (s, n) => { for (let i = 0; i < n * 288; i++) { A.adim(s); O.adimSonrasi(s); } };

// 1) Kalıtım: iki albino lepistesin yavruları albino olur; sıradan iki balığın yavrusu çoğunlukla sıradan
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Anne' });
  const anne = s.b[0]; anne.g = ['albino', 'albino']; anne.nr = 'albino';
  const baba = A.yeniBalik(s, 'lepistes', 200, A.TUR.lepistes.M[1], false); baba.g = ['albino', 'albino']; baba.nr = 'albino'; baba.tb = 1; s.b.push(baba);
  anne.ham = .01; let yavru = [];
  for (let i = 0; i < 288 * 3 && !yavru.length; i++) { A.adim(s); O.adimSonrasi(s); yavru = s.b.filter(b => b.anne === anne.id); }
  const albino = yavru.filter(b => b.nr === 'albino').length;
  kontrol(`albino x albino → yavruların çoğu albino (${albino}/${yavru.length})`, yavru.length > 0 && albino >= yavru.length * .8, yavru.map(b => b.g));
  kontrol('albüme "lepistes:albino" işlendi, kutlama bildirimi var', s.oyun.album['lepistes:albino'] && s.oyun.bildirim.some(n => n.tip === 'nadir'), s.oyun.bildirim.slice(-3));
  kontrol('ilk nadir renk başarımı', !!s.oyun.basarim.ilkNadir, s.oyun.basarim);
  // satış: nadir renk onay ister, onayla satılır, 4 kat fiyat
  for (const b of yavru) { b.yas = 300; b.m = A.TUR.lepistes.M[b.disi ? 0 : 1]; }
  s.b = s.b.filter(b => b.nr || b.isimli);   // mutasyonla sıradan doğanlar (az) çıkarılır: hepsi nadir olsun
  let c = O.islem(s, { islem: 'sat', tur: 'lepistes', grup: 'ergin', adet: 1 });
  kontrol('nadir renkli balık satışı "Emin misin?" ister', !c.ok && c.onayGerek && /Albino/.test(c.liste.join()), c);
  const once = s.b.length;
  c = O.islem(s, { islem: 'sat', tur: 'lepistes', grup: 'ergin', adet: 1, onay: true });
  kontrol('onayla satılır, sıradan fiyatın 4 katı', c.ok && s.b.length === once - 1 && c.kazanc > 2 * 3, c);
  c = O.islem(s, { islem: 'sat', tur: 'lepistes', grup: 'ergin', adet: 1, onay: 'evet' });
  kontrol('onay sadece true olabilir', !c.ok && c.onayGerek, c);
}

// 2) Efsanevi: düşük yıldızda gelmez; yüksek yıldızda gelir; tank doluysa kapıda bekler, yer açılınca girer
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Anne' });
  s.oyun.yildiz = 3.9; s.oyun.efsane.sayac = 0;
  for (let g = 0; g < 200; g++) { s.oyun.yildiz = 3.9; gunGec(s, 1); if (s.oyun.kapida || s.b.some(b => b.ef)) break; }
  kontrol('yıldız 3.9 iken 200 günde efsanevi gelmez', !s.oyun.kapida && !s.b.some(b => b.ef), s.oyun.efsane);
  // tankı doldur: erişkin lepistesler (büyüyünce %100'ün üstü)
  while (A.doluluk(s, true) < 101) { const b = A.yeniBalik(s, 'lepistes', 200, A.TUR.lepistes.M[0], true); s.b.push(b); }
  for (const b of s.b) b.ham = 0, b.sp = 0;
  let g = 0;
  for (; g < 400 && !s.oyun.kapida; g++) { s.oyun.yildiz = 4.6; s.oyun.gun = -1; O.adimSonrasi(s); }   // her çağrı yeni gün sayılsın
  kontrol(`yıldız 4.6 iken efsanevi geldi (${g}. uygun gün)`, !!s.oyun.kapida && g >= 45 && g <= 200, { g, k: s.oyun.kapida });
  kontrol('tank dolu: içeri girmedi, "kapıda bekliyor" bildirimi', !s.b.some(b => b.ef) && s.oyun.bildirim.some(n => n.tip === 'kapida'), s.oyun.bildirim.slice(-2));
  for (let i = 0; i < 30; i++) { s.oyun.gun = -1; O.adimSonrasi(s); }
  kontrol('beklerken kaybolmaz, ikinci efsanevi de gelmez', !!s.oyun.kapida && s.oyun.efsane.gelen.length === 1, s.oyun.efsane);
  const c = O.islem(s, { islem: 'sat', tur: 'lepistes', grup: 'ergin', adet: 20 });
  const ef = s.b.find(b => b.ef);
  kontrol('yer açılınca hemen içeri girdi, kutlama ve başarım', c.ok && ef && !s.oyun.kapida && s.oyun.bildirim.some(n => n.tip === 'efsane') && s.oyun.basarim.ilkEfsane, { c, k: s.oyun.kapida });
  kontrol('efsanevi albümde', !!s.oyun.album[`efsane:${ef?.ef}`], s.oyun.album);
  ef.yas = 999;
  const r = O.islem(s, { islem: 'sat', tur: ef.t, grup: 'ergin', adet: 200 });
  kontrol('efsanevi satarken onay sorulur', !r.ok && r.onayGerek && r.liste.some(x => x.includes(ef.ad)), r);
}
// 3) Yılda en fazla 6
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Anne' }); let n = 0;
  for (let g = 0; g < 365; g++) { s.oyun.yildiz = 5; s.oyun.gun = -1; s.oyun.efsane.sayac += 300; O.adimSonrasi(s); if (s.oyun.kapida) { s.oyun.kapida = null; n++; } const e = s.b.filter(b => b.ef); n += e.length; s.b = s.b.filter(b => !b.ef); }
  kontrol(`bir yılda en fazla 6 efsanevi (${n})`, n === 6, n);
}
console.log(`\nSonuç: ${gecti}/${gecti + kaldi} geçti`); process.exit(kaldi ? 1 : 0);
