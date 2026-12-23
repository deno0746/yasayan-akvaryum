// Kayıt dosyasındaki günlük geçmişten tablo basar: node test/tablo.js <veri-klasörü>
const fs = require('fs'), path = require('path');
const k = JSON.parse(fs.readFileSync(path.join(process.argv[2] || '/data', 'akvaryum.json'), 'utf8'));
const g = k.durum.gecmis, ad = ['lepistes', 'neon', 'melek', 'copcu', 'karides', 'salyangoz'];
console.log('| Gün | Lepistes | Neon | Melek | Çöpçü | Karides | Salyangoz | NH3 | NO2 | NO3 | pH |');
console.log('|' + '---|'.repeat(11));
for (const r of g) console.log(`| ${r.g} | ${ad.map(t => r.c[t] ?? 0).join(' | ')} | ${r.NH3} | ${r.NO2} | ${r.NO3} | ${r.pH} |`);
