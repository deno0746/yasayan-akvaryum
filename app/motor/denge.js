// Yaşayan akvaryum: gerçek değerlerle su kimyası ve canlılar.
// Birimler: litre, mg/L, gram, gün. Azot içeride "mg N/L" olarak tutulur;
// ekranda test kitlerinin gösterdiği ppm'e çevrilir (NH3 x1.216, NO2 x3.29, NO3 x4.43).
let V=100;const ADIM=5/1440, ODA=21; // V: tank hacmi (L); 4. aşamadan beri her adımda s.V'den okunur
const MUSLUK={KH:6,NO3:1.1,P:0.03,Cl:1.0};
const YEM={
 pul:{ad:'Pul yem',g:0.1,N:0.072,P:0.012,bolge:'yuzey'},
 tablet:{ad:'Batan tablet',g:0.25,N:0.056,P:0.01,bolge:'dip'},
 artemia:{ad:'Dondurulmuş artemia',g:0.3,N:0.08,P:0.009,bolge:'orta'}};
// M: erişkin ağırlık [dişi, erkek] g · m0: doğum ağırlığı · olgun: üreme yaşı (gün) · omur: ortalama ömür (gün)
// c: günlük bakım yemi (1 g balık için vücut ağırlığının oranı) · t: rahat sıcaklık · ph: rahat pH · has: zehre hassasiyet
const TUR={
 lepistes:{ad:'Lepistes',M:[0.6,0.25],m0:0.009,r:0.06,olgun:[75,50],omur:800,c:0.011,t:[22,28],ph:[6.8,8.3],has:1,
  tercih:{yuzey:1,orta:.9,dip:.25,yosun:.12,det:0},yavruH:.3,guvenli:.07,av:.3},
 neon:{ad:'Neon tetra',M:[0.3,0.22],m0:0.003,r:0.035,olgun:[150,150],omur:1500,c:0.011,t:[20,26],ph:[5.5,7.8],has:1.2,
  tercih:{yuzey:.8,orta:1,dip:.2,yosun:0,det:0},yavruH:.35,guvenli:.08,av:.2},
 melek:{ad:'Melek balığı',M:[30,35],m0:0.02,r:0.022,olgun:[300,300],omur:3650,c:0.009,t:[24,30],ph:[6,8],has:.9,
  tercih:{yuzey:.6,orta:1.3,dip:.15,yosun:0,det:0},yavruH:.25,guvenli:1,av:3},
 copcu:{ad:'Çöpçü (Ancistrus)',M:[15,20],m0:0.03,r:0.025,olgun:[300,300],omur:2900,c:0.008,t:[22,28],ph:[6,8],has:.8,
  tercih:{yuzey:0,orta:.1,dip:1,yosun:1,det:.2},yavruH:.06,guvenli:.5,av:.05,gece:1},
 karides:{ad:'Karides',M:[0.18,0.1],m0:0.002,r:0.06,olgun:[60,50],omur:500,c:0.012,t:[18,27],ph:[6.5,8.5],has:3,
  tercih:{yuzey:0,orta:.2,dip:.7,yosun:.8,det:.4},yavruH:.18,guvenli:.04,av:0},
 // ---- 3. aşamada eklenen türler (mevcut türlerin değerleri değişmedi) ----
 corydoras:{ad:'Corydoras',M:[5,4],m0:0.004,r:0.03,olgun:[240,240],omur:2500,c:0.009,t:[22,27],ph:[6,8],has:1.1,
  tercih:{yuzey:0,orta:.15,dip:1,yosun:0,det:.3},yavruH:.3,guvenli:.3,av:0},
 platy:{ad:'Platy',M:[1.5,1],m0:0.012,r:0.05,olgun:[100,80],omur:1100,c:0.011,t:[20,28],ph:[7,8.5],has:1,
  tercih:{yuzey:1,orta:.9,dip:.3,yosun:.2,det:0},yavruH:.3,guvenli:.1,av:.3},
 molly:{ad:'Molly',M:[4,3],m0:0.02,r:0.045,olgun:[150,120],omur:1500,c:0.011,t:[24,30],ph:[7.2,8.5],has:1,
  tercih:{yuzey:1,orta:.9,dip:.3,yosun:.5,det:0},yavruH:.25,guvenli:.15,av:.35},
 kardinal:{ad:'Kardinal tetra',M:[.4,.3],m0:0.003,r:0.03,olgun:[180,180],omur:1500,c:0.011,t:[23,29],ph:[4.5,7.5],has:1.3,
  tercih:{yuzey:.8,orta:1,dip:.2,yosun:0,det:0},yavruH:.35,guvenli:.08,av:.2},
 rasbora:{ad:'Harlequin rasbora',M:[.6,.5],m0:0.003,r:0.035,olgun:[180,180],omur:1800,c:0.011,t:[22,28],ph:[6,7.8],has:1.1,
  tercih:{yuzey:.9,orta:1,dip:.2,yosun:0,det:0},yavruH:.35,guvenli:.08,av:.2},
 beta:{ad:'Beta',M:[2.5,3],m0:0.005,r:0.04,olgun:[120,120],omur:1100,c:0.01,t:[24,30],ph:[6,8],has:.9,lab:1,
  tercih:{yuzey:1.2,orta:.8,dip:.2,yosun:0,det:0},yavruH:.3,guvenli:.3,av:.5},
 gurami:{ad:'Bal gurami',M:[2,2.2],m0:0.004,r:0.035,olgun:[180,180],omur:1500,c:0.01,t:[22,28],ph:[6,8],has:1,lab:1,
  tercih:{yuzey:1.1,orta:.9,dip:.2,yosun:.1,det:0},yavruH:.35,guvenli:.2,av:.3},
 diskus:{ad:'Diskus',M:[80,100],m0:0.02,r:0.015,olgun:[450,450],omur:4000,c:0.008,t:[26,31],ph:[5.5,7.5],has:1.3,
  tercih:{yuzey:.5,orta:1.2,dip:.4,yosun:0,det:0},yavruH:.3,guvenli:1,av:1}};
