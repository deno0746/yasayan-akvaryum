'use strict';
// Sayfa: çizim motorunu başlatır, sunucuya bağlanır, bilgi kartını ve ortam sesini yönetir.
(async function () {
  const q = new URLSearchParams(location.search);
  const AZ = q.has('az') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const temel = { resizeTo: window, background: 0x06161c, antialias: false, autoDensity: true };
  const TV = /SmartTV|SMART-TV|NETTV|Philips|Web0S|WebOS|Tizen|HbbTV|BRAVIA|AFT/i.test(navigator.userAgent);
  const cozunurluk = () => Math.min(window.devicePixelRatio || 1, TV ? 1 : 1.5);

  // WebGL varsa onu, yoksa canvas'ı kullan
  let app = null, GL = false;
  if (!q.has('canvas')) {
    try { const a = new PIXI.Application(); await a.init({ ...temel, resolution: cozunurluk(), preference: 'webgl' }); if (a.renderer.name === 'webgl') { app = a; GL = true; } else a.destroy(true); } catch (e) { /* canvas'a düş */ }
  }
  if (!app) { app = new PIXI.Application(); await app.init({ ...temel, resolution: 1, preference: 'canvas' }); }
  document.body.prepend(app.canvas);
  app.canvas.setAttribute('aria-label', 'Akvaryum'); app.canvas.setAttribute('role', 'img');

  const sahne = AKV.Sahne(app, { GL, AZ, vitrin: q.has('vitrin') && (q.get('vitrin') || '1'), hata: q.has('hata'), saat: q.get('saat'), kalite: GL ? (TV ? 1 : 2) : 0 });

  // ---- kalite: saniyelik kare sayısı düşerse adım adım hafiflet ----
  if (GL) {
    let kareler = 0, bas = performance.now(), dusuk = 0;
    app.ticker.add(() => {
      kareler++; const n = performance.now();
      if (n - bas < 3000) return;
      const fps = kareler * 1000 / (n - bas); kareler = 0; bas = n;
      if (document.hidden) return;
      dusuk = fps < 40 ? dusuk + 1 : 0;
      if (dusuk >= 2 && sahne.kaliteSeviye > 0) {
        const k = sahne.kaliteSeviye - 1; sahne.kalite(k); dusuk = 0;
        if (k === 1 && app.renderer.resolution > 1) { app.renderer.resolution = 1; app.resize(); }
      }
    });
  }

  // ---- bilgi kartı (her zaman textContent) ----
  const s1 = document.getElementById('satir1'), s2 = document.getElementById('satir2'), s3 = document.getElementById('satir3');
  let ek = null, alindi = 0, bagli = false;
  function kartYaz() {
    if (!ek) { s1.textContent = bagli ? 'Akvaryum yükleniyor…' : 'Bağlanıyor…'; s2.textContent = ''; return; }
    const h = (ek.saat + (performance.now() - alindi) / 3.6e6) % 24, saat = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
    s1.textContent = `Gün ${ek.gun} · ${saat}`;
    const su = ek.su >= 80 ? ['', 'Su temiz'] : ek.su >= 50 ? ['uyari', 'Su idare eder'] : ['kotu', 'Su kötü'];
    const nokta = document.createElement('span'); nokta.className = 'nokta ' + su[0];
    s2.replaceChildren(nokta, document.createTextNode(`${su[1]} · ${ek.canli} canlı${ek.kapida ? ` · ${ek.kapida.ad} kapıda bekliyor` : ''}${bagli ? '' : ' · bağlantı koptu, yeniden deneniyor'}`));
    // yıldız, inci, doluluk
    if (ek.yildiz != null) {
      const y = document.createElement('span'); y.className = 'yildizlar'; y.setAttribute('aria-label', `${String(ek.yildiz).replace('.', ',')} yıldız`);
      for (let i = 1; i <= 5; i++) { const e = document.createElement('i'); e.className = ek.yildiz >= i ? 'dolu' : ek.yildiz >= i - .5 ? 'yarim' : ''; e.textContent = '★'; e.setAttribute('aria-hidden', 'true'); y.append(e); }
      const inci = document.createElement('span'); inci.className = 'inci-ikon'; inci.setAttribute('aria-hidden', 'true');
      s3.replaceChildren(y, document.createTextNode(' · '), inci, document.createTextNode(`${ek.inci} inci · %${ek.doluluk} dolu · ${ek.hacim} L${ek.album && ek.gun > 180 ? ` · albüm ${ek.album.n}/${ek.album.toplam}` : ''}`));
    }
  }
  setInterval(kartYaz, 1000);

  // ---- sunucu bağlantısı: koparsa kendiliğinden yeniden bağlanır ----
  // Arayüz sadece istek gönderir; cevabı sunucu verir. Her isteğin bir numarası var, cevap o numarayla gelir.
  let bekle = 1000, ws = null, no = 0;
  const bekleyen = new Map();
  function gonder(istek) {
    return new Promise((coz) => {
      if (!ws || ws.readyState !== 1) return coz({ ok: false, hata: 'Sunucuya bağlı değil, birazdan tekrar dene.' });
      const n = ++no, zam = setTimeout(() => { bekleyen.delete(n); coz({ ok: false, hata: 'Sunucu cevap vermedi.' }); }, 8000);
      bekleyen.set(n, (c) => { clearTimeout(zam); coz(c); });
      ws.send(JSON.stringify({ ...istek, no: n }));
    });
  }
  const arayuz = AKV.Arayuz(gonder, sahne);
  sahne.onDokun = (r) => arayuz.dokun(r);
  let selamVerildi = false;
  function baglan() {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    ws.onopen = () => { bagli = true; bekle = 1000; kartYaz(); };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.tip === 'durum' && m.durum && m.ek) {
        ek = m.ek; alindi = performance.now(); sahne.durum(m.durum, m.ek); arayuz.durum(m.durum, m.ek); kartYaz();
        if (!selamVerildi) { selamVerildi = true; setTimeout(() => sahne.selam(), 700); }   // açılışta balıklar ön cama gelir
      }
      else if (m.tip === 'yokken') arayuz.yokken(m);
      else if (m.tip === 'katalog') arayuz.katalog(m);
      else if (m.tip === 'cevap' && bekleyen.has(m.no)) { const f = bekleyen.get(m.no); bekleyen.delete(m.no); f(m); }
    };
    ws.onclose = () => {
      bagli = false; kartYaz();
      for (const f of bekleyen.values()) f({ ok: false, hata: 'Bağlantı koptu.' }); bekleyen.clear();
      setTimeout(baglan, bekle + Math.random() * 500); bekle = Math.min(bekle * 2, 30000);
    };
  }
  baglan();

  // ---- isteğe bağlı ortam sesi (varsayılan kapalı): filtre uğultusu ve kabarcık ----
  const dugme = document.getElementById('ses');
  let ses = null;
  function sesAc() {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const uz = ctx.sampleRate * 4, tampon = ctx.createBuffer(1, uz, ctx.sampleRate), v = tampon.getChannelData(0);
    let son = 0; for (let i = 0; i < uz; i++) { son = (son + .02 * (Math.random() * 2 - 1)) / 1.02; v[i] = son * 3.5; }   // kahverengi gürültü
    const kaynak = ctx.createBufferSource(); kaynak.buffer = tampon; kaynak.loop = true;
    const suzgec = ctx.createBiquadFilter(); suzgec.type = 'lowpass'; suzgec.frequency.value = 380;
    const ana = ctx.createGain(); ana.gain.value = 0; ana.gain.linearRampToValueAtTime(.5, ctx.currentTime + 1.5);
    kaynak.connect(suzgec).connect(ana).connect(ctx.destination); kaynak.start();
    const kabarcik = () => {
      if (!ses) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, f = 500 + Math.random() * 700;
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.2, t + .05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.025, t + .005); g.gain.exponentialRampToValueAtTime(.0001, t + .07);
      o.connect(g).connect(ana); o.start(t); o.stop(t + .08);
      ses.zam = setTimeout(kabarcik, 120 + Math.random() * 700);
    };
    ses = { ctx, ana }; kabarcik();
  }
  function sesKapat() { if (!ses) return; clearTimeout(ses.zam); const s = ses; ses = null; s.ana.gain.linearRampToValueAtTime(0, s.ctx.currentTime + .4); setTimeout(() => s.ctx.close(), 500); }
  dugme.addEventListener('click', () => {
    const ac = dugme.getAttribute('aria-pressed') !== 'true';
    dugme.setAttribute('aria-pressed', String(ac)); ac ? sesAc() : sesKapat();
  });
})();
