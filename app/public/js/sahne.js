'use strict';
// Akvaryum sahnesi: sunucudaki durumu gerçekçi biçimde canlandırır.
// Görsel hareket (yüzme, kabarcık, yem tanesi) tarayıcıda; canlıların kendisi sunucudan gelir.
AKV.Sahne = function (app, ayar) {
  const P = PIXI, GL = ayar.GL, AZ = ayar.AZ;
  const C = AKV.cizimKur(P, GL);
  const { tuval, rgba, rs, RR, R, kl, karis, renkKaris, carp } = C;

  // Sunucudaki türlerin görsel bilgisi: erişkin ağırlık [dişi, erkek] (g) ve boy (cm)
  const TUR = {
    lepistes: { M: [.6, .25], cm: [4.8, 3.2], olgunE: 50, y: [.08, .6], hiz: 3, cevik: 2 },
    neon: { M: [.3, .22], cm: [3.4, 3.2], y: [.3, .72], hiz: 3, cevik: 2.6, suru: true },
    melek: { M: [30, 35], cm: [13, 13.5], y: [.25, .65], hiz: 1.8, cevik: 1 },
    copcu: { M: [15, 20], cm: [9, 10.5], dip: true, hiz: .9, cevik: 1.2 },
    karides: { M: [.18, .1], cm: [2.5, 2.1] },
    corydoras: { M: [5, 4], cm: [7, 6], dip: true, hiz: 1.5, cevik: 1.8 },
    platy: { M: [1.5, 1], cm: [5.5, 4.5], y: [.2, .7], hiz: 2.4, cevik: 1.8 },
    molly: { M: [4, 3], cm: [8, 7], y: [.12, .6], hiz: 2.2, cevik: 1.5 },
    kardinal: { M: [.4, .3], cm: [4, 3.8], y: [.35, .75], hiz: 3, cevik: 2.6, suru: true },
    rasbora: { M: [.6, .5], cm: [4.5, 4.2], y: [.2, .6], hiz: 3, cevik: 2.4, suru: true },
    beta: { M: [2.5, 3], cm: [5.5, 6.5], y: [.05, .45], hiz: 1.5, cevik: 1.3, kovalar: true },
    gurami: { M: [2, 2.2], cm: [4.5, 5], y: [.08, .5], hiz: 1.6, cevik: 1.2 },
    diskus: { M: [80, 100], cm: [14, 15], y: [.3, .65], hiz: 1.6, cevik: .9 },
  };
  const BUYUT = 1.4;   // ekranda seçilebilsinler diye balıklar gerçeğinden biraz iri çizilir

  // ---- kalıcı durum (ekran boyutu değişince sahne yeniden kurulur, bunlar kalır) ----
  let durum = null, ek = null, alindi = 0, sonYemT = null, elYem = null, secId = null;
  let isik = ayar.saat === 'gece' ? 0 : 1, kalite = ayar.kalite;
  let sahne = null, kayHiz = 0, surukle = false;
  const dokuOnbellek = new Map();
  function doku(anahtar, yap) { let d = dokuOnbellek.get(anahtar); if (!d) { d = yap(); dokuOnbellek.set(anahtar, d); } return d; }

  // Doku: tür + taban renk (tb) + nadir renk (nr) ya da efsanevi (ef). Sunucu belirler, burada sadece çizilir.
  function balikDokusu(f) {
    if (f.ef) return doku('ef-' + f.ef, () => C.efsane(f.ef));
    const T = TUR[f.t], m = /^(altin|albino|mavi|platin)$/.test(f.nr || '') ? f.nr : '', M = (k, yap) => doku(k + m, () => C.modla(m, yap));
    const v = f.tb ?? f.id;
    if (f.t === 'lepistes') {
      const erkek = !f.disi && f.yas >= T.olgunE;
      return erkek ? M('lepE' + v % 4, () => C.lepistesErkek(C.LEPISTES_RENK[v % 4])) : M('lepD' + v % 3, () => C.lepistesDisi(C.LEPISTES_RENK[v % 3]));
    }
    const e = !f.disi;
    switch (f.t) {
      case 'platy': return M('platy' + v % 2, () => C.platy(v % 2));
      case 'molly': return M('molly' + v % 2 + e, () => C.molly(v % 2, e));
      case 'beta': return M('beta' + v % 3, () => C.beta(v % 3));
      case 'gurami': return M('gurami' + e, () => C.gurami(e));
      case 'kardinal': return M('kardinal', () => C.neon(true));
    }
    return M(f.t, () => ({ neon: C.neon, melek: C.melek, copcu: C.copcu, corydoras: C.corydoras, rasbora: C.rasbora, diskus: C.diskus })[f.t]());
  }
  const karidesDokusu = (f) => { const m = /^(altin|mavi)$/.test(f.nr || '') ? f.nr : ''; return doku('karides' + m, () => C.modla(m, C.karidesTex)); };
  // Albüm için küçük resim (tuval): arayüz kullanır
  AKV.bitkiResmi = (t) => C.bitkiOnizleme(t);
  AKV.balikResmi = (f) => { try { const t = f.t === 'karides' ? karidesDokusu(f) : balikDokusu(f).ana; return t.source.resource; } catch { return null; } };
  const serbest = (b) => !(b.selam > 0 || b.merak > 0 || b.gelis > 0);
  function boyCm(f) { const T = TUR[f.t], i = f.disi ? 0 : 1; return Math.max(.5, T.cm[i] * Math.cbrt(Math.max(f.m, 1e-4) / T.M[i])); }

  // Işık programı: açılışta ve kapanışta 20 dakikada yavaşça değişir
  function isikSeviye() {
    if (ayar.saat === 'gece') return 0; if (ayar.saat === 'gunduz') return 1;
    if (!durum || !ek) return 1;
    const h = (ek.saat + (performance.now() - alindi) / 3.6e6) % 24, b = durum.isik.bas, s = durum.isik.sure;
    const e = (h - b + 24) % 24; if (e >= s) return 0;
    const r = 1 / 3; return kl(Math.min(e / r, (s - e) / r), 0, 1) * Math.min(1, durum.isik.guc ?? 1);
  }

  // ---- ışık ağı (kostik) gölgelendiricisi: kendi kodumuz, animasyonlu Voronoi + gürültü ----
  const KOSTIK = `
uniform float uZaman; uniform float uCm; uniform float uArka; uniform float uAlt; uniform vec3 uRenk; uniform float uGuc;
vec2 h2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float ag(vec2 x, float t){ vec2 n = floor(x), f = fract(x); float d1 = 8.0, d2 = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 o = h2(n + g); o = 0.5 + 0.42 * sin(t + 6.2831 * o); vec2 r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; } }
  return sqrt(d2) - sqrt(d1); }
float nz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453), b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
  float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453), d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }
float kostik(vec2 px){
  float taban = smoothstep(uArka - uCm * 2.5, uArka + uCm * 1.5, px.y);
  vec2 p = vec2(px.x, uArka + (px.y - uArka) * mix(1.0, 3.0, taban)) / (uCm * 4.5);
  float t = uZaman;
  p += 0.6 * (vec2(nz(p * 0.7 + vec2(t * 0.23, -t * 0.17)), nz(p * 0.7 + vec2(-t * 0.19, t * 0.21) + 5.2)) - 0.5);
  float a = ag(p, t * 1.25), b = ag(p * 1.3 + 3.7, t * 1.5 + 2.0);
  float l1 = 1.0 - smoothstep(0.0, 0.3, a), l2 = 1.0 - smoothstep(0.0, 0.26, b);
  float c = l1 * l1 * 0.45 + l2 * l2 * 0.4 + pow(l1 * l2, 1.4) * 1.1;
  return c * mix(0.12, 1.0, smoothstep(0.3, 0.75, nz(p * 0.3 + vec2(t * 0.07, -t * 0.05))));
}`;
  const VERT = `in vec2 aPosition; in vec2 aUV; out vec2 vUV; out vec2 vPos;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(){ mat3 m = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix; gl_Position = vec4((m * vec3(aPosition, 1.0)).xy, 0.0, 1.0); vUV = aUV; vPos = aPosition; }`;
  const FRAG_TABAN = `precision mediump float; in vec2 vUV; in vec2 vPos;${KOSTIK}
void main(){ float k = kostik(vPos) * uGuc * 0.5 * (1.0 - 0.35 * smoothstep(uArka, uAlt, vPos.y)); gl_FragColor = vec4(uRenk * k, 0.0); }`;
  const FRAG_NESNE = `precision mediump float; in vec2 vUV; in vec2 vPos; uniform sampler2D uMaske;${KOSTIK}
void main(){ float m = texture(uMaske, vUV).a; float k = kostik(vPos) * uGuc * 0.45 * m; gl_FragColor = vec4(uRenk * k, 0.0); }`;
  function dortgen(x0, y0, x1, y1) { return new P.Geometry({ attributes: { aPosition: [x0, y0, x1, y0, x1, y1, x0, y1], aUV: [0, 0, 1, 0, 1, 1, 0, 1] }, indexBuffer: [0, 1, 2, 0, 2, 3] }); }

  // =====================================================================
  function kur() {
    if (sahne) { app.ticker.remove(sahne.guncelle); app.stage.removeChildren().forEach(c => c.destroy({ children: true })); for (const t of sahne.dokular) t.destroy(true); }
    C.tohumla(11);
    const EW = app.screen.width, H = app.screen.height, W = Math.max(EW, Math.round(H * 1.25));
    const hacim = durum?.V || 100;
    const cm = W / (80 * Math.cbrt(hacim / 100));        // 100 L tank ≈ 80 cm; büyük tankta her şey orantılı küçülür, tank genişler
    const YUZEY = H * .075, ARKA = H * .79, ON = H * .985;
    const tabanY = z => ARKA + (ON - ARKA) * z;
    const sis = z => renkKaris(0x6f9fae, 0xffffff, Math.pow(kl(z, 0, 1), .8));
    const sDoku = [];                                    // bu sahneye özel (boyuta bağlı) dokular
    const tv = (w, h, f, mip) => { const t = tuval(w, h, f, mip); sDoku.push(t); return t; };
    const kok = new P.Container(); kok.x = -(W - EW) / 2; app.stage.addChild(kok);
    let zaman = 0;

    // ---- arka plan: su, en arkada bulanık koyu kaya ve bitki silüetleri ----
    kok.addChild(new P.Sprite(tv(W, H, (x) => {
      const g = x.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0a1a20'); g.addColorStop(YUZEY / H * .96, '#132f38');
      g.addColorStop(YUZEY / H, '#4f9fae'); g.addColorStop(.3, '#2f7f92'); g.addColorStop(.6, '#1f6474'); g.addColorStop(ARKA / H, '#1b5260'); g.addColorStop(1, '#173f47');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const p = x.createRadialGradient(W * .38, YUZEY, 0, W * .38, YUZEY, W * .6); p.addColorStop(0, 'rgba(170,230,235,.35)'); p.addColorStop(1, 'rgba(170,230,235,0)');
      x.fillStyle = p; x.fillRect(0, YUZEY, W, H);
      const yan = x.createLinearGradient(0, 0, W, 0); yan.addColorStop(0, 'rgba(5,25,35,.45)'); yan.addColorStop(.25, 'rgba(5,25,35,0)'); yan.addColorStop(.75, 'rgba(5,25,35,0)'); yan.addColorStop(1, 'rgba(5,25,35,.5)');
      x.fillStyle = yan; x.fillRect(0, YUZEY, W, H);
      x.filter = 'blur(7px)';
      x.fillStyle = 'rgba(8,34,42,.75)'; x.beginPath(); x.moveTo(0, ARKA + 6);                // arka duvar: kaya sırtı
      for (let px = 0; px <= W + 40; px += 40) { const tep = (ARKA - YUZEY) * (.18 + .16 * Math.sin(px / W * 7.3 + 1) + .08 * Math.sin(px / W * 19)); x.lineTo(px, ARKA - tep * RR(.85, 1.1)); }
      x.lineTo(W, ARKA + 6); x.closePath(); x.fill();
      for (let i = 0; i < 18; i++) { const r = cm * RR(3, 8), px = RR(0, W), py = ARKA - RR(0, (ARKA - YUZEY) * .3); const rg = x.createRadialGradient(px, py - r * .3, 0, px, py, r); rg.addColorStop(0, 'rgba(40,80,88,.35)'); rg.addColorStop(1, 'rgba(40,80,88,0)'); x.fillStyle = rg; x.fillRect(px - r, py - r, r * 2, r * 2); }
      x.filter = 'blur(4px)';
      for (let i = 0; i < 110; i++) {                                                             // uzak bitki gölgeleri
        const bx = RR(0, W), bh = RR(.25, .65) * (ARKA - YUZEY), sw = RR(-1, 1) * cm * 3;
        x.strokeStyle = `rgba(14,58,50,${RR(.2, .4)})`; x.lineWidth = RR(.5, 1.3) * cm;
        x.beginPath(); x.moveTo(bx, ARKA + 4); x.quadraticCurveTo(bx + sw * .3, ARKA - bh * .5, bx + sw, ARKA - bh); x.stroke();
      }
      x.filter = 'none';
    }, false)));

    // ---- kum: arkaya doğru koyu, önde renkli çakıllar ----
    const kumUst = ARKA - cm * 1.2;
    kok.addChild(Object.assign(new P.Sprite(tv(W, H - kumUst, (x, w, h) => {
      const ust = (px) => cm * 1.2 + Math.sin(px / W * 6.0 + 1) * cm * .5 + Math.sin(px / W * 17) * cm * .15 - (px < W * .3 ? cm * .6 * (1 - px / (W * .3)) : 0);
      x.beginPath(); x.moveTo(0, h); for (let px = 0; px <= w; px += 8) x.lineTo(px, ust(px)); x.lineTo(w, h); x.closePath();
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4c5048'); g.addColorStop(.22, '#7a735c'); g.addColorStop(.55, '#b3a27e'); g.addColorStop(1, '#d4c19a');
      x.fillStyle = g; x.fill(); x.save(); x.clip();
      const renk = ['#efe3c4', '#bca57d', '#8c7a5c', '#d9cdb5', '#6d6455', '#f6efe0', '#a89272'];
      const adet = Math.min(60000, w * h / 9);
      for (let i = 0; i < adet; i++) { const y = rs() * h, t = y / h, s = .5 + t * 2.2 * rs(); x.fillStyle = renk[(rs() * renk.length) | 0]; x.globalAlpha = .25 + .5 * rs(); x.fillRect(rs() * w, y, s, s * .8); }
      x.globalAlpha = 1;
      const cakil = ['#b5562f', '#d9a441', '#7d8a96', '#f1ece0', '#2d2a28', '#9b6b4a', '#c47c5a', '#5f7a5a', '#e8d9b5', '#6a6f78'];
      for (let i = 0; i < Math.round(w / cm * 4); i++) {
        const t = Math.pow(RR(.15, 1), .7), y = h * t, r = cm * RR(.1, .32) * (.3 + .7 * t), px = RR(0, w);
        const cg = x.createRadialGradient(px - r * .3, y - r * .4, r * .1, px, y, r);
        cg.addColorStop(0, '#fff8ea'); cg.addColorStop(.35, cakil[(rs() * cakil.length) | 0]); cg.addColorStop(1, '#4a4234');
        x.fillStyle = cg; x.beginPath(); x.ellipse(px, y, r * 1.2, r * .85, RR(-.4, .4), 0, 7); x.fill();
      }
      x.strokeStyle = 'rgba(90,75,50,.12)'; x.lineWidth = cm * .25;
      for (let i = 0; i < 14; i++) { const y = h * RR(.3, .95), px = RR(-100, w); x.beginPath(); x.moveTo(px, y); x.quadraticCurveTo(px + cm * 6, y - cm * .3, px + cm * 12, y + cm * .1); x.stroke(); }
      const sisG = x.createLinearGradient(0, 0, 0, h * .4); sisG.addColorStop(0, 'rgba(22,62,70,.65)'); sisG.addColorStop(1, 'rgba(22,62,70,0)');
      x.fillStyle = sisG; x.fillRect(0, 0, w, h * .4);
      x.restore();
    }, false)), { y: kumUst }));

    // ---- kumdaki ışık ağı: nesnelerin ARKASINDA çizilir, üstlerine taşmaz ----
    let kU = null;
    const kostikKatman = new P.Container(); kok.addChild(kostikKatman);
    const tabanKostik = [];
    if (GL) {
      kU = new P.UniformGroup({ uZaman: { value: 0, type: 'f32' }, uCm: { value: cm, type: 'f32' }, uArka: { value: ARKA, type: 'f32' }, uAlt: { value: H, type: 'f32' },
        uRenk: { value: [1, .97, .85], type: 'vec3<f32>' }, uGuc: { value: 1, type: 'f32' } });
      const m = new P.Mesh({ geometry: dortgen(0, kumUst, W, H), shader: P.Shader.from({ gl: { vertex: VERT, fragment: FRAG_TABAN }, resources: { kU } }) });
      m.blendMode = 'add'; kostikKatman.addChild(m);
    } else {                                              // WebGL yoksa: kayan hazır desen
      const desen = tv(256, 256, (x) => { x.filter = 'blur(3px)'; x.strokeStyle = 'rgba(255,248,220,.6)'; x.lineWidth = 3;
        for (let i = 0; i < 40; i++) { const px = R(0, 256), py = R(0, 256); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + R(-40, 40), py + R(-40, 40), px + R(-60, 60), py + R(-60, 60)); x.stroke(); } });
      for (const yon of [1, -1]) { const t = new P.TilingSprite({ texture: desen, width: W, height: H - ARKA + cm * 2 }); t.y = ARKA - cm * 2; t.tileScale.set(cm * 9 / 256, cm * 3 / 256); t.blendMode = 'add'; t.alpha = .18; t.yon = yon; tabanKostik.push(t); kostikKatman.addChild(t); }
    }
    function nesneKostik(maske, x0, y0, w, h, z) {   // nesnenin üst yüzündeki ışık ağı
      if (!GL || !kU) return;
      const m = new P.Mesh({ geometry: dortgen(x0, y0, x0 + w, y0 + h), shader: P.Shader.from({ gl: { vertex: VERT, fragment: FRAG_NESNE }, resources: { kU, uMaske: maske.source, uMaskeOrnek: maske.source.style } }) });
      m.blendMode = 'add'; m.alpha = .5 + .5 * z; ekle(m, z + .0001);
    }

    const arkaK = new P.Container(); kok.addChild(arkaK);   // uzak bitkiler (tek bulanıklık geçişi)
    const bulanik = GL ? new P.BlurFilter({ strength: Math.max(1.5, cm * .09), quality: 2 }) : null;
    let hedefK = null;
    const golgeK = new P.Container(); kok.addChild(golgeK);
    const sahneK = new P.Container(); sahneK.sortableChildren = true; kok.addChild(sahneK);
    const ekle = (o, z) => { o.zIndex = z * 1000; sahneK.addChild(o); return o; };
    function temasGolgesi(x, y, w, h, a) { const s = new P.Sprite(C.noktaTex); s.anchor.set(.5); s.position.set(x, y); s.width = w; s.height = h; s.tint = 0x0a1410; s.alpha = a; golgeK.addChild(s); return s; }

    // ---- taşlar: yüzeyli, lekeli, tek tük mat yosun ----
    function kaya(cx, z, gen, yuk, renk, yosun) {
      const s = (.6 + .4 * z), w = gen * cm * s, h = yuk * cm * s;
      const n = 11, pts = [];
      for (let i = 0; i < n; i++) { const a = Math.PI + i / (n - 1) * Math.PI, r = RR(.78, 1.05); pts.push([w / 2 + 4 + Math.cos(a) * w / 2 * r, h + 4 + Math.sin(a) * h * r * (i == 0 || i == n - 1 ? .1 : 1)]); }
      const tx = w * RR(.4, .6) + 4, ty = h * RR(.25, .4);
      const yuzler = [];
      for (let i = 0; i < n - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], nx = (ax + bx) / 2 - tx, ny = (ay + by) / 2 - ty; yuzler.push([ax, ay, bx, by, kl((-nx * .6 - ny * .8) / Math.hypot(nx, ny), -1, 1)]); }
      const yol = (x) => { x.beginPath(); x.moveTo(pts[0][0], h + 8); for (const [a, b] of pts) x.lineTo(a, b); x.lineTo(pts[n - 1][0], h + 8); x.closePath(); };
      const tex = tv(w + 8, h + 8, (x) => {
        yol(x); x.fillStyle = rgba(renk, 1); x.fill(); x.save(); yol(x); x.clip();
        for (const [ax, ay, bx, by, isk] of yuzler) { x.fillStyle = isk > 0 ? `rgba(255,250,235,${isk * .28})` : `rgba(0,0,0,${-isk * .35})`; x.beginPath(); x.moveTo(tx, ty); x.lineTo(ax, ay); x.lineTo(bx, by); x.closePath(); x.fill(); }
        for (let i = 0; i < 26; i++) { const r = RR(.08, .25) * w, px = RR(0, w), py = RR(0, h) + 4, g = x.createRadialGradient(px, py, 0, px, py, r); const c = rs() < .5 ? '255,245,225' : rs() < .5 ? '20,18,15' : '120,95,70'; g.addColorStop(0, `rgba(${c},${RR(.06, .16)})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
        for (let i = 0; i < w * h / 4; i++) { x.fillStyle = rs() < .5 ? 'rgba(255,255,240,.1)' : 'rgba(0,0,0,.15)'; x.fillRect(rs() * w, rs() * h + 4, RR(.8, 2.4), RR(.8, 2.4)); }
        for (let i = 0; i < w * h / 900; i++) { const px = RR(0, w), py = RR(h * .2, h) + 4, r = RR(1.2, 3.5); x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(px, py, r, r * .7, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,250,230,.18)'; x.beginPath(); x.ellipse(px + .5, py + r * .6, r * .8, r * .3, 0, 0, 7); x.fill(); }
        x.strokeStyle = 'rgba(235,232,220,.35)'; x.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) { let px = RR(0, w), py = RR(h * .2, h); x.beginPath(); x.moveTo(px, py); for (let j = 0; j < 6; j++) { px += RR(4, 14); py += RR(-6, 6); x.lineTo(px, py); } x.stroke(); }
        const g = x.createLinearGradient(0, 0, 0, h + 8); g.addColorStop(0, 'rgba(255,250,230,.12)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
        x.fillStyle = g; x.fillRect(0, 0, w + 8, h + 8);
        // yosun: kenarda değil, üst yüzün içinde birkaç mat, düzensiz yama
        for (let k = 0; k < yosun; k++) {
          const i = 2 + ((rs() * (n - 5)) | 0), t = rs(), ex = karis(pts[i][0], pts[i + 1][0], t), ey = karis(pts[i][1], pts[i + 1][1], t);
          const mx = karis(ex, tx, RR(.25, .45)), my = karis(ey, ty, RR(.25, .45)) + h * .05, r = Math.min(w, h) * RR(.08, .16);
          for (let j = 0; j < 9; j++) { const px = mx + RR(-r, r), py = my + RR(-r * .5, r * .5), rr = r * RR(.3, .6), mg = x.createRadialGradient(px, py, 0, px, py, rr);
            mg.addColorStop(0, `rgba(${RR(70, 88) | 0},${RR(88, 104) | 0},${RR(48, 60) | 0},${RR(.22, .38)})`); mg.addColorStop(1, 'rgba(75,95,55,0)'); x.fillStyle = mg; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
          for (let j = 0; j < r * 3; j++) { x.fillStyle = `rgba(${RR(60, 95) | 0},${RR(85, 110) | 0},45,${RR(.15, .3)})`; x.fillRect(mx + RR(-r, r), my + RR(-r * .5, r * .5), 1.2, 1.2); }
        }
        x.restore();
      });
      const sp = new P.Sprite(tex); sp.anchor.set(.5, 1); const by = tabanY(z) + cm * .3 * s; sp.position.set(cx, by); sp.tint = sis(z);
      temasGolgesi(cx, tabanY(z), w * 1.15, h * .25, .5);
      ekle(sp, z);
      const maske = tv(w + 8, h + 8, (x) => { x.filter = 'blur(2px)';     // ışık alan üst yüzler
        for (const [ax, ay, bx, by2, isk] of yuzler) if (isk > .15 && Math.min(ay, by2) < h * .6) { x.fillStyle = `rgba(255,255,255,${Math.min(1, isk * 1.3)})`; x.beginPath(); x.moveTo(tx, ty); x.lineTo(ax, ay); x.lineTo(bx, by2); x.closePath(); x.fill(); } }, false);
      nesneKostik(maske, cx - (w + 8) / 2, by - (h + 8), w + 8, h + 8, z);
    }
    kaya(W * .13, .5, 22, 13, 0x5f5d58, 4);
    kaya(W * .22, .68, 11, 6, 0x7a7266, 1);
    kaya(W * .05, .75, 9, 7, 0x5e5a54, 1);
    kaya(W * .8, .45, 15, 9, 0x66625b, 3);
    kaya(W * .9, .7, 8, 4.5, 0x847b6e, 0);

    // ---- kütük: kıvrımlı, çatallı, açık-koyu kahve, lifli ----
    const kutuk = {};
    function kutukCiz(bx0, z, olc, ana) {
      const s = .6 + .4 * z, D = cm * s * olc, dallar = [];
      function dal(x, y, a, uz, k, kat, n = 16) {
        const pts = [{ x, y, k }]; let buk = RR(-.04, .04);
        for (let i = 1; i <= n; i++) {
          buk = kl(buk + RR(-.05, .05), -.09, .09); a += buk + RR(-.1, .1);
          x += Math.cos(a) * uz / n; y += Math.sin(a) * uz / n;
          const kk = k * (1 - i / n * .72); pts.push({ x, y, k: kk });
          if (kat > 0 && i > 3 && i < n - 3 && rs() < .17) dal(x, y, a + (rs() < .5 ? -1 : 1) * RR(.5, .95), uz * RR(.3, .55), kk * RR(.55, .75), kat - 1, 10);
        }
        dallar.push(pts); return pts;
      }
      const govde = dal(0, 0, -.36, D * 34, D * 2.5, 2);
      dal(govde[5].x, govde[5].y, -1.35, D * 19, D * 1.6, 1, 12);
      dal(0, 0, Math.PI + .25, D * 4, D * 1.2, 0, 5);
      dal(D * 2, D * .3, 2.6, D * 3.5, D * .9, 0, 5);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const d of dallar) for (const p of d) { x0 = Math.min(x0, p.x - p.k); y0 = Math.min(y0, p.y - p.k); x1 = Math.max(x1, p.x + p.k); y1 = Math.max(y1, p.y + p.k); }
      const m = 6, ox = -x0 + m, oy = -y0 + m, tw = x1 - x0 + m * 2, th = y1 - y0 + m * 2;
      const gec = (f) => { for (const d of dallar) for (let i = 1; i < d.length; i++) f(d[i - 1], d[i]); };
      const tex = tv(tw, th, (x) => {
        x.translate(ox, oy); x.lineCap = 'round'; x.lineJoin = 'round';
        const cz = (p, q, lw, renk, oy2 = 0) => { x.strokeStyle = renk; x.lineWidth = lw; x.beginPath(); x.moveTo(p.x, p.y + oy2); x.lineTo(q.x, q.y + oy2); x.stroke(); };
        gec((p, q) => cz(p, q, q.k * 2, '#22160d'));
        gec((p, q) => cz(p, q, q.k * 1.72, '#6a4a2e', -q.k * .06));
        gec((p, q) => { if (rs() < .55) cz(p, q, q.k * RR(.5, 1.2), `rgba(${RR(150, 190) | 0},${RR(112, 140) | 0},${RR(72, 95) | 0},${RR(.3, .55)})`, RR(-.5, .3) * q.k); });
        gec((p, q) => { const dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          for (let j = 0; j < 7; j++) { const o = RR(-.85, .85) * q.k; x.strokeStyle = rs() < .55 ? 'rgba(22,13,6,.55)' : 'rgba(195,155,110,.3)'; x.lineWidth = RR(.5, 1.5);
            x.beginPath(); x.moveTo(p.x + nx * o, p.y + ny * o); x.lineTo(q.x + nx * o * RR(.9, 1.1), q.y + ny * o * RR(.9, 1.1)); x.stroke(); } });
        gec((p, q) => cz(p, q, q.k * .45, 'rgba(220,185,140,.28)', -q.k * .55));
        gec((p, q) => cz(p, q, q.k * .7, 'rgba(0,0,0,.32)', q.k * .6));
        for (let i = 0; i < 7; i++) { const d = dallar[(rs() * dallar.length) | 0], p = d[1 + ((rs() * (d.length - 2)) | 0)], r = p.k * .55;
          const g = x.createRadialGradient(p.x, p.y, 1, p.x, p.y, r); g.addColorStop(0, 'rgba(15,8,4,.9)'); g.addColorStop(.55, 'rgba(120,85,55,.55)'); g.addColorStop(1, 'rgba(120,85,55,0)');
          x.fillStyle = g; x.beginPath(); x.ellipse(p.x, p.y, r, r * .7, RR(0, 3), 0, 7); x.fill(); }
      });
      const bx = bx0, by = tabanY(z) + cm * .9 * olc;
      const sp = new P.Sprite(tex); sp.position.set(bx - ox, by - oy); sp.tint = sis(z); ekle(sp, z);
      temasGolgesi(bx + D * 12, tabanY(z), D * 26, cm * 1.4, .45);
      const maske = tv(tw, th, (x) => { x.translate(ox, oy); x.lineCap = 'round'; x.filter = 'blur(2px)';     // sadece üst yüz
        gec((p, q) => { x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = q.k * .75; x.beginPath(); x.moveTo(p.x, p.y - q.k * .5); x.lineTo(q.x, q.y - q.k * .5); x.stroke(); }); }, false);
      nesneKostik(maske, bx - ox, by - oy, tw, th, z);
      if (ana) { kutuk.noktalar = []; for (const d of dallar) for (const p of d) if (p.y < -D * 2) kutuk.noktalar.push([bx + p.x, by + p.y]); kutuk.z = z; }
    }
    kutukCiz(W * .33, .38, 1, true);

    // ---- bitkiler: WebGL'de akıntıyla sallanır; canvas modunda bir kez çizilip sabit kalır ----
    const bitkiler = [], pisir = [];
    let bitkiOlcek = 1; const bitkiF = new Map();   // bitki numarası → kurulduğundan beri büyüme çarpanı
    function bitki(tex, x0, y0, uzunluk, aci, kivrim, n, z, renk, sallanma, profil) {
      const pts = Array.from({ length: n }, () => new P.Point());
      const b = { pts, x0, y0, L0: uzunluk, L: uzunluk, aci, kivrim, faz: RR(0, 6.28), A: sallanma, z };
      bitkiGuncelle(b, 0);
      const tint = carp(renk, sis(z));
      if (GL) { const ip = new P.MeshRope({ texture: tex, points: pts }); ip.tint = tint; bitkiler.push(b); if (hedefK) hedefK.addChild(ip); else ekle(ip, z); }
      else pisir.push({ pts: pts.map(p => [p.x, p.y]), gen: tex.height, tint, profil, z, arka: !!hedefK });
      return b;
    }
    function bitkiGuncelle(b, t) {
      const n = b.pts.length, seg = b.L / (n - 1);
      let x = b.x0, y = b.y0, a = b.aci;
      for (let i = 0; i < n; i++) {
        b.pts[i].set(x, y);
        const u = i / (n - 1);
        a += b.kivrim / n + b.A * Math.sin(t * .9 + b.faz + i * .32) * u * .09 + b.A * .02 * Math.sin(t * .37 + b.faz * 2);
        x += Math.sin(a) * seg; y -= Math.cos(a) * seg;
      }
    }
    const valT = C.serit(256, Math.max(5, Math.round(cm * .55)), 0x78b048, 0x3a7028); sDoku.push(valT);
    hedefK = arkaK;
    for (let k = 0; k < 6; k++) {
      const cx = W * (k / 5) * .9 + W * .05 + RR(-cm * 4, cm * 4), z = RR(.02, .12);
      for (let i = 0; i < 8; i++) bitki(valT, cx + RR(-cm * 2.5, cm * 2.5), tabanY(z) + cm * .4, (ARKA - YUZEY) * RR(.4, .85), RR(-.15, .15), RR(-.7, .7), 12, z, [0xb8e08a, 0x98c874, 0xd2e89a][i % 3], 1, 'serit');
    }
    hedefK = null;
    const kilT = C.yaprak(256, Math.round(cm * 2.6), 0x6aa848, 0x3d7a2c, .32); sDoku.push(kilT);
    const kokler = [];
    const egT = C.yaprak(200, Math.round(cm * 1.7), 0x3f7a2c, 0x1f4a1a, .15, true); sDoku.push(egT);
    for (let i = 0; i < 14; i++) { const [px, py] = kutuk.noktalar[(rs() * kutuk.noktalar.length) | 0]; bitki(egT, px, py, cm * RR(6, 11), RR(-1.1, 1.1), RR(-.5, .5), 7, kutuk.z + .03, [0xa0d080, 0x88c070][i % 2], .35, 'yaprak'); }
    const kripT = C.yaprak(180, Math.round(cm * 1.6), 0x6a7a3a, 0x3a4220, .35, true); sDoku.push(kripT);
    // ---- bitkiler (sunucudan, tek tek): konum, tür ve büyüklük sunucuda; yaprakların şekli bitkinin numarasıyla sabit ----
    const govT = C.govde(256, Math.round(cm * 1.3), 0x6aa848, 0x3d6a28, 0xe05a3a); sDoku.push(govT);
    const BMAX = { val: 14, kilic: 34, govdeli: 16, kripto: 9 };
    for (const p of durum?.oyun?.bitkiler || []) {
      C.tohumla(1000 + p.id * 13);
      const x = W * p.x, z = p.z, f = kl(p.m / BMAX[p.t], .2, 1.3), sk = Math.sqrt(f), olc = (b) => { b.pid = p.id; b.f0 = f; };
      if (p.t === 'val') { kokler.push([x, z]); const n = 3 + Math.round(6 * Math.min(1, f)); for (let i = 0; i < n; i++) olc(bitki(valT, x + RR(-cm * 1.4, cm * 1.4) * sk, tabanY(z) + cm * .4, (ARKA - YUZEY) * RR(.35, .75) * sk, RR(-.15, .15), RR(-.6, .6), 12, z, [0xb8e08a, 0x98c874, 0xd2e89a][i % 3], 1, 'serit')); }
      else if (p.t === 'kilic') {
        const n = 6 + Math.round(8 * Math.min(1, f));
        for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.2 + RR(-.1, .1); olc(bitki(kilT, x + RR(-cm, cm) * sk, tabanY(z) + cm * .2, cm * RR(16, 24) * sk * .95 * (1 - Math.abs(a) * .25), a * .45, a * 1.2, 9, z + RR(0, .02), [0xb8e090, 0x9ccf78, 0xd0eaa0][i % 3], .5, 'yaprak')); }
        temasGolgesi(x, tabanY(z), cm * 10 * sk, cm * 1.5, .35); kokler.push([x, z]);
      }
      else if (p.t === 'govdeli') { kokler.push([x, z]); const n = 3 + Math.round(3 * Math.min(1, f)); for (let i = 0; i < n; i++) olc(bitki(govT, x + RR(-cm * .9, cm * .9) * sk, tabanY(z) + cm * .3, (ARKA - YUZEY) * RR(.28, .55) * sk, RR(-.08, .08), RR(-.3, .3), 12, z + RR(0, .02), [0xd8f0b0, 0xc0e098, 0xe8f0c0][i % 3], .6, 'serit')); }
      else { kokler.push([x, z]); const n = 5 + Math.round(4 * Math.min(1, f)); for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2.4; olc(bitki(kripT, x + RR(-cm * .6, cm * .6) * sk, tabanY(z) + cm * .3, cm * RR(5.5, 9.5) * sk, a * .5, a * .9, 7, z + RR(0, .03), [0xd0b890, 0xb8c088, 0xa8b878][i % 3], .45, 'yaprak')); } }
    }
    if (!kokler.length) kokler.push([W * .5, .5]);
    // ---- dekor (dükkândan): sunucunun verdiği yer numarasına göre sabit yerlere ----
    const DEKOR_YER = {
      tas: [[.3, .86], [.68, .6], [.985, .5]],
      kutuk: [[.62, .78, .55], [.04, .3, .6]],
      magara: [[.52, .68]],
      kale: [[.49, .14]],
    };
    C.tohumla(23);
    for (const d of durum?.oyun?.dekor || []) {
      const y = DEKOR_YER[d.tur]?.[d.yer]; if (!y) continue;
      const [fx, z, olc] = y, x = W * fx;
      if (d.tur === 'tas') { kaya(x, z, 10, 6.5, 0x6a665e, 1); kaya(x + cm * 5, z + .05, 5.5, 3.5, 0x7d7569, 0); }
      else if (d.tur === 'kutuk') kutukCiz(x, z, olc, false);
      else if (d.tur === 'magara' || d.tur === 'kale') {
        const tex = doku(d.tur, () => C[d.tur]()), s = .6 + .4 * z, gen = (d.tur === 'kale' ? 19 : 20) * cm * s;
        const sp = new P.Sprite(tex); sp.anchor.set(.5, .97); sp.scale.set(gen / tex.width); sp.position.set(x, tabanY(z) + cm * .3 * s); sp.tint = sis(z);
        temasGolgesi(x, tabanY(z), gen * 1.1, cm * 1.4, .5); ekle(sp, z);
        if (d.tur === 'magara') kokler.push([x, z]);   // yavrular mağaranın önünde saklanır
      }
    }

    if (!GL) {                                            // canvas modu: bitkileri katman katman bir kez çiz
      const katman = (secim, hedef, z) => {
        const t = tv(W, H, (x) => {
          for (const b of pisir.filter(secim)) {
            const n = b.pts.length, sol = [], sag = [];
            for (let i = 0; i < n; i++) {
              const u = i / (n - 1), [px, py] = b.pts[i], [qx, qy] = b.pts[Math.min(n - 1, i + 1)], [rx, ry] = b.pts[Math.max(0, i - 1)];
              const dx = qx - rx, dy = qy - ry, L = Math.hypot(dx, dy) || 1;
              const g = b.profil === 'serit' ? b.gen * .45 * (u > .9 ? (1 - u) * 10 : 1) : (u < .3 ? b.gen * .05 : Math.sin(Math.PI * Math.pow((u - .3) / .7, .75)) * b.gen * .47);
              sol.push([px - dy / L * g, py + dx / L * g]); sag.push([px + dy / L * g, py - dx / L * g]);
            }
            x.beginPath(); x.moveTo(sol[0][0], sol[0][1]); for (const [a, c] of sol) x.lineTo(a, c); for (const [a, c] of sag.reverse()) x.lineTo(a, c); x.closePath();
            x.fillStyle = rgba(carp(0x5f9a3a, b.tint), .92); x.fill(); x.strokeStyle = rgba(carp(0x2f5a20, b.tint), .6); x.lineWidth = 1; x.stroke();
          }
        }, false);
        const sp = new P.Sprite(t); if (hedef) hedef.addChild(sp); else ekle(sp, z);
      };
      katman(b => b.arka, arkaK); katman(b => !b.arka && b.z < .6, null, .45); katman(b => !b.arka && b.z >= .6, null, .85);
    }

    // ---- balıklar ----
    const baliklar = new Map(), karidesler = new Map(), salyangozlar = [], yemler = [];
    const surler = {};   // her sürü türünün kendi merkezi
    const surAl = (t) => surler[t] || (surler[t] = { hx: W * R(.3, .7), hy: YUZEY + (ARKA - YUZEY) * .5, hz: .5, zam: 0 });
    let gece = isik < .4;
    function hedefSec(b) {
      const T = b.T;
      if (T.dip) { b.hz = RR(.35, .8); b.hx = RR(W * .05, W * .95); b.hy = tabanY(b.hz) - cm * .5; b.bekle = rs() < .6 ? RR(2, 8) : 0; return; }
      if (b.yavru) { const [kx, kz] = kokler[(rs() * kokler.length) | 0]; b.hx = kx + RR(-cm * 5, cm * 5); b.hz = kl(kz + RR(-.1, .1), .1, .95); b.hy = YUZEY + (ARKA - YUZEY) * RR(.55, .92); if (rs() < .4) b.bekle = RR(1, 5); return; }
      if (T.suru) { const sur = surAl(b.f.t); b.hx = sur.hx + b.sapma[0] * cm * (gece ? 4 : 6); b.hy = sur.hy + b.sapma[1] * cm * (gece ? 2.5 : 4); b.hz = kl(sur.hz + b.sapma[2], .1, .95); return; }
      b.hx = RR(W * .06, W * .94); b.hz = RR(.15, .95);
      b.hy = YUZEY + (ARKA - YUZEY) * (gece ? RR(.6, .9) : RR(T.y[0], T.y[1]));
      if (gece && rs() < .5) b.bekle = RR(4, 12);
    }
    function balikEkle(f, dogum) {
      const T = TUR[f.t], d = balikDokusu(f), c = new P.Container();
      let govde, parlak, pts = null;
      if (GL) { pts = Array.from({ length: 10 }, (_, i) => new P.Point(-d.w / 2 + d.w * i / 9, 0)); govde = new P.MeshRope({ texture: d.ana, points: pts }); parlak = new P.MeshRope({ texture: d.parlak, points: pts }); }
      else { govde = new P.Sprite(d.ana); govde.anchor.set(.5); parlak = new P.Sprite(d.parlak); parlak.anchor.set(.5); }
      parlak.blendMode = 'add'; parlak.alpha = 0;
      const pc = new P.Sprite(doku('pec' + d.pecR, () => C.pecTex(d.pecR))); pc.anchor.set(1, .5); pc.position.set(d.pec[0] - d.w / 2, d.pec[1] - d.h / 2);
      let hale = null;
      if (f.ef) { hale = new P.Sprite(C.noktaTex); hale.anchor.set(.5); const hb = f.ef === 'geceNeon' ? 2.6 : 1.5; hale.width = d.w * hb; hale.height = d.h * hb * 1.6; hale.tint = d.isik; hale.blendMode = 'add'; hale.alpha = 0; c.addChild(hale); }
      c.addChild(govde, parlak, pc);
      const b = { hale, f, T, d, c, pts, govde, parlak, pc, z: RR(.3, .9), vx: 0, vy: 0, yon: rs() < .5 ? -1 : 1, faz: RR(0, 6), egim: 0, bekle: 0, kivrim: 0, gorun: dogum ? 0 : 1, olum: 0, kap: 0,
        sapma: [RR(-1, 1), RR(-1, 1), RR(-.15, .15)], boy: boyCm(f) };
      b.yavru = b.boy < T.cm[0] * .4;
      hedefSec(b); b.x = b.hx; b.y = b.hy; b.z = b.hz;
      if (dogum) { const anne = [...baliklar.values()].find(o => o.f.t === f.t && o.f.disi && !o.yavru); if (anne) { b.x = anne.x + RR(-cm, cm); b.y = anne.y + RR(-cm, cm); b.z = anne.z; } }
      b.golge = temasGolgesi(b.x, tabanY(b.z), 10, 4, 0);
      if (f.ef) {   // efsanevi ilk kez görülüyor: soldan ışıltıyla süzülerek girer
        const an = 'akv-ef-' + f.id; let gor = true; try { gor = !!localStorage.getItem(an); localStorage.setItem(an, '1'); } catch {}
        if (!gor && !ayar.vitrin) { b.gelis = 8; b.x = -cm * 4; b.y = YUZEY + (ARKA - YUZEY) * .45; b.z = .85; b.hx = W * .5; b.hy = b.y; b.hz = .85; }
      }
      baliklar.set(f.id, b); ekle(c, b.z); return b;
    }
    function karidesEkle(f) {
      const s = new P.Sprite(karidesDokusu(f)); s.anchor.set(.5, .9);
      const k = { f, s, z: RR(.4, .9), x: RR(W * .05, W * .95), hx: 0, yon: rs() < .5 ? -1 : 1, faz: RR(0, 6), bekle: RR(0, 5), olum: 0 };
      k.hx = k.x; karidesler.set(f.id, k); ekle(s, k.z); return k;
    }
    function salyangozEkle() {
      const s = new P.Sprite(doku('salyangoz', C.salyangozTex)); s.anchor.set(.5, .95);
      const z = RR(.3, .95), o = { s, z, x: RR(W * .03, W * .97), yon: rs() < .5 ? -1 : 1, hiz: cm * RR(.15, .35) };
      s.scale.set(cm * BUYUT * .9 / 80 * (.6 + .4 * z)); s.tint = sis(.3 + .7 * z);
      salyangozlar.push(o); ekle(s, z);
    }

    // ---- yem taneleri: gerçek gibi süzülür, batar; balıklar kapar ----
    const yemD = doku('yem', C.yemTex);
    function yemDok(y) {
      const el = elYem && performance.now() - elYem.t < 8000 ? elYem : null; elYem = null;
      const merkez = el ? el.x : RR(W * .2, W * .8), yay = el ? cm * 2.5 : cm * 7, adet = y.tur === 'tablet' ? Math.max(1, Math.round(y.adet || 1)) : Math.round(kl((y.adet || 1) * 14, 6, 40));
      for (let i = 0; i < adet && yemler.length < 80; i++) {
        const s = new P.Sprite(yemD[y.tur] || yemD.pul); s.anchor.set(.5); const z = RR(.3, .9);
        const boy = cm * (y.tur === 'tablet' ? .9 : y.tur === 'artemia' ? .35 : RR(.25, .5)) * (.6 + .4 * z);
        s.width = boy; s.height = boy; s.rotation = R(0, 6); s.tint = sis(.3 + .7 * z);
        const o = { s, tur: y.tur, x: merkez + R(-yay, yay), y: YUZEY + R(0, cm * .4), z, vy: 0, yuzer: y.tur === 'pul' ? R(1.5, 6) : 0, faz: R(0, 6), dipte: 0, omur: 1 };
        if (y.tur !== 'pul') o.y = YUZEY + cm;
        yemler.push(o); ekle(s, z);
      }
    }
    function yemSil(o) { o.s.destroy(); yemler.splice(yemler.indexOf(o), 1); }

    // ---- kabarcıklar, su yüzeyi, huzmeler, parçacıklar, cam yosunu, kenar kararması ----
    const kabK = new P.Container(); kok.addChild(kabK);
    const tasX = W * .86, tasZ = .25;
    const tas = new P.Sprite(C.noktaTex); tas.anchor.set(.5); tas.position.set(tasX, tabanY(tasZ)); tas.width = cm * 3; tas.height = cm; tas.tint = 0x303838; ekle(tas, tasZ);
    const kabarciklar = [];
    // efsanevi gelişinin ışıltıları (en fazla 80)
    const parK = new P.Container(); kok.addChild(parK); const parilt = [];
    function parilti(x, y, renk) {
      if (parilt.length > 80) return;
      const sp = new P.Sprite(C.noktaTex); sp.anchor.set(.5); sp.blendMode = 'add'; sp.tint = renk; sp.width = sp.height = cm * R(.3, .9); sp.position.set(x, y); parK.addChild(sp);
      parilt.push({ sp, vx: R(-cm, cm) * .6, vy: R(-cm, cm) * .6, om: R(1.2, 2.4), o: 0 });
    }
    function kabarcik() {
      const s = new P.Sprite(C.kabarcikTex); s.anchor.set(.5); const r = cm * R(.08, .22);
      const b = { s, x: tasX + R(-cm * .6, cm * .6), y: tabanY(tasZ) - cm * .3, r, v: cm * R(14, 20) * (.7 + r / cm), faz: R(0, 6) };
      s.width = s.height = r * 2; kabK.addChild(s); kabarciklar.push(b);
    }
    const dalgaTex = tv(512, 64, (x, w, h) => {
      for (let i = 0; i < 46; i++) { x.strokeStyle = `rgba(220,250,255,${R(.1, .45)})`; x.lineWidth = R(1, 3); const y = R(4, h - 4), px = R(-60, w); x.beginPath(); x.moveTo(px, y); x.bezierCurveTo(px + 20, y - 6, px + 50, y + 6, px + R(60, 140), y); x.stroke(); }
    });
    const yz1 = new P.TilingSprite({ texture: dalgaTex, width: W, height: H * .06 }); yz1.y = YUZEY; yz1.alpha = .35; yz1.blendMode = 'add';
    const yz2 = new P.TilingSprite({ texture: dalgaTex, width: W, height: H * .045 }); yz2.y = YUZEY; yz2.alpha = .25; yz2.blendMode = 'add'; yz2.tileScale.set(1.6, .8);
    const cizgi = new P.Sprite(tv(4, 8, (x) => { const g = x.createLinearGradient(0, 0, 0, 8); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(235,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 4, 8); }, false));
    cizgi.width = W; cizgi.height = Math.max(3, H * .006); cizgi.y = YUZEY - cizgi.height / 2; cizgi.alpha = .7;
    kok.addChild(yz1, yz2, cizgi);

    const huzmeTex = tv(128, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in';
      const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.12, 'rgba(0,0,0,1)'); v.addColorStop(.5, 'rgba(0,0,0,.5)'); v.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = v; x.fillRect(0, 0, w, h);
    });
    const huzmeK = new P.Container(); kok.addChild(huzmeK);
    const huzmeler = [];
    for (let i = 0; i < 11; i++) {                         // 9 gündüz huzmesi + 2 ay huzmesi
      const ay = i >= 9, s = new P.Sprite(huzmeTex); s.anchor.set(.5, 0); s.blendMode = 'add'; s.tint = ay ? 0xa8c4ff : 0xfff6dc;
      s.width = cm * (ay ? RR(16, 26) : RR(4, 14)); s.height = (ARKA - YUZEY) * RR(.9, 1.25); s.rotation = ay ? RR(-.28, -.18) : RR(.12, .22);
      s.position.set(ay ? W * (.55 + (i - 9) * .12) : W * RR(.05, 1), YUZEY + s.width / 2 * Math.abs(Math.sin(s.rotation)) * .6);   // köşesi yüzeyin üstüne taşmasın
      huzmeler.push({ s, ay, a: (ay ? .3 : .16) * RR(.8, 1.1), faz: RR(0, 6), w: RR(.1, .3), x0: s.x });
      huzmeK.addChild(s);
    }
    const parcK = new P.Container(); kok.addChild(parcK);
    const parcalar = [];
    const parcSay = Math.round(kl(W * H / 14000, 40, 140) * (AZ ? .5 : 1));
    for (let i = 0; i < parcSay; i++) {
      const s = new P.Sprite(C.noktaTex); s.anchor.set(.5); const z = R(0, 1);
      s.width = s.height = cm * R(.05, .14) * (.5 + z); s.tint = 0xe8f0e0; s.alpha = R(.12, .4) * (.5 + .5 * z);
      parcalar.push({ s, x: R(0, W), y: R(YUZEY, ARKA), faz: R(0, 6), v: cm * R(.05, .2) }); parcK.addChild(s);
    }
    const camYosun = new P.Sprite(tv(512, 512, (x) => {            // camdaki yosun: miktarı sunucudan
      for (let i = 0; i < 900; i++) { const r = R(2, 14), px = R(0, 512), py = R(0, 512), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(${R(60, 90) | 0},${R(110, 140) | 0},40,${R(.15, .4)})`); g.addColorStop(1, 'rgba(70,120,40,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    }, false));
    camYosun.width = W; camYosun.height = ARKA - YUZEY + cm * 2; camYosun.y = YUZEY; camYosun.alpha = 0; kok.addChild(camYosun);
    const kenar = new P.Sprite(tv(256, 256, (x) => {
      const g = x.createRadialGradient(128, 120, 70, 128, 128, 182); g.addColorStop(0, 'rgba(0,8,12,0)'); g.addColorStop(.7, 'rgba(0,8,12,.25)'); g.addColorStop(1, 'rgba(0,8,12,.72)');
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    }, false)); kenar.width = EW; kenar.height = H; app.stage.addChild(kenar);

    // ---- sunucu durumunu sahneye uygula ----
    function uygula(ilk) {
      if (!durum) return;
      const var1 = new Set();
      for (const f of durum.b) {
        var1.add(f.id);
        if (f.t === 'karides') { const k = karidesler.get(f.id) || karidesEkle(f); k.f = f; continue; }
        if (!TUR[f.t]) continue;
        let b = baliklar.get(f.id);
        if (b && b.f.t === 'lepistes' && balikDokusu(f) !== b.d) { b.olum = 1; baliklar.delete(f.id); b = null; }   // erkek olgunlaştı: renkleri çıktı
        if (!b) b = balikEkle(f, !ilk && f.yas < 2);
        b.f = f; b.boy = boyCm(f); b.yavru = b.boy < b.T.cm[0] * .4;
      }
      for (const [id, b] of baliklar) if (!var1.has(id) && !b.olum) b.olum = 1e-3;
      for (const [id, k] of karidesler) if (!var1.has(id) && !k.olum) k.olum = 1e-3;
      const sHedef = Math.min(25, Math.round(durum.sal?.n || 0));
      while (salyangozlar.length < sHedef) salyangozEkle();
      while (salyangozlar.length > sHedef) salyangozlar.pop().s.destroy();
      bitkiOlcek = kl((durum.bitki || 150) / 180, .6, 1.25);
      for (const p of durum.oyun?.bitkiler || []) { const f = kl(p.m / BMAX[p.t], .2, 1.3); bitkiF.set(p.id, f); }
      camYosun.alpha = kl(((durum.yosun || 0) - 6) / 140, 0, .45);
      const sy = durum.sonYem;
      if (sy && sy.t !== sonYemT) { if (sonYemT !== null && !ilk) yemDok(sy); sonYemT = sy.t; }
      else if (sonYemT === null) sonYemT = sy ? sy.t : 0;
    }

    // ---- vitrin (?vitrin): türleri yakından göster ----
    if (ayar.vitrin) {
      const v = new P.Container(); app.stage.addChild(v);
      v.addChild(Object.assign(new P.Sprite(P.Texture.WHITE), { width: EW, height: H, tint: 0x0c2a33, alpha: .92 }));
      let liste = [[C.melek().ana, .5], [C.neon().ana, .22], [C.lepistesErkek(C.LEPISTES_RENK[0]).ana, .22], [C.lepistesDisi(C.LEPISTES_RENK[1]).ana, .22], [C.karidesTex(), .16], [C.copcu().ana, .2]];
      let yer = EW > H ? [[.17, .5], [.45, .25], [.75, .25], [.45, .55], [.75, .55], [.6, .83]] : [[.5, .2], [.28, .45], [.72, .45], [.28, .62], [.72, .62], [.5, .82]];
      if (ayar.vitrin === '2') {   // 3. aşama türleri
        liste = [[C.corydoras().ana, .2], [C.platy(0).ana, .18], [C.platy(1).ana, .18], [C.molly(0, true).ana, .22], [C.molly(1, false).ana, .22], [C.neon(true).ana, .17],
          [C.rasbora().ana, .17], [C.beta(0).ana, .26], [C.beta(1).ana, .26], [C.gurami(true).ana, .2], [C.gurami(false).ana, .2], [C.diskus().ana, .3]];
        yer = liste.map((_, i) => [.14 + (i % 4) * .24, .2 + Math.floor(i / 4) * .3]);
      }
      if (ayar.vitrin === '3') {   // 5. aşama: nadir renkler (üst iki sıra) ve efsaneviler (alt sıra)
        const L = C.LEPISTES_RENK[0];
        liste = [['altin', () => C.lepistesErkek(L), .2], ['albino', () => C.lepistesErkek(L), .2], ['mavi', () => C.lepistesErkek(L), .2], ['platin', () => C.lepistesErkek(L), .2],
          ['albino', C.melek, .3], ['platin', C.melek, .3], ['mavi', C.melek, .3], ['albino', C.corydoras, .2]].map(([m, f, o]) => [C.modla(m, f).ana, o])
          .concat(['gokkusagi', 'geceNeon', 'yakutBeta', 'altinMelek', 'ayDiski'].map(id => [C.efsane(id).ana, { gokkusagi: .24, geceNeon: .2, yakutBeta: .25, altinMelek: .3, ayDiski: .26 }[id]]));
        yer = liste.map((_, i) => i < 8 ? [.13 + (i % 4) * .245, .17 + Math.floor(i / 4) * .3] : [.1 + (i - 8) * .2, .8]);
      }
      liste.forEach(([tx, oran], i) => { const sp = new P.Sprite(tx); sp.anchor.set(.5); sp.scale.set(Math.min(EW, H) * oran * (EW > H ? 1 : 1.3) / Math.max(tx.width, tx.height * .6)); sp.position.set(EW * yer[i][0], H * yer[i][1]); v.addChild(sp); });
    }

    // ---- kalite (yavaş cihazda otomatik düşer) ----
    function kaliteUygula() { arkaK.filters = bulanik && kalite >= 2 ? [bulanik] : null; parcK.visible = kalite >= 1; }
    kaliteUygula();

    // =================== her kare ===================
    let kare = 0;
    function guncelle(tk) {
      const dt = Math.min(.05, tk.deltaMS / 1000), hc = AZ ? .55 : 1; zaman += dt * hc; kare++;
      const t = zaman;
      isik += (isikSeviye() - isik) * Math.min(1, dt * .8);
      gece = isik < .4;
      kok.tint = renkKaris(0x7d93c4, 0xffffff, isik);
      const gk = karis(.4, 1, isik);                       // gece balıklar yavaş
      etkilesimGuncelle(dt);

      if (GL && (kalite >= 1 || kare % 2 === 0)) for (const b of bitkiler) { b.L = b.L0 * (b.pid != null ? kl(Math.sqrt((bitkiF.get(b.pid) ?? b.f0) / b.f0), .7, 1.4) : bitkiOlcek); bitkiGuncelle(b, t); }

      for (const tur in surler) {
        const sur = surler[tur]; sur.zam -= dt;
        if (sur.zam <= 0) { sur.zam = R(4, 9); sur.hx = R(W * .15, W * .85); sur.hy = YUZEY + (ARKA - YUZEY) * (gece ? R(.65, .85) : R(.35, .7)); sur.hz = R(.2, .85); for (const b of baliklar.values()) if (b.f.t === tur && !b.yavru && serbest(b)) hedefSec(b); }
      }

      const yuzenYem = yemler.filter(o => !o.dipte), dipYem = yemler.filter(o => o.dipte);
      for (const [id, b] of baliklar) {
        if (b.olum) { b.olum += dt; b.c.alpha = Math.max(0, 1 - b.olum / 1.5); b.golge.alpha = 0; if (b.olum > 1.5) { b.c.destroy({ children: true }); b.golge.destroy(); baliklar.delete(id); } continue; }
        const T = b.T, len = b.boy * cm * BUYUT;
        let s = T.hiz * cm * hc * gk * (b.yavru ? .7 : 1);
        if (b.selam > 0) b.selam -= dt;
        if (b.merak > 0) { b.merak -= dt; if (b.merak <= 0) { b.hx = kl(b.merakX + R(-cm * 6, cm * 6), cm * 2, W - cm * 2); b.hy = kl(b.merakY + R(-cm * 3, cm * 3), YUZEY + cm * 2, ARKA - cm * 2); b.hz = R(.88, .97); b.bekle = 0; b.selam = R(2.5, 4.5); } }   // ürküp kaçtı, şimdi merakla geri geliyor
        if (b.gelis > 0) { b.gelis -= dt; b.hx = W * .5; b.hy = YUZEY + (ARKA - YUZEY) * .45; b.hz = .85; b.bekle = 0; s = Math.max(s * 2, cm * 6); if (!AZ && rs() < dt * 40) parilti(b.x - b.yon * len * .3, b.y, b.d.isik); }
        if (b.bekle > 0) b.bekle -= dt;
        // yem kovalama
        const liste = T.dip ? dipYem : yuzenYem;
        let av = null, avD = cm * 40;
        if (liste.length && !(gece && !T.dip)) for (const o of liste) { const dd = Math.hypot(o.x - b.x, o.y - b.y); if (dd < avD) { avD = dd; av = o; } }
        if (av) {
          b.hx = av.x; b.hy = av.y; b.hz = av.z; b.bekle = 0; s *= T.dip ? 1.3 : 1.8;
          const bx = b.x + Math.sign(b.yon) * len * .4;
          if (Math.hypot(av.x - bx, av.y - b.y) < Math.max(len * .3, cm * .6) && Math.abs(av.z - b.z) < .25) { if (av.tur === 'tablet') { av.omur -= .2; if (av.omur <= 0) yemSil(av); } else yemSil(av); b.kap = .25; }
        }
        if (T.kovalar && !b.yavru && !gece && !av) {
          b.kovZam = (b.kovZam ?? R(3, 8)) - dt;
          if (b.kovZam <= 0) { b.kovZam = R(6, 14); const r = [...baliklar.values()].filter(o => !o.olum && !o.yavru && o !== b && (o.f.t === 'gurami' || o.f.t === 'beta' || (o.f.t === 'lepistes' && !o.f.disi))); if (r.length) { b.kov = r[(rs() * r.length) | 0]; b.kovSure = R(1.5, 3.5); } }
          if (b.kov && (b.kovSure -= dt) > 0 && !b.kov.olum) {
            const o = b.kov; b.hx = o.x; b.hy = o.y; b.hz = o.z; b.bekle = 0; s *= 2.2;
            if (Math.hypot(o.x - b.x, o.y - b.y) < cm * 6) { o.hx = kl(o.x + Math.sign(o.x - b.x || 1) * cm * R(10, 18), cm * 2, W - cm * 2); o.hy = o.y + R(-cm * 3, cm * 3); o.bekle = 0; o.kac = .8; }
          } else b.kov = null;
        }
        if (b.kac > 0) { b.kac -= dt; s *= 2.4; }
        let dx = b.hx - b.x, dy = b.hy - b.y; const uz = Math.hypot(dx, dy);
        if (!av && uz < cm * 1.5 && b.bekle <= 0) { if (b.selam > 0) b.bekle = b.selam; else if (!(b.merak > 0)) { hedefSec(b); dx = b.hx - b.x; dy = b.hy - b.y; } }
        const hh = b.bekle > 0 ? 0 : s * kl(uz / (cm * 4), .25, 1);
        const ux = uz > 1e-3 ? dx / uz : 0, uy = uz > 1e-3 ? dy / uz : 0;
        if (T.suru && !b.yavru) for (const o of baliklar.values()) { if (o === b || o.f.t !== b.f.t) continue; const ax = b.x - o.x, ay = b.y - o.y, d2 = ax * ax + ay * ay, m = (cm * 1.6) ** 2; if (d2 < m && d2 > 1) { const d = Math.sqrt(d2); b.vx += ax / d * cm * 3 * dt; b.vy += ay / d * cm * 3 * dt; } }
        const k = Math.min(1, dt * T.cevik * (av ? 1.6 : 1));
        b.vx += (ux * hh - b.vx) * k; b.vy += (uy * hh * .6 - b.vy) * k;
        { const dik = Math.abs(b.vx) * (av ? .45 : .32) + cm * .35; b.vy = kl(b.vy, -dik, dik); }   // dik dalış yok: derinliği öne yüzerek, yatık açıyla değiştirir
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += (b.hz - b.z) * dt * .25;
        const yari = len * b.d.h / b.d.w * .42 * (.6 + .4 * b.z);   // boyuna göre: yüzgeç sudan taşmasın
        b.y = kl(b.y, YUZEY + Math.max(cm * 1.2, yari), tabanY(b.z) - (T.dip ? cm * .4 : Math.max(cm * 1.2, yari * .8))); b.x = kl(b.x, cm, W - cm);
        if (Math.abs(b.vx) > cm * .15) b.yonH = Math.sign(b.vx);
        const eskiYon = b.yon; b.yon += ((b.yonH || b.yon) - b.yon) * Math.min(1, dt * 3.5);
        const hizN = Math.hypot(b.vx, b.vy) / (T.hiz * cm || 1);
        b.egim += (kl(Math.atan2(b.vy, Math.abs(b.vx) + cm * .3), -.3, .3) - b.egim) * Math.min(1, dt * 3);
        b.kivrim += ((b.yon - eskiYon) / Math.max(dt, 1e-3) * .12 - b.kivrim) * Math.min(1, dt * 6);
        b.kap = Math.max(0, b.kap - dt);
        b.faz += dt * (3 + 9 * kl(hizN, 0, 1.3) + b.kap * 20) * (b.boy > 8 ? .55 : 1) * hc;
        const A = b.d.h * b.d.dalga * (.35 + .65 * kl(hizN, 0, 1)) * (AZ ? .6 : 1);
        if (b.pts) { const n = b.pts.length; for (let i = 0; i < n; i++) { const u = 1 - i / (n - 1); b.pts[i].y = A * u * u * Math.sin(b.faz - i * .55) + b.d.h * .25 * b.kivrim * u * u; } }
        else { b.govde.skew.y = b.parlak.skew.y = Math.sin(b.faz) * .06 * (AZ ? .5 : 1); }
        b.pc.scale.y = .7 + .3 * Math.sin(b.faz * 1.3); b.pc.rotation = .25 + .15 * Math.sin(b.faz * .9); b.pc.visible = b.boy > 1.5;
        const olcek = len / b.d.w * (.6 + .4 * b.z) * (1 + b.kap * .15);
        b.c.scale.set(olcek * b.yon, olcek); b.c.rotation = b.egim * Math.sign(b.yon);
        b.c.position.set(b.x, b.y);
        if (b.gorun < 1) b.gorun = Math.min(1, b.gorun + dt * .7);
        b.c.alpha = b.gorun;
        b.c.tint = sis(.35 + .65 * b.z); b.c.zIndex = b.z * 1000;
        const isk = .5 + .5 * Math.sin(b.egim * 5 * Math.sign(b.yon) + b.x / W * 4 + t * .5);
        b.parlak.alpha = (b.d.parlama ? (.15 + .85 * isk * isk) * b.d.parlama : .12 + .25 * isk) * karis(.35, 1, isik);
        if (b.hale) {   // efsanevi ışığı: hafif nabız; gece neonu karanlıkta parlar; gelişte güçlü
          const nb = .5 + .5 * Math.sin(t * 1.6 + b.faz * .1), gn = b.f.ef === 'geceNeon';
          b.hale.alpha = Math.min(1, (gn ? .25 + .6 * (1 - isik) : .14 + .1 * (1 - isik)) * (.75 + .25 * nb) + (b.gelis > 0 ? .6 * Math.min(1, b.gelis / 2) : 0));
          if (gn) { b.parlak.alpha = Math.max(b.parlak.alpha, .5 + .4 * (1 - isik)); b.c.tint = renkKaris(sis(.35 + .65 * b.z), 0xffffff, (1 - isik) * .7); }
        }
        const yuk = tabanY(b.z) - b.y;
        b.golge.position.set(b.x, tabanY(b.z) - cm * .1); b.golge.width = len * (.6 + .4 * b.z) * (1 + yuk / H); b.golge.height = b.golge.width * .22;
        b.golge.alpha = kl(.35 - yuk / H * .6, 0, .35) * karis(.3, 1, isik) * b.gorun;
      }
      for (const [id, k] of karidesler) {
        if (k.olum) { k.olum += dt; k.s.alpha = Math.max(0, 1 - k.olum / 1.5); if (k.olum > 1.5) { k.s.destroy(); karidesler.delete(id); } continue; }
        k.bekle -= dt;
        const yakin = dipYem.find(o => Math.abs(o.x - k.x) < cm * 10);
        if (yakin) { k.hx = yakin.x; if (Math.abs(yakin.x - k.x) < cm * .5) { yakin.omur -= dt * .02; if (yakin.omur <= 0) yemSil(yakin); } }
        else if (k.bekle <= 0) { k.hx = kl(k.x + R(-cm * 6, cm * 6), cm, W - cm); k.bekle = R(2, 7); }
        const dx = k.hx - k.x; if (Math.abs(dx) > 1) { k.x += Math.sign(dx) * Math.min(Math.abs(dx), cm * 1.5 * dt * hc * gk); k.yon = Math.sign(dx); }
        k.faz += dt * 6; const boy = Math.max(.5, TUR.karides.cm[k.f.disi ? 0 : 1] * Math.cbrt(k.f.m / TUR.karides.M[k.f.disi ? 0 : 1]));
        const sc = boy * cm * BUYUT / 150 * (.6 + .4 * k.z);
        k.s.scale.set(sc * -k.yon, sc); k.s.position.set(k.x, tabanY(k.z) + Math.sin(k.faz) * cm * .03); k.s.tint = sis(.3 + .7 * k.z);
      }
      for (const o of salyangozlar) { o.x += o.yon * o.hiz * dt * hc; if (o.x < cm || o.x > W - cm) o.yon *= -1; o.s.scale.x = Math.abs(o.s.scale.x) * o.yon; o.s.position.set(o.x, tabanY(o.z)); }
      for (let i = yemler.length - 1; i >= 0; i--) {
        const o = yemler[i]; o.faz += dt;
        if (o.dipte) { o.dipte += dt; if (o.dipte > (o.tur === 'tablet' ? 90 : 25)) { o.s.alpha -= dt * .5; if (o.s.alpha <= 0) { yemSil(o); continue; } } }
        else if (o.yuzer > 0) { o.yuzer -= dt; o.x += Math.sin(o.faz * .7) * cm * .3 * dt; }
        else {
          const hedefV = cm * (o.tur === 'tablet' ? 4 : o.tur === 'artemia' ? 1.2 : .7);
          o.vy += (hedefV - o.vy) * Math.min(1, dt * 2); o.y += o.vy * dt; o.x += Math.sin(o.faz * 2) * cm * .25 * dt; o.s.rotation += dt * Math.sin(o.faz) * .8;
          if (o.y >= tabanY(o.z) - cm * .15) { o.y = tabanY(o.z) - cm * .15; o.dipte = 1e-3; }
        }
        o.s.position.set(o.x, o.y);
      }
      if (kalite >= 1 && (!AZ || Math.random() < .4) && Math.random() < dt * 9) kabarcik();
      for (let i = parilt.length - 1; i >= 0; i--) {
        const p = parilt[i]; p.o += dt; p.sp.x += p.vx * dt; p.sp.y += p.vy * dt; p.sp.alpha = Math.max(0, 1 - p.o / p.om) * (.6 + .4 * Math.sin(p.o * 20));
        if (p.o > p.om) { p.sp.destroy(); parilt.splice(i, 1); }
      }
      for (let i = kabarciklar.length - 1; i >= 0; i--) {
        const b = kabarciklar[i]; b.y -= b.v * dt; b.faz += dt * 9; b.s.position.set(b.x + Math.sin(b.faz) * b.r * .8, b.y);
        if (b.y < YUZEY + b.r) { b.s.destroy(); kabarciklar.splice(i, 1); }
      }
      yz1.tilePosition.x += dt * cm * 1.2 * hc; yz2.tilePosition.x -= dt * cm * .8 * hc;
      for (const h of huzmeler) { h.s.alpha = h.a * (h.ay ? 1 - isik : isik) * (.55 + .45 * Math.sin(t * h.w + h.faz)); h.s.x = h.x0 + Math.sin(t * h.w * .7 + h.faz) * cm * 1.5; }
      if (parcK.visible) for (const p of parcalar) { p.faz += dt * .4; p.y += p.v * dt * .3; p.x += Math.sin(p.faz) * p.v * dt; if (p.y > ARKA) p.y = YUZEY; p.s.position.set(p.x, p.y); }
      if (kU) { const u = kU.uniforms; u.uZaman = t * (AZ ? .4 : 1); u.uGuc = karis(.22, 1, isik); u.uRenk = [karis(.55, 1, isik), karis(.7, .97, isik), karis(1, .85, isik)]; }
      for (const tsp of tabanKostik) { tsp.tilePosition.x += tsp.yon * dt * cm * .6; tsp.tilePosition.y += dt * cm * .2; tsp.alpha = .18 * karis(.25, 1, isik); }
      if (!surukle && Math.abs(kayHiz) > .05) { kaydir(kayHiz); kayHiz *= Math.pow(.05, dt); }
    }
    const kaydir = (dx) => { kok.x = kl(kok.x + dx, EW - W, 0); };
    app.ticker.add(guncelle);
    // ---- 6. aşama: dokunma, cama vurma, selam, seçili balık halkası ----
    const halkaT = tv(128, 128, (x) => { x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 5; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.stroke(); }, false);
    const secHalka = new P.Sprite(halkaT); secHalka.anchor.set(.5); secHalka.alpha = 0; parK.addChild(secHalka);
    const dalgalar = [];
    function dalga(x, y) { const sp = new P.Sprite(halkaT); sp.anchor.set(.5); sp.position.set(x, y); sp.tint = 0xcff4ff; parK.addChild(sp); dalgalar.push({ sp, t: 0 }); }
    function dokunBul(wx, wy) {
      let en = null, ed = 1e9;
      for (const b of baliklar.values()) {
        if (b.olum || b.gorun < .5) continue;
        const len = b.boy * cm * BUYUT * (.6 + .4 * b.z), r = Math.max(cm * 2.4, len * .6), d = Math.hypot(b.x - wx, b.y - wy);
        if (d < r && d - b.z * cm * 2 < ed) { ed = d - b.z * cm * 2; en = b.f.id; }
      }
      if (en == null) for (const k of karidesler.values()) { if (k.olum) continue; const d = Math.hypot(k.x - wx, tabanY(k.z) - cm * .6 - wy); if (d < cm * 2.5 && d < ed) { ed = d; en = k.f.id; } }
      return en;
    }
    function camaVur(wx, wy) {
      dalga(wx, wy);
      for (const b of baliklar.values()) {
        if (b.olum) continue;
        const dx = b.x - wx, dy = b.y - wy, d = Math.hypot(dx, dy); if (d > cm * 40) continue;
        const k = 1 - d / (cm * 40);
        b.hx = kl(b.x + Math.sign(dx || 1) * cm * R(10, 20) * (.5 + k), cm * 2, W - cm * 2); b.hy = kl(b.y + dy / (d || 1) * cm * R(4, 10), YUZEY + cm * 2, ARKA - cm);
        b.hz = kl(b.z - R(.2, .4), .1, .95); b.bekle = 0; b.selam = 0; b.kac = AZ ? .3 : .6 + k * .8; b.merak = R(2.5, 4.5); b.merakX = wx; b.merakY = wy;
      }
      for (const k of karidesler.values()) { k.hx = kl(k.x + Math.sign(k.x - wx || 1) * cm * R(4, 8), cm, W - cm); k.bekle = R(2, 4); }
    }
    function selam() {   // sayfa açılınca: balıklar ön cama gelir
      const mx = -kok.x + EW / 2;
      for (const b of baliklar.values()) { if (b.T.dip || b.olum || b.gelis > 0) continue; b.hx = kl(mx + R(-cm * 14, cm * 14), cm * 2, W - cm * 2); b.hy = YUZEY + (ARKA - YUZEY) * R(.3, .65); b.hz = R(.9, .98); b.bekle = 0; b.selam = R(5, 8); }
    }
    function etkilesimGuncelle(dt) {
      const b = secId != null ? baliklar.get(secId) : null;
      if (b && !b.olum) { const len = b.boy * cm * BUYUT * (.6 + .4 * b.z); secHalka.position.set(b.x, b.y); secHalka.width = secHalka.height = Math.max(cm * 3, len * 1.25); secHalka.alpha = .35 + .2 * Math.sin(performance.now() / 300); }
      else secHalka.alpha = 0;
      for (let i = dalgalar.length - 1; i >= 0; i--) { const d = dalgalar[i]; d.t += dt; const u = d.t / .9; d.sp.width = d.sp.height = cm * (1 + 9 * u); d.sp.alpha = Math.max(0, .7 * (1 - u)); if (u >= 1) { d.sp.destroy(); dalgalar.splice(i, 1); } }
    }
    sahne = { guncelle, kaydir, kaydirilir: W > EW, uygula, kaliteUygula, dokular: sDoku, dokunBul, camaVur, selam, etkilesimGuncelle, kokX: () => kok.x, ekran: () => new P.Rectangle(0, 0, EW, H) };
    if (ayar.hata) window.__akv = { baliklar, karidesler, salyangozlar, yemler, kok };
    uygula(true);
  }

  // ---- dışarıya açılan arayüz ----
  let dekorImza = null;
  kur();
  let zam = null;
  window.addEventListener('resize', () => { clearTimeout(zam); zam = setTimeout(kur, 300); });
  // Dar ekranda tank parmakla ya da fareyle sağa sola kaydırılır
  let son = 0, sonT = 0, basla = null, api = null;
  app.canvas.addEventListener('pointerdown', (e) => {
    basla = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (!sahne.kaydirilir) return; surukle = true; son = e.clientX; sonT = performance.now(); kayHiz = 0;
  });
  // Dokunma: az kıpırdayan kısa basış (sürükleme değil). Balığa mı, boş suya mı dokunuldu?
  window.addEventListener('pointerup', (e) => {
    const b = basla; basla = null;
    if (!b || ayar.vitrin || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 12 || performance.now() - b.t > 600) return;
    const r = app.canvas.getBoundingClientRect(), wx = e.clientX - r.left - sahne.kokX(), wy = e.clientY - r.top;
    api.onDokun?.({ id: sahne.dokunBul(wx, wy), wx, wy });
  });
  window.addEventListener('pointermove', (e) => { if (!surukle) return; const dx = e.clientX - son, n = performance.now(); sahne.kaydir(dx); kayHiz = dx / Math.max(8, n - sonT) * 16; son = e.clientX; sonT = n; });
  const birak = () => { surukle = false; };
  window.addEventListener('pointerup', birak); window.addEventListener('pointercancel', birak);
  api = {
    onDokun: null,
    camaVur(wx, wy) { sahne.camaVur(wx, wy); },
    yemBekle(wx) { elYem = { x: wx, t: performance.now() }; },
    sec(id) { secId = id; },
    selam() { sahne.selam(); },
    // Fotoğraf: ekranda görünen akvaryum (arayüz yok), JPEG
    foto() { const c = app.renderer.extract.canvas({ target: app.stage, frame: sahne.ekran() }); return new Promise(r => c.toBlob(r, 'image/jpeg', .9)); },
    durum(s, e) {
      const ilk = !durum, imza = (s.V || 100) + JSON.stringify(s.oyun?.dekor || []) + (s.oyun?.bitkiler || []).map(p => p.id).join(',');
      durum = s; ek = e; alindi = performance.now();
      if (imza !== dekorImza) { const eski = dekorImza; dekorImza = imza; kur(); return; }
      sahne.uygula(ilk);
    },
    kalite(n) { if (n === kalite) return; kalite = n; sahne.kaliteUygula(); },
    get kaliteSeviye() { return kalite; },
  };
  return api;
};