const ISIM='Boncuk Nohut Paşa Zeytin Limon Fıstık Şeker Bulut Mercan Tarçın Duman Badem Karamel Pırıl Cimcime Minnoş Sultan Ceviz Mavi Yıldız Kıvılcım Biber Susam Leblebi Çakıl Fırtına Köpük İnci Marul Turşu Bıdık Pamuk Kaptan Defne Yakamoz Lokum Tombik Çıtır Gece Safir Kömür Lale Ponçik Fındık Gofret Sakız Tospik Kestane Zümrüt'.split(' ');
const rnd=(a,b)=>a+Math.random()*(b-a),sec=a=>a[Math.floor(Math.random()*a.length)],kl=(v,a,b)=>Math.max(a,Math.min(b,v));
const poisson=l=>{let k=0,p=Math.exp(-l),s=p,u=Math.random();while(u>s&&k<500){k++;p*=l/k;s+=p}return k};
const ppm={NH3:s=>s.TAN*1.216,NO2:s=>s.NO2*3.29,NO3:s=>s.NO3*4.43,PO4:s=>s.P*3.07};
const pH=s=>kl(6.35+Math.log10(Math.max(.03,s.KH)*0.357/(Math.max(.3,s.CO2)/44)),4.5,8.6);
const nh3=s=>{const k=0.09018+2729.92/(s.T+273.15);return s.TAN*17/14/(1+10**(k-pH(s)))};
const o2doy=T=>14.652-0.41022*T+0.007991*T*T-0.000077774*T*T*T;
const saat=s=>{const d=new Date(s.t);return d.getHours()+d.getMinutes()/60};
const isikAcik=s=>{const h=saat(s),b=s.isik.bas,e=b+s.isik.sure;return e<=24?h>=b&&h<e:h>=b||h<e-24};
const gunNo=s=>Math.floor((s.t-s.t0)/864e5)+1;
const Rmax=b=>(b.m<TUR[b.t].guvenli?0.06:0.12)*b.m;
const yavruMu=b=>b.m<TUR[b.t].guvenli;
const erginMi=b=>b.yas>=TUR[b.t].olgun[b.disi?0:1]&&b.m>=TUR[b.t].M[b.disi?0:1]*0.55;

let _anne=null; // 4. aşama: üreme sırasında annesi
function yeniBalik(s,t,yas,m,disi){const T=TUR[t];if(disi==null)disi=Math.random()<.5;if(m==null)m=T.M[disi?0:1];
 const b={id:s.sayac++,t,ad:sec(ISIM),disi,yas,m,mmax:m,dir:+rnd(.4,1.6).toFixed(2),R:0,H:1,ich:0,bag:0,ham:0,sp:0,son:-999,st:0,yip:0,mide:0,ys:0};b.R=Rmax(b)*0.85;if(_anne){b.anne=_anne.id;b.nesil=(_anne.nesil||1)+1}return b}
function yeniAkvaryum(hazir=true){
 const t=Date.now();
 const s={v:2,t,t0:t,T:25,TAN:.01,NO2:.004,NO3:hazir?2.2:1.1,P:hazir?.12:.03,O2:7.8,CO2:3,KH:hazir?5:6,Cl:0,
  AOB:hazir?400:0.03,NOB:hazir?380:0.015,bitki:hazir?150:80,yosun:hazir?4:.3,det:hazir?.4:0,detN:hazir?.016:0,tikan:hazir?.2:0,
  yem:{yuzey:{g:0,N:0,P:0},orta:{g:0,N:0,P:0},dip:{g:0,N:0,P:0}},
  ayar:{kimya:true,hastalik:true},isitici:{acik:true,ayar:25},filtre:true,hava:false,isik:{bas:12,sure:8,guc:1},
  oto:{acik:hazir,kez:2,cimdik:2,tablet:1},otoSu:{acik:false,yuzde:25},
  sal:{n:hazir?6:0,m:.25,dol:.6},ich:0,ilac:0,filtreKapali:0,sonSu:1,isl:hazir?25:0,kap:hazir?300:0,isikBugun:0,gunSon:0,
  b:[],olay:[],gecmis:[],sayac:1,sayim:{},kayip:{}};
 s.gunSon=gunNo(s);
 if(hazir){
  for(let i=0;i<8;i++)s.b.push(yeniBalik(s,'lepistes',rnd(90,300),null,i<5));
  for(let i=0;i<12;i++)s.b.push(yeniBalik(s,'neon',rnd(200,500),null,i%2==0));
  for(let i=0;i<2;i++){const b=yeniBalik(s,'melek',110,5,i==0);s.b.push(b)}
  for(let i=0;i<2;i++)s.b.push(yeniBalik(s,'copcu',rnd(330,500),null,i==0));
  for(let i=0;i<10;i++)s.b.push(yeniBalik(s,'karides',rnd(70,200),null,i<6));
  yaz(s,'iyi','Olgun akvaryum kuruldu: filtre bakterileri hazır.');
 }else yaz(s,'iyi','Yeni akvaryum kuruldu. Filtrede henüz bakteri yok, balık eklemeden önce döngüyü tamamla.');
 return s}
// ek: yapısal alanlar (k: tür, n: yavru sayısı). v:1 = olay metni değil alanlar okunur (metinde oyuncunun verdiği adlar var).
function yaz(s,tip,m,ek){s.olay.unshift({g:gunNo(s),h:Math.floor(saat(s)),t:s.t,tip,m,v:1,...ek});if(s.olay.length>80)s.olay.pop()}
function say(s){const o={};for(const t in TUR)o[t]=0;for(const b of s.b)o[b.t]++;o.salyangoz=Math.round(s.sal.n);return o}
function yukGunluk(s){ // balıkların günde ürettiği amonyak (mg N), filtre kapasitesiyle kıyas için
 let y=0;for(const b of s.b)y+=TUR[b.t].c*b.m*Math.pow(b.m,-.25)*0.8*0.072*0.65*1000;return y+s.sal.n*s.sal.m*0.015*0.06*700}

// ---- kullanıcı işlemleri ----
function yemAt(s,tur,adet=1){const y=YEM[tur],p=s.yem[y.bolge],g=y.g*adet;p.g+=g;p.N+=g*y.N;p.P+=g*y.P;if(tur=='artemia')s.artemiaGun=gunNo(s);s.sonYem={tur,adet,t:s.t}} // sonYem: sadece görüntü için (taneleri çizmek), hesaba katılmaz
function suDegistir(s,yuzde,sifon=true,klor=true){const f=yuzde/100;
 for(const k of['TAN','NO2','NO3','P','KH','Cl'])s[k]=s[k]*(1-f)+(k=='Cl'?0:MUSLUK[k]??0)*f;
 if(!klor){s.Cl+=MUSLUK.Cl*f;s.AOB*=1-.4*f;s.NOB*=1-.4*f}
 s.O2=s.O2*(1-f)+o2doy(s.T)*f;s.CO2=s.CO2*(1-f)+1*f;s.T-=1.2*f;
 if(sifon){const d=s.det*.5;s.detN-=s.detN*.5;s.det-=d;s.yem.dip.g*=.3;s.yem.dip.N*=.3;s.yem.dip.P*=.3}
 s.sonSu=gunNo(s);s.sonSuYuzde=yuzde;yaz(s,'iyi',`Suyun %${yuzde}'i değiştirildi${sifon?', dip çekildi':''}${klor?'':'. Klor giderici kullanılmadı!'}`)}
