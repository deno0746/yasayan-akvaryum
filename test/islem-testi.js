// Sunucu işlem testi: node test/islem-testi.js
// Her çalıştırmada boş, geçici bir kayıt klasörü ve boş bir port ile kendi sunucusunu açar, sonunda kapatıp siler.
const WebSocket = require('../app/node_modules/ws');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), { spawn } = require('child_process');
const veri = fs.mkdtempSync(path.join(os.tmpdir(), 'akvaryum-test-'));
let sunucu, gecti = 0, kaldi = 0;
async function bitir(kod) {
  if (sunucu && sunucu.exitCode === null) { const k = new Promise(r => sunucu.once('exit', r)); sunucu.kill(); await Promise.race([k, new Promise(r => setTimeout(r, 3000))]); }
  fs.rmSync(veri, { recursive: true, force: true }); console.log(`\nSonuç: ${gecti}/${gecti + kaldi} geçti`); process.exit(kod ?? (kaldi ? 1 : 0));
}
const bosPort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
(async () => {
const port = await bosPort();
sunucu = spawn(process.execPath, ['sunucu.js'], { cwd: path.join(__dirname, '../app'), env: { ...process.env, PORT: String(port), VERI: veri, HIZ: '1', IZINLI_ADRES: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
let gunluk = ''; sunucu.stdout.on('data', d => { gunluk += d; });
await new Promise((r, h) => { sunucu.stdout.on('data', d => /dinliyor/.test(d) && r()); sunucu.once('exit', k => h(new Error('Sunucu açılamadı: ' + k))); setTimeout(() => h(new Error('Sunucu zaman aşımı')), 10000); });
const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: `http://localhost:${port}` });
let no = 0; const bekleyen = new Map(); let durum, katalog, ek;
ws.on('message', d => { const m = JSON.parse(d); if (m.tip === 'durum') durum = m.durum; if (m.tip === 'katalog') katalog = m; if (m.tip === 'durum') ek = m.ek; if (m.tip === 'cevap' && bekleyen.has(m.no)) { bekleyen.get(m.no)(m); bekleyen.delete(m.no); } });
const yolla = (o) => new Promise(r => { const n = ++no; bekleyen.set(n, r); ws.send(JSON.stringify({ ...o, no: n })); });
const ham = (x) => new Promise(r => { const f = d => { const m = JSON.parse(d); if (m.tip === 'cevap') { ws.off('message', f); r(m); } }; ws.on('message', f); ws.send(x); });
const kontrol = (ad, kosul, m) => (kosul ? gecti++ : kaldi++, console.log(`${kosul ? 'GEÇTİ' : 'KALDI'}  ${ad}${kosul ? '' : '  → ' + JSON.stringify(m)}`));
ws.on('open', async () => {
  await new Promise(r => setTimeout(r, 300));
  kontrol('katalog geldi (13 tür + salyangoz, 4 dekor, 4 bitki, albüm)', katalog?.turler?.length === 14 && katalog.dekor.length === 4 && katalog.bitkiler.length === 4 && katalog.album.length === 55, { d: katalog?.dekor?.length, b: katalog?.bitkiler?.length, a: katalog?.album?.length });
  kontrol('başlangıçta 8 bitki, kütleleri motorla aynı', durum.oyun.bitkiler.length === 8 && Math.abs(durum.oyun.bitkiler.reduce((t, p) => t + p.m, 0) - durum.bitki) < .01, durum.oyun.bitkiler);
  kontrol('yeni oyun: 1 dişi hamile lepistes', durum.b.length === 1 && durum.b[0].disi && durum.b[0].ham > 0 && durum.oyun.adBekliyor, durum.b);
  let m;
  m = await yolla({ islem: 'satinAl', tur: 'lepistes', adet: 1 }); kontrol('isim verilmeden satın alma reddedilir', !m.ok, m);
  m = await yolla({ islem: 'baslat', ad: '<img src=x onerror=alert(1)>' }); kontrol('HTML içeren isim reddedilir', !m.ok, m);
  m = await yolla({ islem: 'baslat', ad: 'a'.repeat(21) }); kontrol('21 harfli isim reddedilir', !m.ok, m);
  m = await yolla({ islem: 'baslat', ad: 42 }); kontrol('sayı isim reddedilir', !m.ok, m);
  m = await yolla({ islem: 'baslat', ad: '  Şirin  Gül ' }); kontrol('geçerli isim kabul', m.ok, m);
  m = await yolla({ islem: 'baslat', ad: 'İkinci' }); kontrol('ikinci kez isim verilemez', !m.ok, m);
  m = await yolla({ islem: 'ayar', anahtar: 'aralik', deger: 7 }); kontrol('aralık 7 reddedilir', !m.ok, m);
  m = await yolla({ islem: 'ayar', anahtar: 'aralik', deger: 13.9 }); kontrol('aralık 13.9 reddedilir', !m.ok, m);
  m = await yolla({ islem: 'ayar', anahtar: 'aralik', deger: '30' }); kontrol('aralık "30" (metin) reddedilir', !m.ok, m);
  m = await yolla({ islem: 'ayar', anahtar: 'aralik', deger: 21 }); kontrol('aralık 21 kabul', m.ok, m);
  m = await yolla({ islem: 'ayar', anahtar: '__proto__', deger: true }); kontrol('bilinmeyen ayar reddedilir', !m.ok, m);
  m = await yolla({ islem: 'satinAl', tur: 'neon', adet: 6 }); kontrol('açılmamış tür (neon) reddedilir', !m.ok, m);
  m = await yolla({ islem: 'satinAl', tur: 'lepistes', adet: 50 }); kontrol('izin dışı adet reddedilir', !m.ok, m);
  m = await yolla({ islem: 'satinAl', tur: 'lepistes', adet: -1 }); kontrol('negatif adet reddedilir', !m.ok, m);
  m = await yolla({ islem: 'satinAl', tur: 'constructor', adet: 1 }); kontrol('constructor türü reddedilir', !m.ok, m);
  m = await yolla({ islem: 'satinAl', tur: 'lepistes', adet: 2 }); kontrol('lepistes x2 satın alındı', m.ok, m);
  m = await yolla({ islem: 'inciVer', miktar: 9999 }); kontrol('bilinmeyen işlem reddedilir', !m.ok && /Bilinmeyen/.test(m.hata), m);
  m = await ham('{bozuk json'); kontrol('bozuk JSON reddedilir', !m.ok, m);
  m = await yolla({ islem: 'satinAl', tur: 'lepistes', adet: 3 }); m = await yolla({ islem: 'satinAl', tur: 'lepistes', adet: 3 });
  kontrol('inci yetmeyince satın alma reddedilir', !m.ok && /inci/.test(m.hata), m);
  m = await yolla({ islem: 'ekipman', tur: 'tank' }); kontrol('inci yokken tank büyütülemez', !m.ok && /inci/.test(m.hata), m);
  m = await yolla({ islem: 'dekor', tur: 'kale' }); kontrol('inci yokken kale alınamaz', !m.ok, m);
  m = await yolla({ islem: 'dekor', tur: '__proto__' }); kontrol('bilinmeyen dekor reddedilir', !m.ok, m);
  m = await yolla({ islem: 'bitki', tur: 'toString' }); kontrol('bilinmeyen bitki reddedilir', !m.ok, m);
  m = await yolla({ islem: 'kesik', secim: 'dik' }); kontrol('kesik dal yokken dikilemez', !m.ok, m);
  m = await yolla({ islem: 'bakim', tur: 'su', yuzde: 99 }); kontrol('izin dışı su yüzdesi reddedilir', !m.ok, m);
  m = await yolla({ islem: 'bakim', tur: 'yem', adet: 1 }); kontrol('günün ilk yemi +2 inci', m.ok && m.kazanc === 2, m);
  m = await yolla({ islem: 'bakim', tur: 'yem', adet: 1 }); kontrol('ikinci yem inci vermez', m.ok && m.kazanc === 0, m);
  m = await yolla({ islem: 'sat', tur: 'lepistes', grup: 'ergin', adet: 1e9 }); kontrol('dev satış adedi reddedilir', !m.ok, m);
  m = await yolla({ islem: 'sat', tur: 'lepistes', grup: 'ergin', adet: 1 }); kontrol('erişkin lepistes satıldı, inci kazanıldı', m.ok && m.kazanc > 0, m);
  await new Promise(r => setTimeout(r, 1200));
  kontrol('durum güncellendi: isimli balık satılmadı, aralık 21', durum.b.some(b => b.ad === 'Şirin Gül') && durum.oyun.aralik === 21, { ar: durum.oyun.aralik });
  // hız sınırı: bu dakikada ~20 işlem yapıldı, 15 daha gönder
  let red = 0; for (let i = 0; i < 15; i++) { m = await yolla({ islem: 'ayar', anahtar: 'kimya', deger: true }); if (/Çok hızlı/.test(m.hata || '')) red++; }
  kontrol(`dakikada 30 sınırı (${red} istek reddedildi)`, red > 0, red);
  ws.close();
  // İsim verme: hız sınırı bağlantı başına olduğu için yeni bir bağlantıyla
  const ws2 = new WebSocket(`ws://127.0.0.1:${port}/ws`, { origin: `http://localhost:${port}` });
  await new Promise(r => ws2.once('open', r));
  const yolla2 = (o) => new Promise(r => { const n = ++no; const f = d => { const x = JSON.parse(d); if (x.tip === 'cevap' && x.no === n) { ws2.off('message', f); r(x); } }; ws2.on('message', f); ws2.send(JSON.stringify({ ...o, no: n })); });
  const hedef = durum.b.find(b => !b.isimli) || durum.b[0];
  m = await yolla2({ islem: 'isim', id: hedef.id, ad: '<b>x</b>' }); kontrol('balığa HTML isim verilemez', !m.ok, m);
  m = await yolla2({ islem: 'isim', id: 'abc', ad: 'Pamuk' }); kontrol('geçersiz balık numarası reddedilir', !m.ok, m);
  m = await yolla2({ islem: 'isim', id: 987654, ad: 'Pamuk' }); kontrol('olmayan balığa isim verilemez', !m.ok, m);
  m = await yolla2({ islem: 'isim', id: hedef.id, ad: 'Pamuk' }); kontrol('balığa isim verildi', m.ok, m);
  // Günlük sahteciliği: işlemin okumadığı alanlara satır sonu koyup sahte günlük satırı üretilemez
  m = await yolla2({ islem: 'isim', id: hedef.id, ad: 'Pamuk', anahtar: 'x\nİşlem: kurban@example.com ekipman tank\r\nİşlem: kurban@example.com sat', deger: '1\n', tur: 'a\u2028b', adet: '\n' });
  await new Promise(r => setTimeout(r, 300));
  const satirlar = gunluk.split(/\r\n|\r|\n|\u2028/).filter(x => x.startsWith('İşlem:'));
  kontrol('günlüğe sahte satır yazılamaz (her işlem tek satır)', m.ok && !satirlar.some(x => x.startsWith("İşlem: kurban")) && satirlar.filter(x => / isim/.test(x)).length === 2, satirlar.slice(-3));
  ws2.close(); bitir();
});
ws.on('error', e => { console.error('Bağlantı hatası', e.message); bitir(1); });
})().catch(e => { console.error(e.message); bitir(1); });
