'use strict';
// Oyun kuralları: tür takvimi, dükkân, uyum, bildirimler ve tarayıcıdan gelen işlemler.
// Tarayıcıya güvenilmez: her işlem izin listesinden geçer, her değer burada denetlenir.
const A = require('./motor/denge.js');
const G = require('./genetik.js');
const B = require('./bitki.js');

const ARALIKLAR = [14, 21, 30, 40];        // tür açılma aralığı (gün); 14'ün altı yok
const rnd = (a, b) => a + Math.random() * (b - a);

// sira: kaçıncı açılımda dükkâna gelir (0 = başlangıç)
// yer: bunları yer · kovalar: bunlara saldırır · genc: dükkândan genç gelir
const KATALOG = [
  { id: 'lepistes', ad: 'Lepistes', latin: 'Poecilia reticulata', sira: 0, adet: [1, 2, 3], huy: 'barışçıl', not: 'Doğurgan, çok çabuk çoğalır. Erkekleri rengârenk, uzun kuyrukludur.' },
  { id: 'karides', ad: 'Karides', latin: 'Neocaridina davidi', sira: 1, adet: [3, 5, 10], huy: 'barışçıl', not: 'Yosun ve artık yem temizler. Büyük balıklar yavrularını yer.' },
  { id: 'salyangoz', ad: 'Salyangoz', latin: 'Planorbella duryi', sira: 1, adet: [2, 5], huy: 'barışçıl', not: 'Yosun ve çürüyen yaprak yer. Fazla yem varsa çoğalır.' },
  { id: 'neon', ad: 'Neon tetra', latin: 'Paracheirodon innesi', sira: 2, adet: [3, 6, 10], huy: 'barışçıl', not: 'Sürü balığı, en az 6 tane mutlu olur. Serin suyu sever.' },
  { id: 'copcu', ad: 'Çöpçü (Ancistrus)', latin: 'Ancistrus sp.', sira: 3, adet: [1, 2], huy: 'barışçıl', not: 'Camdaki ve kütükteki yosunu kazır. Geceleri daha hareketlidir.' },
  { id: 'melek', ad: 'Melek balığı', latin: 'Pterophyllum scalare', sira: 4, adet: [1, 2], huy: 'yırtıcı', genc: true, yer: ['neon', 'kardinal', 'rasbora', 'karides'], not: 'Genç gelir. Büyüyünce ağzına sığan küçük balıkları yer.' },
  { id: 'corydoras', ad: 'Corydoras', latin: 'Corydoras aeneus', sira: 5, adet: [3, 6], huy: 'barışçıl', not: 'Dipte sürü halinde eşelenir. Su değişiminden sonra yumurtlar.' },
  { id: 'platy', ad: 'Platy', latin: 'Xiphophorus maculatus', sira: 6, adet: [1, 2, 3], huy: 'barışçıl', not: 'Doğurgan ve dayanıklı. Sert suyu sever.' },
  { id: 'molly', ad: 'Molly', latin: 'Poecilia sphenops', sira: 7, adet: [1, 2, 3], huy: 'barışçıl', not: 'Doğurgan. Sıcak ve sert suyu sever, yosunu da yer.' },
  { id: 'kardinal', ad: 'Kardinal tetra', latin: 'Paracheirodon axelrodi', sira: 8, adet: [3, 6, 10], huy: 'barışçıl', not: 'Neonun daha kırmızı kuzeni. Sıcak ve yumuşak suyu sever.' },
  { id: 'rasbora', ad: 'Harlequin rasbora', latin: 'Trigonostigma heteromorpha', sira: 9, adet: [3, 6, 10], huy: 'barışçıl', not: 'Bakır renkli, siyah üçgen lekeli sürü balığı.' },
  { id: 'beta', ad: 'Beta (erkek)', latin: 'Betta splendens', sira: 10, adet: [1], huy: 'bölgeci', kovalar: ['lepistes', 'gurami', 'beta'], yer: ['karides'], not: 'Tek erkek tutulur. Renkli, uzun yüzgeçli balıkları rakip sanıp saldırır.' },
  { id: 'gurami', ad: 'Bal gurami', latin: 'Trichogaster chuna', sira: 11, adet: [1, 2], huy: 'barışçıl', not: 'Sakin ve çekingen. Yüzeyden hava solur.' },
  { id: 'diskus', ad: 'Diskus', latin: 'Symphysodon aequifasciatus', sira: 12, adet: [1, 2], huy: 'barışçıl', genc: true, minV: 200, yer: ['karides'], not: 'Akvaryumların kralı. Sıcak, yumuşak su ve en az 200 L tank ister.' },
];
const KAT = Object.fromEntries(KATALOG.map(k => [k.id, k]));
const SICAKLIK = (id) => id === 'salyangoz' ? [18, 28] : A.TUR[id].t;

// İki tür arasındaki sorunlar (a'nın gözünden)
function iliski(a, b) {
  const ka = KAT[a], kb = KAT[b], r = [];
  if ((ka.yer || []).includes(b)) r.push('yer');
  if ((kb.yer || []).includes(a)) r.push('yenir');
  if ((ka.kovalar || []).includes(b)) r.push('kovalar');
  if (a !== b && (kb.kovalar || []).includes(a)) r.push('kovalanir');
  const [a0, a1] = SICAKLIK(a), [b0, b1] = SICAKLIK(b);
  if (a !== b && Math.min(a1, b1) - Math.max(a0, b0) < 2) r.push('sicaklik');
  return r;
}
// Dükkânda gösterilecek uyum özeti: tüm türlerle
const UYUM = Object.fromEntries(KATALOG.map(k => {
  const u = { anlasir: [], yer: [], yenir: [], kovalar: [], kovalanir: [], sicaklik: [] };
  for (const o of KATALOG) { if (o.id === k.id && !(k.kovalar || []).includes(k.id)) continue; const r = iliski(k.id, o.id); if (!r.length) u.anlasir.push(o.id); for (const x of r) u[x].push(o.id); }
  return [k.id, u];
}));