function filtreTemizle(s,musluk){const k=musluk?.35:.9;s.AOB*=k;s.NOB*=k;s.tikan=0;
 yaz(s,musluk?'uyari':'iyi',musluk?'Filtre musluk suyuyla yıkandı: bakterilerin çoğu öldü.':'Filtre akvaryum suyuyla temizlendi.')}
function camSil(s){const a=s.yosun*.5;s.yosun-=a;s.det+=a*.1*.3;yaz(s,'iyi','Camdaki yosun silindi.')}
function bitkiBuda(s){s.bitki*=.7;yaz(s,'iyi','Bitkiler budandı, fazlası çıkarıldı.')}
function bitkiEkle(s){s.bitki+=50;yaz(s,'iyi','Yeni bitki dikildi.');if(Math.random()<.35){s.sal.n+=2;yaz(s,'uyari','Bitkinin yaprağında salyangoz yumurtası varmış!')}}
function salTopla(s){const n=Math.floor(s.sal.n*.5);s.sal.n-=n;yaz(s,'iyi',`${n} salyangoz toplandı.`)}
function ilacVer(s){s.ilac=10;yaz(s,'uyari','Beyaz benek ilacı başladı (10 gün). Karides ve salyangozlar etkilenir.')}
function amonyakEkle(s){s.TAN+=2*14/17;yaz(s,'iyi','Döngü için 2 ppm amonyak damlatıldı.')}
function bakteriEkle(s){s.AOB+=40;s.NOB+=25;yaz(s,'iyi','Hazır bakteri takviyesi eklendi.')}
function canliEkle(s,t,adet=1){const T=TUR[t];const ekl=[];
 for(let i=0;i<adet;i++){const ergin=t!='melek';const disi=Math.random()<.5;
  const b=yeniBalik(s,t,ergin?T.olgun[disi?0:1]+rnd(5,60):100,ergin?T.M[disi?0:1]*rnd(.7,.95):rnd(3,5),disi);b.st=.4;s.b.push(b);ekl.push(b);
  if(s.ayar?.hastalik!==false&&Math.random()<.12)s.ich+=40}
 return ekl}

