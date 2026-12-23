'use strict';
// 5. aşama: bitkiler tek tek. Motor toplam bitki kütlesini (s.bitki) hesaplar; burada o kütle bitkilere paylaştırılır.
// Her adımda bitkilerin kütleleri toplamı s.bitki'ye eşitlenir: görüntü ile su kimyası hep uyumlu kalır.
// Çoğalma: vallisneria ve kriptokorin kökten, kılıç bitkisi sap ucunda yavru yapar. Gövdeli bitki budanınca çoğaltılır.
// Yer: bitkiler birbirine çok yaklaşamaz ve tank başına bir sınır var; doldukça çoğalma yavaşlar, tank tamamen dolmaz.
const A = require('./motor/denge.js');

const BITKI = {
  val: { ad: 'Vallisneria', fiyat: 10, m0: 8, max: 14, z: [.06, .32], ara: .045, sans: .12, uzak: [.03, .07], not: 'Kumun altından kök uzatıp yanına yeni filizler çıkarır.' },
  kilic: { ad: 'Amazon kılıcı', fiyat: 25, m0: 15, max: 34, z: [.3, .6], ara: .11, sans: .04, uzak: [.1, .18], not: 'Ara sıra uzun bir sap uzatır, ucunda yavru bitki yapar.' },
  govdeli: { ad: 'Gövdeli bitki', fiyat: 12, m0: 8, max: 16, z: [.12, .5], ara: .05, sans: 0, uzak: [.04, .08], not: 'Hızlı büyür. Budayınca kesilen dalı dikebilir ya da satabilirsin.' },
  kripto: { ad: 'Kriptokorin', fiyat: 15, m0: 5, max: 9, z: [.72, .95], ara: .05, sans: .035, uzak: [.03, .06], not: 'Önde, alçak ve yavaş. Kökten yavaşça yayılır.' },
};
const TURLER = Object.keys(BITKI);
const KESIK_KUTLE = 5, KESIK_FIYAT = 1, KESIK_EN = 6, KESIK_GUN = 3;
const rnd = (a, b) => a + Math.random() * (b - a);

const sinir = (s) => Math.round(26 * (s.V || 100) / 100);        // 100 L'de en fazla 26 bitki
const olcek = (s) => Math.cbrt(100 / (s.V || 100));                // büyük tankta aynı bitki daha az yer kaplar
function yerUygun(s, tur, x, z) {
  if (x < .03 || x > .97) return false;
  const B = BITKI[tur], k = olcek(s);
  for (const p of s.oyun.bitkiler) {
    const ara = (B.ara + BITKI[p.t].ara) / 2 * k, dz = Math.abs(p.z - z);
    if (dz < .18 && Math.abs(p.x - x) < ara * (1 - dz / .18 * .6)) return false;
  }
  return true;
}
function yerBul(s, tur, x0, z0, uzak) {
  const B = BITKI[tur];
  for (let i = 0; i < 14; i++) {
    const x = x0 == null ? rnd(.04, .96) : x0 + (Math.random() < .5 ? -1 : 1) * rnd(uzak[0], uzak[1]) * olcek(s);
    const z = z0 == null ? rnd(B.z[0], B.z[1]) : Math.min(B.z[1], Math.max(B.z[0], z0 + rnd(-.06, .06)));
    if (yerUygun(s, tur, x, z)) return { x: +x.toFixed(3), z: +z.toFixed(3) };
  }
  return null;
}
function ekle(s, tur, yer, m, anne) {
  const o = s.oyun, p = { id: o.bitkiSayac++, t: tur, x: yer.x, z: yer.z, m, g: A.gunNo(s) };
  if (anne != null) p.anne = anne;
  o.bitkiler.push(p); return p;
}

