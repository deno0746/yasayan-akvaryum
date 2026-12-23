// Chromium yolu CHROME ortam değişkeniyle verilir (varsayılan: PATH'teki chromium).
// Ekran görüntüsü + FPS: node test/ekran-goruntusu.js app/node_modules/ws <url> <çıktı.png> <genişlik> <yükseklik> [bekleme-ms]  (SURUKLE=-250 ile sürükleme denenir)
const [, , wsYol, url, cikti, W, H, bekle = '5000'] = process.argv;
const WS = require(wsYol), { spawn } = require('child_process'), http = require('http'), fs = require('fs');
const port = 9300 + Math.floor(Math.random() * 500);
const ch = spawn(process.env.CHROME || 'chromium', ['--headless=new', '--no-sandbox', ...(process.env.GPU ? ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--hide-scrollbars', `--window-size=${W},${H}`, `--remote-debugging-port=${port}`, '--user-data-dir=' + fs.mkdtempSync(require('os').tmpdir() + '/akv-ch-'), 'about:blank'], { stdio: 'ignore' });
const al = (u) => new Promise((r, j) => http.get(u, res => { let d = ''; res.on('data', c => d += c); res.on('end', () => r(JSON.parse(d))); }).on('error', j));
const uyu = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let hedef; for (let i = 0; i < 50; i++) { try { hedef = (await al(`http://127.0.0.1:${port}/json/list`)).find(t => t.type === 'page'); if (hedef) break; } catch { } await uyu(200); }
  const ws = new WS(hedef.webSocketDebuggerUrl); await new Promise(r => ws.on('open', r));
  let id = 0; const bek = new Map();
  ws.on('message', m => { const d = JSON.parse(m); if (d.id && bek.has(d.id)) { bek.get(d.id)(d); bek.delete(d.id); }
    if (d.method === 'Runtime.consoleAPICalled') console.log('KONSOL', d.params.type, d.params.args.map(a => a.value ?? a.description).join(' '));
    if (d.method === 'Runtime.exceptionThrown') console.log('HATA', d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    if (d.method === 'Log.entryAdded') console.log('LOG', d.params.entry.level, d.params.entry.text); });
  const gon = (method, params = {}) => new Promise(r => { const i = ++id; bek.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await gon('Runtime.enable'); await gon('Log.enable'); await gon('Page.enable');
  await gon('Emulation.setDeviceMetricsOverride', { width: +W, height: +H, deviceScaleFactor: 1, mobile: +W < 800 });
  await gon('Page.navigate', { url }); 
  await uyu(+bekle);
  if (process.env.SURUKLE) { const d = +process.env.SURUKLE, cx = +W / 2, cy = +H / 2;
    await gon('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: cy, button: 'left', clickCount: 1 });
    for (let i = 1; i <= 10; i++) { await gon('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cx + d * i / 10, y: cy, button: 'left', buttons: 1 }); await uyu(30); }
    await gon('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx + d, y: cy, button: 'left', clickCount: 1 }); await uyu(2500); }
  const fps = await gon('Runtime.evaluate', { expression: 'new Promise(r=>{let n=0,t0=performance.now();(function f(){n++;if(performance.now()-t0<2000)requestAnimationFrame(f);else r(n/2)})()})', awaitPromise: true });
  console.log('FPS (yazılım GPU):', fps.result?.result?.value);
  if (process.env.EVAL) { const r = await gon('Runtime.evaluate', { expression: process.env.EVAL, returnByValue: true, awaitPromise: true }); console.log('EVAL', JSON.stringify(r.result?.result?.value ?? r.result)); await uyu(900); }
  const s = await gon('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(cikti, Buffer.from(s.result.data, 'base64')); console.log('kaydedildi', cikti);
  ws.close(); ch.kill(); process.exit(0);
})().catch(e => { console.error(e); ch.kill(); process.exit(1); });
