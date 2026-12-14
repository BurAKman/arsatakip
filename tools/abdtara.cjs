// ABD TARA (14 Ara 2026): Midas'taki Binance coinleri icin ABD penceresi (TR 16:30 -> 23:00) gecmisi, son ~40 gun.
// Her gun 16:30 acilisa gore pencere ici tepe/dip/kapanis; medyan tepe, +5/+10 gorme orani, pozitif kapanis, son 7 gun ortalama tepe. Tepe medyanina gore sirali.
const B="https://data-api.binance.vision/api/v3",fs=require("fs");const src=fs.readFileSync(__dirname+"/../piyasa.js","utf8"),MIDAS=src.match(/const MIDAS = \("([^"]+)"\)/)[1].split(",");
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return r.json();if(r.status===400)return null}catch(e){}await new Promise(r=>setTimeout(r,400))}return null};
const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))]};
(async()=>{const tk=await J(B+"/ticker/24hr"),ok=new Map((tk||[]).filter(x=>x.symbol.endsWith("USDT")&&+x.quoteVolume>=1e6).map(x=>[x.symbol.slice(0,-4),+x.quoteVolume]));
 const L=MIDAS.filter(b=>ok.has(b)&&!/^(USDT|USDC|FDUSD|PAXG)$/.test(b)),R=[];let ix=0;
 await Promise.all(Array.from({length:6},async()=>{while(ix<L.length){const b=L[ix++];const k=await J(`${B}/klines?symbol=${b}USDT&interval=30m&limit=1000`);if(!k||k.length<300)continue;
  const m=k.map(x=>({t:+x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4]}));const D=[];
  for(let i=0;i<m.length;i++){const d=new Date(m[i].t);if(!(d.getUTCHours()===13&&d.getUTCMinutes()===30))continue;const w=m.slice(i,i+13);if(w.length<13)continue;const o=w[0].o;
   D.push({u:Math.max(...w.map(x=>x.h))/o-1,c:w.at(-1).c/o-1})}
  if(D.length<10)continue;const U=D.map(x=>x.u);
  R.push({b,n:D.length,med:q(U,.5),p5:U.filter(x=>x>=.05).length/U.length,p10:U.filter(x=>x>=.10).length/U.length,pos:D.filter(x=>x.c>0).length/D.length,c:q(D.map(x=>x.c),.5),s7:D.slice(-7).reduce((s,x)=>s+x.u,0)/Math.min(7,D.length),v:ok.get(b)})}}));
 const p=x=>(x*100).toFixed(1)+"%";R.sort((a,b)=>b.med-a.med);
 console.log(`ABD TARA · ${R.length} coin · ~${R[0]?R[0].n:0} gun · pencere TR 16:30-23:00 · tepe medyanina gore`);
 R.slice(0,25).forEach(x=>console.log(`${x.b.padEnd(8)} tepe medyan ${p(x.med)} · +5% ${p(x.p5)} · +10% ${p(x.p10)} · pozitif kapanis ${p(x.pos)} · kapanis medyan ${p(x.c)} · son7 ort tepe ${p(x.s7)} · 24s ${(x.v/1e6).toFixed(1)}M$`));
 console.log("--- son 7 gunde ABD seansinda en cok kosanlar ---");[...R].sort((a,b)=>b.s7-a.s7).slice(0,12).forEach(x=>console.log(`${x.b.padEnd(8)} son7 ort tepe ${p(x.s7)} · tepe medyan ${p(x.med)} · pozitif kapanis ${p(x.pos)} · 24s ${(x.v/1e6).toFixed(1)}M$`));})();
