// ASYA SEANS (13 Ara 2026): Midas'taki Binance coinleri icin Asya penceresi (TR 03:00-11:00) gecmisi, son 60 gun.
// Her gun 03:00 acilistan giris: once +%3 mu yoksa -%3 mu (ayni mumda stop once), pencere sonu kapanis, MFE. Ilk 30 / son 30 gun ayri (tutarlilik).
const B="https://data-api.binance.vision/api/v3",fs=require("fs");const src=fs.readFileSync(__dirname+"/../piyasa.js","utf8"),MIDAS=src.match(/const MIDAS = \("([^"]+)"\)/)[1].split(",");
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return r.json();if(r.status===400)return null}catch(e){}await new Promise(r=>setTimeout(r,400))}return null};
const TP=+(process.env.TP||.03),SL=+(process.env.SL||.03),G=40;
(async()=>{const tk=await J(B+"/ticker/24hr"),ok=new Map((tk||[]).filter(x=>x.symbol.endsWith("USDT")&&+x.quoteVolume>=2e6).map(x=>[x.symbol.slice(0,-4),+x.quoteVolume]));
 const L=MIDAS.filter(b=>ok.has(b)&&!/^(USDT|USDC|FDUSD|PAXG)$/.test(b)),R=[];let ix=0;
 await Promise.all(Array.from({length:6},async()=>{while(ix<L.length){const b=L[ix++];const k=await J(`${B}/klines?symbol=${b}USDT&interval=1h&limit=${G*24+30}`);if(!k||k.length<G*24)continue;
  const m=k.map(x=>({t:+x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4]}));const D=[];
  for(let i=0;i<m.length;i++){if(new Date(m[i].t).getUTCHours()!==0)continue;const w=m.slice(i,i+8);if(w.length<8)continue;const e=w[0].o;let s=null;
   for(const x of w){if(x.l<=e*(1-SL)){s=-SL;break}if(x.h>=e*(1+TP)){s=TP;break}}if(s==null)s=w[7].c/e-1;D.push({t:w[0].t,r:s-.0075,mfe:Math.max(...w.map(x=>x.h))/e-1,c:w[7].c/e-1})}
  const h=Math.floor(D.length/2),A=D.slice(0,h),Z=D.slice(h),o=a=>a.reduce((s,x)=>s+x.r,0)/a.length,tp=a=>a.filter(x=>x.r>=TP-.0076).length/a.length;
  R.push({b,n:D.length,net:o(D),n1:o(A),n2:o(Z),tp:tp(D),tp1:tp(A),tp2:tp(Z),mfe:D.reduce((s,x)=>s+x.mfe,0)/D.length,son7:o(D.slice(-7)),v:ok.get(b)})}}));
 const p=x=>(x*100).toFixed(2)+"%";R.sort((a,b)=>b.net-a.net);
 console.log(`ASYA SEANS · ${R.length} coin · ${G} gun · giris TR 03:00 acilis · +${TP*100}% kar / -${SL*100}% stop / 11:00 kapanis · net = %0,75 masraf sonrasi`);
 const tut=R.filter(x=>x.n1>0&&x.n2>0);console.log(`iki yarida da net pozitif: ${tut.length}/${R.length}`);
 console.log("--- iki yarida da pozitif olanlar (net sirali) ---");tut.forEach(x=>console.log(`${x.b.padEnd(8)} net ${p(x.net)} (ilk ${p(x.n1)} son ${p(x.n2)}) · +3% hedef orani ${p(x.tp)} (${p(x.tp1)}/${p(x.tp2)}) · ort MFE ${p(x.mfe)} · son 7 gun ${p(x.son7)} · 24s hacim ${(x.v/1e6).toFixed(1)}M$`));
 console.log("--- tum liste ilk 15 / son 5 ---");R.slice(0,15).forEach(x=>console.log(`${x.b.padEnd(8)} net ${p(x.net)} ilk ${p(x.n1)} son ${p(x.n2)} tp ${p(x.tp)} son7 ${p(x.son7)}`));R.slice(-5).forEach(x=>console.log(`${x.b.padEnd(8)} net ${p(x.net)} ilk ${p(x.n1)} son ${p(x.n2)}`));
 const all=R.reduce((s,x)=>s+x.net,0)/R.length;console.log(`TUM COINLER ORTALAMA net ${p(all)} · iki yarida pozitif oran beklenen (sans) ~%25`);})();