function mevcutTurler(s) { const t = new Set(s.b.map(b => b.t)); if ((s.sal?.n || 0) >= 1) t.add('salyangoz'); return t; }
// Satın almadan önce: akvaryumdakilerle çatışmalar (okunur cümleler)
function catismalar(s, id) {
  const ad = (x) => KAT[x].ad, c = [];
  for (const o of mevcutTurler(s)) {
    if (!KAT[o]) continue;
    for (const r of iliski(id, o)) {
      if (r === 'yer') c.push(`${ad(id)}, akvaryumdaki ${ad(o).toLocaleLowerCase('tr')} balıklarını yer.`.replace('karides balıklarını', 'karidesleri'));
      if (r === 'yenir') c.push(`Akvaryumdaki ${ad(o).toLocaleLowerCase('tr')}, ${ad(id).toLocaleLowerCase('tr')} türünü yer.`);
      if (r === 'kovalar') c.push(o === id ? `İki ${ad(id).toLocaleLowerCase('tr')} birbiriyle dövüşür.` : `${ad(id)}, akvaryumdaki ${ad(o).toLocaleLowerCase('tr')} türüne saldırır.`);
      if (r === 'kovalanir') c.push(`Akvaryumdaki ${ad(o).toLocaleLowerCase('tr')}, ${ad(id).toLocaleLowerCase('tr')} türüne saldırır.`);
      if (r === 'sicaklik') c.push(`${ad(id)} ile ${ad(o).toLocaleLowerCase('tr')} farklı sıcaklık ister (${SICAKLIK(id).join('-')}°C / ${SICAKLIK(o).join('-')}°C).`);
    }
  }
  return [...new Set(c)];
}

// ---------- 4. aşama: ekonomi ----------
// İnci sadece sunucuda hesaplanır. al: dükkân fiyatı (tane başı), sat: akvaryumcunun erişkine verdiği (boyla orantılı azalır)
const FIYAT = {
  lepistes: [3, 2], karides: [2, 1.2], salyangoz: [1, .2], neon: [3, 2], copcu: [15, 8], melek: [20, 12], corydoras: [6, 4],
  platy: [4, 3], molly: [5, 3.5], kardinal: [4, 2.5], rasbora: [4, 2.5], beta: [18, 8], gurami: [10, 6], diskus: [70, 35],
};
const BASLANGIC_INCI = 20;
const DEKOR = [
  { id: 'tas', ad: 'Taş grubu', fiyat: 25, en: 3, guzel: 1, saklan: .02, not: 'Dere taşları. Dip balıkları arasında dolaşır.' },
  { id: 'kutuk', ad: 'Kütük', fiyat: 40, en: 2, guzel: 2, saklan: .04, not: 'Çöpçüler kütüğü kemirmeyi sever.' },
  { id: 'magara', ad: 'Mağara', fiyat: 80, en: 1, guzel: 3, saklan: .08, not: 'Yavrular ve çekingen balıklar burada saklanır.' },
  { id: 'kale', ad: 'Kale harabesi', fiyat: 150, en: 1, guzel: 3, saklan: .06, not: 'Yosun tutmuş eski bir kale. Akvaryumun süsü.' },
];
const DEK = Object.fromEntries(DEKOR.map(d => [d.id, d]));
const EKIPMAN = [
  { id: 'hava', ad: 'Hava motoru', fiyat: 60, not: 'Suya oksijen katar; kalabalık ve sıcak tankta işe yarar.' },
];
const TANKLAR = [{ V: 100, fiyat: 0 }, { V: 200, fiyat: 500 }, { V: 400, fiyat: 1500 }];
const BASARIMLAR = [
  { id: 'ilkYavru', ad: 'İlk yavru', not: 'İlk yavrular doğdu.', odul: 10 },
  { id: 'ilkSatis', ad: 'İlk satış', not: 'Akvaryumcuya ilk balığını verdin.', odul: 5 },
  { id: 'ilkDekor', ad: 'Dekoratör', not: 'İlk dekoru yerleştirdin.', odul: 5 },
  { id: 'tur5', ad: '5 tür', not: 'Akvaryumda aynı anda 5 tür.', odul: 15 },
  { id: 'tur10', ad: '10 tür', not: 'Akvaryumda aynı anda 10 tür.', odul: 40 },
  { id: 'olumsuz30', ad: '30 gün huzur', not: '30 gün kimse ölmedi.', odul: 20 },
  { id: 'olumsuz100', ad: '100 gün huzur', not: '100 gün kimse ölmedi.', odul: 50 },
  { id: 'ucNesil', ad: 'Üç nesil', not: 'Torununun torunu: üçüncü nesil doğdu.', odul: 30 },
  { id: 'yildiz4', ad: '4 yıldız', not: 'Akvaryum 4 yıldıza ulaştı.', odul: 20 },
  { id: 'yildiz5', ad: '5 yıldız', not: 'Kusursuz akvaryum: 5 yıldız.', odul: 50 },
  { id: 'seri7', ad: 'Bir hafta', not: '7 gün üst üste uğradın.', odul: 10 },
  { id: 'seri30', ad: 'Sadık bakıcı', not: '30 gün üst üste uğradın.', odul: 30 },
  { id: 'tank200', ad: '200 litre', not: 'Akvaryumu büyüttün.', odul: 30 },
  { id: 'tank400', ad: '400 litre', not: 'Dev akvaryum!', odul: 80 },
  { id: 'ilkNadir', ad: 'Nadir renk', not: 'Nadir renkli ilk yavru doğdu.', odul: 20 },
  { id: 'ilkEfsane', ad: 'İlk efsanevi', not: 'Efsanevi bir balık akvaryumuna geldi.', odul: 50 },
  { id: 'albumYari', ad: 'Yarım albüm', not: 'Koleksiyon albümünün yarısını doldurdun.', odul: 60 },
  { id: 'albumTam', ad: 'Tam albüm', not: 'Albümdeki her kutu dolu!', odul: 200 },
  { id: 'bitki20', ad: 'Su bahçesi', not: 'Akvaryumda 20 bitki.', odul: 20 },
];
const ALBUM = G.albumKutulari(t => A.TUR[t].ad).concat(B.TURLER.map(t => ({ id: `bitki:${t}`, tur: 'bitki', bitki: t, ad: B.BITKI[t].ad, nadir: false })));
const BAS = Object.fromEntries(BASARIMLAR.map(b => [b.id, b]));

