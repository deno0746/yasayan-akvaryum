'use strict';
// Durumu /data altında saklar: geçici dosyaya yaz, diske indir, adını değiştir.
const fs = require('fs');
const path = require('path');

const YEDEK_SAYISI = 14;

function bugun() { return new Date().toLocaleDateString('sv'); } // YYYY-MM-DD, TZ'ye göre

function Depo(klasor) {
  const dosya = path.join(klasor, 'akvaryum.json');
  const yedekKlasor = path.join(klasor, 'yedek');
  fs.mkdirSync(yedekKlasor, { recursive: true });

  function oku() {
    for (const f of [dosya, dosya + '.yeni']) {
      try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('Kayıt okunamadı:', f, e.message); }
    }
    // Ana dosya bozuksa en yeni yedeğe dön
    for (const y of yedekler().reverse()) {
      try { console.error('Yedekten açılıyor:', y); return JSON.parse(fs.readFileSync(path.join(yedekKlasor, y), 'utf8')); } catch {}
    }
    return null;
  }

  function yaz(veri) {
    const gecici = dosya + '.yeni';
    const fd = fs.openSync(gecici, 'w', 0o600);
    try { fs.writeSync(fd, JSON.stringify(veri)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(gecici, dosya);
    try { const d = fs.openSync(klasor, 'r'); fs.fsyncSync(d); fs.closeSync(d); } catch {}
  }

  function yedekler() { return fs.readdirSync(yedekKlasor).filter(f => /^akvaryum-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort(); }

  // Günde bir yedek dosyası: bugününki her kayıtta tazelenir, önceki günler sabit kalır; en yeni 14 gün tutulur.
  function gunlukYedek() {
    if (!fs.existsSync(dosya)) return;
    const ad = `akvaryum-${bugun()}.json`;
    fs.copyFileSync(dosya, path.join(yedekKlasor, ad + '.yeni'));
    fs.renameSync(path.join(yedekKlasor, ad + '.yeni'), path.join(yedekKlasor, ad));
    const hepsi = yedekler();
    for (const f of hepsi.slice(0, Math.max(0, hepsi.length - YEDEK_SAYISI))) fs.unlinkSync(path.join(yedekKlasor, f));
  }

  return { oku, yaz, gunlukYedek };
}

module.exports = { Depo };
