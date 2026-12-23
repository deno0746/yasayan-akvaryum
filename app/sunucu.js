'use strict';
process.env.TZ = process.env.TZ || 'Europe/Istanbul';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const A = require('./motor/denge.js');
const O = require('./oyun.js');
const G = require('./genetik.js');
const B = require('./bitki.js');
const { Depo } = require('./depo.js');

const SURUM = require('./package.json').version;
const PORT = +process.env.PORT || 8080;
const VERI = process.env.VERI || '/data';
const HIZ = Math.min(100000, Math.max(1, +process.env.HIZ || 1)); // gizli deneme hızı
const ADIM_MS = 5 * 60000;
const MAKS_GERI = 60 * 864e5;       // en fazla 60 gün geriye yetişilir
const PARCA = 500;                   // bir seferde en fazla bu kadar adım (sunucu kilitlenmesin)
const ISLEM_SINIR = 30;              // bağlantı başına dakikada en fazla işlem
const MAKS_BAGLANTI = 20;

// WebSocket'e bağlanabilecek sayfa adresleri (virgülle birden fazla). Boşsa sadece localhost.
const IZINLI = new Set(String(process.env.IZINLI_ADRES || '').split(',').map(a => a.trim()).filter(Boolean).map(a => {
  try { return new URL(a).origin; } catch { console.error('IZINLI_ADRES içinde geçersiz adres atlandı:', a); return null; }
}).filter(Boolean));
function izinliMi(origin) {
  try {
    const u = new URL(origin);
    if (IZINLI.size) return IZINLI.has(u.origin);
    return (u.protocol === 'http:' || u.protocol === 'https:') && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  } catch { return false; }
}

const depo = Depo(VERI);

// ---- durumu yükle ----
let s, birikim = 0, son = Date.now(), degisti = false, sonKayit = 0;
const kayit = depo.oku();
if (kayit && kayit.durum && kayit.durum.oyun) {
  s = O.hazirla(kayit.durum);
  birikim = (kayit.birikim || 0) + Math.max(0, son - (kayit.kayitZamani || son)) * HIZ;
  if (birikim > MAKS_GERI) {
    const atla = birikim - MAKS_GERI;
    s.t += atla; birikim = MAKS_GERI;
    console.log(`Kapalı kalma 60 günü aşıyor: ${(atla / 864e5).toFixed(1)} gün atlandı.`);
  }
  console.log(`Kayıt açıldı: gün ${A.gunNo(s)}, ${s.b.length} canlı. Yetişilecek: ${(birikim / 864e5).toFixed(2)} gün.`);
} else {
  if (kayit && kayit.durum) console.log('Eski deneme kaydı bulundu; yeni oyun başlatılıyor (eski kayıt yedeklerde duruyor).');
  s = O.yeniOyun();
  degisti = true;
  console.log('Yeni oyun: tek bir hamile dişi lepistes.');
}

// ---- simülasyon döngüsü ----
function zamanIlerlet() { const n = Date.now(); birikim += (n - son) * HIZ; son = n; }

function kaydet() {
  zamanIlerlet();
  depo.yaz({ surum: 1, kayitZamani: son, birikim, durum: s });
  depo.gunlukYedek();
  sonKayit = Date.now(); degisti = false;
}

let yetisiyor = birikim >= ADIM_MS, yetisBas = Date.now();
function dongu() {
  zamanIlerlet();
  let n = 0;
  while (birikim >= ADIM_MS && n < PARCA) { A.adim(s); O.adimSonrasi(s); birikim -= ADIM_MS; n++; }
  if (n) { degisti = true; yayinIste(); }
  const geride = birikim >= ADIM_MS;
  if (yetisiyor && !geride) {
    yetisiyor = false;
    console.log(`Yetişildi (${((Date.now() - yetisBas) / 1000).toFixed(1)} sn): gün ${A.gunNo(s)}, ${s.b.length} canlı.`);
    try { kaydet(); } catch (e) { console.error('Kayıt hatası:', e.message); }
  }
  if (degisti && Date.now() - sonKayit > 60000) { try { kaydet(); } catch (e) { console.error('Kayıt hatası:', e.message); } }
  setTimeout(dongu, geride ? 0 : 1000);
}