function katalogPaketi() {
  return {
    turler: KATALOG.map(k => ({ id: k.id, ad: k.ad, latin: k.latin, sira: k.sira, adet: k.adet, huy: k.huy, not: k.not, minV: k.minV || 0, sicaklik: SICAKLIK(k.id), uyum: UYUM[k.id], fiyat: FIYAT[k.id][0], satis: FIYAT[k.id][1] })),
    dekor: DEKOR.map(({ id, ad, fiyat, en, not }) => ({ id, ad, fiyat, en, not })),
    album: ALBUM, bitkiler: B.TURLER.map(t => ({ id: t, ad: B.BITKI[t].ad, fiyat: B.BITKI[t].fiyat, not: B.BITKI[t].not })), ekipman: EKIPMAN, tanklar: TANKLAR, basarimlar: BASARIMLAR.map(({ id, ad, not, odul }) => ({ id, ad, not, odul })),
  };
}

// ---------- yeni oyun: tek bir hamile dişi lepistes ----------
function yeniOyun(aralik = 14) {
  const s = A.yeniAkvaryum(true);                 // filtre bakterileri hazır, bitkili tank
  s.b = []; s.sal.n = 0; s.olay = []; s.kayip = {};
  const b = A.yeniBalik(s, 'lepistes', 150, .58, true);
  b.ham = rnd(3, 10);                             // ilk doğum 3-10 gün içinde
  b.sp = 120;                                     // depoladığı sperm: erkek olmadan birkaç kez doğurabilir
  s.b.push(b);
  s.oto = { acik: true, kez: 2, cimdik: 1, tablet: 0 }; // tek balığa göre az yem
  s.otoSu = { acik: true, yuzde: 25 };              // haftalık otomatik su değişimi (pazar 11:00)
  s.oyun = { surum: 1, aralik, acilan: 0, adBekliyor: true, ilkDogum: false, bildirim: [], sayac: 1, sonOlay: s.t };
  hazirla(s);
  A.yaz(s, 'iyi', 'Yeni akvaryum kuruldu. İlk sakinin hamile bir dişi lepistes.');
  return s;
}
// Eksik alanları tamamlar (eski kayıtlar da açılsın)
function hazirla(s) {
  const o = s.oyun;
  s.V = s.V || 100;
  if (o.inci == null) o.inci = BASLANGIC_INCI;
  o.kazanc = o.kazanc || { toplam: 0, bakim: 0, dogum: 0, basarim: 0, satis: 0 };
  o.harcama = o.harcama || 0;
  o.yildiz = o.yildiz ?? 3;
  o.basarim = o.basarim || {};
  o.seri = o.seri || { son: 0, gun: 0, enUzun: 0 };
  o.odul = o.odul || {};
  o.dekor = o.dekor || [];
  o.ekipman = o.ekipman || {};
  o.sonOlum = o.sonOlum ?? A.gunNo(s);
  o.gun = o.gun ?? A.gunNo(s);
  o.dogumOdul = o.dogumOdul || { gun: 0, n: 0 };
  o.album = o.album || {};
  o.soy = o.soy || {};
  o.efsane = o.efsane || { sayac: 0, gelen: [] };
  if (o.kapida === undefined) o.kapida = null;
  if (!o.bitkiler) { o.bitkiSayac = 1; B.baslangic(s); }
  B.eskiDekor(s);
  if (o.kesik === undefined) o.kesik = null;
  for (const b of s.b) G.genVer(s, b);
  albumKaydet(s, false);
  return s;
}

function bildir(s, tip, baslik, metin) {
  const o = s.oyun; o.bildirim.push({ id: o.sayac++, t: s.t, gun: A.gunNo(s), tip, baslik, metin });
  if (o.bildirim.length > 30) o.bildirim.shift();
}
function kazan(s, miktar, kaynak) {
  const o = s.oyun; o.inci += miktar; o.kazanc.toplam += miktar; o.kazanc[kaynak] = (o.kazanc[kaynak] || 0) + miktar;
}
const inciVar = (s) => Math.floor(s.oyun.inci + 1e-9);
function harca(s, miktar) { s.oyun.inci -= miktar; s.oyun.harcama += miktar; }

function basarimVer(s, id) {
  const o = s.oyun; if (o.basarim[id]) return;
  const b = BAS[id]; o.basarim[id] = A.gunNo(s); kazan(s, b.odul, 'basarim');
  bildir(s, 'basarim', `Başarım: ${b.ad}`, `${b.not} +${b.odul} inci`);
  A.yaz(s, 'iyi', `Başarım kazanıldı: ${b.ad} (+${b.odul} inci)`);
}
function basarimKontrol(s) {
  const o = s.oyun, g = A.gunNo(s), turler = mevcutTurler(s).size;
  if (o.ilkDogum) basarimVer(s, 'ilkYavru');
  if (turler >= 5) basarimVer(s, 'tur5');
  if (turler >= 10) basarimVer(s, 'tur10');
  if (s.b.length && g - o.sonOlum >= 30) basarimVer(s, 'olumsuz30');
  if (s.b.length && g - o.sonOlum >= 100) basarimVer(s, 'olumsuz100');
  if (s.b.some(b => (b.nesil || 1) >= 3)) basarimVer(s, 'ucNesil');
  if (o.yildiz >= 3.75) basarimVer(s, 'yildiz4');
  if (o.yildiz >= 4.75) basarimVer(s, 'yildiz5');
  if (o.seri.gun >= 7) basarimVer(s, 'seri7');
  if (o.seri.gun >= 30) basarimVer(s, 'seri30');
  if (s.V >= 200) basarimVer(s, 'tank200');
  if (s.V >= 400) basarimVer(s, 'tank400');
  const n = Object.keys(o.album).length;
  if (n >= ALBUM.length / 2) basarimVer(s, 'albumYari');
  if (n >= ALBUM.length) basarimVer(s, 'albumTam');
  if (o.bitkiler.length >= 20) basarimVer(s, 'bitki20');
}

