// GECICI: MEME son 60 saat, saatlik, TL
const BN = "https://data-api.binance.vision";
(async () => { const K = await (await fetch(`${BN}/api/v3/klines?symbol=MEMEUSDT&interval=1h&limit=60`)).json(), T = await (await fetch(`${BN}/api/v3/ticker/price?symbol=USDTTRY`)).json(), kur = +T.price;
  const f = x => (x*kur).toFixed(5);
  console.log("kur", kur);
  for(const k of K){ const t = new Date(+k[0] + 3*36e5).toISOString().slice(5, 16).replace("T", " "); console.log(`${t} A ${f(+k[1])} Y ${f(+k[2])} D ${f(+k[3])} K ${f(+k[4])} deg ${((+k[4]/+k[1] - 1)*100).toFixed(1)}% hacim ${(+k[7]/1e6).toFixed(2)}M$`); } })();
