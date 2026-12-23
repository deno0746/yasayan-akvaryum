// 1 yıllık hızlandırılmış test: tek hamile lepistesle başlayan oyun.
// Kullanım: node test/yil.js [bakimsiz|bakimli] [aralik] [tekrar]
const A = require('../app/motor/denge.js');
const O = require('../app/oyun.js');
const senaryo = process.argv[2] || 'bakimsiz', aralik = +(process.argv[3] || 14), tekrar = +(process.argv[4] || 1);
const GUN = 288, KIS = { lepistes: 'lep', karides: 'kar', salyangoz: 'sal', neon: 'neo', copcu: 'çöp', melek: 'mel', corydoras: 'cor', platy: 'pla', molly: 'mol', kardinal: 'kdn', rasbora: 'ras', beta: 'bet', gurami: 'gur', diskus: 'dis' };

function say(s) { const c = {}; for (const b of s.b) c[b.t] = (c[b.t] || 0) + 1; c.salyangoz = Math.round(s.sal.n); return c; }
function satir(s, maks) {
  const c = say(s), top = s.b.length + Math.round(s.sal.n);
  const tur = Object.keys(KIS).filter(k => c[k]).map(k => `${KIS[k]} ${c[k]}`).join(' ');
  return `gün ${String(A.gunNo(s)).padStart(3)} | top ${String(top).padStart(3)} (maks ${String(maks).padStart(3)}) | NH3 ${A.ppm.NH3(s).toFixed(2)} NO2 ${A.ppm.NO2(s).toFixed(2)} NO3 ${A.ppm.NO3(s).toFixed(0).padStart(3)} pH ${A.pH(s).toFixed(1)} su ${String(A.suPuan(s)).padStart(3)} | ${tur}`;
}

for (let r = 0; r < tekrar; r++) {
  const s = O.yeniOyun(aralik);
  O.islem(s, { islem: 'baslat', ad: 'Test' });
  const alinan = new Set(); let maks = 0, maksAn = "", ilkDogum = null, ilkAyOlu = false;
  console.log(`\n=== ${senaryo}, aralık ${aralik} gün, deneme ${r + 1} ===`);
  for (let g = 1; g <= 365; g++) {
    for (let i = 0; i < GUN; i++) {
      A.adim(s); O.adimSonrasi(s);
      const top = s.b.length + Math.round(s.sal.n); if (top > maks) { maks = top; maksAn = `gün ${A.gunNo(s)}: ` + Object.entries(say(s)).map(([k, v]) => `${KIS[k]} ${v}`).join(" "); }
    }
    if (ilkDogum == null && s.oyun.ilkDogum) ilkDogum = A.gunNo(s);
    if (g <= 30 && s.b.length === 0) ilkAyOlu = true;
    if (senaryo === 'bakimli') {
      if (g % 7 === 0) { A.suDegistir(s, 25); A.camSil(s); }
      if (g % 30 === 0) { A.filtreTemizle(s); A.bitkiBuda(s); }
      // beyaz benek görünce tedavi: ısıtıcı 30°C + ilaç, bitince 25°C
      if (s.b.some(b => b.ich > 3) && s.ilac <= 0) { A.ilacVer(s); s.isitici.ayar = 30; }
      if (s.ilac <= 0 && !s.b.some(b => b.ich > 0)) s.isitici.ayar = 25;
      // yemliği tavsiyeye göre ayarla
      const tv = A.tavsiye(s).map(x => x[1]).join(' ');
      if (/çoğu aç/.test(tv)) s.oto.cimdik = Math.min(5, s.oto.cimdik + 1);
      else if (/Dipte yenmemiş/.test(tv)) s.oto.cimdik = Math.max(1, s.oto.cimdik - 1);
      s.oto.tablet = s.b.some(b => b.t === 'copcu' || b.t === 'corydoras') ? 1 : 0;
      // açılan her türden bir kez, çatışma yoksa birkaç tane al
      for (const k of O.KATALOG) {
        if (k.sira > s.oyun.acilan || alinan.has(k.id)) continue;
        const c = O.islem(s, { islem: 'satinAl', tur: k.id, adet: k.adet[Math.min(1, k.adet.length - 1)] });
        if (c.ok || c.uyari) alinan.add(k.id);
      }
    }
    if (g === 7 || g === 30 || g % 30 === 0 || g === 365) console.log(satir(s, maks));
  }
  console.log(`yemlik: ${s.oto.kez}x${s.oto.cimdik} tablet ${s.oto.tablet} · ilk doğum: gün ${ilkDogum}, en kalabalık: ${maks}, ilk ayda tükendi: ${ilkAyOlu ? 'EVET' : 'hayır'}, açılan tür sırası: ${s.oyun.acilan}\n  tepe → ${maksAn}`);
}
