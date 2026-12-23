// İnci ekonomisi: 1 yıllık hızlandırılmış oyun. Kullanım: node test/ekonomi.js [bakimli|bakimsiz] [tekrar]
const A = require('../app/motor/denge.js');
const O = require('../app/oyun.js');
const senaryo = process.argv[2] || 'bakimli', tekrar = +(process.argv[3] || 1), GUNLER = +(process.argv[4] || 365);
// nadir ve efsanevileri satmaz (onay istenirse daha az satar): koleksiyoncu oyuncu
const sat = (s, tur, grup, adet) => { let c; do { c = O.islem(s, { islem: 'sat', tur, grup, adet }); } while (c.onayGerek && --adet > 0); return c; };
const ozetler = [];

for (let r = 0; r < tekrar; r++) {
  const s = O.yeniOyun(14); O.islem(s, { islem: 'baslat', ad: 'Test' });
  const alinan = new Set(), olaylar = [];
  if (senaryo === 'bakimli') O.islem(s, { islem: 'ayar', anahtar: 'otoSu', deger: false });   // suyu kendisi değiştirir
  console.log(`\n=== ${senaryo}, deneme ${r + 1} ===`);
  console.log('gün | inci | kazanılan | harcanan | yıldız | tank | doluluk (büyüyünce) | tür | canlı | başarım | nadir doğan | efsane | albüm | bitki');
  const nadirId = new Set(); let efsane = 0, kapidaGun = 0;
  for (let g = 1; g <= GUNLER; g++) {
    for (let i = 0; i < 288; i++) {
      A.adim(s); O.adimSonrasi(s);
      for (const b of s.b) if (b.nr && !nadirId.has(b.id)) nadirId.add(b.id);
      for (const n of s.oyun.bildirim) if (n.tip === 'efsane' && !n._s) { n._s = 1; efsane++; }
      if (i === 0 && s.oyun.kapida) kapidaGun++;
      if (senaryo === 'bakimli' && i === 120) {          // her gün öğlen uğrar
        O.ziyaret(s);
        O.islem(s, { islem: 'bakim', tur: 'yem', adet: 1 });
        if (g % 7 === 0) O.islem(s, { islem: 'bakim', tur: 'su', yuzde: 25 });
        if (s.yosun > 10) O.islem(s, { islem: 'bakim', tur: 'cam' });
        if (s.tikan > .6) O.islem(s, { islem: 'bakim', tur: 'filtre' });
        if (s.bitki > 240) O.islem(s, { islem: 'bakim', tur: 'budama' });
        if (s.oyun.kesik && !O.islem(s, { islem: 'kesik', secim: 'dik' }).ok) O.islem(s, { islem: 'kesik', secim: 'sat' });
        if (s.b.some(b => b.ich > 3) && s.ilac <= 0) { O.islem(s, { islem: 'bakim', tur: 'ilac' }); O.islem(s, { islem: 'ayar', anahtar: 'isitici', deger: 30 }); }
        if (s.ilac <= 0 && s.isitici.ayar === 30 && !s.b.some(b => b.ich > 0)) O.islem(s, { islem: 'ayar', anahtar: 'isitici', deger: 25 });
        const tv = A.tavsiye(s).map(x => x[1]).join(' ');
        if (/çoğu aç/.test(tv)) s.oto.cimdik = Math.min(4, s.oto.cimdik + 1); else if (/Dipte yenmemiş/.test(tv)) s.oto.cimdik = Math.max(1, s.oto.cimdik - 1);
        s.oto.tablet = s.b.some(b => b.t === 'copcu' || b.t === 'corydoras') ? 1 : 0;
        // kalabalıksa sat: önce erişkin, sonra yavru (her türden en az 6 erişkin kalsın)
        for (let k = 0; k < 6 && A.doluluk(s, true) > 60; k++) {
          const say = {}; for (const b of s.b) if (A.erginMi(b)) say[b.t] = (say[b.t] || 0) + 1;
          const en = Object.entries(say).sort((a, b) => b[1] - a[1])[0];
          if (en && en[1] > 6) sat(s, en[0], 'ergin', 5); else { const y = s.b.find(b => A.yavruMu(b)); if (y) sat(s, y.t, 'yavru', 10); else break; }
        }
        if (s.sal.n > 30) sat(s, 'salyangoz', null, 10);
        // yeni türler (çatışmasız olanlar)
        for (const k of O.KATALOG) {
          if (k.sira > s.oyun.acilan || alinan.has(k.id)) continue;
          const c = O.islem(s, { islem: 'satinAl', tur: k.id, adet: k.adet[Math.min(1, k.adet.length - 1)] });
          if (c.ok || c.uyari || /200 L/.test(c.hata || '')) alinan.add(k.id);
          if (c.ok) olaylar.push(`gün ${g}: ${k.id} alındı`);
        }
        // dekor ve hava motoru, sonra tank için biriktir
        for (const t of ['govdeli', 'val', 'kilic', 'kripto']) if (!alinan.has('b-' + t) && O.islem(s, { islem: 'bitki', tur: t }).ok) { alinan.add('b-' + t); olaylar.push(`gün ${g}: bitki ${t}`); }
        for (const d of O.DEKOR) { const c = O.islem(s, { islem: 'dekor', tur: d.id }); if (c.ok) olaylar.push(`gün ${g}: ${d.id}`); }
        if (O.islem(s, { islem: 'ekipman', tur: 'hava' }).ok) olaylar.push(`gün ${g}: hava motoru`);
        if (O.islem(s, { islem: 'ekipman', tur: 'tank' }).ok) olaylar.push(`gün ${g}: TANK ${s.V} L`);
      }
    }
    if (g % 30 === 0 || g === 7 || g === GUNLER) {
      const o = s.oyun, tur = new Set(s.b.map(b => b.t)).size + (s.sal.n >= 1 ? 1 : 0);
      console.log(`${String(A.gunNo(s)).padStart(3)} | ${String(Math.floor(o.inci)).padStart(4)} | ${String(Math.round(o.kazanc.toplam)).padStart(5)} | ${String(Math.round(o.harcama)).padStart(5)} | ${o.yildiz.toFixed(1)} | ${String(s.V).padStart(3)} L | %${String(Math.round(A.doluluk(s))).padStart(3)} (%${Math.round(A.doluluk(s, true))}) | ${String(tur).padStart(2)} | ${String(s.b.length + Math.round(s.sal.n)).padStart(3)} | ${String(Object.keys(o.basarim).length).padStart(2)} | ${String(nadirId.size).padStart(3)} | ${efsane} | ${Object.keys(o.album).length}/${O.ALBUM.length} | ${o.bitkiler.length}`);
    }
  }
  const k = s.oyun.kazanc;
  console.log(`kaynak: bakım ${Math.round(k.bakim)}, doğum ${Math.round(k.dogum)}, başarım ${Math.round(k.basarim)}, satış ${Math.round(k.satis)} · başarımlar: ${Object.keys(s.oyun.basarim).join(', ')}`);
  const nr = {}; for (const k in s.oyun.album) if (!/:\d+$/.test(k) && !k.startsWith('bitki:')) nr[k] = s.oyun.album[k];
  console.log('bulunan nadir/efsanevi (gün): ' + Object.entries(nr).map(([k, g]) => `${k} ${g}`).join(', ') + ` · kapıda bekleme: ${kapidaGun} gün`);
  ozetler.push({ nadir: nadirId.size, efsane, album: Object.keys(s.oyun.album).length });
  if (process.env.ALIMLAR) console.log('alımlar: ' + olaylar.join(' · '));
  if (process.env.KAYDET) { const fs = require('fs'); fs.mkdirSync(process.env.KAYDET, { recursive: true }); fs.writeFileSync(process.env.KAYDET + '/akvaryum.json', JSON.stringify({ surum: 1, kayitZamani: Date.now(), birikim: 0, durum: s })); }
}
// KAYDET=<klasör> verilirse son oyunun kaydı yazılır (ekran görüntüsü için)
if (tekrar > 1) console.log('\nÖZET: ' + ozetler.map((o, i) => `deneme ${i + 1}: nadir doğan ${o.nadir}, efsane ${o.efsane}, albüm ${o.album}/${O.ALBUM.length}`).join(' | '));