// ---- bir adım: 5 dakika ----
function adim(s){V=s.V||100;
 const dt=ADIM,gn0=gunNo(s),kim=s.ayar?.kimya!==false,has=s.ayar?.hastalik!==false;s.t+=5*60000;const gn=gunNo(s);
 const isik=isikAcik(s)?s.isik.guc:0,gece=!isikAcik(s);
 // otomatik yemlik ve su değişimi
 const h=saat(s),hm=Math.round(h*12);
 if(s.oto.acik&&s.b.length){ // 4. aşama: akvaryumda balık kalmadıysa yemlik durur
 const y1=Math.round(((s.isik.bas+1)%24)*12),y2=Math.round(((s.isik.bas+s.isik.sure-1)%24)*12);if(hm==y1||(s.oto.kez>1&&hm==y2))yemAt(s,'pul',s.oto.cimdik);
  const kapan=Math.round(((s.isik.bas+s.isik.sure)%24)*12);if(s.oto.tablet&&hm==kapan)yemAt(s,'tablet',s.oto.tablet)}
 if(s.otoSu.acik&&hm==11*12&&new Date(s.t).getDay()==0)suDegistir(s,s.otoSu.yuzde,true,true);
 // sıcaklık
 if(s.isitici.acik&&s.T<s.isitici.ayar)s.T=Math.min(s.isitici.ayar,s.T+24*dt);else s.T+=(ODA-s.T)*(1-Math.exp(-dt/.25));
 const T=s.T,fT=Math.pow(1.08,T-25),p=pH(s);
 // filtre
 if(!s.filtre)s.filtreKapali+=dt;else s.filtreKapali=0;
 s.tikan=kl(s.tikan+0.004*(1+s.det/4)*dt,0,1);const akis=s.filtre?1-.7*s.tikan:0;
 let O2=0,CO2=0;
 // bakteriler (Nitrosomonas: amonyak->nitrit, Nitrospira: nitrit->nitrat)
 const fb=(s.O2/(s.O2+1))*kl(p-6,0,1)*(s.KH/(s.KH+.4))*(T<8?0:fT),ff=.3+.7*akis;
 const uA=s.TAN/(s.TAN+.1)*ff,uN=s.NO2/(s.NO2+.1)*ff;
 const rA=Math.min(s.AOB*uA*fb*dt/V,s.TAN*.9),rN=Math.min(s.NOB*uN*fb*dt/V,s.NO2*.9);
 s.TAN-=rA;s.NO2+=rA-rN;s.isl=(s.isl||0)+(rA*V/dt-(s.isl||0))*dt;s.kap=Math.min(s.AOB,s.NOB)*fb*ff;s.NO3+=rN;s.KH=Math.max(.02,s.KH-rA*7.14/17.86);O2+=rA*3.43+rN*1.14;
 const olum=.03+(s.filtreKapali>.1?.9:0)+(s.ilac>0?.03:0)+(s.Cl>.05?s.Cl*2:0);
 s.AOB=Math.max(.02,s.AOB+s.AOB*(.75*fb*uA*(1-s.AOB/3000)-olum)*dt);
 s.NOB=Math.max(.01,s.NOB+s.NOB*(.65*fb*uN*(1-s.NOB/3000)-olum)*dt);
 // çürüme: dip yemi ve döküntü
 const dp=s.yem.dip;if(dp.g>1e-6){const c=Math.min(dp.g,dp.g*1.2*fT*dt);const f=c/dp.g;s.det+=c;s.detN+=dp.N*f*.8;s.TAN+=dp.N*f*.2*1000/V;s.P+=dp.P*f*1000/V;dp.g-=c;dp.N-=dp.N*f;dp.P-=dp.P*f}
 for(const z of['orta','yuzey']){const y=s.yem[z],alt=z=='yuzey'?s.yem.orta:dp;if(y.g>1e-6){const f=Math.min(1,dt*24*(z=='yuzey'?3:1.5));for(const k of['g','N','P']){alt[k]+=y[k]*f;y[k]-=y[k]*f}}}
 if(s.det>1e-6){const c=s.det*.08*fT*(s.O2/(s.O2+2))*dt,f=c/s.det,n=s.detN*f;s.det-=c;s.detN-=n;s.TAN+=n*1000/V;s.P+=n*.15*1000/V;O2+=c*1100/V;CO2+=c*1500/V}
 // bitki ve yosun
 const N=s.TAN+s.NO3,nl=N/(N+.25),pl=s.P/(s.P+.02),cl=s.CO2/(s.CO2+2);
 if(isik>0){s.isikBugun+=dt*24}
 if(isik>0){const sinir=s.isikBugun>8?.25:1;
  const gb=.0035*24*dt*Math.sqrt(isik)*nl*pl*cl*sinir*fT*s.bitki*(1-s.bitki/600);
  const gy=.055*24*dt*Math.pow(isik,1.2)*(N/(N+.15))*(s.P/(s.P+.01))*(s.yosun+.6)/(1+s.bitki/300)*(1-s.yosun/400);
  const nGer=(Math.max(0,gb)+gy)*3.2/V,ta=Math.min(s.TAN,nGer*.7);s.TAN-=ta;s.NO3=Math.max(0,s.NO3-(nGer-ta));s.P=Math.max(0,s.P-(Math.max(0,gb)+gy)*.4/V);
  s.bitki+=gb;s.yosun+=gy;const fo=(s.bitki*.03+s.yosun*.06)*24*dt*Math.sqrt(isik)*cl/V;O2-=fo;CO2-=fo*1.375}
 const bo=(s.bitki*.004+(s.isik.sure<5?s.bitki*.01:0))*dt,yo=s.yosun*.08*dt;s.bitki-=bo;s.yosun=Math.max(.05,s.yosun-yo);s.det+=(bo+yo)*.08;s.detN+=(bo+yo)*.0032;
 O2+=(s.bitki*.01+s.yosun*.01)*24*dt/V;CO2+=(s.bitki*.01+s.yosun*.01)*24*dt*1.375/V;
 s.bio=(s.bio??.2)+(.04*(1-(s.bio??.2)/.4)*(1+isik*.5))*dt;
 if(s.bekN>0){const q=s.bekN*(1-Math.exp(-dt*24/5));s.bekN-=q;s.TAN+=q}
 // beslenme
 const kapak=Math.min(.95,s.bitki/(s.bitki+120)*.9+(s.saklanma||0));
 let avBaski=0,diger=0;for(const b of s.b){if(!yavruMu(b))avBaski+=TUR[b.t].av*(b.m>TUR[b.t].guvenli*3?1:.3)}
 const kalab=1+Math.max(0,kalabalik(s)-70)/15; // %70 doluluğun üstünde yavrular daha çok yem olur
 const yer=(b,g,Nf,Pf,deger)=>{b.mide+=g;b.R+=g*deger;s.bekN=(s.bekN||0)+g*Nf*.65*1000/V;s.det+=g*.25;s.detN+=g*Nf*.2;s.P+=g*Pf*.6*1000/V};
 const istah=b=>{const kap=(yavruMu(b)?.08:.03)*b.m;return Math.max(0,Math.min(Rmax(b)*1.1-b.R,kap-b.mide))};
 for(const z of['yuzey','orta','dip']){const y=s.yem[z];if(y.g<1e-7)continue;let top=0;const al=[];
  for(const b of s.b){let pr=TUR[b.t].tercih[z];if(!pr)continue;if(gece&&!TUR[b.t].gece)pr*=.3;if(!gece&&TUR[b.t].gece)pr*=.5;const i=istah(b);if(i>0){const w=pr*Math.pow(b.m,.75);al.push([b,i,w]);top+=w}}
  let salI=0;if(z=='dip'&&s.sal.n>0){salI=s.sal.n*s.sal.m*.015*dt*4;top+=s.sal.n*Math.pow(s.sal.m,.6)*.5}
  if(!top)continue;const ye=y.g*.9,Nf=y.N/y.g,Pf=y.P/y.g;
  for(const[b,i,w]of al){const q=Math.min(i,ye*w/top);yer(b,q,Nf,Pf,.8);y.g-=q;y.N-=q*Nf;y.P-=q*Pf}
  if(salI){const q=Math.min(salI,ye*s.sal.n*Math.pow(s.sal.m,.6)*.5/top);y.g-=q;y.N-=q*Nf;y.P-=q*Pf;s.sal.yedi=(s.sal.yedi||0)+q;s.TAN+=q*Nf*.7*1000/V}}
 // otlama: yosun ve döküntü
 {const ist=[];let dB=0,dY=0,dD=0;const a=s.yosun*.1;
  for(const b of s.b){const tr0=TUR[b.t].tercih,yv=yavruMu(b),py=tr0.yosun||(yv?.5:0),pd=tr0.det;if(!py&&!pd)continue;const i=istah(b);if(i<=0)continue;
   const wB=i*py*s.bio/(s.bio+.1)*24*dt*2,wY=py&&tr0.yosun?i*py*a/(a+.3)*24*dt*2:0,wD=i*pd*s.det/(s.det+2)*24*dt*2;ist.push([b,i,wB,wY,wD]);dB+=wB;dY+=wY;dD+=wD}
  const fB=dB?Math.min(1,s.bio*.01/dB):0,fY=dY?Math.min(1,a*.0007/dY):0,fD=dD?Math.min(1,s.det*.05/dD):0,nf=s.detN/Math.max(s.det,1e-6);
  for(const[b,i,wB,wY,wD]of ist){let k=i;const qB=Math.min(k,wB*fB);k-=qB;const qY=Math.min(k,wY*fY);k-=qY;const qD=Math.min(k,wD*fD);
   s.bio-=qB;b.mide+=qB;b.R+=qB*.7;if(qY){s.yosun-=qY/.1;yer(b,qY,.04,.005,.6)}if(qD){s.det-=qD;s.detN-=qD*nf;b.mide+=qD;b.R+=qD*.3;s.TAN+=qD*nf*.7*1000/V}}
  s.bio=Math.max(0,s.bio);s.yosun=Math.max(.05,s.yosun);s.det=Math.max(0,s.det);s.detN=Math.max(0,s.detN)}
 if(s.sal.n>0){const ist=s.sal.n*s.sal.m*.015*dt*3;let e=0;
  const a=s.yosun*.1,q1=Math.min(ist*.5*a/(a+.3),a*.0003);s.yosun-=q1/.1;e+=q1;
  const q2=Math.min((ist-e)*s.det/(s.det+.3),s.det*.03);if(q2>0){const nf=s.detN/Math.max(s.det,1e-6);s.det-=q2;s.detN-=q2*nf;s.TAN+=q2*nf*.7*1000/V}e+=q2*.8+(s.sal.yedi||0);s.sal.yedi=0;
  const ihtiyac=s.sal.n*s.sal.m*.015*dt;s.sal.dol=kl(s.sal.dol+(e-ihtiyac)/(s.sal.n*s.sal.m*.05),0,1);
  const dog=.07*Math.max(0,s.sal.dol-.5)*2,ol=1/350+s.sal.n/150*.05+Math.max(0,.3-s.sal.dol)*.6+(s.ilac>0?.25:0)+(nh3(s)>.1?.3:0)+(s.O2<2.5?.5:0);
  s.sal.n=Math.max(0,s.sal.n+s.sal.n*(dog-ol)*dt);if(s.sal.n<.5)s.sal.n=0;O2+=s.sal.n*s.sal.m*7*dt*fT/V;CO2+=s.sal.n*s.sal.m*9*dt*fT/V}
 // su kalitesinin zararı
 const a=nh3(s),n2=s.NO2*3.29,n3=s.NO3*4.43,yari=Math.LN2*dt/(3/24);
 const zz={amonyak:Math.max(0,a-.02)/.6*.5,nitrit:Math.max(0,n2-.25)/4.75*.5,nitrat:Math.max(0,n3-50)/250*.12,klor:s.Cl*6};
 const zO=kim?Math.max(0,4-s.O2)*.08+Math.max(0,2.2-s.O2)*3:0;if(!kim)for(const k in zz)zz[k]=0;if(!has){s.ich=0}
 const olenler=[],yeni=[];let tilacO=0;const kavga=kavgaHesap(s);
 // ich
 let ichSal=0;const tau=4*Math.pow(1.1,25-T)*(T>=30?.7:1);
 for(const b of s.b){
  const tr=TUR[b.t],kap=Rmax(b);b.yas+=dt;b.mide*=Math.exp(-yari);
  // metabolizma
  const ihtiyac=tr.c*b.m*Math.pow(b.m,-.25)*(yavruMu(b)?1.5:1)*fT;b.R-=ihtiyac*dt;O2+=7*Math.pow(b.m,.8)*fT*dt/V;CO2+=9*Math.pow(b.m,.8)*fT*dt/V;
  if(b.R<0){const k=-b.R*3;b.m-=k;s.TAN+=k*.028*1000/V;b.R=0}
  const Mh=tr.M[b.disi?0:1];
  if(b.R>.65*kap&&b.m<Mh){const g=Math.min(tr.r*b.m*(1-b.m/Mh)*dt*fT,(b.R-.5*kap)/1.5*1.5);if(g>0){b.m+=g;b.R-=g/1.5}}
  b.mmax=Math.max(b.mmax,b.m);
  // zarar
  let dmg={...zz};for(const k in dmg)dmg[k]*=tr.has;dmg.oksijen=zO*(b.m>5?1.4:1)*(tr.lab?.3:1);
  const dT=Math.max(tr.t[0]-T,T-tr.t[1],0);dmg.sicaklik=.004*dT*dT+(dT>6?.4*(dT-6):0);
  const dP=Math.max(tr.ph[0]-p,p-tr.ph[1],0);dmg.pH=kim?.08*dP+.25*dP*dP:0;if(!has){b.ich=0;b.ichG=0}
  dmg.bevek=b.ich*.004;const cat=kavga(b);if(cat)dmg.saldiri=cat*.03;if(s.ilac>0&&b.t=='karides')dmg.ilac=.18;
  let top=0,en='',env=0;for(const k in dmg){top+=dmg[k];if(dmg[k]>env){env=dmg[k];en=k}}
  b.H=Math.min(1,b.H+(.08*(1-b.H)*(b.R>0?1:.3)-top)*dt);
  const ac=b.R<.2*kap?.35:0;b.st+=(kl(top*4+ac+cat,0,1)-b.st)*Math.min(1,dt*4);b.yip+=top*.04*dt;
  // ich: ilaç ve sıcaklık parazitin serbest evresini öldürür
  if(b.ich>0){const G=b.ichG||0,O=Math.max(0,b.ich-G),mat=G*dt*2/tau,ayr=O*dt*2/tau,tem=(b.st<.3?.05:.01)*dt;
   b.ichG=(G-mat)*(1-tem);b.ich=b.ichG+(O+mat-ayr)*(1-tem);ichSal+=ayr;b.ichM=Math.max(b.ichM||0,b.ich);
   if(b.ich<.02&&s.ich<.5){if(b.ichM>2)b.bag=90;b.ich=0;b.ichG=0;b.ichM=0}}
  if(b.bag>0)b.bag-=dt;
  if(s.ich>0){const sus=(1+4*b.st)*(b.bag>0?.1:1)*Math.pow(b.m,.3);const yeniI=s.ich*.013*sus*(b.dir||1)*dt;b.ich+=yeniI;b.ichG=(b.ichG||0)+yeniI;tilacO+=yeniI}
  // ölüm nedenleri
  let neden='';
  if(b.H<=0)neden={amonyak:'amonyak zehirlenmesinden',nitrit:'nitrit zehirlenmesinden',nitrat:'yüksek nitrattan',klor:'klorlu sudan',oksijen:'oksijensiz kaldı,',sicaklik:'uygun olmayan sıcaklıktan',pH:'pH bozukluğundan',bevek:'beyaz benek hastalığından',ilac:'ilaçtan',saldiri:'saldırıya uğrayıp'}[en]||'hastalıktan';
  else if(b.m<b.mmax*.65)neden='açlıktan';
  else{const L=tr.omur*(1-Math.min(.5,b.yip));if(Math.random()<4/L*Math.pow(b.yas/L,3)*dt)neden='yaşlılıktan';}
  if(!neden&&yavruMu(b)&&!(b.t=='copcu'&&b.yas<10)){const hz=tr.yavruH*(b.yas<7?2:1)*Math.pow(1-kapak,1.5)*(1-Math.exp(-avBaski/5))*kalab;if(Math.random()<hz*dt){olenler.push([b,'yem']);continue}}
  if(neden){olenler.push([b,yavruMu(b)&&neden!='açlıktan'?neden:yavruMu(b)?'ac':neden]);continue}
  // melek balığı avı
  if(b.t=='melek'&&b.m>=12){const av=s.b.filter(q=>q!==b&&q.m<b.m*.015&&q.t!='copcu'&&q.t!='melek');
   if(av.length&&Math.random()<.02*av.length/(av.length+5)*(1+2*(1-b.R/kap))*(gece?1.5:.6)*dt){const q=sec(av);olenler.push([q,'av',b]);b.R=Math.min(kap*1.1,b.R+q.m*.25)}}
  // üreme
  if(b.disi&&erginMi(b)&&b.H>.7&&b.st<.3&&b.R>.6*kap)ureme(s,b,yeni,T,p,kapak,gece);
  if(b.ham>0){b.ham-=dt*Math.pow(1.07,T-25);if(b.ham<=0)dogum(s,b,yeni,kapak)}
 }
 s.ich=Math.max(0,s.ich+ichSal*15-s.ich*(1.5+(T>=30?4:T>=28?1.5:0)+(s.ilac>0?12:0))*dt-tilacO);if(s.ich<.05)s.ich=0;
 const sil=new Set();
 for(const[b,n,avci]of olenler){if(sil.has(b.id))continue;sil.add(b.id);const ad=TUR[b.t].ad;
  if(n=='yem'){s.kayip[b.t]=(s.kayip[b.t]||0)+1;const av=s.b.filter(q=>!yavruMu(q)&&TUR[q.t].av>0&&q.m>b.m*5);if(av.length){let t=0;for(const q of av)t+=TUR[q.t].av;let x=Math.random()*t;for(const q of av){x-=TUR[q.t].av;if(x<=0){q.R=Math.min(Rmax(q)*1.1,q.R+b.m*.25);break}}}continue}
  if(n=='ac'){s.det+=b.m*.2;s.detN+=b.m*.028;s.kayipAc=s.kayipAc||{};s.kayipAc[b.t]=(s.kayipAc[b.t]||0)+1;continue}
  if(n=='av'){yaz(s,'av',`Melek balığı ${avci.ad}, ${ad.toLocaleLowerCase('tr')} ${b.ad}'i yedi`);continue}
  s.det+=b.m*.2;s.detN+=b.m*.028;yaz(s,'olum',`${ad} ${b.ad} ${n} öldü`.replace(', öldü',' ve öldü'))}
 if(sil.size)s.b=s.b.filter(b=>!sil.has(b.id));for(const b of yeni)s.b.push(b);
 // gazlar
 const k=(2+akis*8+(s.hava?12:0))*dt;s.O2+=(o2doy(T)-s.O2)*(1-Math.exp(-k))-O2;s.CO2+=(1.5-s.CO2)*(1-Math.exp(-k*.9))+CO2;
 s.O2=kl(s.O2,0,o2doy(T)*1.4);s.CO2=Math.max(.3,s.CO2);s.Cl=Math.max(0,s.Cl-s.Cl*(1-Math.exp(-3*dt*(1+akis))));
 if(s.ilac>0)s.ilac-=dt;
 for(const k of['TAN','NO2','NO3','P'])s[k]=Math.max(0,s[k]);
 if(!kim){s.NO3=Math.min(s.NO3+s.TAN+s.NO2+(s.bekN||0),5);s.TAN=0;s.NO2=0;s.bekN=0;s.P=Math.min(s.P,.15);s.KH=Math.max(s.KH,4.5);s.O2=Math.max(s.O2,o2doy(T)*.92);s.Cl=0}
 // uyarılar
 const dur=!kim?'':a>.05?'a':n2>1?'n':s.O2<4?'o':'';if(dur!==s._dur){if(dur=='a')yaz(s,'uyari','Amonyak tehlikeli seviyede!');else if(dur=='n')yaz(s,'uyari','Nitrit tehlikeli seviyede!');else if(dur=='o')yaz(s,'uyari','Oksijen düştü, balıklar yüzeye çıkıyor');else if(s._dur)yaz(s,'iyi','Su değerleri toparlandı');s._dur=dur}
 const ichVar=s.b.some(b=>b.ich>3);if(ichVar&&!s._ich)yaz(s,'uyari','Beyaz benek görüldü! Balıkların üstünde beyaz noktalar var.');s._ich=ichVar;
 // gün sonu
 if(gn!==gn0){s.isikBugun=0;
  if(s.ich>0||s.b.some(b=>b.ich>0)){const top=s.ich+s.b.reduce((x,b)=>x+b.ich,0);if(top<8){s.ich=0;for(const b of s.b){if(b.ich>0&&b.ichM>2)b.bag=90;b.ich=0;b.ichG=0;b.ichM=0}yaz(s,'iyi','Beyaz benek paraziti akvaryumdan temizlendi.')}}
  for(const t in s.kayip)if(s.kayip[t])yaz(s,'av',`${s.kayip[t]} ${TUR[t].ad.toLocaleLowerCase('tr')} yavrusu diğer balıklara yem oldu`,{k:'yavruKaybi'});s.kayip={};
  for(const t in s.kayipAc||{})if(s.kayipAc[t])yaz(s,'olum',`${s.kayipAc[t]} ${TUR[t].ad.toLocaleLowerCase('tr')} yavrusu açlıktan öldü`,{k:'yavruKaybi'});s.kayipAc={};
  const c=say(s);s.gecmis.push({g:gn0,NH3:+ppm.NH3(s).toFixed(2),NO2:+ppm.NO2(s).toFixed(2),NO3:+ppm.NO3(s).toFixed(1),pH:+p.toFixed(2),KH:+s.KH.toFixed(1),c});
  if(s.gecmis.length>120)s.gecmis.shift()}
}
function kavgaHesap(s){let beta=0;for(const b of s.b)if(b.t=='beta'&&!yavruMu(b))beta++;
 if(!beta)return()=>0;
 return b=>b.t=='lepistes'&&!b.disi&&erginMi(b)?.35:b.t=='gurami'&&!yavruMu(b)?.3:b.t=='beta'&&beta>1&&!yavruMu(b)?.6:0}
