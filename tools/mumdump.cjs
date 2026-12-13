// MUMDUMP (14 Ara 2026): Binance mumlarini out/<coin>_<iv>.csv olarak yazar (grafik cizimi icin). C="BARD|1h,15m,1d"
const fs=require("fs");fs.mkdirSync("out",{recursive:true});const [c,ivs]=(process.env.C||"BARD|1h,15m,1d").split("|");const B="https://data-api.binance.vision/api/v3";
(async()=>{const kur=+(await (await fetch(B+"/ticker/price?symbol=USDTTRY")).json()).price;
for(const iv of ivs.split(",")){const k=await (await fetch(`${B}/klines?symbol=${c}USDT&interval=${iv}&limit=1000`)).json();
fs.writeFileSync(`out/${c}_${iv}.csv`,"t,o,h,l,c,q,tbq\n"+k.map(x=>[x[0],x[1]*kur,x[2]*kur,x[3]*kur,x[4]*kur,x[7]*kur,x[10]*kur].join(",")).join("\n"));console.log(iv,k.length)}
const d=await (await fetch(`${B}/depth?symbol=${c}USDT&limit=1000`)).json();fs.writeFileSync(`out/${c}_depth.csv`,"side,p,q\n"+d.bids.map(x=>["b",x[0]*kur,x[1]].join(",")).concat(d.asks.map(x=>["a",x[0]*kur,x[1]].join(","))).join("\n"));
const tr=await (await fetch(`${B}/ticker/24hr?symbol=${c}USDT`)).json();console.log("24h",JSON.stringify({p:tr.lastPrice*kur,ch:tr.priceChangePercent,v:tr.quoteVolume}));})();