// Yeni tank: iki kılıç, üç vallisneria kümesi, üç kriptokorin (eski sahnedeki yerler)
function baslangic(s) {
  const o = s.oyun; o.bitkiler = []; o.bitkiSayac = o.bitkiSayac || 1;
  for (const [t, x, z] of [['kilic', .27, .42], ['kilic', .66, .36], ['val', .14, .16], ['val', .47, .1], ['val', .82, .2], ['kripto', .06, .86], ['kripto', .93, .82], ['kripto', .55, .9]])
    ekle(s, t, { x, z }, BITKI[t].max * .6);
  esitle(s);
}
// Eski kayıt: dükkândan alınmış "bitki" dekorları tek tek bitkiye dönüşür
function eskiDekor(s) {
  const o = s.oyun, eski = o.dekor.filter(d => d.tur === 'bitki');
  if (!eski.length) return;
  o.dekor = o.dekor.filter(d => d.tur !== 'bitki');
  for (const d of eski) { const t = d.yer < 3 ? 'val' : 'kripto', y = yerBul(s, t); if (y) ekle(s, t, y, BITKI[t].m0); }
  esitle(s);
}
// Kütleleri motorun toplamına eşitle; çok küçülen bitki çürür
function esitle(s) {
  const o = s.oyun, L = o.bitkiler; if (!L.length) return;
  let top = L.reduce((t, p) => t + p.m, 0);
  if (top <= 0) { for (const p of L) p.m = s.bitki / L.length; return; }
  const k = Math.max(0, s.bitki) / top;
  for (const p of L) p.m *= k;
  if (L.length > 1) {
    const olen = L.filter(p => p.m < 1);
    if (olen.length && olen.length < L.length) {
      o.bitkiler = L.filter(p => p.m >= 1);
      for (const p of olen) A.yaz(s, 'uyari', `Bir ${BITKI[p.t].ad.toLocaleLowerCase('tr')} çok zayıfladı ve çürüdü.`);
      esitle(s);
    }
  }
}
// Günde bir: büyüyen bitkiler yer varsa yavru verir. Dolu tankta çoğalma yavaşlar.
function gunluk(s) {
  const o = s.oyun, n = o.bitkiler.length, bos = Math.max(0, 1 - n / sinir(s));
  if (!bos) return [];
  const yeni = [];
  for (const p of [...o.bitkiler]) {
    const B = BITKI[p.t]; if (!B.sans || p.m < B.max * .7) continue;
    if (Math.random() >= B.sans * Math.sqrt(bos) * Math.min(1.5, p.m / B.max)) continue;
    const y = yerBul(s, p.t, p.x, p.z, B.uzak); if (!y) continue;
    const m = p.m * .25; p.m -= m;
    const c = ekle(s, p.t, y, m, p.id); yeni.push(c);
    A.yaz(s, 'iyi', p.t === 'kilic' ? 'Amazon kılıcı uzun bir sap uzattı; ucundaki yavru bitki kuma kök saldı.'
      : p.t === 'val' ? 'Vallisneria kumun altından kök uzattı; yanında yeni bir filiz çıktı.'
        : 'Kriptokorin kökten yayıldı; yanında yeni bir filiz çıktı.', { k: 'filiz' });
    if (o.bitkiler.length >= sinir(s)) break;
  }
  return yeni;
}
// Budama: motor toplamı %30 azaltır. Gövdeli bitkilerden kesilen dallar dikilmeyi ya da satılmayı bekler.
function budandi(s, onceGovdeli) {
  const o = s.oyun, kesilen = onceGovdeli * .3, n = Math.min(KESIK_EN, Math.floor(kesilen / KESIK_KUTLE));
  if (n > 0) o.kesik = { n: Math.min(KESIK_EN, (o.kesik?.n || 0) + n), gun: A.gunNo(s) };
  return n;
}
const govdeliKutle = (s) => s.oyun.bitkiler.filter(p => p.t === 'govdeli').reduce((t, p) => t + p.m, 0);
// Bekleyen dallar 3 günde kurur
function kesikKontrol(s) {
  const o = s.oyun; if (!o.kesik) return;
  if (A.gunNo(s) - o.kesik.gun >= KESIK_GUN) { A.yaz(s, 'bilgi', `Kesilen ${o.kesik.n} gövdeli bitki dalı dikilmediği için kurudu.`); o.kesik = null; }
}
function kesikDik(s) {
  const o = s.oyun; if (!o.kesik) return { n: 0 };
  let n = 0;
  for (let i = 0; i < o.kesik.n; i++) {
    const ana = o.bitkiler.filter(p => p.t === 'govdeli'), a = ana.length ? ana[Math.floor(Math.random() * ana.length)] : null;
    const y = (a && yerBul(s, 'govdeli', a.x, a.z, BITKI.govdeli.uzak)) || yerBul(s, 'govdeli');
    if (!y || o.bitkiler.length >= sinir(s)) break;
    ekle(s, 'govdeli', y, KESIK_KUTLE, a?.id); s.bitki += KESIK_KUTLE; n++;
  }
  o.kesik = n < o.kesik.n ? { ...o.kesik, n: o.kesik.n - n } : null;
  return { n, kalan: o.kesik?.n || 0 };
}
function kesikSat(s) { const o = s.oyun, n = o.kesik?.n || 0; o.kesik = null; return { n, para: n * KESIK_FIYAT }; }
function satinAl(s, tur) {
  const B = BITKI[tur];
  if (s.oyun.bitkiler.length >= sinir(s)) return null;
  const y = yerBul(s, tur); if (!y) return null;
  const p = ekle(s, tur, y, B.m0); s.bitki += B.m0; return p;
}

module.exports = { BITKI, TURLER, sinir, baslangic, eskiDekor, esitle, gunluk, budandi, govdeliKutle, kesikKontrol, kesikDik, kesikSat, satinAl, KESIK_FIYAT };