// ---- WebSocket yayını (saniyede en fazla bir) ----
let yayinBekliyor = false, sonYayin = 0;
function paket() { return JSON.stringify({ tip: 'durum', durum: s, ek: { saat: A.saat(s), gun: A.gunNo(s), su: A.suPuan(s), canli: s.b.length + Math.round(s.sal.n), hacim: s.V, doluluk: Math.round(A.doluluk(s)), dolulukB: Math.round(A.doluluk(s, true)), inci: Math.floor(s.oyun.inci + 1e-9), yildiz: Math.round(s.oyun.yildiz * 2) / 2,
  tavsiye: A.tavsiye(s).slice(0, 4), gruplar: O.gruplar(s), seri: s.oyun.seri, album: { n: Object.keys(s.oyun.album).length, toplam: O.ALBUM.length }, bitki: { n: s.oyun.bitkiler.length, sinir: B.sinir(s) }, kapida: s.oyun.kapida ? { ad: G.EF[s.oyun.kapida.id].ad, yer: Math.ceil(O.kapiYeri(s)) } : null, deger: { NH3: +A.ppm.NH3(s).toFixed(2), NO2: +A.ppm.NO2(s).toFixed(2), NO3: +A.ppm.NO3(s).toFixed(0), pH: +A.pH(s).toFixed(1), T: +s.T.toFixed(1) } } }); }
function yayinIste() {
  if (yayinBekliyor) return;
  yayinBekliyor = true;
  setTimeout(() => {
    yayinBekliyor = false; sonYayin = Date.now();
    const p = paket();
    for (const c of wss.clients) if (c.readyState === 1 && c.bufferedAmount < 1 << 20) c.send(p); // okumayan istemciye yığma
  }, Math.max(0, 1000 - (Date.now() - sonYayin)));
}

// ---- HTTP ----
const TURLER = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const DOSYALAR = new Map(); // sadece açılışta okunan dosyalar sunulur: yol oyunu imkânsız
(function yukle(kok, on) {
  for (const f of fs.readdirSync(kok, { withFileTypes: true })) {
    const tam = path.join(kok, f.name);
    if (f.isDirectory()) yukle(tam, on + f.name + '/');
    else if (TURLER[path.extname(f.name)]) DOSYALAR.set(on + f.name, { veri: fs.readFileSync(tam), tur: TURLER[path.extname(f.name)] });
  }
})(path.join(__dirname, 'public'), '/');

const BASLIK = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function gonder(res, kod, tur, govde, ek = {}) {
  res.writeHead(kod, { ...BASLIK, 'Content-Type': tur, 'Content-Length': Buffer.byteLength(govde), ...ek });
  res.end(govde);
}

