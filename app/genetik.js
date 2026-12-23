'use strict';
// 5. aşama: renk genetiği ve efsanevi balıklar. Hepsi sunucuda hesaplanır.
//
// Her balığın bir taban rengi (tb, dükkândaki doğal renk çeşitlerinden biri) ve iki "renk geni" (g) vardır.
// Nadir renkler (altın, albino, mavi, platin) gerçekteki gibi çekiniktir: balık ancak iki kopyası
// aynıysa o renkte görünür (nr). Tek kopya taşıyan balık normal görünür ama yavrularına geçirir.
// Mutasyon: her yavru, her genini çok küçük bir olasılıkla yeni bir nadir gen olarak alır.
const A = require('./motor/denge.js');

const TABAN = {
  lepistes: ['Gün batımı', 'Okyanus', 'Kızıl', 'Sarı kobra'], platy: ['Kırmızı', 'Turuncu'], molly: ['Siyah', 'Beyaz'],
  beta: ['Kızıl', 'Kraliyet mavisi', 'Mor'], gurami: ['Bal'],
};
const NADIR = {
  lepistes: ['altin', 'albino', 'mavi', 'platin'], karides: ['mavi', 'altin'], neon: ['albino', 'altin'], melek: ['albino', 'platin', 'mavi'],
  copcu: ['albino', 'altin'], corydoras: ['albino', 'altin'], platy: ['mavi', 'albino'], molly: ['altin', 'albino'], kardinal: ['albino'],
  rasbora: ['altin'], beta: ['platin', 'altin'], gurami: ['platin'], diskus: ['albino', 'altin'],
};
const NADIR_AD = { altin: 'Altın', albino: 'Albino', mavi: 'Mavi', platin: 'Platin' };
const EFSANE = [
  { id: 'gokkusagi', ad: 'Gökkuşağı Lepistesi', tur: 'lepistes', disi: false, not: 'Pulları her açıdan başka bir renk yansıtır.' },
  { id: 'geceNeon', ad: 'Gece Yarısı Neonu', tur: 'neon', not: 'Işıklar sönünce karanlıkta parlar.' },
  { id: 'yakutBeta', ad: 'Yakut Beta', tur: 'beta', disi: false, not: 'Yüzgeçleri yakut gibi koyu kırmızı.' },
  { id: 'altinMelek', ad: 'Altın Melek', tur: 'melek', not: 'Işıkta altın gibi parıldar.' },
  { id: 'ayDiski', ad: 'Ay Diski', tur: 'diskus', not: 'Gümüş bir dolunay gibi süzülür.' },
];
const EF = Object.fromEntries(EFSANE.map(e => [e.id, e]));

const MUTASYON = .02;       // gen başına, doğumda
const DUKKAN_TASIYICI = .25; // dükkândan gelen balığın bir nadir gen taşıma olasılığı
const sec = (a) => a[Math.floor(Math.random() * a.length)];
const tabanSay = (t) => (TABAN[t] || ['Doğal']).length;

// Albümdeki kutular: tür başına taban renkler + nadir renkler, sonra efsaneviler
function albumKutulari(turAd) {
  const k = [];
  for (const t of Object.keys(NADIR)) {
    (TABAN[t] || ['Doğal']).forEach((r, i) => k.push({ id: `${t}:${i}`, tur: t, ad: `${turAd(t)} · ${r}`, nadir: false }));
    for (const n of NADIR[t]) k.push({ id: `${t}:${n}`, tur: t, renk: n, ad: `${NADIR_AD[n]} ${turAd(t)}`, nadir: true });
  }
  for (const e of EFSANE) k.push({ id: `efsane:${e.id}`, tur: e.tur, efsane: e.id, ad: e.ad, not: e.not, nadir: true });
  return k;
}
const albumAnahtar = (b) => b.ef ? `efsane:${b.ef}` : `${b.t}:${b.nr || b.tb || 0}`;

function gorunum(b) { const [x, y] = b.g; if (x && x === y) b.nr = x; else delete b.nr; }
function dukkanGeni(t) { return [Math.random() < DUKKAN_TASIYICI ? sec(NADIR[t]) : null, null]; }
function gamet(b, t) {
  let a = b ? sec(b.g) : (Math.random() < DUKKAN_TASIYICI / 2 ? sec(NADIR[t]) : null);   // baba bilinmiyorsa: dükkândan bir erkek
  if (Math.random() < MUTASYON) a = sec(NADIR[t]);
  return a;
}
// Gen ver: dükkândan gelen (anne yok) ya da yeni doğan (anne, baba akvaryumda)
function genVer(s, b) {
  if (b.g || !NADIR[b.t]) return;
  const anne = b.anne != null ? s.b.find(x => x.id === b.anne && x.g) : null;
  if (!anne) { b.tb = Math.floor(Math.random() * tabanSay(b.t)); b.g = dukkanGeni(b.t); gorunum(b); return; }
  const erkek = s.b.filter(x => x.t === b.t && !x.disi && x.g && A.erginMi(x));
  const baba = erkek.length ? sec(erkek) : null;
  b.tb = Math.random() < .05 ? Math.floor(Math.random() * tabanSay(b.t)) : Math.random() < .5 || !baba ? anne.tb : baba.tb;
  if (baba) b.baba = baba.id;
  b.g = [gamet(anne, b.t), gamet(baba, b.t)];
  gorunum(b);
}

// Efsanevi balık için uygun adaylar: dükkânda açılmış, tank yeterli; önce albümde olmayan ve kimseyle çatışmayan
function efsaneAday(s, KAT, catismalar) {
  const o = s.oyun;
  const uygun = EFSANE.filter(e => KAT[e.tur] && KAT[e.tur].sira <= o.acilan && !(KAT[e.tur].minV > s.V));
  const sert = (e) => catismalar(s, e.tur).some(c => !/sıcaklık/.test(c));
  for (const f of [(e) => !o.album[`efsane:${e.id}`] && !sert(e), (e) => !sert(e), (e) => !o.album[`efsane:${e.id}`], () => true]) {
    const l = uygun.filter(f); if (l.length) return sec(l);
  }
  return null;
}
function efsaneBalik(s, e) {
  const T = A.TUR[e.tur], disi = e.disi ?? Math.random() < .5;
  const b = A.yeniBalik(s, e.tur, T.olgun[disi ? 0 : 1] + 30, T.M[disi ? 0 : 1] * .9, disi);
  b.ad = e.ad; b.ef = e.id; b.tb = 0; b.gelis = s.t;
  const n = NADIR[e.tur]; b.g = n.length > 1 ? [n[0], n[1]] : [n[0], null];   // efsaneviler nadir gen taşır: yavrularına geçer
  return b;
}

module.exports = { TABAN, NADIR, NADIR_AD, EFSANE, EF, albumKutulari, albumAnahtar, genVer, efsaneAday, efsaneBalik };
