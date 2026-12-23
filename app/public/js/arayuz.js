'use strict';
// Oyun arayüzü: isim penceresi, bakım, dükkân (al, sat, dekor, ekipman), günlük ve rozetler, ayarlar, bildirimler.
// Kural: sunucudan gelen her metin textContent ile yazılır, asla HTML olarak değil.
// Tarayıcı hiçbir şeye karar vermez: sadece "şunu yapmak istiyorum" der; inciyi, yeri, fiyatı sunucu hesaplar.
window.AKV = window.AKV || {};
AKV.Arayuz = function (gonder, sahne) {
  const $ = (id) => document.getElementById(id);
  const AZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function el(etiket, sinif, yazi) { const e = document.createElement(etiket); if (sinif) e.className = sinif; if (yazi != null) e.textContent = yazi; return e; }
  function dugme(yazi, sinif, k, is, kapali) { const d = el('button', sinif, yazi); d.type = 'button'; d.dataset.k = k; d.disabled = !!kapali; d.addEventListener('click', () => is(d)); return d; }

  let K = null, KAT = {}, aralikSecenek = [14, 21, 30, 40];
  let s = null, ek = null, acikPanel = null, isimSoruldu = false;
  const sekme = { dukkan: 'balik', gunluk: 'olay', album: 'koleksiyon' };
  let yokkenVar = false, yokkenBekleyen = null;
  const inciVar = () => ek?.inci ?? 0;

  // ---------- bildirimler ----------
  const kutu = $('bildirimler');
  function bildirim(baslik, metin, tip = 'bilgi', d) {
    const b = el('div', 'bildirim ' + tip);
    b.append(el('strong', '', baslik));
    if (metin) b.append(el('span', '', metin));
    if (d) { const x = el('button', 'bag-d', d.yazi); x.type = 'button'; x.addEventListener('click', () => { d.is(); kapat(); }); b.append(x); }
    const kapat = () => { b.classList.add('gidiyor'); setTimeout(() => b.remove(), AZ ? 0 : 250); };
    b.addEventListener('click', (e) => { if (e.target === b) kapat(); });
    kutu.append(b); while (kutu.children.length > 3) kutu.firstChild.remove();
    setTimeout(kapat, d ? 12000 : 6000);
  }
  const sonuc = (c, iyiBaslik) => {
    if (!c.ok) { bildirim('Olmadı', c.hata || 'Yapılamadı.', 'kotu'); return false; }
    const ek2 = c.kazanc > 0 ? `+${c.kazanc} inci` : c.harcama ? `-${c.harcama} inci` : '';
    bildirim(iyiBaslik || c.mesaj || 'Tamam', [c.mesaj && iyiBaslik ? c.mesaj : '', ek2].filter(Boolean).join(' · '), c.kazanc > 0 ? 'inci' : 'iyi');
    return true;
  };

  // Sunucudaki bildirimlerden görülmemiş olanları göster (her oyun için ayrı sayaç)
  function yeniBildirimler() {
    const o = s.oyun; if (!o) return;
    const anahtar = 'akv-gorulen-' + s.t0;
    const gorulen = +(localStorage.getItem(anahtar) || 0);
    const yeni = o.bildirim.filter(x => x.id > gorulen);
    if (!yeni.length) return;
    localStorage.setItem(anahtar, String(yeni[yeni.length - 1].id));
    for (const x of yeni.slice(-4)) {
      if (yokkenVar && !/^(ilkDogum|tank|nadir|efsane|kapida)$/.test(x.tip)) continue;   // "sen yokken" kartları zaten anlattı
      if (x.tip === 'ilkDogum' || x.tip === 'tank') kutla(x.baslik, x.metin);
      else if (x.tip === 'nadir' || x.tip === 'efsane') kutla(x.baslik, x.metin, x.tip, { yazi: 'Albüme bak', is: () => panelAc('album') });
      else if (x.tip === 'kapida') bildirim(x.baslik, x.metin, 'basarim', { yazi: 'Balık sat', is: () => { sekme.dukkan = 'sat'; panelAc('dukkan'); } });
      else if (x.tip === 'yeniTur') bildirim(x.baslik, x.metin, 'yeni', { yazi: 'Dükkâna bak', is: () => panelAc('dukkan') });
      else if (x.tip === 'basarim') bildirim(x.baslik, x.metin, 'basarim', { yazi: 'Rozetlere bak', is: () => { sekme.gunluk = 'rozet'; panelAc('gunluk'); } });
      else bildirim(x.baslik, x.metin, x.tip === 'dogum' ? 'iyi' : 'bilgi');
    }
  }

  // ---------- kutlama ----------
  let kutlaIs = null;
  const kutlaSira = [];
  function kutla(baslik, metin, tip = '', d) {
    if ($('yokkenPencere').open) { kutlaSira.push([baslik, metin, tip, d]); return; }   // önce "sen yokken" okunur
    $('kutlamaBaslik').textContent = baslik; $('kutlamaYazi').textContent = metin;
    const p = $('kutlama'); p.dataset.tip = tip;
    const b = $('kutlamaBak'); kutlaIs = d ? d.is : null; b.hidden = !d; if (d) b.textContent = d.yazi;
    if (!p.open) p.showModal();
  }
  $('kutlamaKapat').addEventListener('click', () => $('kutlama').close());
  $('kutlama').addEventListener('close', () => { const k = kutlaSira.shift(); if (k) setTimeout(() => kutla(...k), 250); });
  $('kutlamaBak').addEventListener('click', () => { const f = kutlaIs; $('kutlama').close(); if (f) f(); });

  // ---------- ilk açılış: isim ----------
  const isimP = $('isimPencere');
  isimP.addEventListener('cancel', (e) => e.preventDefault());
  $('isimForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const gir = $('isimGir'), hata = $('isimHata'), ad = gir.value.trim();
    hata.textContent = '';
    if (!ad) { hata.textContent = 'Bir isim yaz.'; gir.focus(); return; }
    if ([...ad].length > 20) { hata.textContent = 'İsim en fazla 20 harf olabilir.'; gir.focus(); return; }
    const d = e.submitter || isimP.querySelector('button'); d.disabled = true;
    const c = await gonder({ islem: 'baslat', ad });
    d.disabled = false;
    if (c.ok) { isimP.close(); bildirim(`Merhaba ${ad}!`, 'Gözün onda olsun: karnı iyice büyüdü.', 'iyi'); }
    else { hata.textContent = c.hata || 'Olmadı, tekrar dene.'; gir.focus(); }
  });

  // ---------- paneller ----------
  const panel = $('panel'), icerik = $('panelIcerik');
  const BASLIK = { bakim: 'Bakım', dukkan: 'Dükkân', gunluk: 'Günlük', album: 'Koleksiyon albümü', ayarlar: 'Ayarlar' };
  function panelAc(ad) {
    acikPanel = ad; $('panelBaslik').textContent = BASLIK[ad];
    for (const b of document.querySelectorAll('.arac-d')) b.setAttribute('aria-expanded', String(b.dataset.panel === ad));
    ciz(); if (!panel.open) panel.showModal();
    icerik.scrollTop = 0;
    if (ad === 'dukkan' && s?.oyun) { localStorage.setItem('akv-dukkan-' + s.t0, String(s.oyun.acilan)); rozet(); }
  }
  panel.addEventListener('close', () => { acikPanel = null; for (const b of document.querySelectorAll('.arac-d')) b.setAttribute('aria-expanded', 'false'); });
  panel.addEventListener('click', (e) => { if (e.target === panel) panel.close(); });
  $('panelKapat').addEventListener('click', () => panel.close());
  for (const b of document.querySelectorAll('.arac-d')) b.addEventListener('click', () => panelAc(b.dataset.panel));

  // Yeniden çizince odak kaybolmasın: odaktaki öğe data-k ile bulunur
  function ciz() {
    if (!acikPanel) return;
    if (!s || !K) { icerik.replaceChildren(el('p', 'yardim', 'Yükleniyor…')); return; }
    const kay = icerik.scrollTop, odak = document.activeElement?.dataset?.k;
    icerik.replaceChildren(({ bakim, dukkan, gunluk, album, ayarlar })[acikPanel]());
    icerik.scrollTop = kay;
    if (odak) icerik.querySelector(`[data-k="${CSS.escape(odak)}"]`)?.focus();
  }
  function sekmeler(ad, liste) {
    const t = el('div', 'sekmeler'); t.setAttribute('role', 'tablist');
    for (const [id, yazi] of liste) {
      const d = dugme(yazi, 'sekme', 'sekme-' + id, () => { sekme[ad] = id; ciz(); });
      d.setAttribute('role', 'tab'); d.setAttribute('aria-selected', String(sekme[ad] === id)); t.append(d);
    }
    return t;
  }
  function ozet() {   // dükkân başı: inci, doluluk
    const p = el('div', 'ozet');
    const i = el('span', 'ozet-inci'); i.append(el('span', 'inci-ikon'), document.createTextNode(` ${inciVar()} inci`));
    p.append(i, el('span', '', `${ek.hacim} L · %${ek.doluluk} dolu (büyüyünce %${ek.dolulukB})`));
    return p;
  }

  // ---------- bakım ----------
  function bakim() {
    const k = el('div', 'bakim');
    const d = ek.deger || {}, su = el('section', 'kutu');
    su.append(el('h3', '', `Su: ${ek.su >= 80 ? 'temiz' : ek.su >= 50 ? 'idare eder' : 'kötü'} (${ek.su}/100)`));
    const tablo = el('dl', 'degerler');
    for (const [ad, v, birim] of [['Amonyak', d.NH3, 'ppm'], ['Nitrit', d.NO2, 'ppm'], ['Nitrat', d.NO3, 'ppm'], ['pH', d.pH, ''], ['Sıcaklık', d.T, '°C']]) { const x = el('div'); x.append(el('dt', '', ad), el('dd', '', `${v}${birim ? ' ' + birim : ''}`)); tablo.append(x); }
    su.append(tablo);
    const tv = el('ul', 'tavsiye'); for (const [tip, m] of ek.tavsiye || []) tv.append(el('li', /^(iyi|uyari|kotu)$/.test(tip) ? tip : 'bilgi', m)); su.append(tv);
    k.append(su);
    const islem = (tur, yazi, ekstra = {}) => dugme(yazi, 'is-d', 'bakim-' + tur + (ekstra.adet || ekstra.yuzde || ''), async (b) => { b.disabled = true; sonuc(await gonder({ islem: 'bakim', tur, ...ekstra })); b.disabled = false; });
    const grup = (baslik, ...d2) => { const g = el('section', 'kutu'); g.append(el('h3', '', baslik)); const s2 = el('div', 'is-grup'); s2.append(...d2); g.append(s2); return g; };
    k.append(grup('Yem', islem('yem', '1 çimdik', { adet: 1 }), islem('yem', '2 çimdik', { adet: 2 }), islem('tablet', 'Dip tableti')));
    k.append(grup('Su değişimi', islem('su', '%10', { yuzde: 10 }), islem('su', '%25', { yuzde: 25 }), islem('su', '%50', { yuzde: 50 })));
    k.append(grup('Temizlik', islem('cam', 'Camı sil'), islem('filtre', 'Filtreyi temizle'), islem('budama', 'Bitkileri buda'), islem('ilac', 'Beyaz benek ilacı')));
    const ks = s.oyun.kesik;
    if (ks) {   // budamadan kalan gövdeli bitki dalları: dik ya da sat (3 günde kurur)
      const kesikIs = (secim, yazi) => dugme(yazi, 'is-d', 'kesik-' + secim, async (b) => { b.disabled = true; sonuc(await gonder({ islem: 'kesik', secim })); b.disabled = false; });
      const g = grup(`Kesilen dallar: ${ks.n}`, kesikIs('dik', `Kuma dik (${ks.n})`), kesikIs('sat', `Sat (+${ks.n} inci)`));
      g.append(el('p', 'yardim', 'Gövdeli bitkiden kesilen dallar dikilince kök salar. Karar vermezsen 3 günde kurur.')); k.append(g);
    }
    if (ek.bitki) k.append(el('p', 'yardim', `Bitkiler: ${ek.bitki.n} / en fazla ${ek.bitki.sinir}. Yer daraldıkça yavaş çoğalırlar.`));
    const sr = ek.seri || {};
    k.append(el('p', 'yardim', `Bakım serisi: ${sr.gun || 0} gün (en uzun ${sr.enUzun || 0}). Gelmesen de akvaryum yaşar; otomatik yemlik ve haftalık su değişimi Ayarlar'da.`));
    k.append(el('p', 'yardim', 'Günün ilk yemi, gerektiğinde yapılan su değişimi ve temizlik inci kazandırır.'));
    return k;
  }

  // ---------- dükkân ----------
  const turAd = (id) => KAT[id] ? KAT[id].ad.replace(' (erkek)', '') : id;
  function mevcut() { const t = new Set(s.b.map(b => b.t)); if ((s.sal?.n || 0) >= 1) t.add('salyangoz'); return t; }
  function sorunlar(id) {
    const u = KAT[id].uyum, m = mevcut(), r = [];
    for (const [anahtar, yazi] of [['yer', 'yer'], ['yenir', 'yenir'], ['kovalar', 'saldırır'], ['kovalanir', 'saldırıya uğrar'], ['sicaklik', 'sıcaklık uyuşmaz']])
      for (const o of u[anahtar]) if (m.has(o)) r.push(`${turAd(o)}: ${yazi}`);
    return r;
  }
  function dukkan() {
    const k = el('div', 'dukkan');
    k.append(ozet(), sekmeler('dukkan', [['balik', 'Balık al'], ['sat', 'Sat'], ['dekor', 'Dekor'], ['ekipman', 'Ekipman']]));
    k.append(({ balik: balikAl, sat: satis, dekor: dekorlar, ekipman: ekipmanlar })[sekme.dukkan]());
    return k;
  }
  function balikAl() {
    const k = el('div'), o = s.oyun;
    k.append(el('p', 'yardim', `Yeni türler ${o.aralik} günde bir gelir.`));
    for (const t of K.turler) {
      const acik = t.sira <= o.acilan, kart = el('article', 'tur' + (acik ? '' : ' kilitli'));
      const bas = el('div', 'tur-bas');
      bas.append(el('h3', '', t.ad), el('span', 'huy ' + t.huy.replace(/\s.*/, ''), t.huy));
      kart.append(bas, el('p', 'latin', `${t.latin} · ${t.sicaklik[0]}–${t.sicaklik[1]} °C · tanesi ${t.fiyat} inci`));
      if (!acik) { kart.append(el('p', 'kilit', `${Math.max(1, t.sira * o.aralik + 1 - ek.gun)} gün sonra dükkâna gelir`)); k.append(kart); continue; }
      kart.append(el('p', 'not', t.not));
      const u = t.uyum, liste = el('ul', 'uyum');
      const satir = (sinif, etiket, idler) => { if (!idler.length) return; const li = el('li', sinif); li.append(el('b', '', etiket + ' '), document.createTextNode(idler.map(turAd).join(', '))); liste.append(li); };
      if (u.anlasir.length >= K.turler.length - 1) { const li = el('li', 'iyi'); li.append(el('b', '', 'Herkesle anlaşır.')); liste.append(li); }
      else satir('iyi', 'Anlaşır:', u.anlasir.filter(x => x !== t.id));
      satir('kotu', 'Bunları yer:', u.yer); satir('kotu', 'Saldırır:', u.kovalar);
      satir('uyari', 'Bunlar onu yer:', u.yenir); satir('uyari', 'Bunlar ona saldırır:', u.kovalanir); satir('uyari', 'Sıcaklığı uymaz:', u.sicaklik);
      kart.append(liste);
      const sor = sorunlar(t.id);
      if (sor.length) { const p = el('p', 'catisma'); p.append(el('b', '', 'Akvaryumundakilerle sorun var: '), document.createTextNode(sor.join(' · '))); kart.append(p); }
      const al = el('div', 'al');
      if (t.minV > ek.hacim) al.append(el('p', 'kilit', `En az ${t.minV} L tank gerekir (seninki ${ek.hacim} L).`));
      else for (const n of t.adet) {
        const d = dugme(`${n} tane · ${n * t.fiyat} inci`, 'al-d', `al-${t.id}-${n}`, (b) => satinAl(t, n, b), inciVar() < n * t.fiyat);
        d.setAttribute('aria-label', `${n} ${t.ad} al, ${n * t.fiyat} inci`); al.append(d);
      }
      kart.append(al); k.append(kart);
    }
    return k;
  }
  async function satinAl(t, adet, d, onay) {
    d.disabled = true;
    const c = await gonder({ islem: 'satinAl', tur: t.id, adet, ...(onay ? { onay: true } : {}) });
    d.disabled = false;
    if (c.uyari) return uyumOnay(t, adet, c.uyari, d);
    sonuc(c, `${adet} ${t.ad.toLocaleLowerCase('tr')} geldi`);
  }
  const onayP = $('onayPencere'); let onayIs = null;
  function uyumOnay(t, adet, uyarilar, d) {
    $('onayBaslikYazi').textContent = `${t.ad} akvaryumuna uymayabilir`;
    $('onayListe').replaceChildren(...uyarilar.map(u => el('li', '', u)));
    $('onayAl').textContent = `Yine de ${adet} tane al`;
    $('onayYardim').textContent = 'Yine de alırsan balıklar strese girebilir, kovalanabilir ya da yenebilir.';
    onayIs = () => satinAl(t, adet, d, true);
    onayP.showModal(); $('onayVazgec').focus();
  }
  $('onayVazgec').addEventListener('click', () => { onayIs = null; onayP.close(); });
  $('onayAl').addEventListener('click', () => { const f = onayIs; onayIs = null; onayP.close(); if (f) f(); });

  function satis() {
    const k = el('div'), g = ek.gruplar || {};
    k.append(el('p', 'yardim', 'Akvaryumcu büyüttüğün balıkları alır. Büyükler daha çok inci eder, yavrular neredeyse bedava. İsim verdiğin balıklar satılmaz.'));
    const turler = K.turler.filter(t => g[t.id]);
    if (!turler.length) { k.append(el('p', 'yardim', 'Satılacak balık yok.')); return k; }
    for (const t of turler) {
      const kart = el('article', 'tur'), x = g[t.id];
      kart.append(el('h3', '', t.ad), el('p', 'latin', `Erişkin tanesi ~${t.satis} inci`));
      const gruplar = t.id === 'salyangoz' ? [['ergin', 'Salyangoz']] : [['ergin', 'Erişkin'], ['genc', 'Genç'], ['yavru', 'Yavru']];
      for (const [grup, ad] of gruplar) {
        const n = x[grup] || 0; if (!n) continue;
        const sat = el('div', 'sat-satir'); sat.append(el('span', 'sat-ad', `${ad}: ${n}`));
        const b = el('div', 'al');
        for (const a of [...new Set([1, 5, n].filter(a => a <= n))]) b.append(dugme(a === n && n > 1 ? `Hepsi (${n})` : `${a} sat`, 'al-d', `sat-${t.id}-${grup}-${a === n ? 'h' : a}`, async (d) => {
          d.disabled = true; const c = await gonder({ islem: 'sat', tur: t.id, grup, adet: a }); d.disabled = false;
          if (c.onayGerek) return satOnay(t, grup, a, c);
          sonuc(c, c.ok ? `${c.n} ${t.ad.toLocaleLowerCase('tr')} akvaryumcuya verildi` : '');
        }));
        sat.append(b); kart.append(sat);
      }
      if (x.isimli) kart.append(el('p', 'yardim', `${x.isimli} isimli balık satılamaz.`));
      if (x.ozel) kart.append(el('p', 'yardim', `${x.ozel} nadir renkli ya da efsanevi balık en sona kalır; satarken sorulur.`));
      k.append(kart);
    }
    return k;
  }
  // Nadir renkli ya da efsanevi balık satışı: sunucu onay ister
  function satOnay(t, grup, adet, c) {
    $('onayBaslikYazi').textContent = 'Emin misin?';
    $('onayListe').replaceChildren(...c.liste.map(u => el('li', '', u)));
    $('onayYardim').textContent = `Bu satışta nadir renkli ya da efsanevi balık var. Satarsan geri gelmez. (${c.n} balık, ~${c.kazanc} inci)`;
    $('onayAl').textContent = 'Evet, sat';
    onayIs = async () => { const r = await gonder({ islem: 'sat', tur: t.id, grup, adet, onay: true }); sonuc(r, r.ok ? `${r.n} ${t.ad.toLocaleLowerCase('tr')} akvaryumcuya verildi` : ''); };
    onayP.showModal(); $('onayVazgec').focus();
  }
  function dekorlar() {
    const k = el('div'), var1 = {}; for (const d of s.oyun.dekor) var1[d.tur] = (var1[d.tur] || 0) + 1;
    k.append(el('p', 'yardim', 'Dekor ve bitkiler akvaryumu güzelleştirir (yıldız) ve yavrulara saklanacak yer verir.'));
    const bs = {}; for (const p of s.oyun.bitkiler || []) bs[p.t] = (bs[p.t] || 0) + 1;
    const dolu = ek.bitki && ek.bitki.n >= ek.bitki.sinir;
    k.append(el('h3', 'ara-baslik', `Bitkiler (${ek.bitki?.n ?? 0}/${ek.bitki?.sinir ?? '?'})`));
    for (const b of K.bitkiler || []) {
      const kart = el('article', 'tur');
      kart.append(el('h3', '', b.ad), el('p', 'latin', `${b.fiyat} inci · akvaryumda ${bs[b.id] || 0}`), el('p', 'not', b.not));
      const al = el('div', 'al');
      al.append(dugme(dolu ? 'Yer kalmadı' : `Dik · ${b.fiyat} inci`, 'al-d', 'bitki-' + b.id, async (d) => { d.disabled = true; sonuc(await gonder({ islem: 'bitki', tur: b.id }), `${b.ad} dikildi`); d.disabled = false; }, dolu || inciVar() < b.fiyat));
      kart.append(al); k.append(kart);
    }
    k.append(el('h3', 'ara-baslik', 'Dekor'));
    for (const d of K.dekor) {
      const kart = el('article', 'tur'), n = var1[d.id] || 0, dolu = n >= d.en;
      kart.append(el('h3', '', d.ad), el('p', 'latin', `${d.fiyat} inci · ${n}/${d.en} yerleştirildi`), el('p', 'not', d.not));
      const al = el('div', 'al');
      al.append(dugme(dolu ? 'Yer kalmadı' : `Yerleştir · ${d.fiyat} inci`, 'al-d', 'dekor-' + d.id, async (b) => { b.disabled = true; sonuc(await gonder({ islem: 'dekor', tur: d.id }), `${d.ad} yerleştirildi`); b.disabled = false; }, dolu || inciVar() < d.fiyat));
      kart.append(al); k.append(kart);
    }
    return k;
  }
  function ekipmanlar() {
    const k = el('div'), ekp = s.oyun.ekipman || {};
    const i = K.tanklar.findIndex(t => t.V === ek.hacim), sonraki = K.tanklar[i + 1];
    const tk = el('article', 'tur tank');
    tk.append(el('h3', '', `Akvaryum: ${ek.hacim} litre`));
    if (sonraki) {
      tk.append(el('p', 'not', `${sonraki.V} litrelik akvaryuma geç. Balıklar taşınır, filtre ve bitkiler büyür, yer ${sonraki.V / ek.hacim} katına çıkar.`));
      const bar = el('div', 'ilerleme'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(sonraki.fiyat)); bar.setAttribute('aria-valuenow', String(Math.min(inciVar(), sonraki.fiyat)));
      const ic = el('i'); ic.style.width = `${Math.min(100, inciVar() / sonraki.fiyat * 100)}%`; bar.append(ic);
      tk.append(bar, el('p', 'yardim', `${Math.min(inciVar(), sonraki.fiyat)} / ${sonraki.fiyat} inci`));
      const al = el('div', 'al'); al.append(dugme(`${sonraki.V} L akvaryuma geç · ${sonraki.fiyat} inci`, 'al-d', 'tank', async (b) => { b.disabled = true; sonuc(await gonder({ islem: 'ekipman', tur: 'tank' })); b.disabled = false; }, inciVar() < sonraki.fiyat));
      tk.append(al);
    } else tk.append(el('p', 'not', 'En büyük akvaryuma sahipsin.'));
    k.append(tk);
    for (const e of K.ekipman) {
      const kart = el('article', 'tur'), var1 = !!ekp[e.id];
      kart.append(el('h3', '', e.ad), el('p', 'latin', var1 ? 'Takılı' : `${e.fiyat} inci`), el('p', 'not', e.not));
      const al = el('div', 'al'); al.append(dugme(var1 ? 'Takılı' : `Tak · ${e.fiyat} inci`, 'al-d', 'ekipman-' + e.id, async (b) => { b.disabled = true; sonuc(await gonder({ islem: 'ekipman', tur: e.id }), `${e.ad} takıldı`); b.disabled = false; }, var1 || inciVar() < e.fiyat));
      kart.append(al); k.append(kart);
    }
    return k;
  }

  // ---------- günlük ve rozetler ----------
  function gunluk() {
    const k = el('div', 'gunluk');
    k.append(sekmeler('gunluk', [['olay', 'Olaylar'], ['rozet', 'Rozetler']]));
    if (sekme.gunluk === 'rozet') {
      const kaz = s.oyun.basarim || {}, g = el('ul', 'madalyalar');
      k.append(el('p', 'yardim', `${Object.keys(kaz).length} / ${K.basarimlar.length} rozet`));
      for (const b of K.basarimlar) {
        const li = el('li', 'madalya' + (kaz[b.id] ? ' kazanildi' : ''));
        const ik = el('span', 'madalya-ikon'); ik.setAttribute('aria-hidden', 'true'); ik.textContent = '★';
        const y = el('span', 'madalya-yazi'); y.append(el('b', '', b.ad), el('small', '', kaz[b.id] ? `${b.not} · Gün ${kaz[b.id]}` : `${b.not} · +${b.odul} inci`));
        li.append(ik, y); g.append(li);
      }
      k.append(g); return k;
    }
    if (!s.olay.length) { k.append(el('p', 'yardim', 'Henüz bir şey olmadı.')); return k; }
    const ul = el('ul', 'olaylar');
    for (const e of s.olay) {
      const li = el('li', 'olay ' + (/^(iyi|uyari|kotu|dogum|olum|av)$/.test(e.tip) ? e.tip : 'bilgi'));
      li.append(el('span', 'zaman', `Gün ${e.g} · ${String(e.h).padStart(2, '0')}:00`), el('span', 'metin', e.m));
      ul.append(li);
    }
    k.append(ul); return k;
  }

  // ---------- koleksiyon albümü ----------
  // Bulunan kutular renkli resim, bulunmayanlar gölge ve "???". Hangisinin bulunduğunu sunucu yazar (s.oyun.album).
  const ONIZ = { lepistes: { yas: 999 }, molly: {}, gurami: {} };
  function kucukResim(k, bulundu) {
    const c = el('canvas', 'album-resim'); c.width = 96; c.height = 60; c.setAttribute('aria-hidden', 'true');
    const kaynak = k.bitki ? AKV.bitkiResmi?.(k.bitki) : AKV.balikResmi?.({ id: 0, t: k.tur, disi: false, yas: 999, m: 1, tb: +(k.id.split(':')[1]) || 0, nr: k.renk, ef: k.efsane, ...(ONIZ[k.tur] || {}) });
    if (!kaynak) return c;
    const x = c.getContext('2d'), o = Math.min(c.width / kaynak.width, c.height / kaynak.height) * .95, w = kaynak.width * o, h = kaynak.height * o;
    x.drawImage(kaynak, (c.width - w) / 2, (c.height - h) / 2, w, h);
    if (!bulundu) { x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(150,190,200,.2)'; x.fillRect(0, 0, c.width, c.height); }
    return c;
  }
  function album() {
    const k = el('div', 'album'), bul = s.oyun.album || {}, kutular = K.album || [];
    k.append(sekmeler('album', [['koleksiyon', 'Koleksiyon'], ['foto', 'Fotoğraflar']]));
    if (sekme.album === 'foto') return fotoPanel(k);
    const n = kutular.filter(x => bul[x.id]).length;
    const ust = el('section', 'kutu');
    ust.append(el('h3', '', `${n} / ${kutular.length} kutu dolu`));
    const bar = el('div', 'ilerleme'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(kutular.length)); bar.setAttribute('aria-valuenow', String(n));
    const ic = el('i'); ic.style.width = `${kutular.length ? n / kutular.length * 100 : 0}%`; bar.append(ic); ust.append(bar);
    ust.append(el('p', 'yardim', 'Dükkândaki renkler kolay. Nadir renkler (altın, albino, mavi, platin) yavrulardan çıkar: anne babadan geçer, çok nadiren kendiliğinden belirir. Efsanevi balıklar sadece yıldızı yüksek akvaryumlara gelir.'));
    if (ek.kapida) { const kp = el('p', 'kapida', `${ek.kapida.ad} kapıda bekliyor: içeri girmesi için %${ek.kapida.yer} yer açılmalı (şu an büyüyünce %${ek.dolulukB} dolu).`); ust.append(kp); }
    k.append(ust);
    const gruplar = []; let son = null;
    for (const x of kutular) { const g = x.efsane ? 'efsane' : x.tur; if (g !== son) { gruplar.push([g, []]); son = g; } gruplar[gruplar.length - 1][1].push(x); }
    for (const [g, liste] of gruplar) {
      const bolum = el('section', 'album-bolum' + (g === 'efsane' ? ' efsane' : ''));
      bolum.append(el('h3', '', g === 'efsane' ? 'Efsanevi balıklar' : g === 'bitki' ? 'Bitkiler' : (KAT[g]?.ad || g).replace(/ \(.*\)$/, '')));
      const ul = el('ul', 'album-izgara');
      for (const x of liste) {
        const var1 = !!bul[x.id], li = el('li', 'album-kutu' + (var1 ? ' bulundu' : '') + (x.nadir ? ' nadir' : ''));
        li.append(kucukResim(x, var1), el('span', 'album-ad', var1 ? x.ad : `??? ${x.ad}`));
        if (var1) li.append(el('small', '', `Gün ${bul[x.id]}`));
        else if (x.efsane) li.append(el('small', '', 'Yüksek yıldızla gelir'));
        ul.append(li);
      }
      bolum.append(ul); k.append(bolum);
    }
    return k;
  }

  // ---------- 6. aşama: fotoğraf albümü (bu tarayıcıda saklanır, en fazla 30) ----------
  const FOTO_EN = 30; let fotoListe = null, fotoURL = [];
  function fotoDb() {
    return new Promise((ok, no) => { const q = indexedDB.open('akvaryum-foto', 1); q.onupgradeneeded = () => q.result.createObjectStore('foto', { keyPath: 'id', autoIncrement: true }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  }
  async function fotoIs(kip, f) { const d = await fotoDb(); return new Promise((ok, no) => { const t = d.transaction('foto', kip), st = t.objectStore('foto'), q = f(st); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); }
  async function fotoYukle() { fotoListe = (await fotoIs('readonly', st => st.getAll())) || []; fotoListe.sort((a, b) => b.id - a.id); }
  async function fotoEkle(blob) {
    await fotoIs('readwrite', st => st.add({ blob, t: Date.now(), gun: ek?.gun || 0 }));
    await fotoYukle();
    for (const f of fotoListe.slice(FOTO_EN)) await fotoIs('readwrite', st => st.delete(f.id));
    await fotoYukle();
  }
  function fotoPanel(k) {
    if (!fotoListe) { k.append(el('p', 'yardim', 'Yükleniyor…')); fotoYukle().then(ciz, () => { fotoListe = []; ciz(); }); return k; }
    for (const u of fotoURL) URL.revokeObjectURL(u); fotoURL = [];
    k.append(el('p', 'yardim', `Sağ alttaki fotoğraf makinesiyle akvaryumun fotoğrafını çek. Fotoğraflar bu cihazda saklanır (en fazla ${FOTO_EN}).`));
    if (!fotoListe.length) { k.append(el('p', 'yardim', 'Henüz fotoğraf yok.')); return k; }
    const ul = el('ul', 'foto-izgara');
    for (const f of fotoListe) {
      const u = URL.createObjectURL(f.blob); fotoURL.push(u);
      const li = el('li', 'foto'), img = el('img'); img.src = u; img.alt = `Gün ${f.gun} fotoğrafı`; img.loading = 'lazy';
      const a = el('a', 'ikinci-d', 'İndir'); a.href = u; a.download = `akvaryum-gun-${f.gun}-${f.id}.jpg`;
      const sil = dugme('Sil', 'ikinci-d', 'foto-sil-' + f.id, async () => { await fotoIs('readwrite', st => st.delete(f.id)); await fotoYukle(); ciz(); });
      const alt = el('div', 'foto-alt'); alt.append(el('small', '', `Gün ${f.gun}`), a, sil);
      li.append(img, alt); ul.append(li);
    }
    k.append(ul); return k;
  }
  $('fotoDugme').addEventListener('click', async () => {
    const d = $('fotoDugme'); d.disabled = true;
    try {
      const f = $('flas'); f.classList.remove('cak'); void f.offsetWidth; f.classList.add('cak');
      const blob = await sahne.foto(); if (!blob) throw new Error('boş');
      await fotoEkle(blob);
      bildirim('Fotoğraf albüme kondu', '', 'iyi', { yazi: 'Albüme bak', is: () => { sekme.album = 'foto'; panelAc('album'); } });
    } catch { bildirim('Fotoğraf çekilemedi', 'Tarayıcı izin vermedi ya da yer kalmadı.', 'kotu'); }
    d.disabled = false;
  });

  // ---------- 6. aşama: balık kartı, isim, aile ağacı ----------
  const bk = $('balikKart'); let bkId = null;
  const yasYazi = (g) => g < 1 ? 'yeni doğdu' : g < 30 ? `${Math.round(g)} günlük` : g < 365 ? `${Math.floor(g / 30)} aylık` : `${(g / 365).toFixed(1).replace('.', ',')} yaşında`;
  function kim(id) { if (id == null) return null; const b = s.b.find(x => x.id === id); if (b) return { ad: b.ad, canli: true }; const e = s.oyun.soy?.[id]; return e ? { ad: e.ad, canli: false } : null; }
  function renkAd(b) { const k = b.ef ? `efsane:${b.ef}` : `${b.t}:${b.nr || b.tb || 0}`; const x = (K.album || []).find(a => a.id === k); return x ? x.ad.replace(/^.* · /, '') : 'Doğal'; }
  function bkResim(b) {
    const c = $('bkResim'), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
    const kaynak = AKV.balikResmi?.(b); if (!kaynak) return;
    const o = Math.min(c.width / kaynak.width, c.height / kaynak.height) * .92, w = kaynak.width * o, h = kaynak.height * o;
    x.drawImage(kaynak, (c.width - w) / 2, (c.height - h) / 2, w, h);
  }
  function bkCiz(tam) {
    const b = s.b.find(x => x.id === bkId), dl = $('bkBilgi');
    if (!b) { $('bkAd').textContent = 'Bu balık artık akvaryumda değil'; dl.replaceChildren(); $('bkForm').hidden = true; $('bkAile').hidden = true; return; }
    $('bkAd').textContent = b.ad + (b.isimli ? ' ★' : '');
    const satir = (a, v) => { if (v == null || v === '') return; const d = el('div'); d.append(el('dt', '', a), el('dd', '', v)); dl.append(d); };
    dl.replaceChildren();
    const turAd2 = b.t === 'karides' ? 'Karides' : (KAT[b.t]?.ad || b.t).replace(' (erkek)', '');
    satir('Tür', b.ef ? `${turAd2} (efsanevi)` : turAd2);
    satir('Cinsiyet', b.disi ? 'Dişi' : 'Erkek');
    satir('Yaş', yasYazi(b.yas));
    satir('Renk', renkAd(b) + (b.nr ? ' (nadir)' : ''));
    satir('Huy', KAT[b.t]?.huy);
    satir('Nesil', b.nesil > 1 ? `${b.nesil}. nesil` : 'İlk nesil');
    const an = kim(b.anne), ba = kim(b.baba);
    satir('Anne', an ? an.ad + (an.canli ? '' : ' (yaşamıyor)') : b.anne != null ? 'bilinmiyor' : 'dükkândan');
    satir('Baba', ba ? ba.ad + (ba.canli ? '' : ' (yaşamıyor)') : null);
    if (b.ham > 0) satir('Durum', 'Hamile');
    else if (b.ich > 0) satir('Durum', 'Beyaz benek var');
    else if (b.H < .6) satir('Durum', 'Halsiz');
    if (tam) { bkResim(b); $('bkForm').hidden = false; $('bkAile').hidden = false; $('bkIsim').value = b.isimli ? b.ad : ''; $('bkIsim').placeholder = b.ad; $('bkHata').textContent = ''; }
  }
  function balikKartAc(id) { bkId = id; sahne.sec(id); bkCiz(true); if (!bk.open) bk.showModal(); }
  bk.addEventListener('close', () => { bkId = null; sahne.sec(null); });
  bk.addEventListener('click', (e) => { if (e.target === bk) bk.close(); });
  $('bkKapat').addEventListener('click', () => bk.close());
  $('bkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const ad = $('bkIsim').value.trim(), h = $('bkHata'); h.textContent = '';
    if (!ad) { h.textContent = 'Bir isim yaz.'; return; }
    if ([...ad].length > 20) { h.textContent = 'İsim en fazla 20 harf olabilir.'; return; }
    const c = await gonder({ islem: 'isim', id: bkId, ad });
    if (c.ok) { bildirim(`Adı artık ${ad}`, 'İsimli balıklar satılmaz ve aile ağacında görünür.', 'iyi'); }
    else h.textContent = c.hata || 'Olmadı.';
  });
  $('bkAile').addEventListener('click', () => aileAc(bkId));

  const aa = $('aileAgaci');
  function soyBilgi(id) {
    if (id == null) return null;
    const b = s.b.find(x => x.id === id), e = s.oyun.soy?.[id];
    if (!b && !e) return null;
    return { id, ad: b?.ad ?? e.ad, t: b?.t ?? e.t, a: b ? b.anne : e.a, bb: b ? b.baba : e.b, canli: !!b, isimli: b ? !!b.isimli : !!e.i };
  }
  function aileDugum(id, rol, merkez, yok = 'dükkândan') {
    const x = soyBilgi(id), d = el('button', 'aa-dugum' + (merkez ? ' merkez' : '') + (x && !x.canli ? ' olu' : '') + (x?.isimli ? ' isimli' : ''));
    d.type = 'button';
    d.append(el('small', '', rol));
    if (!x) { d.append(el('b', '', id == null ? yok : 'bilinmiyor')); d.disabled = true; return d; }
    d.append(el('b', '', x.ad + (x.isimli ? ' ★' : '')), el('span', '', (KAT[x.t]?.ad || x.t).replace(' (erkek)', '') + (x.canli ? '' : ' · yaşamıyor')));
    if (merkez) d.disabled = true; else d.addEventListener('click', () => aileAc(id));
    return d;
  }
  function aileAc(id) {
    const x = soyBilgi(id); if (!x) return;
    $('aaBaslik').textContent = `${x.ad}: aile ağacı`;
    const k = $('aaIcerik'); k.replaceChildren();
    const an = soyBilgi(x.a), ba = soyBilgi(x.bb);
    const sira = (cls, ...d) => { const r = el('div', 'aa-sira ' + cls); r.append(...d); k.append(r); };
    const yok = (c, baba) => !c ? '—' : baba && c.a != null ? 'bilinmiyor' : 'dükkândan';   // tankta doğmuşsa babası bilinmeyebilir
    sira('ata', aileDugum(an?.a, 'Anneanne', false, yok(an)), aileDugum(an?.bb, 'Dede (anne)', false, yok(an, true)), aileDugum(ba?.a, 'Babaanne', false, yok(ba)), aileDugum(ba?.bb, 'Dede (baba)', false, yok(ba, true)));
    sira('ebeveyn', aileDugum(x.a, 'Anne', false, yok(x)), aileDugum(x.bb, 'Baba', false, yok(x, true)));
    sira('ben', aileDugum(id, x.isimli ? 'İsimli balık' : 'Balık', true));
    const cocuk = new Map();
    for (const b of s.b) if (b.anne === id || b.baba === id) cocuk.set(b.id, b);
    for (const [cid, e] of Object.entries(s.oyun.soy || {})) if ((e.a === id || e.b === id) && !cocuk.has(+cid)) cocuk.set(+cid, e);
    const ids = [...cocuk.keys()].sort((p, q) => (soyBilgi(q)?.isimli ? 1 : 0) - (soyBilgi(p)?.isimli ? 1 : 0) || q - p);
    k.append(el('h3', 'ara-baslik', ids.length ? `Yavruları (${ids.length})` : 'Henüz yavrusu yok'));
    if (ids.length) { const r = el('div', 'aa-sira cocuk'); for (const c of ids.slice(0, 12)) r.append(aileDugum(c, 'Yavru')); k.append(r); if (ids.length > 12) k.append(el('p', 'yardim', `ve ${ids.length - 12} yavru daha`)); }
    k.append(el('p', 'yardim', 'İsim verdiğin balıkların ataları saklanır; başka bir balığa dokunup onun ağacına geçebilirsin.'));
    if (!aa.open) aa.showModal();
  }
  $('aaKapat').addEventListener('click', () => aa.close());
  aa.addEventListener('click', (e) => { if (e.target === aa) aa.close(); });

  // ---------- 6. aşama: elle besleme ve dokunma ----------
  const yemD = $('yemDugme'); let yemModu = false, yemZam = null, sonYem = 0;
  function yemModuAyarla(ac) {
    yemModu = ac; yemD.setAttribute('aria-pressed', String(ac)); $('yemIpucu').hidden = !ac;
    clearTimeout(yemZam); if (ac) yemZam = setTimeout(() => yemModuAyarla(false), 20000);
  }
  yemD.addEventListener('click', () => yemModuAyarla(!yemModu));
  async function dokun(r) {
    if (document.querySelector('dialog[open]')) return;
    if (yemModu) {
      const n = performance.now(); if (n - sonYem < 1200) return; sonYem = n;
      yemModuAyarla(true);   // süreyi uzat
      sahne.yemBekle(r.wx);
      const c = await gonder({ islem: 'bakim', tur: 'yem', adet: 1 });
      if (!c.ok) bildirim('Olmadı', c.hata || 'Yem verilemedi.', 'kotu'); else if (c.kazanc > 0) bildirim('Afiyet olsun', `+${c.kazanc} inci`, 'inci');
      return;
    }
    if (r.id != null && s?.b?.some(b => b.id === r.id)) return balikKartAc(r.id);
    sahne.camaVur(r.wx, r.wy);
  }

  // ---------- 6. aşama: sen yokken ----------
  function yokkenGoster() {
    const m = yokkenBekleyen; if (!m || !s || s.oyun?.adBekliyor) return; yokkenBekleyen = null;
    $('ykBaslik').textContent = `Sen yokken (${m.saat >= 48 ? Math.round(m.saat / 24) + ' gün' : m.saat + ' saat'})`;
    $('ykKartlar').replaceChildren(...m.kartlar.map(k => { const li = el('li', 'yk-kart ' + (/^(dogum|yeni|olum|bitki|inci|sakin)$/.test(k.tip) ? k.tip : 'sakin')); li.append(el('strong', '', k.baslik), el('span', '', k.metin)); return li; }));
    const d = $('yokkenPencere'); if (!d.open) d.showModal(); $('ykKapat').focus();
  }
  $('ykKapat').addEventListener('click', () => $('yokkenPencere').close());
  $('yokkenPencere').addEventListener('close', () => { const k = kutlaSira.shift(); if (k) kutla(...k); });

  // ---------- ayarlar ----------
  const ayarGonder = async (anahtar, deger) => { const r = await gonder({ islem: 'ayar', anahtar, deger }); if (!r.ok) bildirim('Olmadı', r.hata, 'kotu'); return r.ok; };
  function secimGrup(baslik, ad, secenekler, aktif, yardim) {
    const fs = el('fieldset', 'secim'); fs.append(el('legend', '', baslik));
    const grup = el('div', 'secenekler'); grup.style.gridTemplateColumns = `repeat(${Math.min(secenekler.length, 6)},1fr)`;
    for (const [v, yazi] of secenekler) {
      const lbl = el('label', 'secenek'), r = el('input'); r.type = 'radio'; r.name = ad; r.value = String(v); r.checked = aktif === v; r.dataset.k = ad + '-' + v;
      r.addEventListener('change', () => ayarGonder(ad, v));
      lbl.append(r, el('span', '', yazi)); grup.append(lbl);
    }
    fs.append(grup); if (yardim) fs.append(el('p', 'yardim', yardim));
    return fs;
  }
  function anahtarSatir(anahtar, ad, aciklama, acik, cevir = (v) => v) {
    const lbl = el('label', 'anahtar'), c = el('input'); c.type = 'checkbox'; c.setAttribute('role', 'switch'); c.checked = acik; c.dataset.k = 'ayar-' + anahtar;
    c.addEventListener('change', async () => { if (!await ayarGonder(anahtar, cevir(c.checked))) c.checked = !c.checked; });
    const y = el('span', 'anahtar-yazi'); y.append(el('b', '', ad), el('small', '', aciklama));
    lbl.append(y, c); return lbl;
  }
  function ayarlar() {
    const k = el('div', 'ayarlar'), o = s.oyun;
    k.append(secimGrup('Yeni türler kaç günde bir gelsin?', 'aralik', aralikSecenek.map(g => [g, `${g} gün`]), o.aralik, 'Açılmış türler kapanmaz.'));
    const oto = el('fieldset', 'secim'); oto.append(el('legend', '', 'Ben yokken'));
    oto.append(anahtarSatir('otoYem', 'Otomatik yemlik', 'Günde iki kez pul yem verir. Akvaryumda balık kalmazsa durur.', s.oto.acik));
    oto.append(anahtarSatir('otoTablet', 'Dip tableti', 'Işık kapanınca dip balıkları için bir tablet.', !!s.oto.tablet, v => v ? 1 : 0));
    oto.append(anahtarSatir('otoSu', 'Haftalık su değişimi', 'Her pazar 11:00\'de otomatik. Elle yapılan değişim inci kazandırır.', s.otoSu.acik));
    k.append(oto);
    k.append(secimGrup('Yemlik kaç çimdik versin?', 'otoCimdik', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], s.oto.cimdik, 'Fazla yem suyu kirletir, az yem balıkları aç bırakır.'));
    k.append(secimGrup('Otomatik su değişimi ne kadar?', 'otoSuYuzde', [[10, '%10'], [25, '%25'], [40, '%40']], s.otoSu.yuzde));
    k.append(secimGrup('Isıtıcı', 'isitici', [24, 25, 26, 27, 28, 30].map(v => [v, `${v}°`]), s.isitici.ayar, 'Diskus 28 °C ister. Beyaz benek tedavisinde 30 °C yardımcı olur.'));
    const fs2 = el('fieldset', 'secim'); fs2.append(el('legend', '', 'Gerçekçilik'));
    fs2.append(anahtarSatir('kimya', 'Su kimyası', 'Amonyak, nitrit ve pH balıkları etkiler.', s.ayar?.kimya !== false));
    fs2.append(anahtarSatir('hastalik', 'Hastalıklar', 'Beyaz benek gibi hastalıklar görülebilir.', s.ayar?.hastalik !== false));
    k.append(fs2);
    return k;
  }

  function rozet() {
    const r = $('dukkanRozet'); if (!s?.oyun) return;
    r.hidden = !(s.oyun.acilan > +(localStorage.getItem('akv-dukkan-' + s.t0) || 0));
  }

  return {
    dokun,
    yokken(m) { if (!Array.isArray(m.kartlar)) return; yokkenVar = true; yokkenBekleyen = { saat: +m.saat || 0, kartlar: m.kartlar.slice(0, 5).map(k => ({ tip: String(k.tip), baslik: String(k.baslik), metin: String(k.metin) })) }; yokkenGoster(); },
    katalog(m) {
      if (!Array.isArray(m.turler)) return;
      K = m; KAT = Object.fromEntries(m.turler.map(t => [t.id, t]));
      if (Array.isArray(m.aralikSecenek)) aralikSecenek = m.aralikSecenek;
      ciz();
    },
    durum(yeniS, yeniEk) {
      s = yeniS; ek = yeniEk;
      if (s.oyun?.adBekliyor) { if (!isimP.open && !isimSoruldu) { isimSoruldu = true; isimP.showModal(); } }
      else if (isimP.open) isimP.close();
      if (!s.oyun?.adBekliyor) { yokkenGoster(); yeniBildirimler(); }
      if (bk.open) bkCiz(false);
      rozet(); ciz();
    },
  };
};