// ---------- 6. aşama: soy kaydı (aile ağacı) ve "sen yokken" özeti ----------
// Soy: erişkin olan ya da isim verilen her balık kaydedilir (ölünce de kalır). İsimli balıkların 3 kuşak atası saklanır,
// diğer ölüler 30 gün sonra silinir: kayıt şişmez.
function soyKaydet(s, b) {
  const o = s.oyun, g = A.gunNo(s), e = o.soy[b.id] || (o.soy[b.id] = { t: b.t, d: b.disi ? 1 : 0, g: Math.round(g - b.yas) });
  e.ad = b.ad; if (b.anne != null) e.a = b.anne; if (b.baba != null) e.b = b.baba; if (b.isimli) e.i = 1; if (b.ef) e.ef = b.ef; if (b.nr) e.nr = b.nr; if (b.tb != null) e.tb = b.tb; e.n = b.nesil || 1;
}
function soyGunluk(s) {
  const o = s.oyun, g = A.gunNo(s), canli = new Set();
  for (const b of s.b) { canli.add(b.id); if (b.isimli || A.erginMi(b) || o.soy[b.id]) soyKaydet(s, b); }
  const tut = new Set();
  const ata = (id, k) => { const e = o.soy[id]; if (!e || k > 3 || tut.has(id)) return; tut.add(id); if (e.a != null) ata(e.a, k + 1); if (e.b != null) ata(e.b, k + 1); };
  for (const id in o.soy) { const e = o.soy[id]; if (e.i) ata(+id, 0); if (canli.has(+id)) tut.add(+id); }
  for (const id in o.soy) { const e = o.soy[id]; if (!canli.has(+id) && e.o == null) e.o = g; if (!tut.has(+id) && e.o != null && g - e.o > 30) delete o.soy[id]; }
}
// Sen yokken: son bağlantıdan beri günlükte olanlar, en fazla 5 kart. En az 3 saat geçmediyse boş.
// Olay türü yapısal alanlardan okunur (v:1). Metinde oyuncunun verdiği balık adları geçtiği için metne bakılmaz;
// regex yalnızca alanları olmayan eski kayıt olayları içindir.
const yavruKaybi = e => (e.v ? e.k === 'yavruKaybi' : /yavrusu/.test(e.m));
const dogumSayisi = e => (e.v ? e.n || 0 : +(/(\d+) yavru/.exec(e.m)?.[1] || 0));
const dogumOldu = e => (e.v ? e.n > 0 : !/yendi|yaşamadı|çıkmadı/.test(e.m));
const yeniGelen = e => (e.v ? ['nadir', 'efsane', 'yeniTur'].includes(e.k) : /Efsanevi bir ziyaretçi|Nadir renkli|Akvaryumcudan haber/.test(e.m));
const filizMi = e => (e.v ? e.k === 'filiz' : /filiz|sap uzattı/.test(e.m));
function yokkenOzeti(s) {
  const o = s.oyun, son = o.sonBaglanti || 0, kartlar = [];
  o.sonBaglanti = s.t;
  if (!son || s.t - son < 3 * 3600e3) return null;
  const yeni = s.olay.filter(e => e.t > son), saat = Math.round((s.t - son) / 3600e3);
  let yavru = 0; const dogan = new Set();
  for (const e of yeni) if (e.tip === 'dogum') { const n = dogumSayisi(e); if (n) { yavru += n; dogan.add(e.m.split(' ')[0]); } }
  if (yavru) kartlar.push({ tip: 'dogum', baslik: `${yavru} yavru doğdu`, metin: [...dogan].slice(0, 3).join(', ') + ' ailesi büyüdü.' });
  const gelen = yeni.filter(yeniGelen);
  if (gelen.length) kartlar.push({ tip: 'yeni', baslik: 'Yeni gelenler', metin: gelen.slice(0, 2).map(e => e.m).join(' ') });
  const olen = yeni.filter(e => (e.tip === 'olum' || e.tip === 'av') && !yavruKaybi(e));
  if (olen.length) kartlar.push({ tip: 'olum', baslik: olen.length === 1 ? 'Bir veda' : `${olen.length} veda`, metin: olen.slice(0, 2).map(e => e.m).join('. ') });
  const filiz = yeni.filter(filizMi).length;
  if (filiz) kartlar.push({ tip: 'bitki', baslik: `${filiz} yeni filiz`, metin: 'Bitkiler kumun altından yayıldı.' });
  const kaz = Math.floor(o.kazanc.toplam - (o.sonBaglantiInci ?? o.kazanc.toplam));
  o.sonBaglantiInci = o.kazanc.toplam;
  if (kaz > 0) kartlar.push({ tip: 'inci', baslik: `+${kaz} inci`, metin: 'Doğumlar ve başarımlardan.' });
  if (!kartlar.length) kartlar.push({ tip: 'sakin', baslik: 'Sakin geçti', metin: 'Balıklar yüzdü, yemlerini yedi. Her şey yolunda.' });
  return { saat, kartlar: kartlar.slice(0, 5) };
}

// ---------- 5. aşama: albüm, nadir renkler, efsaneviler ----------
const kutuAd = Object.fromEntries(ALBUM.map(k => [k.id, k.ad]));
const balikAd = (b) => kutuAd[G.albumAnahtar(b)] || A.TUR[b.t].ad;
const ozel = (b) => !!(b.ef || b.nr);
// Akvaryumdaki her balığın rengi albüme işlenir. Yeni bir nadir renk ise kutlama.
function albumKaydet(s, kutla = true) {
  const o = s.oyun, g = A.gunNo(s);
  for (const p of o.bitkiler) { const k = `bitki:${p.t}`; if (!o.album[k]) o.album[k] = g; }
  for (const b of s.b) {
    const k = G.albumAnahtar(b); if (o.album[k]) continue;
    o.album[k] = g;
    if (b.nr && kutla) {
      bildir(s, 'nadir', `Nadir renk: ${kutuAd[k]}!`, `${b.ad} bambaşka bir renkte doğdu. Koleksiyon albümüne girdi.`);
      A.yaz(s, 'iyi', `Nadir renkli bir yavru doğdu: ${kutuAd[k]} (${b.ad}). Albüme eklendi.`, { k: 'nadir' });
      basarimVer(s, 'ilkNadir');
    }
  }
}
// Efsanevi balık: yıldız 4.2 ve üstündeyken geçen her gün şansı artırır; en erken 45 gün, en geç ~195 gün.
// Bir yılda en fazla 6. Tank doluysa kapıda bekler, yer açılınca girer; kaybolmaz.
const EFSANE_YILDIZ = 4.2, EFSANE_ILK = 45, EFSANE_RAMP = 150, EFSANE_YIL_EN = 6;
function efsaneGunluk(s) {
  const o = s.oyun, e = o.efsane, g = A.gunNo(s);
  if (o.yildiz >= EFSANE_YILDIZ) e.sayac++;
  if (o.kapida) return;
  e.gelen = e.gelen.filter(d => g - d < 365);
  if (e.gelen.length >= EFSANE_YIL_EN || e.sayac < EFSANE_ILK) return;
  if (Math.random() >= Math.min(1, ((e.sayac - EFSANE_ILK) / EFSANE_RAMP) ** 2)) return;
  const ef = G.efsaneAday(s, KAT, catismalar); if (!ef) return;
  e.sayac = 0; e.gelen.push(g);
  o.kapida = { id: ef.id, gun: g, disi: ef.disi ?? Math.random() < .5 };
  if (!kapiKontrol(s)) {
    bildir(s, 'kapida', `${ef.ad} kapıda bekliyor!`, 'Efsanevi bir balık geldi ama akvaryumda yer yok. Biraz balık satıp yer açınca içeri girecek.');
    A.yaz(s, 'iyi', `Efsanevi ${ef.ad} kapıda bekliyor: akvaryumda yer açılınca girecek.`);
  }
}
function kapiYeri(s) { const k = s.oyun.kapida; return k ? A.yerB({ t: G.EF[k.id].tur, disi: k.disi, m: 1 }, true) * 100 / s.V : 0; }
function kapiKontrol(s) {
  const o = s.oyun; if (!o.kapida) return false;
  if (A.doluluk(s, true) + kapiYeri(s) > 100) return false;
  const ef = G.EF[o.kapida.id], b = G.efsaneBalik(s, { ...ef, disi: o.kapida.disi });
  s.b.push(b); o.kapida = null; o.album[`efsane:${ef.id}`] = o.album[`efsane:${ef.id}`] || A.gunNo(s);
  bildir(s, 'efsane', `Efsanevi balık: ${ef.ad}!`, `${ef.not} Koleksiyon albümüne girdi.`);
  A.yaz(s, 'iyi', `Efsanevi bir ziyaretçi geldi: ${ef.ad}. ${ef.not}`, { k: 'efsane' });
  basarimVer(s, 'ilkEfsane');
  return true;
}

