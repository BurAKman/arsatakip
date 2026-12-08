// DETAY (8 Ara 2026): tek coin icin anlik detay: 15dk mumlar (son 24), 5dk (son 12), alici payi buyukluge gore, TL+USDT defter duvarlari.
const C=(process.env.C||"EDEN").toUpperCase(), B="https://data-api.binance.vision/api/v3";
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return r.json()}catch(e){}await new Promise(r=>setTimeout(r,400))}return null};
(async()=>{const kur=+(await J(`${B}/ticker/price?symbol=USDTTRY`))?.price;
const [m15,m5,A,D,DT]=await Promise.all([J(`${B}/klines?symbol=${C}USDT&interval=15m&limit=28`),J(`${B}/klines?symbol=${C}USDT&interval=5m&limit=12`),J(`${B}/aggTrades?symbol=${C}USDT&limit=1000`),J(`${B}/depth?symbol=${C}USDT&limit=1000`),J(`${B}/depth?symbol=${C}TRY&limit=500`)]);
const t=x=>new Date(+x+3*36e5).toISOString().slice(11,16), f=v=>(v*kur).toFixed(3), M=v=>(v*kur/1e6).toFixed(2)+"M";
console.log(`DETAY ${C} · kur ${kur}`);
console.log("15dk mumlar (A/Y/D/K TL, hacim TL, alici%):"); (m15||[]).forEach(k=>console.log(`  ${t(k[0])} A ${f(k[1])} Y ${f(k[2])} D ${f(k[3])} K ${f(k[4])} ${(k[4]>=k[1]?"+":"-")} hacim ${M(+k[7])} alici %${Math.round(+k[10]/+k[7]*100)}`));
console.log("5dk mumlar:"); (m5||[]).forEach(k=>console.log(`  ${t(k[0])} K ${f(k[4])} hacim ${M(+k[7])} alici %${Math.round(+k[10]/+k[7]*100)}`));
if(A){const X=A.map(a=>({v:a.p*a.q*kur,al:!a.m,T:a.T}));const ilk=t(X[0].T),son=t(X[X.length-1].T);
 for(const [ad,a,z] of [["0-5k",0,5e3],["5-25k",5e3,25e3],["25k+",25e3,1e12]]){const Y=X.filter(x=>x.v>=a&&x.v<z);const al=Y.filter(x=>x.al).reduce((s,x)=>s+x.v,0),sa=Y.filter(x=>!x.al).reduce((s,x)=>s+x.v,0);console.log(`ISLEM ${ilk}-${son} ${ad}: al ${(al/1e3).toFixed(0)}k sat ${(sa/1e3).toFixed(0)}k (${al+sa?Math.round(al/(al+sa)*100):0}%)`)}}
const fy=+(m5?.at(-1)?.[4]||0);
const kova=(L,yon)=>{const m={};L.forEach(([p,q])=>{const r=(p/fy-1)*100;if(Math.abs(r)>15)return;const k=Math.floor(r);m[k]=(m[k]||0)+p*q*kur});return Object.keys(m).map(Number).sort((a,b)=>yon*(a-b)).map(k=>`${k>=0?"+":""}${k}%:${(m[k]/1e3).toFixed(0)}k`).join(" ")};
if(D){console.log("USDT DEFTER SATIS (yuzde kova): "+kova(D.asks.map(([p,q])=>[+p,+q]),1));console.log("USDT DEFTER ALIS: "+kova(D.bids.map(([p,q])=>[+p,+q]),-1));}
if(DT&&DT.asks){const k2=(L,yon)=>{const m={};L.forEach(([p,q])=>{const r=(p/(fy*kur)-1)*100;if(Math.abs(r)>15)return;const k=Math.floor(r);m[k]=(m[k]||0)+p*q});return Object.keys(m).map(Number).sort((a,b)=>yon*(a-b)).map(k=>`${k>=0?"+":""}${k}%:${(m[k]/1e3).toFixed(0)}k`).join(" ")};console.log("TL DEFTER SATIS: "+k2(DT.asks.map(([p,q])=>[+p,+q]),1));console.log("TL DEFTER ALIS: "+k2(DT.bids.map(([p,q])=>[+p,+q]),-1));}
})().catch(e=>console.log("HATA",e.stack));