const sunucu = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return gonder(res, 405, 'text/plain; charset=utf-8', 'İzin yok', { Allow: 'GET, HEAD' });
  const yol = (req.url || '/').split('?')[0];
  if (yol === '/saglik') return gonder(res, 200, 'application/json', JSON.stringify({ ok: true, surum: SURUM }), { 'Cache-Control': 'no-store' });
  if (yol === '/api/durum') return gonder(res, 200, 'application/json', paket(), { 'Cache-Control': 'no-store' });
  const d = DOSYALAR.get(yol === '/' ? '/index.html' : yol);
  if (!d) return gonder(res, 404, 'text/plain; charset=utf-8', 'Bulunamadı');
  gonder(res, 200, d.tur, d.veri, { 'Cache-Control': 'no-cache' });
});
sunucu.headersTimeout = 10000;
sunucu.requestTimeout = 15000;

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
sunucu.on('upgrade', (req, socket, head) => {
  const yol = (req.url || '').split('?')[0];
  if (yol !== '/ws' || !izinliMi(req.headers.origin)) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); return socket.destroy(); }
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
});
// Günlüğe yazılan istemci değerleri: her işlem tek satır kalsın (satır sonu, kontrol karakteri, boşluk yok), kısa olsun.
const gunlukDeger = (v) => String(v).replace(/[^\p{L}\p{N}._+-]/gu, '').slice(0, 24);
const KATALOG = JSON.stringify({ tip: 'katalog', ...O.katalogPaketi(), aralikSecenek: O.ARALIKLAR });
wss.on('connection', (ws, req) => {
  if (wss.clients.size > MAKS_BAGLANTI) return ws.close(1013, 'Çok fazla bağlantı');
  // Bu başlık sadece günlük içindir; yetki kararı vermez (giriş Cloudflare Access'te).
  const kim = String(req.headers['cf-access-authenticated-user-email'] || 'bilinmiyor').replace(/[^\w.@+-]/g, '').slice(0, 100);
  console.log(`Bağlandı: ${kim}`);
  ws.canli = true;
  ws.islemler = [];
  ws.on('pong', () => { ws.canli = true; });
  ws.on('message', (veri, ikili) => {
    const cevap = (o) => { if (ws.readyState === 1) ws.send(JSON.stringify({ tip: 'cevap', ...o })); };
    const t = Date.now();
    ws.islemler = ws.islemler.filter(x => t - x < 60000);
    const asti = ws.islemler.length >= ISLEM_SINIR;
    if (!asti) ws.islemler.push(t);
    let m;
    try { if (ikili) throw 0; m = JSON.parse(veri.toString('utf8')); } catch { return cevap({ ok: false, hata: 'Geçersiz mesaj.' }); }
    const no = m && Number.isInteger(m.no) && m.no >= 0 && m.no < 1e9 ? m.no : undefined;
    if (asti) return cevap({ no, ok: false, hata: 'Çok hızlı: bir dakika bekle.' });
    let r;
    try { r = O.islem(s, m); } catch (e) { console.error('İşlem hatası:', e.message); r = { ok: false, hata: 'Sunucu hatası.' }; }
    if (r.ok) {
      degisti = true; sonKayit = 0; yayinIste();   // bir sonraki turda kaydet
      console.log(`İşlem: ${kim} ${gunlukDeger(m.islem)}${m.tur ? ' ' + gunlukDeger(m.tur) : ''}${m.grup ? ' ' + gunlukDeger(m.grup) : ''}${m.adet ? ' x' + gunlukDeger(m.adet) : ''}${m.anahtar ? ' ' + gunlukDeger(m.anahtar) + '=' + gunlukDeger(m.deger) : ''}`);
    }
    cevap({ no, islem: typeof m?.islem === 'string' ? m.islem.slice(0, 20) : undefined, ...r });
  });
  const yokken = O.yokkenOzeti(s);
  O.ziyaret(s); degisti = true;
  ws.send(KATALOG);
  if (yokken) ws.send(JSON.stringify({ tip: 'yokken', ...yokken }));
  ws.send(paket());
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.canli) { ws.terminate(); continue; } ws.canli = false; ws.ping(); } }, 30000).unref();

// ---- kapanış ----
function kapat() {
  try { kaydet(); console.log(`Kaydedildi: gün ${A.gunNo(s)}. Kapanıyor.`); } catch (e) { console.error('Son kayıt başarısız:', e.message); }
  process.exit(0);
}
process.on('SIGTERM', kapat);
process.on('SIGINT', kapat);

sunucu.listen(PORT, () => {
  console.log(`Akvaryum ${SURUM} dinliyor: ${PORT}${HIZ !== 1 ? ` (HIZ=${HIZ})` : ''}. İzinli adres: ${IZINLI.size ? [...IZINLI].join(', ') : 'sadece localhost'}`);
  dongu();
});