// Akvaryum yıldızı: her gün hedefe doğru yavaşça kayar (hile yapılamaz, tek bir gün değiştiremez)
function yildizHedef(s) {
  if (!s.b.length) return 1;
  const o = s.oyun, ergin = s.b.filter(b => !A.yavruMu(b));
  const saglik = ergin.length ? ergin.filter(b => b.H > .8 && !(b.ich > 0) && b.st < .4).length / ergin.length : 1;
  const cesit = Math.min(1, mevcutTurler(s).size / 6);
  const dekorP = o.dekor.reduce((t, d) => t + (DEK[d.tur]?.guzel || 0), 0) + new Set(o.bitkiler.map(p => p.t)).size;
  const guzel = Math.min(1, Math.min(1, s.bitki / 200) * .5 + Math.min(1, dekorP / 8) * .5);
  const huzur = Math.min(1, (A.gunNo(s) - o.sonOlum) / 30);
  return 1 + 4 * (.25 * A.suPuan(s) / 100 + .2 * saglik + .2 * cesit + .2 * guzel + .15 * huzur);
}

// Oyuncu sayfayı açtı ya da bir şey yaptı: bakım serisi (gelmezse ceza yok)
function ziyaret(s) {
  const o = s.oyun, g = A.gunNo(s);
  if (o.seri.son === g) return;
  o.seri.gun = o.seri.son === g - 1 ? o.seri.gun + 1 : 1; o.seri.son = g; o.seri.enUzun = Math.max(o.seri.enUzun, o.seri.gun);
  basarimKontrol(s);
}

// Her adımdan sonra: tür takvimi, kutlamalar, yıldız, başarımlar
function adimSonrasi(s) {
  const o = s.oyun, g = A.gunNo(s);
  const hedef = Math.min(KATALOG[KATALOG.length - 1].sira, Math.floor((g - 1) / o.aralik));
  while (o.acilan < hedef) {
    o.acilan++;
    const yeni = KATALOG.filter(k => k.sira === o.acilan).map(k => k.ad);
    bildir(s, 'yeniTur', 'Akvaryumcudan haber: yeni tür geldi!', `Dükkânda artık ${yeni.join(' ve ')} var.`);
    A.yaz(s, 'iyi', `Akvaryumcudan haber: ${yeni.join(' ve ')} dükkâna geldi.`, { k: 'yeniTur' });
  }
  // yeni doğanlara anne-babadan renk; nadir renkler albüme
  const tekrar = {};
  for (const b of s.b) if (!b.g) {
    G.genVer(s, b);
    if (b.nr && o.album[G.albumAnahtar(b)]) { const a = balikAd(b); tekrar[a] = (tekrar[a] || 0) + 1; }
  }
  for (const [a, n] of Object.entries(tekrar)) bildir(s, 'dogum', 'Nadir renkli yavru', `${n > 1 ? n + ' yeni' : 'Yeni bir'} ${a.toLocaleLowerCase('tr')} yavrusu doğdu.`);
  B.esitle(s);
  albumKaydet(s);
  kapiKontrol(s);
  // günlükteki yeni olaylar: doğumlar ve ölümler
  const yeniOlay = [];
  for (const e of s.olay) { if (e.t <= o.sonOlay) break; yeniOlay.push(e); }
  if (s.olay.length) o.sonOlay = s.olay[0].t;
  for (const e of yeniOlay.reverse()) {
    if ((e.tip === 'olum' || e.tip === 'av') && !yavruKaybi(e)) o.sonOlum = e.g;
    if (e.tip !== 'dogum' || !dogumOldu(e)) continue;
    if (o.dogumOdul.gun !== g) o.dogumOdul = { gun: g, n: 0 };
    if (o.dogumOdul.n < 5) { o.dogumOdul.n++; kazan(s, 1, 'dogum'); }
    if (!o.ilkDogum) { o.ilkDogum = true; bildir(s, 'ilkDogum', 'İlk yavrular geldi!', `${e.m}. Akvaryumun çoğalmaya başladı.`); basarimVer(s, 'ilkYavru'); }
    else bildir(s, 'dogum', 'Yeni yavrular', e.m + ' (+1 inci)');
  }
  if (g !== o.gun) {
    o.gun = g; o.yildiz += (yildizHedef(s) - o.yildiz) * .03; efsaneGunluk(s);
    B.gunluk(s); B.kesikKontrol(s); soyGunluk(s); basarimKontrol(s);
    if (g >= 181 && !o.albumHedef) { o.albumHedef = true; bildir(s, 'yeni', 'Yeni hedef: koleksiyon albümü', `Her türün her rengini bul. Şimdiye kadar ${Object.keys(o.album).length}/${ALBUM.length} kutu dolu.`); }
  }
}

