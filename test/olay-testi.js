// Olay sınıflandırması: balığa verilen ad ödülleri ve "sen yokken" kartlarını kandıramaz. Kullanım: node test/olay-testi.js
// (Güvenlik denetimi bulgusu: olay metni regex'le okunuyordu, metinde oyuncunun seçtiği ad geçiyordu.)
const A = require('../app/motor/denge.js');
const O = require('../app/oyun.js');
let gecti = 0, kaldi = 0;
const kontrol = (ad, k, m) => { k ? gecti++ : kaldi++; console.log(`${k ? 'GEÇTİ' : 'KALDI'}  ${ad}${k ? '' : '  → ' + JSON.stringify(m)}`); };
const adim = (s) => { A.adim(s); O.adimSonrasi(s); };
const yeni = (ad) => { const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Anne' }); const b = s.b[0]; const r = O.islem(s, { islem: 'isim', id: b.id, ad }); if (!r.ok) throw new Error(r.hata); return { s, b }; };

// 1) "yavrusu" adlı balık ölünce huzur sayacı sıfırlanır (önceden yavru kaybı sanılıyordu)
{
  const { s, b } = yeni('yavrusu');
  for (let i = 0; i < 288 * 2; i++) adim(s);
  s.oyun.sonOlum = -999; b.ham = 0; b.H = -5;
  let olum = null;
  for (let i = 0; i < 288 && !olum; i++) { adim(s); olum = s.olay.find(e => e.tip === 'olum'); }
  kontrol('"yavrusu" adlı balığın ölümü gerçek motorla yazıldı', !!olum && /yavrusu/.test(olum.m), olum);
  kontrol('ölüm huzur sayacını sıfırladı (30 gün huzur ödülü verilmez)', olum && s.oyun.sonOlum === olum.g, { sonOlum: s.oyun.sonOlum, g: olum?.g });
  kontrol('ölüm olayı yapısal (v:1, yavru kaybı değil)', olum?.v === 1 && olum.k !== 'yavruKaybi', olum);
}

// 2) "9 yavru" adlı anne doğurunca sayı olay alanından okunur, addan değil
{
  const { s, b } = yeni('9 yavru');
  s.oyun.sonBaglanti = s.t; b.ham = 1e-6;
  let dogum = null;
  for (let i = 0; i < 288 && !dogum; i++) { adim(s); dogum = s.olay.find(e => e.tip === 'dogum'); }
  const n = dogum && +/ (\d+) yavru doğurdu/.exec(dogum.m)?.[1];
  kontrol('doğum olayında yavru sayısı alanı var ve metindekiyle aynı', !!dogum && dogum.n === n && n > 0, dogum);
  s.t += 4 * 3600e3;
  const ozet = O.yokkenOzeti(s);
  const kart = ozet?.kartlar.find(k => k.tip === 'dogum');
  kontrol(`sen yokken kartı ${n} yavru diyor (addaki 9 değil)`, kart && kart.baslik === `${n} yavru doğdu`, ozet);
}

// 3) "Nadir renkli" adlı balığın ölümü "Yeni gelenler" kartı açmaz; ölüm kartı açar
{
  const { s, b } = yeni('Nadir renkli');
  s.oyun.sonBaglanti = s.t; b.ham = 0; b.H = -5;
  let olum = null;
  for (let i = 0; i < 288 && !olum; i++) { adim(s); olum = s.olay.find(e => e.tip === 'olum'); }
  s.t += 4 * 3600e3;
  const ozet = O.yokkenOzeti(s);
  kontrol('"Nadir renkli" adı yeni gelen sayılmadı', ozet && !ozet.kartlar.some(k => k.tip === 'yeni'), ozet);
  kontrol('ölüm kartı çıktı', ozet && ozet.kartlar.some(k => k.tip === 'olum'), ozet);
}

// 4) Gerçek motor: yavru kayıpları ve doğumlar yapısal alanla yazılıyor (60 günlük oyun)
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Anne' });
  const gorulen = new Map();
  for (let g = 0; g < 60; g++) { for (let i = 0; i < 288; i++) adim(s); for (const e of s.olay) gorulen.set(e.t + e.tip + e.m, e); }
  const olaylar = [...gorulen.values()];
  const kayip = olaylar.filter(e => / yavrusu (diğer balıklara yem oldu|açlıktan öldü)/.test(e.m));
  const dogum = olaylar.filter(e => e.tip === 'dogum');
  kontrol(`yavru kayıpları k:'yavruKaybi' taşıyor (${kayip.length} olay)`, kayip.every(e => e.k === 'yavruKaybi'), kayip.filter(e => e.k !== 'yavruKaybi').slice(0, 2));
  kontrol(`doğumlar yavru sayısı taşıyor (${dogum.length} olay)`, dogum.length > 0 && dogum.every(e => Number.isInteger(e.n)), dogum.slice(0, 2));
  kontrol('her yeni olay v:1 taşıyor', olaylar.every(e => e.v === 1), olaylar.find(e => e.v !== 1));
}

// 5) Eski kayıttaki alanı olmayan olaylar hâlâ eskisi gibi okunur
{
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Anne' });
  s.oyun.sonBaglanti = s.t; s.t += 4 * 3600e3;
  s.olay.unshift({ g: 1, h: 3, t: s.t - 1000, tip: 'olum', m: '3 lepistes yavrusu açlıktan öldü' });
  s.olay.unshift({ g: 1, h: 3, t: s.t - 900, tip: 'dogum', m: 'Lepistes Anne 12 yavru doğurdu' });
  const ozet = O.yokkenOzeti(s);
  kontrol('eski olaylar: yavru kaybı veda sayılmaz, 12 yavru okunur', ozet && !ozet.kartlar.some(k => k.tip === 'olum') && ozet.kartlar.some(k => k.baslik === '12 yavru doğdu'), ozet);
}

console.log(`\nSonuç: ${gecti}/${gecti + kaldi} geçti`);
process.exit(kaldi ? 1 : 0);