function ureme(s,b,yeni,T,p,kapak,gece){_anne=b;try{ureme0(s,b,yeni,T,p,kapak,gece)}finally{_anne=null}}
function ureme0(s,b,yeni,T,p,kapak,gece){const g=gunNo(s);
 const es=s.b.some(q=>q.t==b.t&&!q.disi&&erginMi(q)&&q.H>.6);
 if(b.t=='lepistes'){if(es)b.sp=120;if(b.sp>0)b.sp-=ADIM;if(b.ham<=0&&b.sp>0)b.ham=rnd(24,30)}
 else if(b.t=='karides'){if(b.ham<=0&&es&&g-b.son>10&&T<28)b.ham=rnd(19,23)}
 else if(b.t=='melek'){if(es&&T>=25&&T<=30&&g-b.son>rnd(10,14)&&Math.random()<.3*ADIM){b.son=g;b.ys++;
   const lam=1.5*kapak*Math.exp(-s.b.filter(q=>q.t!='melek').length/25)*(b.ys<=3?.25:1)*(s.artemiaGun&&g-s.artemiaGun<14?1.5:1),n=poisson(lam);
   for(let i=0;i<n;i++)yeni.push(yeniBalik(s,'melek',0,.02*rnd(.8,1.2)));
   yaz(s,'dogum',n?`Melek balığı ${b.ad} yaprağa ~300 yumurta bıraktı; ${n} yavru serbest yüzmeye başladı`:`Melek balığı ${b.ad} yumurta bıraktı ama yumurtaları diğer balıklar yedi`,{n})}}
 else if(b.t=='copcu'){if(es&&b.m>TUR.copcu.M[0]*.8&&g-b.son>45&&(g-s.sonSu<=3?.15:.01)*ADIM>Math.random()){b.son=g;const n=poisson(2.5*(s.yosun/(s.yosun+3)+.3));
   for(let i=0;i<n;i++)yeni.push(yeniBalik(s,'copcu',0,.03));yaz(s,'dogum',`Çöpçü ${b.ad} kütüğün altına yumurta bıraktı; ${n} yavru çıktı`,{n})}}
 else if(b.t=='neon'){if(es&&p<6.5&&s.KH<2&&T>=23&&T<=27&&g-b.son>14&&Math.random()<.2*ADIM){b.son=g;const n=poisson(.6*kapak);
   for(let i=0;i<n;i++)yeni.push(yeniBalik(s,'neon',0,.003));yaz(s,'dogum',`Neon tetra ${b.ad} yumurta saçtı${n?`; ${n} yavru kurtuldu`:', hepsi yendi'}`,{n})}}
 // ---- 3. aşama türleri ----
 else if(b.t=='platy'||b.t=='molly'){if(es)b.sp=120;if(b.sp>0)b.sp-=ADIM;if(b.ham<=0&&b.sp>0)b.ham=b.t=='platy'?rnd(24,30):rnd(28,35)}
 else if(b.t=='corydoras'){if(es&&g-b.son>20&&(g-s.sonSu<=2?.12:.01)*ADIM>Math.random()){b.son=g;const n=poisson(2*kapak);
   for(let i=0;i<n;i++)yeni.push(yeniBalik(s,b.t,0,TUR.corydoras.m0));yaz(s,'dogum',`Corydoras ${b.ad} cama yumurta yapıştırdı${n?`; ${n} yavru çıktı`:', yumurtaları yendi'}`,{n})}}
 else if(b.t=='kardinal'||b.t=='rasbora'){const kos=b.t=='kardinal'?p<6.2&&s.KH<1.5:p<7.2;if(es&&kos&&T>=24&&g-b.son>14&&Math.random()<.15*ADIM){b.son=g;const n=poisson(.5*kapak);
   for(let i=0;i<n;i++)yeni.push(yeniBalik(s,b.t,0,TUR[b.t].m0));yaz(s,'dogum',`${TUR[b.t].ad} ${b.ad} yumurta bıraktı${n?`; ${n} yavru kurtuldu`:', hepsi yendi'}`,{n})}}
 else if(b.t=='gurami'){if(es&&T>=26&&g-b.son>20&&Math.random()<.1*ADIM){b.son=g;const n=poisson(1.2*kapak);
   for(let i=0;i<n;i++)yeni.push(yeniBalik(s,b.t,0,TUR.gurami.m0));yaz(s,'dogum',`Bal gurami ${b.ad} köpük yuva yaptı${n?`; ${n} yavru çıktı`:' ama yavrular yaşamadı'}`,{n})}}
 else if(b.t=='diskus'){if(es&&T>=28&&g-b.son>30&&Math.random()<.05*ADIM){b.son=g;const n=poisson(3);
   for(let i=0;i<n;i++)yeni.push(yeniBalik(s,b.t,0,TUR.diskus.m0));yaz(s,'dogum',`Diskus ${b.ad} yumurta bıraktı${n?`; ${n} yavru anne babasının teninden beslenerek büyüyor`:', yavru çıkmadı'}`,{n})}}}
