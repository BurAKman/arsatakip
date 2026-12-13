// COKLU (13 Ara 2026): birden fazla coin icin hizli karsilastirma. C="STRK,ONDO,...". Binance yoksa Gate.
// Her coin: TL fiyat, 24s/7g degisim, 30g aralikta konum, gunluk+saatlik RSI, son 1s/4s alici payi (Binance taker), 24s hacim, defter ±3% alis/satis.
const L=(process.env.C||"STRK,ONDO").toUpperCase().split(","),B="https://data-api.binance.vision/api/v3",G="https://api.gateio.ws/api/v4";
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return r.json();if(r.status===400)return null}catch(e){}await new Promise(r=>setTimeout(r,400))}return null};
const rsi=c=>{if(c.length<16)return NaN;let g=0,l=0;for(let k=1;k<=14;k++){const d=c[k]-c[k-1];if(d>0)g+=d;else l-=d}g/=14;l/=14;for(let k=15;k<c.length;k++){const d=c[k]-c[k-1];g=(g*13+Math.max(d,0))/14;l=(l*13+Math.max(-d,0))/14}return 100-100/(1+g/(l||1e-9))};
const f=(x,d=1)=>isFinite(x)?x.toFixed(d):"—",p=x=>isFinite(x)?(x>=0?"+":"")+(x*100).toFixed(1)+"%":"—";
(async()=>{const kur=+(await J(`${B}/ticker/price?symbol=USDTTRY`))?.price;console.log(`COKLU · kur ${kur}`);
for(const c of L){let src="Binance",d=await J(`${B}/klines?symbol=${c}USDT&interval=1d&limit=40`),h,dep,t24;
 if(d&&d.length){h=await J(`${B}/klines?symbol=${c}USDT&interval=1h&limit=60`);dep=await J(`${B}/depth?symbol=${c}USDT&limit=500`);t24=await J(`${B}/ticker/24hr?symbol=${c}USDT`);
  d=d.map(x=>({o:+x[1],h:+x[2],l:+x[3],c:+x[4],q:+x[7],tb:+x[10]}));h=h.map(x=>({c:+x[4],q:+x[7],tb:+x[10]}));dep={a:dep.asks.map(x=>[+x[0],+x[1]]),b:dep.bids.map(x=>[+x[0],+x[1]])}}
 else{src="Gate";const g=await J(`${G}/spot/candlesticks?currency_pair=${c}_USDT&interval=1d&limit=40`);if(!g||!g.length){console.log(`${c}: veri yok`);continue}
  d=g.map(x=>({q:+x[1],c:+x[2],h:+x[3],l:+x[4],o:+x[5],tb:NaN}));const hh=await J(`${G}/spot/candlesticks?currency_pair=${c}_USDT&interval=1h&limit=60`);h=hh.map(x=>({q:+x[1],c:+x[2],tb:NaN}));
  const ob=await J(`${G}/spot/order_book?currency_pair=${c}_USDT&limit=100`);dep={a:ob.asks.map(x=>[+x[0],+x[1]]),b:ob.bids.map(x=>[+x[0],+x[1]])};
  const tr=await J(`${G}/spot/trades?currency_pair=${c}_USDT&limit=1000`);const now=Date.now();const s=w=>{const q=tr.filter(x=>now-(+x.create_time_ms)<w);const a=q.filter(x=>x.side==="buy").reduce((s,x)=>s+ +x.price*+x.amount,0),t=q.reduce((s,x)=>s+ +x.price*+x.amount,0);return t?a/t:NaN};
  h.at(-1).al1=s(3600e3);h.at(-1).al4=s(4*3600e3)}
 const fy=d.at(-1).c,d30=d.slice(-30),Y=Math.max(...d30.map(x=>x.h)),D=Math.min(...d30.map(x=>x.l)),poz=(fy-D)/(Y-D);
 const al=n=>{const a=h.slice(-n);const t=a.reduce((s,x)=>s+x.q,0),b=a.reduce((s,x)=>s+x.tb,0);return t?b/t:NaN};
 const a1=src==="Binance"?al(1):h.at(-1).al1,a4=src==="Binance"?al(4):h.at(-1).al4;
 const sum=(arr,lo,hi)=>arr.filter(([pr])=>pr/fy-1>=lo&&pr/fy-1<=hi).reduce((s,[pr,q])=>s+pr*q,0);const b3=sum(dep.b,-.03,0),a3=sum(dep.a,0,.03);
 const v24=d.at(-1).q,v20=d.slice(-21,-1).reduce((s,x)=>s+x.q,0)/20;
 console.log(`${c.padEnd(6)} ${src.padEnd(7)} ${f(fy*kur,3)} TL · 24s ${p(fy/d.at(-2).c-1)} · 7g ${p(fy/d.at(-8).c-1)} · 30g D ${f(D*kur,3)} Y ${f(Y*kur,3)} konum %${f(poz*100,0)} · RSIg ${f(rsi(d.map(x=>x.c)),0)} RSIs ${f(rsi(h.map(x=>x.c)),0)} · alici 1s %${f(a1*100,0)} 4s %${f(a4*100,0)} · hacim ${f(v24/1e6,1)}M$ (${f(v24/v20,1)}x) · defter±3 alis ${f(b3*kur/1e3,0)}k satis ${f(a3*kur/1e3,0)}k TL`)}})();