// ---------- tarayıcıdan gelen işlemler (izin listesi) ----------
function temizAd(v) {
  if (typeof v !== 'string') return null;
  const a = v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();
  const harf = [...a];
  if (!harf.length || harf.length > 20) return null;
  if (!/^[\p{L}\p{N} .'’-]+$/u.test(a)) return null;
  return a;
}
const hata = (m) => ({ ok: false, hata: m });
const secenek = (v, liste) => (typeof v === 'number' || typeof v === 'boolean') && liste.includes(v);
const turAdK = (id) => KAT[id].ad.toLocaleLowerCase('tr');

// Bakım ödülü: gerçekten gerekiyorsa ve son ödülden yeterince gün geçtiyse
function bakimOdul(s, anahtar, aralikGun, miktar, gerekli) {
  const o = s.oyun, g = A.gunNo(s);
  if (!gerekli || g - (o.odul[anahtar] ?? -999) < aralikGun) return 0;
  o.odul[anahtar] = g; kazan(s, miktar, 'bakim'); return miktar;
}
const BAKIM = {
  yem(s, m) { if (!secenek(m.adet, [1, 2, 3])) return hata('Geçersiz miktar.'); A.yemAt(s, 'pul', m.adet); return { kazanc: bakimOdul(s, 'yem', 1, 2, s.b.length > 0), mesaj: 'Yem serptin.' }; },
  tablet(s) { A.yemAt(s, 'tablet', 1); return { kazanc: 0, mesaj: 'Dibe yem tableti bıraktın.' }; },
  su(s, m) {
    if (!secenek(m.yuzde, [10, 25, 50])) return hata('Geçersiz yüzde.');
    const gerek = A.ppm.NO3(s) > 10 || A.gunNo(s) - s.sonSu >= 5;
    A.suDegistir(s, m.yuzde);
    return { kazanc: m.yuzde >= 25 ? bakimOdul(s, 'su', 5, 5, gerek) : 0, mesaj: `Suyun %${m.yuzde}'sini değiştirdin.` };
  },
  cam(s) { const gerek = s.yosun > 8; A.camSil(s); return { kazanc: bakimOdul(s, 'cam', 2, 1, gerek), mesaj: 'Camı sildin.' }; },
  filtre(s) { const gerek = s.tikan > .5; A.filtreTemizle(s); return { kazanc: bakimOdul(s, 'filtre', 7, 3, gerek), mesaj: 'Filtreyi akvaryum suyuyla temizledin.' }; },
  budama(s) {
    const gerek = s.bitki > 220, gov = B.govdeliKutle(s); A.bitkiBuda(s); B.esitle(s);
    const n = B.budandi(s, gov);
    return { kazanc: bakimOdul(s, 'budama', 7, 2, gerek), mesaj: n ? `Bitkileri budadın. ${s.oyun.kesik.n} gövdeli bitki dalı kesildi: dikebilir ya da satabilirsin.` : 'Bitkileri budadın.' };
  },
  ilac(s) { const gerek = s.b.some(b => b.ich > 0) || s.ich > 0; if (s.ilac > 0) return hata('İlaç zaten veriliyor.'); A.ilacVer(s); return { kazanc: bakimOdul(s, 'ilac', 10, 2, gerek), mesaj: 'Beyaz benek ilacı verdin.' }; },
};

// Satış grubu: yavru / genç / erişkin. İsim verilmiş balıklar satılmaz.
function grupMu(b, grup) { return grup === 'yavru' ? A.yavruMu(b) : grup === 'ergin' ? A.erginMi(b) : !A.yavruMu(b) && !A.erginMi(b); }
function satisFiyati(b) {
  const i = b.disi ? 0 : 1, oran = Math.min(1, Math.max(b.m, 1e-5) / A.TUR[b.t].M[i]);
  if (b.ef) return Math.max(100, FIYAT[b.t][1] * 6);     // efsanevi
  return FIYAT[b.t][1] * Math.pow(Math.cbrt(oran), 2) * (b.nr ? 4 : 1);   // boyun karesiyle: yavru neredeyse bedava, erişkin tam; nadir renk 4 katı
}

const ISLEMLER = {
  // İlk açılış: hamile lepistese isim ver (yalnızca bir kez)
  baslat(s, m) {
    if (!s.oyun.adBekliyor) return hata('Bu akvaryum zaten başladı.');
    const ad = temizAd(m.ad); if (!ad) return hata('İsim 1-20 harf olmalı; harf, rakam, boşluk, nokta, kesme ve tire kullanılabilir.');
    const b = s.b.find(x => x.t === 'lepistes' && x.disi); if (!b) return hata('Balık bulunamadı.');
    b.ad = ad; b.isimli = true; s.oyun.adBekliyor = false;
    A.yaz(s, 'iyi', `İlk balığının adı ${ad}. Karnı burnunda, birkaç gün içinde doğuracak.`);
    return { ok: true };
  },
  // Balığa isim ver (ya da değiştir): isimli balık satılmaz, aile ağacında görünür
  isim(s, m) {
    if (s.oyun.adBekliyor) return hata('Önce ilk balığına bir isim ver.');
    if (!Number.isInteger(m.id) || m.id < 0) return hata('Geçersiz balık.');
    const b = s.b.find(x => x.id === m.id); if (!b) return hata('Bu balık artık akvaryumda değil.');
    const ad = temizAd(m.ad); if (!ad) return hata('İsim 1-20 harf olmalı; harf, rakam, boşluk, nokta, kesme ve tire kullanılabilir.');
    const eski = b.ad; b.ad = ad; b.isimli = true; soyKaydet(s, b);
    A.yaz(s, 'iyi', eski === ad ? `${ad} artık senin isimli balığın.` : `${turAdK(b.t)} ${eski} artık ${ad} adıyla anılıyor.`);
    ziyaret(s); return { ok: true };
  },
  ayar(s, m) {
    const { anahtar: k, deger: v } = m;
    if (k === 'aralik') { if (!Number.isInteger(v) || !ARALIKLAR.includes(v)) return hata('Aralık 14, 21, 30 ya da 40 gün olabilir.'); s.oyun.aralik = v; A.yaz(s, 'iyi', `Yeni türler artık ${v} günde bir gelecek.`); return { ok: true }; }
    if (k === 'kimya' || k === 'hastalik') { if (typeof v !== 'boolean') return hata('Geçersiz değer.'); s.ayar[k] = v; return { ok: true }; }
    if (k === 'otoSu') { if (typeof v !== 'boolean') return hata('Geçersiz değer.'); s.otoSu.acik = v; return { ok: true }; }
    if (k === 'otoSuYuzde') { if (!secenek(v, [10, 25, 40])) return hata('Geçersiz yüzde.'); s.otoSu.yuzde = v; return { ok: true }; }
    if (k === 'otoYem') { if (typeof v !== 'boolean') return hata('Geçersiz değer.'); s.oto.acik = v; return { ok: true }; }
    if (k === 'otoCimdik') { if (!secenek(v, [1, 2, 3, 4])) return hata('Geçersiz miktar.'); s.oto.cimdik = v; return { ok: true }; }
    if (k === 'otoTablet') { if (!secenek(v, [0, 1])) return hata('Geçersiz değer.'); s.oto.tablet = v; return { ok: true }; }
    if (k === 'isitici') { if (!secenek(v, [24, 25, 26, 27, 28, 30])) return hata('Isıtıcı 24-30 °C olabilir.'); s.isitici.ayar = v; return { ok: true }; }
    return hata('Bilinmeyen ayar.');
  },
  bakim(s, m) {
    if (typeof m.tur !== 'string' || !Object.hasOwn(BAKIM, m.tur)) return hata('Bilinmeyen bakım.');
    if (s.oyun.adBekliyor) return hata('Önce ilk balığına bir isim ver.');
    const r = BAKIM[m.tur](s, m); if (r.ok === false) return r;
    ziyaret(s); return { ok: true, ...r };
  },
  satinAl(s, m) {
    const k = typeof m.tur === 'string' && Object.hasOwn(KAT, m.tur) ? KAT[m.tur] : null;
    if (!k) return hata('Bilinmeyen tür.');
    if (!Number.isInteger(m.adet) || !k.adet.includes(m.adet)) return hata('Geçersiz adet.');
    if (k.sira > s.oyun.acilan) return hata('Bu tür henüz dükkâna gelmedi.');
    if (k.minV && s.V < k.minV) return hata(`${k.ad} için en az ${k.minV} L tank gerekir.`);
    if (s.oyun.adBekliyor) return hata('Önce ilk balığına bir isim ver.');
    const fiyat = FIYAT[k.id][0] * m.adet;
    if (inciVar(s) < fiyat) return hata(`Yeterli inci yok: ${fiyat} inci gerekir, ${inciVar(s)} incin var.`);
    // yer: alınanlar büyüyünce kaplayacağı yerle sayılır
    const T = A.TUR[k.id], ek = k.id === 'salyangoz' ? .25 * m.adet : m.adet * A.yerB({ t: k.id, disi: true, m: 1 }, true);
    const sonra = A.doluluk(s, true) + ek * 100 / s.V;
    if (sonra > 100) return hata(`Akvaryumda yer yok: büyüyünce %${Math.round(sonra)} dolu olur. Biraz balık sat ya da tankı büyüt.`);
    const uyari = catismalar(s, k.id);
    if (uyari.length && m.onay !== true) return { ok: false, uyari };
    harca(s, fiyat);
    if (k.id === 'salyangoz') s.sal.n += m.adet;
    else for (let i = 0; i < m.adet; i++) {
      const disi = k.id === 'beta' ? false : Math.random() < .5;
      const b = k.genc ? A.yeniBalik(s, k.id, rnd(60, 100), T.M[disi ? 0 : 1] * rnd(.12, .18), disi)
        : A.yeniBalik(s, k.id, T.olgun[disi ? 0 : 1] + rnd(5, 60), T.M[disi ? 0 : 1] * rnd(.7, .95), disi);
      b.st = .4; G.genVer(s, b); s.b.push(b);
    }
    if (k.id !== 'salyangoz' && s.ayar?.hastalik !== false && Math.random() < .12) s.ich += 40;   // yeni gelenle beyaz benek bulaşabilir
    A.yaz(s, 'iyi', `Akvaryumcudan ${m.adet} ${turAdK(k.id)} geldi (-${fiyat} inci).`);
    ziyaret(s);
    return { ok: true, harcama: fiyat };
  },
  sat(s, m) {
    const k = typeof m.tur === 'string' && Object.hasOwn(KAT, m.tur) ? KAT[m.tur] : null;
    if (!k) return hata('Bilinmeyen tür.');
    if (!Number.isInteger(m.adet) || m.adet < 1 || m.adet > 200) return hata('Geçersiz adet.');
    if (s.oyun.adBekliyor) return hata('Önce ilk balığına bir isim ver.');
    let n = 0, para = 0;
    if (k.id === 'salyangoz') { n = Math.min(m.adet, Math.floor(s.sal.n)); s.sal.n -= n; para = n * FIYAT.salyangoz[1]; }
    else {
      if (!['yavru', 'genc', 'ergin'].includes(m.grup)) return hata('Geçersiz grup.');
      // önce sıradan renkler (en irileri önce); nadir ve efsaneviler en sona, onay ister
      const aday = s.b.filter(b => b.t === k.id && !b.isimli && grupMu(b, m.grup)).sort((a, b) => ozel(a) - ozel(b) || b.m - a.m);
      const sec = new Set(aday.slice(0, m.adet));
      const oz = [...sec].filter(ozel);
      if (oz.length && m.onay !== true) {
        const say = {}; for (const b of oz) { const a = b.ef ? b.ad : balikAd(b); say[a] = (say[a] || 0) + 1; }
        return { ok: false, onayGerek: true, liste: Object.entries(say).map(([a, n]) => n > 1 ? `${n} ${a}` : a), n: sec.size, kazanc: +[...sec].reduce((t, b) => t + satisFiyati(b), 0).toFixed(1) };
      }
      n = sec.size; for (const b of sec) para += satisFiyati(b);
      s.b = s.b.filter(b => !sec.has(b));
    }
    if (!n) return hata('Satılacak balık yok (isim verdiklerin satılmaz).');
    kazan(s, para, 'satis'); basarimVer(s, 'ilkSatis'); kapiKontrol(s);
    const grupAd = k.id === 'salyangoz' ? '' : { yavru: ' yavrusu', genc: ' (genç)', ergin: '' }[m.grup];
    A.yaz(s, 'iyi', `Akvaryumcuya ${n} ${turAdK(k.id)}${grupAd} verildi (+${para.toFixed(1)} inci).`);
    ziyaret(s);
    return { ok: true, n, kazanc: +para.toFixed(1) };
  },
  dekor(s, m) {
    const d = typeof m.tur === 'string' && Object.hasOwn(DEK, m.tur) ? DEK[m.tur] : null;
    if (!d) return hata('Bilinmeyen dekor.');
    const o = s.oyun, var1 = o.dekor.filter(x => x.tur === d.id);
    if (var1.length >= d.en) return hata(`En fazla ${d.en} tane ${d.ad.toLocaleLowerCase('tr')} konabilir.`);
    if (inciVar(s) < d.fiyat) return hata(`Yeterli inci yok: ${d.fiyat} inci gerekir.`);
    harca(s, d.fiyat);
    const yer = [...Array(d.en).keys()].find(i => !var1.some(x => x.yer === i));
    o.dekor.push({ tur: d.id, yer });
    s.saklanma = Math.min(.25, o.dekor.reduce((t, x) => t + (DEK[x.tur]?.saklan || 0), 0));
    A.yaz(s, 'iyi', `${d.ad} yerleştirildi (-${d.fiyat} inci).`);
    basarimVer(s, 'ilkDekor'); ziyaret(s);
    return { ok: true, harcama: d.fiyat };
  },
  bitki(s, m) {
    const t = typeof m.tur === 'string' && Object.hasOwn(B.BITKI, m.tur) ? m.tur : null;
    if (!t) return hata('Bilinmeyen bitki.');
    if (s.oyun.adBekliyor) return hata('Önce ilk balığına bir isim ver.');
    const b = B.BITKI[t];
    if (inciVar(s) < b.fiyat) return hata(`Yeterli inci yok: ${b.fiyat} inci gerekir.`);
    const p = B.satinAl(s, t); if (!p) return hata('Bitkilere yer kalmadı. Biraz buda ya da tankı büyüt.');
    harca(s, b.fiyat); B.esitle(s);
    A.yaz(s, 'iyi', `${b.ad} dikildi (-${b.fiyat} inci).`);
    if (Math.random() < .25) { s.sal.n += 2; A.yaz(s, 'uyari', 'Bitkinin yaprağında salyangoz yumurtası varmış!'); }
    basarimVer(s, 'ilkDekor'); albumKaydet(s); ziyaret(s);
    return { ok: true, harcama: b.fiyat };
  },
  kesik(s, m) {
    if (!s.oyun.kesik) return hata('Bekleyen kesik dal yok.');
    if (m.secim === 'dik') {
      const r = B.kesikDik(s); B.esitle(s);
      if (!r.n) return hata('Dikecek yer kalmadı. Dalları satabilirsin.');
      A.yaz(s, 'iyi', `${r.n} gövdeli bitki dalı kuma dikildi.`); ziyaret(s);
      return { ok: true, mesaj: `${r.n} dal dikildi.${r.kalan ? ` ${r.kalan} dal için yer yok.` : ''}` };
    }
    if (m.secim === 'sat') {
      const r = B.kesikSat(s); kazan(s, r.para, 'satis');
      A.yaz(s, 'iyi', `${r.n} gövdeli bitki dalı akvaryumcuya verildi (+${r.para} inci).`); ziyaret(s);
      return { ok: true, kazanc: r.para, mesaj: `${r.n} dal satıldı.` };
    }
    return hata('Geçersiz seçim.');
  },
  ekipman(s, m) {
    const o = s.oyun;
    if (m.tur === 'hava') {
      if (o.ekipman.hava) return hata('Hava motoru zaten var.');
      if (inciVar(s) < 60) return hata('Yeterli inci yok: 60 inci gerekir.');
      harca(s, 60); o.ekipman.hava = true; s.hava = true; A.yaz(s, 'iyi', 'Hava motoru takıldı (-60 inci).'); ziyaret(s); return { ok: true, harcama: 60 };
    }
    if (m.tur === 'tank') {
      const i = TANKLAR.findIndex(t => t.V === s.V), sonraki = TANKLAR[i + 1];
      if (!sonraki) return hata('Akvaryum zaten en büyük boyda.');
      if (inciVar(s) < sonraki.fiyat) return hata(`Yeterli inci yok: ${sonraki.fiyat} inci gerekir, ${inciVar(s)} incin var.`);
      harca(s, sonraki.fiyat);
      const k = sonraki.V / s.V;            // balıklar ve su yeni tanka taşınır; filtre ve bitkiler de büyür
      s.V = sonraki.V; s.AOB *= k; s.NOB *= k; s.bitki *= k; if (s.kap) s.kap *= k;
      A.yaz(s, 'iyi', `Akvaryum ${s.V} litreye büyüdü (-${sonraki.fiyat} inci). Balıklar yeni evlerine taşındı.`);
      bildir(s, 'tank', `${s.V} litrelik akvaryum!`, 'Balıkların artık çok daha geniş bir evi var.');
      basarimKontrol(s); ziyaret(s);
      return { ok: true, harcama: sonraki.fiyat };
    }
    return hata('Bilinmeyen ekipman.');
  },
};

// Satış sekmesi için: tür başına yavru / genç / erişkin sayısı (isimliler satılamaz)
function gruplar(s) {
  const g = {};
  for (const b of s.b) { const x = g[b.t] || (g[b.t] = { yavru: 0, genc: 0, ergin: 0, isimli: 0 }); if (b.isimli) x.isimli++; else { const gr = A.yavruMu(b) ? 'yavru' : A.erginMi(b) ? 'ergin' : 'genc'; x[gr]++; if (ozel(b)) x.ozel = (x.ozel || 0) + 1; } }
  if (s.sal.n >= 1) g.salyangoz = { ergin: Math.floor(s.sal.n) };
  return g;
}

function islem(s, m) {
  if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.islem !== 'string' || !Object.hasOwn(ISLEMLER, m.islem)) return hata('Bilinmeyen işlem.');
  const r = ISLEMLER[m.islem](s, m);
  return r;
}

module.exports = { yokkenOzeti, kapiYeri, ALBUM, gruplar, yeniOyun, hazirla, adimSonrasi, ziyaret, islem, katalogPaketi, catismalar, temizAd, yildizHedef, ARALIKLAR, KATALOG, DEKOR, TANKLAR, FIYAT };