// 4. aşama: kalabalık balık sayısına değil büyüklüğe göre. Bir balığın yeri (boy/4 cm)^2: dişi lepistes 1.4, yavru 0.05, diskus 14.
// Doluluk = toplam yer / litre * 100. 'buyuyunce' ile yavrular erişkin boyunda sayılır (üreme freni bunu kullanır: büyüyünce taşmasın).
const BOY={lepistes:[4.8,3.2],karides:[2.5,2.1],neon:[3.4,3.2],melek:[13,13.5],copcu:[9,10.5],corydoras:[7,6],platy:[5.5,4.5],molly:[8,7],kardinal:[4,3.8],rasbora:[4.5,4.2],beta:[5.5,6.5],gurami:[4.5,5],diskus:[14,15]};
function yerB(b,buyuyunce){const c=BOY[b.t];if(!c)return .4;const i=b.disi?0:1,L=buyuyunce?c[i]:c[i]*Math.cbrt(Math.min(1,Math.max(b.m,1e-5)/TUR[b.t].M[i]));return(L/4)*(L/4)}
function doluluk(s,buyuyunce){let y=(s.sal?.n||0)*.25;for(const b of s.b)y+=yerB(b,buyuyunce);return y*100/(s.V||100)}
function kalabalik(s){return doluluk(s,true)}
function dogum(s,b,yeni){_anne=b;try{dogum0(s,b,yeni)}finally{_anne=null}}
function dogum0(s,b,yeni){const tr=TUR[b.t],kap=Rmax(b);let n;
 if(b.t=='lepistes')n=Math.round((8+28*kl((b.m-.35)/.3,0,1))*(.6+.4*b.R/kap)*rnd(.7,1.3));
 else if(b.t=='platy')n=Math.round((10+30*kl((b.m-.8)/.7,0,1))*(.6+.4*b.R/kap)*rnd(.7,1.3));
 else if(b.t=='molly')n=Math.round((15+45*kl((b.m-2)/2,0,1))*(.6+.4*b.R/kap)*rnd(.7,1.3));
 else n=Math.round(rnd(15,30)*(.6+.4*b.R/kap));
 {const d=kalabalik(s),y1=(BOY[b.t]?(BOY[b.t][0]+BOY[b.t][1])/8:.6)**2;n=Math.round(n*kl((100-d)/40,.05,1));n=Math.max(0,Math.min(n,Math.floor((100-d)*V/100/y1)))}
 b.son=gunNo(s);for(let i=0;i<n;i++)yeni.push(yeniBalik(s,b.t,0,tr.m0*rnd(.8,1.2)));b.R=Math.max(0,b.R-n*tr.m0*.3);
 yaz(s,'dogum',b.t=='karides'?`Karides ${b.ad}'in ${n} yavrusu yumurtadan çıktı`:`${tr.ad} ${b.ad} ${n} yavru doğurdu`,{n})}
