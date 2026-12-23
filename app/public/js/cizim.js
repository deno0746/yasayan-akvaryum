'use strict';
// Kodla çizilen dokular: balıklar, bitkiler, karides, salyangoz, yem. Hazır görsel kullanılmaz.
window.AKV = window.AKV || {};
AKV.cizimKur = function (P, GL) {
  let tohum = 11;
  const rs = () => { tohum = (tohum * 16807) % 2147483647; return (tohum - 1) / 2147483646; };
  const RR = (a, b) => a + rs() * (b - a);
  const R = (a, b) => a + Math.random() * (b - a);
  const kl = (v, a, b) => Math.max(a, Math.min(b, v));
  const karis = (a, b, t) => a + (b - a) * t;
  const renkKaris = (c1, c2, t) => {
    const r = Math.round(karis(c1 >> 16 & 255, c2 >> 16 & 255, t)), g = Math.round(karis(c1 >> 8 & 255, c2 >> 8 & 255, t)), b = Math.round(karis(c1 & 255, c2 & 255, t));
    return r << 16 | g << 8 | b;
  };
  const carp = (a, b) => (((a >> 16 & 255) * (b >> 16 & 255) / 255) << 16) | (((a >> 8 & 255) * (b >> 8 & 255) / 255) << 8) | ((a & 255) * (b & 255) / 255);
  // ---------- doku yardımcıları ----------
  function tuval(w, h, ciz, mip = true) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
    const x = c.getContext('2d'), gk = gozKayit = [];
    ciz(x, c.width, c.height); gozKayit = null;
    if (MOD) { renkFiltre(x, c.width, c.height, MOD); for (const a of gk) gozCiz(x, ...a, MOD === 'albino'); }   // gözler filtreden sonra yeniden: albinoda kırmızı
    return new P.Texture({ source: new P.CanvasSource({ resource: c, autoGenerateMipmaps: mip && GL }) });
  }
  // ---- 5. aşama: renk mutasyonları ve efsaneviler. Çizimin deseni kalır, renkleri parlaklığa göre yeniden boyanır ----
  let MOD = null, gozKayit = null;
  const HARITA = {   // koyu → orta → açık
    altin: [[.34, .19, .02], [.96, .7, .17], [1, .96, .72]], mavi: [[.02, .06, .3], [.12, .42, .95], [.72, .9, 1]],
    platin: [[.5, .53, .57], [.86, .88, .92], [1, 1, 1]], albino: [[.9, .7, .62], [.99, .88, .8], [1, .98, .95]],
    yakut: [[.2, 0, .03], [.8, .04, .15], [1, .58, .62]], ay: [[.32, .37, .48], [.8, .85, .95], [1, 1, 1]], gece: [[.03, .02, .2], [.22, .12, .62], [.5, .98, 1]],
  };
  const KARIS = { altin: .86, mavi: .84, platin: .88, albino: .7, yakut: .9, ay: .9, gece: .85, gokkusagi: .8 };
  function harita(m, L) { const [a, b, c] = HARITA[m]; return L < .5 ? a.map((v, i) => v + (b[i] - v) * L * 2) : b.map((v, i) => v + (c[i] - v) * (L - .5) * 2); }
  function hsv(h, s, v) { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; }
  function renkFiltre(x, w, h, mod) {
    const im = x.getImageData(0, 0, w, h), d = im.data, kr = KARIS[mod] ?? .8;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255; let L = .3 * r + .59 * g + .11 * b, t;
      if (mod === 'gokkusagi') { const px = (i >> 2) % w; t = hsv((px / w * 330 + L * 60) % 360, .72, .3 + .7 * L); }
      else { if (mod === 'albino') L = .35 + .65 * L; t = harita(mod, L); }
      d[i] = 255 * (r + (t[0] - r) * kr); d[i + 1] = 255 * (g + (t[1] - g) * kr); d[i + 2] = 255 * (b + (t[2] - b) * kr);
    }
    x.putImageData(im, 0, 0);
  }
  function hexFiltre(hex, mod) {
    const r = (hex >> 16 & 255) / 255, g = (hex >> 8 & 255) / 255, b = (hex & 255) / 255, kr = KARIS[mod] ?? .8;
    let L = .3 * r + .59 * g + .11 * b; if (mod === 'albino') L = .35 + .65 * L;
    const t = mod === 'gokkusagi' ? hsv(200, .6, .4 + .6 * L) : harita(mod, L);
    return [r, g, b].reduce((h, v, i) => (h << 8) | Math.round(255 * (v + (t[i] - v) * kr)), 0);
  }
  // modla('albino', () => melek()) : aynı çizim, nadir renkte
  function modla(mod, f) {
    if (!mod) return f();
    const eski = MOD; MOD = mod;
    try { const d = f(); if (d && d.pecR != null) d.pecR = hexFiltre(d.pecR, mod); return d; } finally { MOD = eski; }
  }
  const EFSANE_CIZ = {
    gokkusagi: () => modla('gokkusagi', () => lepistesErkek(LEPISTES_RENK[1])),
    geceNeon: () => modla('gece', () => neon()),
    yakutBeta: () => modla('yakut', () => beta(0)),
    altinMelek: () => modla('altin', () => melek()),
    ayDiski: () => modla('ay', () => diskus()),
  };
  const EFSANE_ISIK = { gokkusagi: 0xfff4e0, geceNeon: 0x58e0ff, yakutBeta: 0xff3050, altinMelek: 0xffd060, ayDiski: 0xd8e8ff };
  function efsane(id) { const d = EFSANE_CIZ[id](); d.parlama = 1; d.isik = EFSANE_ISIK[id]; return d; }
  const rgba = (hex, a) => `rgba(${hex >> 16 & 255},${hex >> 8 & 255},${hex & 255},${a})`;

  // Yumuşak nokta (parçacık, gölge)
  const noktaTex = tuval(64, 64, (x, w) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
  const kabarcikTex = tuval(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 18, 32, 32, 31);
    g.addColorStop(0, 'rgba(220,245,255,.05)'); g.addColorStop(.75, 'rgba(220,245,255,.25)'); g.addColorStop(.93, 'rgba(240,252,255,.9)'); g.addColorStop(1, 'rgba(240,252,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(32, 32, 31, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(23, 21, 7, 4.5, -.6, 0, 7); x.fill();
  });

  // ---------- balık çizimleri ----------
  // Balık sağa bakar. Gövde: kuyruk sapı (x0) ile burun (x1) arası, iki kübik eğri.
  function govdeYolu(x, x0, x1, cy, ust, alt, sap, burunY = 0, tepe = .3) {
    const L = x1 - x0;
    x.beginPath();
    x.moveTo(x0, cy - sap);
    x.bezierCurveTo(x0 + L * tepe, cy - ust * 1.08, x1 - L * .14, cy - ust * .95, x1, cy + burunY);
    x.bezierCurveTo(x1 - L * .1, cy + alt * .95, x0 + L * .36, cy + alt * 1.08, x0, cy + sap);
    x.closePath();
  }
  function isinlar(x, kx, ky, uclar, renk, a) {
    x.strokeStyle = rgba(renk, a); x.lineWidth = 1;
    for (const [ux, uy] of uclar) { x.beginPath(); x.moveTo(kx, ky); x.quadraticCurveTo((kx + ux) / 2, (ky + uy) / 2 + (uy - ky) * .08, ux, uy); x.stroke(); }
  }
  function pul(x, x0, x1, y0, y1, s, acik, koyu) {
    for (let y = y0, r = 0; y < y1; y += s * .7, r++) {
      for (let px = x0 + (r % 2) * s * .5; px < x1; px += s) {
        x.strokeStyle = koyu; x.lineWidth = 1.1; x.beginPath(); x.arc(px, y + .8, s * .5, -1.2, 1.2); x.stroke();
        x.strokeStyle = acik; x.lineWidth = .9; x.beginPath(); x.arc(px, y, s * .5, -1.2, 1.2); x.stroke();
      }
    }
  }
  function goz(x, gx, gy, r, iris) { if (gozKayit) gozKayit.push([gx, gy, r, iris]); gozCiz(x, gx, gy, r, iris); }
  function gozCiz(x, gx, gy, r, iris, albino) {
    const g = x.createRadialGradient(gx, gy, r * .3, gx, gy, r);
    if (albino) { g.addColorStop(0, '#8a0c18'); g.addColorStop(.55, '#a8142a'); g.addColorStop(.62, '#e86070'); }
    else { g.addColorStop(0, '#111'); g.addColorStop(.55, '#151515'); g.addColorStop(.62, iris); } g.addColorStop(1, rgba(0x202020, .9));
    x.fillStyle = g; x.beginPath(); x.arc(gx, gy, r, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(gx - r * .3, gy - r * .32, r * .2, 0, 7); x.fill();
  }
  function golgele(x, x0, x1, cy, ust, alt, sirt, karin) {
    const g = x.createLinearGradient(0, cy - ust, 0, cy + alt);
    g.addColorStop(0, sirt); g.addColorStop(.45, 'rgba(0,0,0,0)'); g.addColorStop(1, karin);
    x.fillStyle = g; x.fillRect(x0 - 5, cy - ust - 5, x1 - x0 + 10, ust + alt + 10);
    const p = x.createLinearGradient(0, cy - ust, 0, cy);
    p.addColorStop(0, 'rgba(255,255,255,0)'); p.addColorStop(.55, 'rgba(255,255,255,.22)'); p.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = p; x.fillRect(x0, cy - ust, x1 - x0, ust);
  }
  function solungac(x, gx, cy, h) {
    x.strokeStyle = 'rgba(40,30,20,.35)'; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(gx, cy - h * .7); x.quadraticCurveTo(gx - h * .35, cy, gx, cy + h * .75); x.stroke();
  }

  const BALIK = {};
  const LEPISTES_RENK = [
    { k1: 0xff7a2e, k2: 0xffc04a, b: [0xff8a3d, 0x3fb7ff, 0x161616] },
    { k1: 0x2f63ff, k2: 0x8fd8ff, b: [0x49b6ff, 0xffffff, 0x1b2a6b] },
    { k1: 0xd8223a, k2: 0xff7a6a, b: [0xff5a4a, 0x2a2a2a, 0x8be0ff] },
    { k1: 0xf2d33a, k2: 0x1d1d1d, b: [0xffd84a, 0x55c8ff, 0x161616] },
  ];
  function lepistesErkek(v) {
    const w = 260, h = 140, cy = 70, x0 = 98, x1 = 252, ust = 15, alt = 16, sap = 7;
    const ana = tuval(w, h, (x) => {
      // kuyruk: geniş yelpaze
      const kg = x.createLinearGradient(x0, 0, 2, 0);
      kg.addColorStop(0, rgba(v.k1, .95)); kg.addColorStop(.6, rgba(v.k2, .8)); kg.addColorStop(1, rgba(v.k2, .35));
      x.fillStyle = kg; x.beginPath(); x.moveTo(x0 + 4, cy - sap);
      x.quadraticCurveTo(x0 - 40, cy - 30, 10, cy - 58); x.bezierCurveTo(-6, cy - 20, -6, cy + 20, 10, cy + 58);
      x.quadraticCurveTo(x0 - 40, cy + 30, x0 + 4, cy + sap); x.closePath(); x.fill();
      x.save(); x.clip();
      for (let i = 0; i < 26; i++) { x.fillStyle = rgba(v.b[i % 3], R(.3, .7)); x.beginPath(); x.ellipse(R(8, x0 - 10), cy + R(-48, 48), R(2, 6), R(2, 5), R(0, 3), 0, 7); x.fill(); }
      x.restore();
      isinlar(x, x0 + 4, cy, Array.from({ length: 15 }, (_, i) => [6 + Math.abs(i - 7) * 1.2, cy - 56 + i * 8]), 0xffffff, .16);
      // sırt yüzgeci: uzun, geriye akan
      x.fillStyle = rgba(v.k1, .55); x.beginPath(); x.moveTo(178, cy - ust + 2); x.quadraticCurveTo(150, cy - 40, 92, cy - 36); x.quadraticCurveTo(122, cy - 20, 140, cy - ust + 1); x.closePath(); x.fill();
      isinlar(x, 168, cy - ust, [[100, cy - 35], [120, cy - 34], [140, cy - 30]], 0xffffff, .15);
      // gövde
      govdeYolu(x, x0, x1, cy, ust, alt, sap, 1);
      const gg = x.createLinearGradient(x0, 0, x1, 0); gg.addColorStop(0, '#8d8f6f'); gg.addColorStop(.6, '#a7ad97'); gg.addColorStop(1, '#bfc3b3');
      x.fillStyle = gg; x.fill(); x.save(); x.clip();
      for (let i = 0; i < 9; i++) { x.fillStyle = rgba(v.b[i % 3], R(.45, .85)); x.beginPath(); x.ellipse(R(x0, x0 + 85), cy + R(-10, 12), R(4, 9), R(3, 6), R(0, 3), 0, 7); x.fill(); }
      golgele(x, x0, x1, cy, ust, alt, 'rgba(40,45,30,.55)', 'rgba(255,250,235,.55)');
      pul(x, x0 + 8, x1 - 30, cy - ust, cy + alt, 7, 'rgba(255,255,255,.13)', 'rgba(0,0,0,.08)');
      x.restore();
      solungac(x, 222, cy + 2, 12);
      goz(x, 236, cy - 2, 6.2, '#c8b98a');
    });
    const parlak = tuval(w, h, (x) => {
      govdeYolu(x, x0, x1, cy, ust, alt, sap, 1); x.clip();
      pul(x, x0 + 8, x1 - 30, cy - ust, cy + alt * .4, 7, rgba(0x9fe8ff, .55), 'rgba(0,0,0,0)');
      x.fillStyle = rgba(v.b[1], .5); x.beginPath(); x.ellipse(x0 + 50, cy - 2, 22, 7, 0, 0, 7); x.fill();
    });
    return { ana, parlak, w, h, cm: 3.2, dalga: .09, pec: [212, cy + 6], pecR: v.k2 };
  }
  function lepistesDisi(v) {
    const w = 260, h = 130, cy = 64, x0 = 78, x1 = 254, ust = 21, alt = 27, sap = 9;
    const ana = tuval(w, h, (x) => {
      const kg = x.createLinearGradient(x0, 0, 8, 0); kg.addColorStop(0, rgba(0xc9c2a0, .75)); kg.addColorStop(1, rgba(v.k1, .35));
      x.fillStyle = kg; x.beginPath(); x.moveTo(x0 + 4, cy - sap); x.quadraticCurveTo(x0 - 30, cy - 18, 14, cy - 32); x.bezierCurveTo(4, cy - 10, 4, cy + 10, 14, cy + 32); x.quadraticCurveTo(x0 - 30, cy + 18, x0 + 4, cy + sap); x.closePath(); x.fill();
      isinlar(x, x0 + 4, cy, Array.from({ length: 11 }, (_, i) => [14, cy - 30 + i * 6]), 0xffffff, .14);
      x.fillStyle = rgba(0xbdb79a, .5); x.beginPath(); x.moveTo(170, cy - ust + 2); x.quadraticCurveTo(150, cy - 36, 132, cy - 30); x.lineTo(140, cy - ust + 1); x.closePath(); x.fill();
      x.fillStyle = rgba(0xbdb79a, .45); x.beginPath(); x.moveTo(130, cy + alt - 3); x.quadraticCurveTo(118, cy + 38, 106, cy + 34); x.lineTo(112, cy + alt - 6); x.closePath(); x.fill();
      govdeYolu(x, x0, x1, cy, ust, alt, sap, 3, .4);
      const gg = x.createLinearGradient(0, cy - ust, 0, cy + alt); gg.addColorStop(0, '#77796a'); gg.addColorStop(.5, '#a9aa98'); gg.addColorStop(1, '#ece7d6');
      x.fillStyle = gg; x.fill(); x.save(); x.clip();
      const gr = x.createRadialGradient(165, cy + 8, 2, 165, cy + 8, 18); gr.addColorStop(0, 'rgba(30,25,20,.75)'); gr.addColorStop(1, 'rgba(30,25,20,0)');
      x.fillStyle = gr; x.fillRect(140, cy - 15, 50, 45);
      golgele(x, x0, x1, cy, ust, alt, 'rgba(45,48,35,.5)', 'rgba(255,252,240,.35)');
      pul(x, x0 + 6, x1 - 34, cy - ust, cy + alt, 8, 'rgba(255,255,255,.14)', 'rgba(0,0,0,.09)');
      x.restore();
      solungac(x, 222, cy + 3, 16);
      goz(x, 238, cy - 2, 7, '#cdbf92');
    });
    const parlak = tuval(w, h, (x) => {
      govdeYolu(x, x0, x1, cy, ust, alt, sap, 3, .4); x.clip();
      pul(x, x0 + 6, x1 - 34, cy - ust, cy + 4, 8, rgba(0xe8fbff, .5), 'rgba(0,0,0,0)');
    });
    return { ana, parlak, w, h, cm: 4.8, dalga: .07, pec: [210, cy + 8], pecR: 0xd8d2b8 };
  }
  function neon(kardinal) {
    const w = 220, h = 100, cy = 52, x0 = 46, x1 = 214, ust = 21, alt = 23, sap = 7;
    const govde = (x) => govdeYolu(x, x0, x1, cy, ust, alt, sap, 3, .42);
    const ana = tuval(w, h, (x) => {
      // çatal kuyruk: saydam, dibi kırmızı
      x.beginPath(); x.moveTo(x0 + 4, cy - sap); x.quadraticCurveTo(26, cy - 12, 4, cy - 30); x.quadraticCurveTo(24, cy, 4, cy + 30); x.quadraticCurveTo(26, cy + 12, x0 + 4, cy + sap); x.closePath();
      const kg = x.createLinearGradient(x0, 0, 4, 0); kg.addColorStop(0, rgba(0xe0283a, .7)); kg.addColorStop(.45, rgba(0xe8d8d0, .28)); kg.addColorStop(1, rgba(0xe8e8e8, .12));
      x.fillStyle = kg; x.fill();
      isinlar(x, x0 + 4, cy, Array.from({ length: 9 }, (_, i) => [8, cy - 28 + i * 7]), 0xffffff, .14);
      x.fillStyle = rgba(0xe0e6e6, .28);
      x.beginPath(); x.moveTo(146, cy - ust + 3); x.quadraticCurveTo(136, cy - 44, 118, cy - 42); x.lineTo(124, cy - ust + 2); x.closePath(); x.fill();     // sırt
      x.beginPath(); x.ellipse(74, cy - 19, 6, 3, -.2, 0, 7); x.fill();                                                                         // yağ yüzgeci
      x.beginPath(); x.moveTo(126, cy + alt - 2); x.quadraticCurveTo(96, cy + 36, 78, cy + 30); x.lineTo(86, cy + alt - 5); x.closePath(); x.fill(); // anal
      govde(x);
      const gg = x.createLinearGradient(0, cy - ust, 0, cy + alt); gg.addColorStop(0, '#3e3a26'); gg.addColorStop(.3, '#6e6a4c'); gg.addColorStop(.55, '#c6cac0'); gg.addColorStop(1, '#f1f3ee');
      x.fillStyle = gg; x.fill(); x.save(); govde(x); x.clip();
      // kırmızı: arka alt yarı, şeridin hemen altından karına
      const kx = kardinal ? 196 : 150;   // kardinalde kırmızı burna kadar uzanır
      x.beginPath(); x.moveTo(x0 - 2, cy - 6); x.quadraticCurveTo(110, cy - 8, kx, cy - 3); x.lineTo(kx, cy + alt + 4); x.lineTo(x0 - 2, cy + alt + 4); x.closePath();
      const kr = x.createLinearGradient(x0, 0, kx + 2, 0); kr.addColorStop(0, '#c4122a'); kr.addColorStop(.7, '#ee2a3e'); kr.addColorStop(1, 'rgba(238,42,62,0)');
      x.fillStyle = kr; x.fill();
      const kv = x.createLinearGradient(0, cy, 0, cy + alt); kv.addColorStop(0, 'rgba(255,90,90,.25)'); kv.addColorStop(1, 'rgba(90,0,10,.35)'); x.fillStyle = kv; x.fillRect(x0, cy, kardinal ? 150 : 110, alt + 4);
      // mavi şerit: gözden yağ yüzgecine, üst yarıda
      x.shadowColor = '#30e0ff'; x.shadowBlur = 7;
      const mg = x.createLinearGradient(64, 0, 196, 0); mg.addColorStop(0, 'rgba(40,150,255,0)'); mg.addColorStop(.12, '#1f8fff'); mg.addColorStop(.55, '#26d6ff'); mg.addColorStop(1, '#4fe6ff');
      x.fillStyle = mg; x.beginPath(); x.moveTo(64, cy - 10); x.quadraticCurveTo(130, cy - 16, 194, cy - 9); x.lineTo(194, cy - 3); x.quadraticCurveTo(130, cy - 8, 64, cy - 4); x.closePath(); x.fill();
      x.shadowBlur = 0;
      x.strokeStyle = 'rgba(220,255,255,.55)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(74, cy - 9); x.quadraticCurveTo(130, cy - 14, 190, cy - 8); x.stroke();
      golgele(x, x0, x1, cy, ust, alt, 'rgba(25,22,10,.45)', 'rgba(255,255,255,.15)');
      pul(x, x0 + 6, x1 - 30, cy - ust, cy + alt, 7, 'rgba(255,255,255,.1)', 'rgba(0,0,0,.07)');
      x.restore();
      solungac(x, 186, cy + 3, 14);
      goz(x, 199, cy - 3, 8.5, '#9fd2e2');
      x.strokeStyle = 'rgba(60,200,255,.8)'; x.lineWidth = 2; x.beginPath(); x.arc(199, cy - 3, 7.5, 3.6, 5.8); x.stroke();
    });
    const parlak = tuval(w, h, (x) => {
      govde(x); x.clip();
      x.shadowColor = '#bff8ff'; x.shadowBlur = 8;
      x.fillStyle = 'rgba(190,250,255,1)'; x.beginPath(); x.moveTo(70, cy - 9); x.quadraticCurveTo(130, cy - 15, 192, cy - 8); x.lineTo(192, cy - 4); x.quadraticCurveTo(130, cy - 9, 70, cy - 5); x.fill();
      x.shadowBlur = 0; x.fillStyle = 'rgba(255,120,130,.35)'; x.fillRect(x0, cy, 90, 12);
    });
    return { ana, parlak, w, h, cm: kardinal ? 3.8 : 3.4, dalga: .07, pec: [176, cy + 10], pecR: 0xe0e8e8, parlama: 1 };
  }
  function melek() {
    const w = 240, h = 380, cy = 190;
    const govde = (x) => {
      x.beginPath(); x.moveTo(228, cy + 4);
      x.quadraticCurveTo(216, cy - 10, 204, cy - 30);   // burun ve dik alın
      x.quadraticCurveTo(186, cy - 64, 152, cy - 76);   // ense, sırt yüzgeci başı
      x.quadraticCurveTo(112, cy - 62, 78, cy - 11);    // sırttan kuyruk sapına
      x.lineTo(78, cy + 11);
      x.quadraticCurveTo(112, cy + 64, 154, cy + 78);   // karın, anal yüzgeç başı
      x.quadraticCurveTo(192, cy + 60, 210, cy + 26);   // göğüs
      x.quadraticCurveTo(222, cy + 14, 228, cy + 4); x.closePath();
    };
    const yuzgec = (x) => {
      x.beginPath();
      x.moveTo(164, cy - 72); x.quadraticCurveTo(140, cy - 124, 100, cy - 184); x.quadraticCurveTo(104, cy - 108, 80, cy - 14); x.closePath();   // sırt: uzun sivri
      x.moveTo(166, cy + 74); x.quadraticCurveTo(140, cy + 128, 98, cy + 186); x.quadraticCurveTo(104, cy + 110, 80, cy + 14); x.closePath();   // anal
      x.moveTo(80, cy - 9); x.quadraticCurveTo(50, cy - 30, 12, cy - 58); x.quadraticCurveTo(34, cy, 12, cy + 58); x.quadraticCurveTo(50, cy + 30, 80, cy + 9); x.closePath(); // kuyruk
    };
    const bant = (x, bx, bw, a, ust = 0, alt = h) => { // hafif eğik siyah dikey çizgi
      x.save(); x.translate(bx, cy); x.rotate(.1);
      const g = x.createLinearGradient(-bw, 0, bw, 0); g.addColorStop(0, 'rgba(18,18,18,0)'); g.addColorStop(.3, `rgba(18,18,18,${a * .55})`); g.addColorStop(.5, `rgba(18,18,18,${a})`); g.addColorStop(.7, `rgba(18,18,18,${a * .55})`); g.addColorStop(1, 'rgba(18,18,18,0)');
      x.fillStyle = g; x.fillRect(-bw, ust - cy, bw * 2, alt - ust); x.restore();
    };
    const ana = tuval(w, h, (x) => {
      yuzgec(x);
      const fg = x.createLinearGradient(0, 0, 0, h); fg.addColorStop(0, rgba(0x9aa0a0, .5)); fg.addColorStop(.3, rgba(0xc8ccc8, .3)); fg.addColorStop(.5, rgba(0xd0d4d0, .2)); fg.addColorStop(.7, rgba(0xc8ccc8, .3)); fg.addColorStop(1, rgba(0x9aa0a0, .5));
      x.fillStyle = fg; x.fill();
      x.save(); yuzgec(x); x.clip();
      bant(x, 116, 8, .5); bant(x, 160, 7, .38); bant(x, 86, 4, .38);
      isinlar(x, 150, cy - 70, [[100, cy - 182], [116, cy - 150], [130, cy - 122], [146, cy - 98]], 0xffffff, .16);
      isinlar(x, 150, cy + 72, [[98, cy + 184], [116, cy + 152], [130, cy + 124], [146, cy + 100]], 0xffffff, .16);
      isinlar(x, 80, cy, Array.from({ length: 11 }, (_, i) => [14 + Math.abs(i - 5) * 2, cy - 54 + i * 10.8]), 0xffffff, .14);
      x.restore();
      x.strokeStyle = 'rgba(30,30,28,.55)'; x.lineWidth = 2;                           // yüzgeç ön kenarı koyu
      x.beginPath(); x.moveTo(164, cy - 72); x.quadraticCurveTo(140, cy - 124, 100, cy - 184); x.stroke();
      x.beginPath(); x.moveTo(166, cy + 74); x.quadraticCurveTo(140, cy + 128, 98, cy + 186); x.stroke();
      x.strokeStyle = 'rgba(220,225,220,.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(12, cy - 58); x.lineTo(2, cy - 74); x.moveTo(12, cy + 58); x.lineTo(2, cy + 74); x.stroke(); // kuyruk uçları
      // karın yüzgeci: iki ince uzun iplik
      x.lineCap = 'round';
      for (const [ex, ey, lw] of [[150, cy + 186, 2.6], [138, cy + 176, 2.2]]) {
        x.strokeStyle = 'rgba(40,40,36,.85)'; x.lineWidth = lw; x.beginPath(); x.moveTo(196, cy + 44); x.bezierCurveTo(192, cy + 90, 172, cy + 140, ex, ey); x.stroke();
        x.strokeStyle = 'rgba(230,230,225,.5)'; x.lineWidth = lw * .4; x.beginPath(); x.moveTo(195, cy + 44); x.bezierCurveTo(191, cy + 90, 171, cy + 140, ex - 1, ey); x.stroke();
      }
      // gövde: sedefli gümüş
      govde(x);
      const gg = x.createLinearGradient(0, cy - 76, 0, cy + 78); gg.addColorStop(0, '#a8987a'); gg.addColorStop(.22, '#cfd0c6'); gg.addColorStop(.5, '#e6e8e4'); gg.addColorStop(.8, '#dadcd6'); gg.addColorStop(1, '#b4b6ae');
      x.fillStyle = gg; x.fill(); x.save(); govde(x); x.clip();
      const sd = x.createLinearGradient(90, cy - 70, 220, cy + 70); sd.addColorStop(0, 'rgba(255,200,230,.18)'); sd.addColorStop(.35, 'rgba(190,255,235,.16)'); sd.addColorStop(.65, 'rgba(200,215,255,.18)'); sd.addColorStop(1, 'rgba(255,235,200,.15)');
      x.fillStyle = sd; x.fillRect(70, cy - 80, 170, 160);
      pul(x, 84, 205, cy - 76, cy + 78, 7, 'rgba(255,255,255,.18)', 'rgba(0,0,0,.07)');
      bant(x, 116, 8.5, .85); bant(x, 160, 7.5, .82); bant(x, 201, 5, .8, cy - 80, cy + 40); bant(x, 86, 3.5, .6);
      golgele(x, 78, 228, cy, 76, 78, 'rgba(70,55,30,.35)', 'rgba(60,60,55,.25)');
      const kg = x.createRadialGradient(150, cy - 20, 4, 150, cy, 72); kg.addColorStop(0, 'rgba(255,255,255,.28)'); kg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = kg; x.fillRect(78, cy - 78, 150, 156);
      x.restore();
      x.strokeStyle = 'rgba(40,36,30,.35)'; x.lineWidth = 1.5; govde(x); x.stroke();
      solungac(x, 190, cy + 6, 28);
      goz(x, 208, cy - 16, 9.5, '#d27a2c');
      const ag = x.createRadialGradient(222, cy + 3, 1, 222, cy + 3, 10); ag.addColorStop(0, 'rgba(110,104,95,.55)'); ag.addColorStop(1, 'rgba(110,104,95,0)'); x.fillStyle = ag; x.fillRect(210, cy - 8, 20, 22);
      x.fillStyle = 'rgba(85,78,70,.95)'; x.beginPath(); x.ellipse(225.5, cy + 4, 3, 2.4, 0, 0, 7); x.fill();      // küçük yuvarlak ağız
      x.fillStyle = 'rgba(30,26,22,.9)'; x.beginPath(); x.ellipse(226.5, cy + 4.2, 1.2, .9, 0, 0, 7); x.fill();
    });
    const parlak = tuval(w, h, (x) => {
      govde(x); x.clip();
      pul(x, 90, 200, cy - 70, cy + 30, 7, rgba(0xeefcff, .5), 'rgba(0,0,0,0)');
      const g = x.createLinearGradient(100, cy - 60, 200, cy + 40); g.addColorStop(0, 'rgba(255,210,240,.0)'); g.addColorStop(.5, 'rgba(210,255,245,.45)'); g.addColorStop(1, 'rgba(255,210,240,0)'); x.fillStyle = g; x.fillRect(80, cy - 80, 150, 160);
    });
    return { ana, parlak, w, h, cm: 13, dalga: .03, pec: [190, cy + 16], pecR: 0x9a9e9a, parlama: .6 };
  }
  function copcu() {
    const w = 240, h = 110, cy = 62;
    const yol = (x) => { x.beginPath(); x.moveTo(234, cy + 16); x.bezierCurveTo(232, cy - 6, 200, cy - 22, 140, cy - 22); x.bezierCurveTo(100, cy - 20, 70, cy - 10, 44, cy - 6); x.lineTo(44, cy + 8); x.bezierCurveTo(90, cy + 14, 160, cy + 22, 234, cy + 16); x.closePath(); };
    const ana = tuval(w, h, (x) => {
      x.fillStyle = rgba(0x4a4034, .85); x.beginPath(); x.moveTo(46, cy - 6); x.lineTo(6, cy - 18); x.quadraticCurveTo(14, cy, 6, cy + 18); x.lineTo(46, cy + 8); x.closePath(); x.fill();
      x.beginPath(); x.moveTo(160, cy - 21); x.quadraticCurveTo(150, cy - 60, 112, cy - 56); x.quadraticCurveTo(108, cy - 30, 104, cy - 19); x.closePath(); x.fill();
      x.save(); x.clip(); for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(210,195,150,.55)'; x.beginPath(); x.arc(R(100, 160), cy - R(20, 58), R(1, 2.2), 0, 7); x.fill(); } x.restore();
      yol(x);
      const gg = x.createLinearGradient(0, cy - 22, 0, cy + 20); gg.addColorStop(0, '#3a332a'); gg.addColorStop(.7, '#5a5040'); gg.addColorStop(1, '#8a7d66');
      x.fillStyle = gg; x.fill(); x.save(); x.clip();
      for (let i = 0; i < 140; i++) { x.fillStyle = `rgba(215,200,160,${R(.35, .75)})`; x.beginPath(); x.arc(R(46, 232), cy + R(-22, 16), R(.8, 2), 0, 7); x.fill(); }
      golgele(x, 44, 234, cy, 22, 20, 'rgba(10,8,5,.45)', 'rgba(180,165,130,.3)');
      x.restore();
      x.strokeStyle = 'rgba(70,60,45,.9)'; x.lineWidth = 2.2; x.lineCap = 'round';
      for (const [a, b, c, d] of [[226, cy - 4, 236, cy - 12], [218, cy - 9, 226, cy - 19], [208, cy - 12, 214, cy - 22]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
      x.fillStyle = 'rgba(60,52,40,.8)'; x.beginPath(); x.moveTo(196, cy + 14); x.quadraticCurveTo(170, cy + 34, 150, cy + 30); x.lineTo(176, cy + 16); x.closePath(); x.fill();
      goz(x, 198, cy - 10, 4, '#8a8066');
    });
    const parlak = tuval(w, h, (x) => { yol(x); x.clip(); x.fillStyle = 'rgba(255,240,210,.25)'; x.fillRect(60, cy - 22, 170, 8); });
    return { ana, parlak, w, h, cm: 9, dalga: .04, pec: [180, cy + 14], pecR: 0x5a5040 };
  }
  // ---------- 3. aşama türleri: ortak çizici ----------
  // Kapalı, yumuşak çokgen (yüzgeçler için)
  function egri(x, p) {   // noktaların hepsinden geçen kapalı Catmull-Rom eğrisi
    const n = p.length, P = (i) => p[(i + n) % n];
    x.beginPath(); x.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < n; i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      x.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    x.closePath();
  }
  function dg(x, x0, y0, x1, y1, duraklar) { const g = x.createLinearGradient(x0, y0, x1, y1); for (const [t, r] of duraklar) g.addColorStop(t, r); return g; }
  // o: { w,h,cy, x0,x1,ust,alt,sap,burunY,tepe | yol(x), renk:[[t,renk]], yuzgec:[{p,renk,kok,isin}], desen(x), on(x), goz:[x,y,r,iris], solungac:[x,h], cm, dalga, pec, pecR, parlak(x), parlama }
  function turBalik(o) {
    const yol = o.yol || ((x) => govdeYolu(x, o.x0, o.x1, o.cy, o.ust, o.alt, o.sap, o.burunY || 0, o.tepe || .35));
    const ust = o.ust, alt = o.alt, cy = o.cy;
    const ana = tuval(o.w, o.h, (x) => {
      for (const f of o.yuzgec || []) {
        // ilk ve son nokta yüzgecin tabanı: gövdenin ortasına bir nokta ekle ki yüzgeç gövdeye bağlansın
        const ic = [...f.p, [(f.p[0][0] + f.p[f.p.length - 1][0]) / 2, cy]];
        egri(x, ic); x.fillStyle = typeof f.renk === 'function' ? f.renk(x) : f.renk; x.fill();
        if (f.kok) isinlar(x, f.kok[0], f.kok[1], f.p.filter((_, i) => i % (f.seyrek || 1) === 0), 0xffffff, f.isin ?? .12);

      }
      yol(x); x.fillStyle = dg(x, 0, cy - ust, 0, cy + alt, o.renk); x.fill();
      x.save(); yol(x); x.clip();
      if (o.desen) o.desen(x);
      golgele(x, o.x0, o.x1, cy, ust, alt, o.sirt || 'rgba(10,8,4,.4)', o.karin || 'rgba(255,255,255,.12)');
      if (o.pul !== false) pul(x, o.x0 + 6, o.x1 - 28, cy - ust, cy + alt, o.pulB || 7, 'rgba(255,255,255,.09)', 'rgba(0,0,0,.07)');
      x.restore();
      if (o.on) o.on(x);
      if (o.solungac) solungac(x, o.solungac[0], cy + 2, o.solungac[1]);
      goz(x, ...o.goz);
    });
    const parlak = tuval(o.w, o.h, (x) => { yol(x); x.clip(); if (o.parlak) o.parlak(x); else { x.fillStyle = 'rgba(255,250,235,.3)'; x.fillRect(o.x0, cy - ust * .7, o.x1 - o.x0, ust * .35); } });
    return { ana, parlak, w: o.w, h: o.h, cm: o.cm, dalga: o.dalga, pec: o.pec, pecR: o.pecR, parlama: o.parlama || .5 };
  }

  // Bronz corydoras: kemerli sırt, düz karın, zırh plakaları, bıyıklar
  function corydoras() {
    const cy = 70;
    return turBalik({ w: 232, h: 130, cy, x0: 52, x1: 222, ust: 31, alt: 22, sap: 9, burunY: 9, tepe: .5, cm: 6.5, dalga: .05, pec: [186, cy + 17], pecR: 0xb8a888,
      renk: [[0, '#4a4a30'], [.3, '#8e7c4a'], [.55, '#6f7f56'], [.78, '#c8a888'], [1, '#ecd2b8']],
      yuzgec: [
        { p: [[56, cy - 8], [16, cy - 34], [28, cy - 2], [16, cy + 30], [56, cy + 8]], renk: rgba(0xa89c80, .5), kok: [54, cy], isin: .1 },
        { p: [[124, cy - 27], [136, cy - 66], [150, cy - 62], [170, cy - 29]], renk: rgba(0x8a8060, .62), kok: [140, cy - 26], isin: .15 },
        { p: [[70, cy - 20], [76, cy - 32], [86, cy - 22]], renk: rgba(0x8a8060, .55) },
        { p: [[94, cy + 18], [80, cy + 36], [72, cy + 18]], renk: rgba(0xc0b090, .45) },
      ],
      desen: (x) => {
        // yeşil-siyah yanardöner bant
        x.fillStyle = dg(x, 60, 0, 190, 0, [[0, 'rgba(20,40,28,.85)'], [.75, 'rgba(30,70,50,.55)'], [1, 'rgba(30,70,50,0)']]);
        x.beginPath(); x.moveTo(52, cy - 6); x.quadraticCurveTo(120, cy - 18, 190, cy - 8); x.lineTo(190, cy + 6); x.quadraticCurveTo(120, cy + 4, 52, cy + 7); x.fill();
        x.strokeStyle = 'rgba(0,0,0,.13)'; x.lineWidth = 1.2;           // zırh plakaları
        for (let px = 62; px < 192; px += 9) { x.beginPath(); x.moveTo(px, cy - 28); x.quadraticCurveTo(px + 5, cy - 14, px, cy - 1); x.quadraticCurveTo(px + 5, cy + 10, px, cy + 22); x.stroke(); }
      },
      pul: false, solungac: [190, 18], goz: [198, cy - 9, 6.5, '#c8b060'],
      on: (x) => {
        x.fillStyle = rgba(0xc8b898, .5); egri(x, [[160, cy + 18], [146, cy + 40], [134, cy + 20]]); x.fill();          // karın yüzgeci
        x.strokeStyle = 'rgba(220,200,170,.85)'; x.lineWidth = 1.6; x.lineCap = 'round';                               // bıyıklar
        for (const [a, b] of [[226, cy + 26], [220, cy + 28], [230, cy + 22]]) { x.beginPath(); x.moveTo(216, cy + 14); x.quadraticCurveTo(a - 4, b - 4, a, b); x.stroke(); }
      },
      parlak: (x) => { x.fillStyle = 'rgba(160,255,190,.35)'; x.beginPath(); x.ellipse(130, cy - 6, 60, 8, -.05, 0, 7); x.fill(); },
    });
  }
  // Platy: tıknaz, yuvarlak kuyruk. v=0 kırmızı, v=1 sarı-turuncu ve kuyruk dibinde siyah "Mickey" lekesi
  function platy(v) {
    const cy = 62, k = v ? { g: [[0, '#b0601a'], [.4, '#ffb030'], [1, '#fff0b0']], y: rgba(0xff7a30, .78) } : { g: [[0, '#8a1410'], [.35, '#e8321e'], [.8, '#ff7a50'], [1, '#ffc0a0']], y: rgba(0xd82a1a, .8) };
    return turBalik({ w: 212, h: 122, cy, x0: 58, x1: 204, ust: 31, alt: 30, sap: 12, burunY: -1, tepe: .42, cm: 5, dalga: .06, pec: [176, cy + 12], pecR: v ? 0xffb060 : 0xff6040,
      renk: k.g,
      yuzgec: [
        { p: [[62, cy - 12], [24, cy - 30], [12, cy], [24, cy + 30], [62, cy + 12]], renk: k.y, kok: [60, cy], isin: .14 },
        { p: [[110, cy - 28], [116, cy - 48], [150, cy - 44], [158, cy - 27]], renk: k.y, kok: [128, cy - 27] },
        { p: [[122, cy + 28], [108, cy + 46], [96, cy + 27]], renk: k.y },
      ],
      desen: (x) => { if (v) { x.fillStyle = '#141414'; x.beginPath(); x.ellipse(64, cy, 9, 12, 0, 0, 7); x.fill(); x.beginPath(); x.arc(70, cy - 13, 5, 0, 7); x.arc(70, cy + 13, 5, 0, 7); x.fill(); } },
      solungac: [178, 17], goz: [188, cy - 7, 7, '#d8a020'],
    });
  }
  // Molly: iri gövde, geniş kuyruk; erkekte yelken sırt yüzgeci. v=0 siyah, v=1 benekli (dalmaçyalı)
  function molly(v, erkek) {
    const cy = 72, siyah = !v;
    const yR = siyah ? rgba(0x18181c, .85) : rgba(0xe8e4dc, .7);
    return turBalik({ w: 244, h: 134, cy, x0: 64, x1: 234, ust: 30, alt: 29, sap: 14, burunY: -3, tepe: .42, cm: 7, dalga: .05, pec: [200, cy + 12], pecR: siyah ? 0x202024 : 0xe8e4dc,
      renk: siyah ? [[0, '#060608'], [.5, '#22252a'], [1, '#141416']] : [[0, '#c8c4b8'], [.5, '#f2f0ea'], [1, '#ffffff']],
      sirt: siyah ? 'rgba(0,0,0,.3)' : 'rgba(60,60,50,.3)',
      yuzgec: [
        { p: [[68, cy - 14], [20, cy - 42], [6, cy], [20, cy + 42], [68, cy + 14]], renk: yR, kok: [66, cy], isin: siyah ? .1 : .18, seyrek: 1 },
        { p: erkek ? [[96, cy - 26], [94, cy - 62], [150, cy - 64], [176, cy - 28]] : [[118, cy - 28], [126, cy - 48], [158, cy - 44], [166, cy - 28]], renk: yR, kok: [130, cy - 27] },
        { p: [[136, cy + 28], [120, cy + 48], [108, cy + 28]], renk: yR },
      ],
      desen: (x) => { if (!siyah) { x.fillStyle = '#111'; for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(R(70, 228), cy + R(-28, 26), R(2, 5.5), R(1.6, 4), R(0, 3), 0, 7); x.fill(); } } },
      solungac: [204, 18], goz: [218, cy - 8, 7, siyah ? '#606060' : '#b09040'],
      parlak: (x) => { x.fillStyle = siyah ? 'rgba(140,180,255,.3)' : 'rgba(255,255,255,.25)'; x.fillRect(70, cy - 22, 160, 10); },
    });
  }
  // Harlequin rasbora: bakır-pembe gövde, kuyruğa doğru daralan siyah üçgen
  function rasbora() {
    const cy = 56;
    return turBalik({ w: 222, h: 112, cy, x0: 52, x1: 212, ust: 25, alt: 25, sap: 7, burunY: -2, tepe: .4, cm: 4.2, dalga: .07, pec: [180, cy + 10], pecR: 0xf0b090,
      renk: [[0, '#7a4a32'], [.35, '#e08a5e'], [.7, '#f0b49a'], [1, '#f6dccc']],
      yuzgec: [
        { p: [[56, cy - 6], [10, cy - 30], [32, cy - 1], [10, cy + 30], [56, cy + 6]], renk: rgba(0xff7a4a, .5), kok: [54, cy], isin: .12 },
        { p: [[114, cy - 23], [124, cy - 44], [142, cy - 24]], renk: rgba(0xff6a3a, .6) },
        { p: [[118, cy + 23], [104, cy + 38], [96, cy + 22]], renk: rgba(0xff8a5a, .45) },
      ],
      desen: (x) => {
        x.fillStyle = '#16100e'; x.beginPath(); x.moveTo(122, cy - 18); x.quadraticCurveTo(128, cy - 2, 116, cy + 14); x.quadraticCurveTo(84, cy + 6, 52, cy + 1); x.quadraticCurveTo(84, cy - 6, 122, cy - 18); x.fill();
        x.fillStyle = 'rgba(200,120,200,.18)'; x.fillRect(120, cy - 25, 90, 18);              // pembe-mor yanardönerlik
      },
      solungac: [184, 15], goz: [196, cy - 4, 7.5, '#e0a060'],
    });
  }
  // Erkek beta: kısa gövde, dev dalgalı yüzgeçler, yukarı bakan ağız. v: 0 kırmızı, 1 kraliyet mavisi, 2 mor-turkuaz
  function beta(v) {
    const cy = 96, R3 = [[0x6a0810, 0xd01a2a, 0xff5a50], [0x0a1660, 0x2a5ae0, 0x7ab8ff], [0x3a0a5a, 0x7a2ab0, 0x40d0d0]][v];
    const yuz = (x0, y0, x1, y1) => (x) => dg(x, x0, y0, x1, y1, [[0, rgba(R3[1], .92)], [.65, rgba(R3[0], .85)], [1, rgba(R3[2], .55)]]);
    return turBalik({ w: 284, h: 210, cy, x0: 124, x1: 270, ust: 21, alt: 23, sap: 13, burunY: -5, tepe: .4, cm: 6, dalga: .05, pec: [236, cy + 8], pecR: R3[2],
      renk: [[0, rgba(R3[0], 1)], [.5, rgba(R3[1], 1)], [1, rgba(R3[0], 1)]],
      yuzgec: [
        { p: [[130, cy - 12], [86, cy - 74], [20, cy - 70], [4, cy - 6], [16, cy + 78], [84, cy + 92], [130, cy + 12]], renk: yuz(126, 0, 8, 0), kok: [126, cy], isin: .16 },
        { p: [[188, cy - 20], [164, cy - 58], [112, cy - 76], [100, cy - 44], [140, cy - 18]], renk: yuz(170, cy - 20, 110, cy - 70), kok: [160, cy - 20], isin: .14 },
        { p: [[226, cy + 20], [176, cy + 74], [104, cy + 100], [108, cy + 56], [146, cy + 20]], renk: yuz(200, cy + 20, 110, cy + 90), kok: [190, cy + 20], isin: .14 },
      ],
      desen: (x) => { x.strokeStyle = rgba(R3[2], .25); x.lineWidth = 1; for (let px = 132; px < 246; px += 6) { x.beginPath(); x.arc(px, cy - 4, 4, -1, 1); x.stroke(); x.beginPath(); x.arc(px + 3, cy + 8, 4, -1, 1); x.stroke(); } },
      pul: false, solungac: [240, 16], goz: [252, cy - 6, 6.5, '#5a3020'],
      on: (x) => { x.fillStyle = rgba(R3[1], .85); egri(x, [[230, cy + 18], [210, cy + 66], [216, cy + 68], [236, cy + 20]]); x.fill(); },
      parlak: (x) => { x.fillStyle = rgba(R3[2], .4); x.fillRect(130, cy - 16, 130, 10); }, parlama: .8,
    });
  }
  // Bal gurami: bal sarısı; erkekte koyu lacivert boğaz ve karın; ip gibi uzun karın yüzgeçleri
  function gurami(erkek) {
    const cy = 66;
    return turBalik({ w: 224, h: 132, cy, x0: 58, x1: 212, ust: 31, alt: 29, sap: 10, burunY: -4, tepe: .42, cm: 5, dalga: .05, pec: [182, cy + 10], pecR: 0xf0b050,
      renk: erkek ? [[0, '#a85c14'], [.35, '#f09a28'], [.6, '#e88a20'], [1, '#2a2440']] : [[0, '#9a6a30'], [.4, '#e8b060'], [1, '#f8e0b0']],
      yuzgec: [
        { p: [[62, cy - 10], [16, cy - 30], [24, cy], [16, cy + 30], [62, cy + 10]], renk: rgba(erkek ? 0xf0a030 : 0xe8c890, .6), kok: [60, cy], isin: .12 },
        { p: [[160, cy - 28], [122, cy - 42], [74, cy - 32], [66, cy - 18]], renk: rgba(erkek ? 0xf8b040 : 0xe0c080, .62) },
        { p: [[176, cy + 26], [120, cy + 46], [66, cy + 32], [66, cy + 16]], renk: erkek ? (x) => dg(x, 0, cy + 20, 0, cy + 46, [[0, '#1a1e3a'], [1, 'rgba(220,120,40,.7)']]) : rgba(0xe0c080, .55) },
      ],
      desen: (x) => {
        if (erkek) { x.fillStyle = dg(x, 0, cy, 0, cy + 29, [[0, 'rgba(26,30,58,0)'], [.45, 'rgba(26,30,58,.9)'], [1, '#141830']]); x.beginPath(); x.moveTo(212, cy - 2); x.quadraticCurveTo(140, cy + 2, 70, cy + 12); x.lineTo(70, cy + 40); x.lineTo(212, cy + 40); x.fill(); }
        else { x.fillStyle = 'rgba(120,70,30,.45)'; x.fillRect(62, cy - 3, 130, 6); }
      },
      solungac: [184, 18], goz: [196, cy - 7, 7, '#c07020'],
      on: (x) => { x.strokeStyle = erkek ? 'rgba(255,190,90,.9)' : 'rgba(250,220,170,.85)'; x.lineWidth = 1.8; x.lineCap = 'round'; for (const d of [0, 5]) { x.beginPath(); x.moveTo(180, cy + 20); x.bezierCurveTo(160, cy + 46 + d, 120, cy + 56 + d, 92 - d * 2, cy + 58 + d); x.stroke(); } },
    });
  }
  // Diskus: yuvarlak disk, turkuaz zemin üstünde kırmızı-kahve dalgalı çizgiler, kırmızı göz
  function diskus() {
    const cy = 116;
    const yol = (x) => { x.beginPath(); x.moveTo(46, cy - 10); x.bezierCurveTo(66, cy - 84, 170, cy - 96, 204, cy - 32); x.quadraticCurveTo(216, cy - 12, 216, cy); x.quadraticCurveTo(216, cy + 12, 204, cy + 28); x.bezierCurveTo(170, cy + 96, 66, cy + 84, 46, cy + 10); x.closePath(); };
    return turBalik({ w: 232, h: 232, cy, x0: 46, x1: 216, ust: 86, alt: 86, sap: 10, yol, cm: 15, dalga: .02, pec: [178, cy + 16], pecR: 0xe08040,
      renk: [[0, '#1e6a72'], [.4, '#2ab0b0'], [.75, '#38b8a8'], [1, '#2a8070']],
      yuzgec: [
        { p: [[64, cy - 40], [84, cy - 84], [140, cy - 100], [188, cy - 70], [206, cy - 30]], renk: (x) => dg(x, 0, cy - 100, 0, cy - 60, [[0, 'rgba(70,190,235,.85)'], [.45, 'rgba(180,60,30,.8)'], [1, 'rgba(40,150,150,.85)']]) },
        { p: [[64, cy + 40], [84, cy + 84], [140, cy + 100], [188, cy + 70], [206, cy + 30]], renk: (x) => dg(x, 0, cy + 100, 0, cy + 60, [[0, 'rgba(70,190,235,.85)'], [.45, 'rgba(180,60,30,.8)'], [1, 'rgba(40,150,150,.85)']]) },
        { p: [[50, cy - 10], [14, cy - 32], [8, cy], [14, cy + 32], [50, cy + 10]], renk: rgba(0x3aa8b0, .6), kok: [48, cy], isin: .14 },
      ],
      desen: (x) => {
        x.strokeStyle = 'rgba(176,58,32,.85)'; x.lineWidth = 3.4; x.lineCap = 'round';
        for (let y = cy - 84; y < cy + 86; y += 11) { x.beginPath(); for (let px = 40; px <= 214; px += 6) { const yy = y + Math.sin(px * .07 + y * .3) * 3.5; px === 40 ? x.moveTo(px, yy) : x.lineTo(px, yy); } x.stroke(); }
        x.fillStyle = 'rgba(30,20,10,.06)'; for (let i = 0; i < 9; i++) x.fillRect(56 + i * 17, cy - 90, 6, 180);    // soluk dikey bantlar
      },
      pul: false, sirt: 'rgba(10,30,30,.35)', solungac: [186, 30], goz: [196, cy - 12, 8, '#d02010'],
      parlak: (x) => { x.fillStyle = 'rgba(120,255,240,.25)'; x.beginPath(); x.ellipse(130, cy - 30, 70, 30, 0, 0, 7); x.fill(); }, parlama: .7,
    });
  }
  // ---------- 4. aşama dekorları ----------
  function tasDoku(x, w, h, yogun) {     // taş yüzeyi: lekeler, benekler, gözenekler
    for (let i = 0; i < 30; i++) { const r = RR(.05, .18) * w, px = RR(0, w), py = RR(0, h), g = x.createRadialGradient(px, py, 0, px, py, r), c = rs() < .5 ? '255,245,225' : rs() < .5 ? '20,18,15' : '120,95,70';
      g.addColorStop(0, `rgba(${c},${RR(.06, .16)})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    for (let i = 0; i < w * h / yogun; i++) { x.fillStyle = rs() < .5 ? 'rgba(255,255,240,.1)' : 'rgba(0,0,0,.16)'; x.fillRect(rs() * w, rs() * h, RR(.8, 2.4), RR(.8, 2.4)); }
  }
  function yosunYama(x, px, py, r) {
    for (let j = 0; j < 8; j++) { const qx = px + RR(-r, r), qy = py + RR(-r * .4, r * .4), rr = r * RR(.3, .6), g = x.createRadialGradient(qx, qy, 0, qx, qy, rr);
      g.addColorStop(0, `rgba(${RR(65, 90) | 0},${RR(90, 110) | 0},${RR(45, 60) | 0},${RR(.3, .5)})`); g.addColorStop(1, 'rgba(75,95,55,0)'); x.fillStyle = g; x.fillRect(qx - rr, qy - rr, rr * 2, rr * 2); }
  }
  // Mağara: alçak, yuvarlak bir kaya; önünde karanlık bir ağız
  function magara() {
    const w = 360, h = 220;
    return tuval(w, h, (x) => {
      const dis = [];
      for (let i = 0; i <= 16; i++) { const a = Math.PI + i / 16 * Math.PI; dis.push([w / 2 + Math.cos(a) * w * .48 * RR(.9, 1.04), h - 6 + Math.sin(a) * h * .92 * RR(.88, 1.02) * (i === 0 || i === 16 ? .05 : 1)]); }
      const yol = () => { x.beginPath(); x.moveTo(dis[0][0], h); for (const [a, b] of dis) x.lineTo(a, b); x.lineTo(dis[16][0], h); x.closePath(); };
      yol(); x.fillStyle = '#5c5a54'; x.fill(); x.save(); yol(); x.clip();
      // yüzeyler: sol üst aydınlık, sağ alt gölgeli
      for (let i = 0; i < 16; i++) { const [ax, ay] = dis[i], [bx, by] = dis[i + 1], isk = Math.cos((i / 16) * Math.PI - .6);
        x.fillStyle = isk > 0 ? `rgba(255,248,230,${isk * .22})` : `rgba(0,0,0,${-isk * .3})`; x.beginPath(); x.moveTo(w * .45, h * .45); x.lineTo(ax, ay); x.lineTo(bx, by); x.closePath(); x.fill(); }
      tasDoku(x, w, h, 5);
      // ağız: koyu kemer, içe doğru kararır
      const ax = w * .5, aw = w * .2, ah = h * .5;
      const g = x.createRadialGradient(ax, h, 4, ax, h, ah * 1.1); g.addColorStop(0, 'rgba(4,6,6,1)'); g.addColorStop(.7, 'rgba(10,12,12,.95)'); g.addColorStop(1, 'rgba(20,20,18,.6)');
      x.fillStyle = g; x.beginPath(); x.moveTo(ax - aw, h); x.bezierCurveTo(ax - aw, h - ah * 1.1, ax + aw, h - ah * 1.1, ax + aw, h); x.closePath(); x.fill();
      x.strokeStyle = 'rgba(255,245,225,.18)'; x.lineWidth = 3; x.beginPath(); x.moveTo(ax - aw - 3, h); x.bezierCurveTo(ax - aw - 3, h - ah * 1.15, ax + aw + 3, h - ah * 1.15, ax + aw + 3, h); x.stroke();
      // çatlaklar ve yosun
      x.strokeStyle = 'rgba(20,18,15,.45)'; x.lineWidth = 1.3;
      for (let i = 0; i < 5; i++) { let px = RR(w * .15, w * .85), py = RR(h * .15, h * .6); x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 5; j++) { px += RR(-12, 12); py += RR(4, 12); x.lineTo(px, py); } x.stroke(); }
      for (let i = 0; i < 4; i++) yosunYama(x, RR(w * .2, w * .8), RR(h * .12, h * .35), RR(14, 26));
      const kg = x.createLinearGradient(0, 0, 0, h); kg.addColorStop(0, 'rgba(255,250,230,.1)'); kg.addColorStop(.65, 'rgba(0,0,0,0)'); kg.addColorStop(1, 'rgba(0,0,0,.5)');
      x.fillStyle = kg; x.fillRect(0, 0, w, h); x.restore();
    });
  }
  // Kale harabesi: taş bloklu kule, kırık burç, kemerli pencere, yosun
  function kale() {
    const w = 260, h = 340;
    return tuval(w, h, (x) => {
      const L = 40, R = 220, T = 62;
      const govde = () => { x.beginPath(); x.moveTo(L - 8, h); x.lineTo(L, T); for (let i = 0; i < 5; i++) { const x0 = L + i * 36; x.lineTo(x0, T - 26); x.lineTo(x0 + 20, T - 26); x.lineTo(x0 + 20, T); x.lineTo(x0 + 36, T); }
        // sağ üst kırık
        x.lineTo(R, T + 10); x.lineTo(R - 18, T + 2); x.lineTo(R - 4, T + 40); x.lineTo(R + 2, T + 36); x.lineTo(R + 8, h); x.closePath(); };
      govde(); x.fillStyle = '#6e6a60'; x.fill(); x.save(); govde(); x.clip();
      // taş bloklar
      for (let y = T - 26, r = 0; y < h; y += 20, r++) for (let px = L - 10 + (r % 2) * 16; px < R + 10; px += 32) {
        const c = RR(-18, 18) | 0; x.fillStyle = `rgb(${110 + c},${106 + c},${96 + c})`; x.fillRect(px + 1.5, y + 1.5, 29, 17);
        x.fillStyle = 'rgba(255,250,235,.12)'; x.fillRect(px + 1.5, y + 1.5, 29, 3); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(px + 1.5, y + 15.5, 29, 3); }
      tasDoku(x, w, h, 7);
      // pencereler: kemerli, karanlık
      for (const [px, py, pw, ph] of [[130, 120, 34, 58], [84, 220, 26, 42]]) {
        const g = x.createLinearGradient(0, py - ph, 0, py); g.addColorStop(0, '#0a0d0d'); g.addColorStop(1, '#1a1e1c');
        x.fillStyle = g; x.beginPath(); x.moveTo(px - pw / 2, py); x.lineTo(px - pw / 2, py - ph + pw / 2); x.arc(px, py - ph + pw / 2, pw / 2, Math.PI, 0); x.lineTo(px + pw / 2, py); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(200,195,180,.35)'; x.lineWidth = 3; x.stroke(); }
      // kapı: alt ortada kemer (balıklar girip çıkar gibi)
      x.fillStyle = '#080a0a'; x.beginPath(); x.moveTo(150, h); x.lineTo(150, h - 50); x.arc(170, h - 50, 20, Math.PI, 0); x.lineTo(190, h); x.closePath(); x.fill();
      // ışık: sol aydınlık, sağ gölge
      const g = x.createLinearGradient(L, 0, R, 0); g.addColorStop(0, 'rgba(255,248,230,.16)'); g.addColorStop(.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      const a = x.createLinearGradient(0, 0, 0, h); a.addColorStop(.6, 'rgba(0,0,0,0)'); a.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = a; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 7; i++) yosunYama(x, RR(L, R), rs() < .5 ? RR(T - 20, T + 10) : RR(h * .7, h - 10), RR(12, 24));
      x.restore();
      // dipte devrilmiş taşlar
      for (const [px, py, r] of [[22, h - 8, 12], [236, h - 6, 10], [210, h - 4, 7]]) { x.fillStyle = '#5e5a52'; x.beginPath(); x.ellipse(px, py, r * 1.3, r, RR(0, 1), 0, 7); x.fill(); x.fillStyle = 'rgba(255,250,235,.15)'; x.beginPath(); x.ellipse(px - 2, py - r * .4, r * .8, r * .4, 0, 0, 7); x.fill(); }
    });
  }
  function karidesTex() {
    return tuval(150, 100, (x) => {
      const cy = 52;
      x.lineCap = 'round';
      x.strokeStyle = 'rgba(255,175,150,.85)'; x.lineWidth = 2.4;             // bıyıklar: küçükken de seçilsin
      x.beginPath(); x.moveTo(126, cy - 10); x.bezierCurveTo(138, cy - 34, 110, cy - 48, 66, cy - 46); x.stroke();
      x.beginPath(); x.moveTo(128, cy - 8); x.bezierCurveTo(146, cy - 20, 148, cy - 4, 147, cy + 12); x.stroke();
      x.strokeStyle = 'rgba(235,110,90,.85)'; x.lineWidth = 2.6;              // yürüme bacakları
      for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(110 - i * 9, cy + 7); x.quadraticCurveTo(106 - i * 9, cy + 18, 101 - i * 9, cy + 26); x.stroke(); }
      x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(70 - i * 8, cy + 11); x.lineTo(67 - i * 8, cy + 19); x.stroke(); }
      x.fillStyle = 'rgba(220,60,45,.6)'; x.beginPath(); x.moveTo(36, cy + 12); x.lineTo(12, cy + 1); x.quadraticCurveTo(8, cy + 15, 14, cy + 28); x.closePath(); x.fill();
      const yol = () => { x.beginPath(); x.moveTo(134, cy - 4); x.quadraticCurveTo(132, cy - 18, 110, cy - 20); x.quadraticCurveTo(80, cy - 24, 58, cy - 14); x.quadraticCurveTo(40, cy - 6, 34, cy + 12);
        x.quadraticCurveTo(44, cy + 16, 56, cy + 12); x.quadraticCurveTo(84, cy + 12, 112, cy + 10); x.quadraticCurveTo(130, cy + 8, 134, cy - 4); x.closePath(); };
      yol(); const g = x.createLinearGradient(0, cy - 22, 0, cy + 14); g.addColorStop(0, 'rgba(235,70,50,.85)'); g.addColorStop(.5, 'rgba(225,95,80,.5)'); g.addColorStop(1, 'rgba(200,40,30,.75)');
      x.fillStyle = g; x.fill(); x.save(); yol(); x.clip();                                 // yarı saydam gövde
      x.strokeStyle = 'rgba(120,40,20,.55)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(128, cy - 4); x.quadraticCurveTo(84, cy - 10, 42, cy + 6); x.stroke();   // bağırsak
      for (let i = 0; i < 45; i++) { x.fillStyle = rs() < .55 ? `rgba(150,15,8,${R(.3, .6)})` : `rgba(255,190,170,${R(.25, .45)})`; x.beginPath(); x.arc(R(36, 134), cy + R(-22, 14), R(1, 2.6), 0, 7); x.fill(); }
      x.strokeStyle = 'rgba(110,15,8,.4)'; x.lineWidth = 1.2;
      for (const sx of [96, 84, 72, 61, 51, 43]) { x.beginPath(); x.moveTo(sx, cy - 24); x.quadraticCurveTo(sx - 3, cy - 4, sx + 2, cy + 14); x.stroke(); }
      x.strokeStyle = 'rgba(255,230,220,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(128, cy - 12); x.quadraticCurveTo(84, cy - 22, 48, cy - 8); x.stroke();
      x.restore();
      x.strokeStyle = 'rgba(140,25,15,.6)'; x.lineWidth = 1.4; yol(); x.stroke();
      x.fillStyle = 'rgba(225,60,40,.9)'; x.beginPath(); x.moveTo(132, cy - 8); x.lineTo(146, cy - 6); x.lineTo(132, cy - 2); x.fill();
      x.fillStyle = '#100605'; x.beginPath(); x.arc(124, cy - 10, 3.4, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.arc(123, cy - 11, 1.1, 0, 7); x.fill();
    });
  }
  function salyangozTex() { // boynuzlu salyangoz (Planorbis), yandan
    return tuval(80, 64, (x) => {
      x.fillStyle = 'rgba(120,95,85,.85)'; x.beginPath(); x.ellipse(40, 54, 30, 6, 0, 0, 7); x.fill();               // ayak
      x.strokeStyle = 'rgba(120,95,85,.9)'; x.lineWidth = 2.4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(66, 50); x.lineTo(76, 38); x.moveTo(64, 50); x.lineTo(72, 36); x.stroke();                    // dokunaçlar
      const g = x.createRadialGradient(34, 26, 3, 38, 32, 26); g.addColorStop(0, '#d0734a'); g.addColorStop(.6, '#9c3d22'); g.addColorStop(1, '#5a2012');
      x.fillStyle = g; x.beginPath(); x.arc(38, 32, 24, 0, 7); x.fill();
      x.strokeStyle = 'rgba(40,12,6,.55)'; x.lineWidth = 2; x.beginPath();
      for (let a = 0; a < 14; a += .1) { const r = 22 * Math.exp(-a * .17); const px = 38 + Math.cos(a) * r, py = 32 + Math.sin(a) * r; a ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
      x.fillStyle = 'rgba(255,230,210,.35)'; x.beginPath(); x.ellipse(30, 20, 8, 4, -.6, 0, 7); x.fill();
    });
  }
  function yemTex() {
    return {
      pul: tuval(24, 24, (x) => { x.fillStyle = 'rgba(214,150,70,.95)'; x.beginPath(); x.moveTo(3, 8); x.lineTo(14, 2); x.lineTo(22, 12); x.lineTo(12, 22); x.lineTo(4, 17); x.closePath(); x.fill(); x.fillStyle = 'rgba(170,60,30,.6)'; x.fillRect(8, 8, 5, 4); x.fillStyle = 'rgba(120,150,60,.5)'; x.fillRect(13, 13, 4, 4); }),
      tablet: tuval(24, 24, (x) => { const g = x.createRadialGradient(9, 9, 1, 12, 12, 11); g.addColorStop(0, '#b8a070'); g.addColorStop(1, '#5c4a2c'); x.fillStyle = g; x.beginPath(); x.ellipse(12, 12, 11, 8, 0, 0, 7); x.fill(); }),
      artemia: tuval(24, 24, (x) => { x.fillStyle = 'rgba(200,60,40,.9)'; x.beginPath(); x.ellipse(12, 12, 9, 3, .4, 0, 7); x.fill(); }),
    };
  }
  function pecTex(renk) {
    return tuval(48, 28, (x) => {
      const g = x.createLinearGradient(0, 0, 48, 0); g.addColorStop(0, rgba(renk, .55)); g.addColorStop(1, rgba(renk, .15));
      x.fillStyle = g; x.beginPath(); x.moveTo(46, 14); x.quadraticCurveTo(20, -2, 2, 8); x.quadraticCurveTo(10, 16, 2, 22); x.quadraticCurveTo(20, 28, 46, 14); x.fill();
      isinlar(x, 46, 14, [[4, 9], [6, 14], [4, 20]], 0xffffff, .2);
    });
  }

  // ---------- bitki dokuları ----------
  function serit(uz, gen, r1, r2, ucYuvarlak = true) { // vallisneria şeridi (soldan dibe, sağ uç)
    return tuval(uz, gen, (x, w, h) => {
      x.beginPath(); x.moveTo(0, h * .25); x.lineTo(w - h, h * .05); x.quadraticCurveTo(w, h * .5, w - h, h * .95); x.lineTo(0, h * .75); x.closePath();
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, rgba(r2, .95)); g.addColorStop(.5, rgba(r1, .95)); g.addColorStop(1, rgba(r2, .95));
      x.fillStyle = g; x.fill(); x.save(); x.clip();
      x.strokeStyle = 'rgba(220,255,200,.18)'; x.lineWidth = 1; for (const y of [.35, .5, .65]) { x.beginPath(); x.moveTo(0, h * y); x.lineTo(w, h * y); x.stroke(); }
      const u = x.createLinearGradient(0, 0, w, 0); u.addColorStop(0, 'rgba(20,30,10,.55)'); u.addColorStop(.3, 'rgba(0,0,0,0)'); u.addColorStop(.75, 'rgba(255,255,190,.12)'); u.addColorStop(.97, 'rgba(230,220,120,.25)'); u.addColorStop(1, 'rgba(140,120,50,.5)');
      x.fillStyle = u; x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, w, h); x.restore();
    });
  }
  // Gövdeli bitki (Hygrophila): ince gövde, karşılıklı küçük yapraklar; uçlara doğru kızıla döner
  function govde(uz, gen, r1, r2, uc) {
    return tuval(uz, gen, (x, w, h) => {
      const cy = h / 2;
      x.strokeStyle = rgba(r2, .95); x.lineWidth = Math.max(1.5, h * .06); x.beginPath(); x.moveTo(0, cy); x.lineTo(w - 4, cy); x.stroke();
      for (let px = 10; px < w - 6; px += 13) {
        const t = px / w, L = h * .46 * (.75 + .25 * Math.sin(t * 3)) * (t > .85 ? (1 - t) * 6 : 1), r = Math.round(((r1 >> 16) & 255) + ((((uc >> 16) & 255) - ((r1 >> 16) & 255)) * t * t)), g = Math.round(((r1 >> 8) & 255) * (1 - t * t * .5)), b = (r1 & 255);
        const renk = `rgba(${r},${g},${b},.92)`;
        for (const yon of [-1, 1]) {
          x.save(); x.translate(px, cy); x.rotate(yon * -1.1 + .35); x.fillStyle = renk; x.beginPath(); x.ellipse(L * .5, 0, L * .5, L * .16, 0, 0, 7); x.fill();
          x.strokeStyle = 'rgba(230,255,190,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(1, 0); x.lineTo(L * .9, 0); x.stroke(); x.restore();
        }
      }
    });
  }
  // Albüm için bitki resmi (düz tuval, doku değil)
  function bitkiOnizleme(t) {
    const c = document.createElement('canvas'); c.width = 96; c.height = 60; const x = c.getContext('2d');
    x.lineCap = 'round';
    const yap = (bx, by, uz, aci, gen, renk) => { x.save(); x.translate(bx, by); x.rotate(aci); x.fillStyle = renk; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(gen, -uz * .5, 0, -uz); x.quadraticCurveTo(-gen, -uz * .5, 0, 0); x.fill(); x.restore(); };
    x.fillStyle = '#c9b48a'; x.fillRect(16, 54, 64, 4);
    if (t === 'val') for (let i = 0; i < 9; i++) { x.strokeStyle = ['#7fbf55', '#5f9a3a', '#9fd06a'][i % 3]; x.lineWidth = 2.4; x.beginPath(); x.moveTo(40 + i * 2, 55); x.quadraticCurveTo(30 + i * 5, 30, 34 + i * 4 + (i % 2 ? 8 : -6), 4 + (i % 3) * 4); x.stroke(); }
    else if (t === 'kilic') for (let i = 0; i < 11; i++) { const a = (i / 10 - .5) * 2.2; yap(48, 55, 34 + 12 * Math.cos(a), a * .8, 7, ['#6aa848', '#4f8a34', '#86c060'][i % 3]); }
    else if (t === 'govdeli') for (const [bx, h] of [[36, 46], [46, 52], [56, 42], [62, 36]]) {
      x.strokeStyle = '#3d6a28'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(bx, 55); x.lineTo(bx, 55 - h); x.stroke();
      for (let y = 50; y > 55 - h; y -= 5) { const k = (55 - y) / h; x.fillStyle = `rgb(${Math.round(90 + 140 * k * k)},${Math.round(160 - 60 * k * k)},70)`; x.beginPath(); x.ellipse(bx - 4, y, 4, 1.5, -.4, 0, 7); x.ellipse(bx + 4, y - 1, 4, 1.5, .4, 0, 7); x.fill(); }
    }
    else for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.4; yap(48, 55, 20, a * .7, 6, ['#8a7a4a', '#6f7a3a', '#a08850'][i % 3]); }
    return c;
  }
  function yaprak(uz, gen, r1, r2, sap = .3, dalgali = false) { // kılıç / kripto / eğrelti yaprağı
    return tuval(uz, gen, (x, w, h) => {
      const cy = h / 2, s = w * sap;
      x.fillStyle = rgba(r2, .9); x.fillRect(0, cy - h * .06, s + 4, h * .12);
      x.beginPath(); x.moveTo(s, cy);
      const n = 12; const ust = [], alt = [];
      for (let i = 0; i <= n; i++) { const t = i / n, px = s + (w - s) * t, yr = Math.sin(Math.PI * Math.pow(t, .75)) * h * .47 * (dalgali ? 1 + .12 * Math.sin(t * 40) : 1); ust.push([px, cy - yr]); alt.push([px, cy + yr]); }
      for (const [a, b] of ust) x.lineTo(a, b); for (const [a, b] of alt.reverse()) x.lineTo(a, b); x.closePath();
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, rgba(r2, .95)); g.addColorStop(.5, rgba(r1, .97)); g.addColorStop(1, rgba(r2, .95));
      x.fillStyle = g; x.fill(); x.save(); x.clip();
      x.strokeStyle = 'rgba(230,255,190,.22)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(s, cy); x.lineTo(w, cy); x.stroke();
      x.strokeStyle = 'rgba(230,255,190,.07)'; x.lineWidth = 1;
      for (let px = s + 8; px < w - 6; px += 9) { x.beginPath(); x.moveTo(px, cy); x.quadraticCurveTo(px + 8, cy - h * .2, px + 16, cy - h * .45); x.moveTo(px, cy); x.quadraticCurveTo(px + 8, cy + h * .2, px + 16, cy + h * .45); x.stroke(); }
      const u = x.createLinearGradient(0, 0, w, 0); u.addColorStop(0, 'rgba(10,25,5,.45)'); u.addColorStop(sap + .1, 'rgba(0,0,0,.1)'); u.addColorStop(.7, 'rgba(255,255,210,.1)'); u.addColorStop(1, 'rgba(120,110,40,.25)');
      x.fillStyle = u; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 10; i++) { x.fillStyle = `rgba(${rs() < .5 ? '90,70,20' : '200,230,150'},${R(.06, .16)})`; x.beginPath(); x.ellipse(R(s, w), R(0, h), R(2, 6), R(1, 3), 0, 0, 7); x.fill(); }
      const k = x.createLinearGradient(0, 0, 0, h); k.addColorStop(0, 'rgba(0,0,0,.25)'); k.addColorStop(.15, 'rgba(0,0,0,0)'); k.addColorStop(.85, 'rgba(0,0,0,0)'); k.addColorStop(1, 'rgba(0,0,0,.25)');
      x.fillStyle = k; x.fillRect(0, 0, w, h); x.restore();
    });
  }

  return { tuval, rgba, rs, RR, R, kl, karis, renkKaris, carp, tohumla: (n) => { tohum = n; }, noktaTex, kabarcikTex, isinlar,
    govde, bitkiOnizleme, modla, efsane, LEPISTES_RENK, lepistesErkek, lepistesDisi, neon, melek, copcu, corydoras, platy, molly, rasbora, beta, gurami, diskus, magara, kale, karidesTex, salyangozTex, yemTex, pecTex, serit, yaprak };
};
