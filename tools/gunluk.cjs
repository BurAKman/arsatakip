// GUNLUK (13 Ara 2026): Gate'te islem goren coin icin gunluk (90) ve 4 saatlik (60) mum ozeti, TL. C=COIN
const C=(process.env.C||"RITUAL").toUpperCase(),G="https://api.gateio.ws/api/v4",B="https://data-api.binance.vision/api/v3";
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return r.json()}catch(e){}await new Promise(r=>setTimeout(r,500))}return null};
(async()=>{const kur=+(await J(`${B}/ticker/price?symbol=USDTTRY`))?.price;const m=async(iv,n)=>((await J(`${G}/spot/candlesticks?currency_pair=${C}_USDT&interval=${iv}&limit=${n}`))||[]).map(x=>({t:+x[0]*1000,v:+x[1],c:+x[2]*kur,h:+x[3]*kur,l:+x[4]*kur,o:+x[5]*kur}));
const D=await m("1d",120),H=await m("4h",60),f=x=>x.toFixed(2);
console.log(`=== ${C} gunluk (${D.length} gun, ilk ${D[0]&&new Date(D[0].t).toISOString().slice(0,10)}) kur ${kur}`);
D.forEach(x=>console.log(`  ${new Date(x.t).toISOString().slice(5,10)} A ${f(x.o)} Y ${f(x.h)} D ${f(x.l)} K ${f(x.c)} hacim ${(x.v/1e3).toFixed(0)}k$`));
console.log(`tum zaman Y ${f(Math.max(...D.map(x=>x.h)))} D ${f(Math.min(...D.map(x=>x.l)))}`);
console.log("4s son 18:");H.slice(-18).forEach(x=>console.log(`  ${new Date(x.t+3*3600e3).toISOString().slice(5,13)} K ${f(x.c)} Y ${f(x.h)} D ${f(x.l)} ${(x.v/1e3).toFixed(0)}k$`));})();