function tavsiye(s){const kim=s.ayar?.kimya!==false,has=s.ayar?.hastalik!==false;const t=[],a=nh3(s),n2=ppm.NO2(s),n3=ppm.NO3(s),p=pH(s),c=say(s),bal=s.b.length;
 const yuk=s.isl||0,kapA=s.kap||0,kapN=kapA;
 if(kim){
 if(!bal&&(s.AOB<30||s.NOB<30))t.push(['bilgi',`Döngü sürüyor: filtre bakterileri ${s.AOB<30?'amonyağı':'nitriti'} henüz işleyemiyor. Amonyak damlat, test et, sabırla bekle (genelde 4-6 hafta).`]);
 else if(!bal)t.push(['iyi','Döngü tamamlandı! Amonyak ve nitrit sıfırlanıyor. Artık balık ekleyebilirsin, ama azar azar.']);
 if(bal&&a>.02)t.push(['kotu','Amonyak var. Suyun %30-50\'sini değiştir, bir gün yem verme.']);
 if(bal&&n2>.25)t.push(['kotu','Nitrit var: bakteriler yetişemiyor. Su değiştir, yemi azalt.']);
 if(!bal&&n2>5)t.push(['uyari','Nitrit çok yükseldi, bakteriler yavaşlar. Suyun yarısını değiştir.']);
 if(bal&&(kapA<yuk*1.1||kapN<yuk*1.1))t.push(['uyari','Filtre bakterileri balık yüküne zor yetişiyor. Yeni balık ekleme.']);
 if(n3>40)t.push(['uyari','Nitrat yüksek: haftalık su değişimi zamanı.']);
 if(s.KH<2)t.push(['kotu',`KH ${s.KH.toFixed(1)}'e düştü: pH çökebilir. Su değiştir.`]);
 if(s.O2<5)t.push(['kotu','Oksijen düşük: hava motorunu aç, filtreyi kontrol et.']);
 if(s.Cl>.02)t.push(['kotu','Suda klor var! Bir dahakine klor giderici kullan.']);
}
 if(s.isitici.acik==false&&s.T<23)t.push(['uyari','Isıtıcı kapalı, su soğuyor.']);
 if(s.T>28)t.push(['uyari','Su çok sıcak: neon ve karidesler zorlanır.']);
 if(s.bitki>450)t.push(['bilgi','Bitkiler tankı kapladı: biraz buda.']);
 if(s.yosun>25)t.push(['uyari','Yosun çoğalıyor: ışık süresini 6-7 saate indir, camı sil.']);
 if(s.yem.dip.g>.3)t.push(['uyari','Dipte yenmemiş yem birikti: fazla yem veriyorsun.']);
 if(c.salyangoz>40)t.push(['uyari','Salyangozlar patladı: fazla yemin işareti. Yemi azalt, salyangoz topla.']);
 if(has&&s.b.some(b=>b.ich>3))t.push(['kotu','Beyaz benek var: ısıtıcıyı 30°C yap ve ilaç ver.']);
 if(kim&&s.tikan>.7)t.push(['uyari','Filtre tıkanıyor: akvaryum suyuyla temizle.']);
 const acB=s.b.filter(b=>!yavruMu(b)&&b.R<.25*Rmax(b)).length;if(acB>bal*.3&&bal>3)t.push(['uyari','Balıkların çoğu aç. Yem miktarını biraz artır.']);
 if(kim&&gunNo(s)-s.sonSu>14&&bal)t.push(['bilgi',`${gunNo(s)-s.sonSu} gündür su değiştirmedin. Haftada %25 iyi gelir.`]);
 if(!t.length)t.push(['iyi','Her şey yolunda. Su temiz, balıklar tok.']);
 return t}
function suPuan(s){if(s.ayar?.kimya===false)return 100;const a=nh3(s),n2=ppm.NO2(s),n3=ppm.NO3(s),p=pH(s);
 const f=(v,iy,kt)=>v<=iy?100:v>=kt?0:100*(kt-v)/(kt-iy);
 return Math.round(Math.min(f(a,.02,.15),f(n2,.25,2),f(n3,25,120),f(Math.max(6-s.O2,0),0,3),f(Math.max(0,6.5-p,p-8),0,1.2),f(Math.max(0,3-s.KH),0,2.5)*.5+50,f(s.Cl,0,.1)))}
function cikar(s,t){const a=s.b.filter(b=>b.t==t);if(!a.length)return;a.sort((p,q)=>q.m-p.m);const b=a[Math.min(a.length-1,Math.floor(Math.random()*Math.min(3,a.length)))];s.b=s.b.filter(q=>q!==b);yaz(s,'iyi',`${TUR[t].ad} ${b.ad} akvaryumcuya verildi`)}
const Akvaryum={BOY,yerB,doluluk,yeniBalik,ISIM,cikar,suPuan,V,ADIM,TUR,YEM,yeniAkvaryum,adim,say,ppm,pH,nh3,o2doy,isikAcik,saat,gunNo,Rmax,yavruMu,erginMi,yemAt,suDegistir,filtreTemizle,camSil,bitkiBuda,bitkiEkle,salTopla,ilacVer,amonyakEkle,bakteriEkle,canliEkle,tavsiye,yukGunluk,yaz};
if(typeof module!='undefined')module.exports=Akvaryum;
