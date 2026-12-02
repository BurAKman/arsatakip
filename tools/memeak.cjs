const BN = "https://data-api.binance.vision";
(async () => { const kur = +(await (await fetch(`${BN}/api/v3/ticker/price?symbol=USDTTRY`)).json()).price, K = await (await fetch(`${BN}/api/v3/klines?symbol=MEMEUSDT&interval=5m&limit=36`)).json();
  for(const k of K){ const t = new Date(+k[0] + 3*36e5).toISOString().slice(11, 16), q = +k[7], tb = +k[10]; console.log(`M ${t} A ${(+k[1]*kur).toFixed(5)} Y ${(+k[2]*kur).toFixed(5)} D ${(+k[3]*kur).toFixed(5)} K ${(+k[4]*kur).toFixed(5)} hacim ${(q/1e3).toFixed(0)}k$ alici %${(tb/q*100).toFixed(0)} islem ${k[8]}`); }
  const D = await (await fetch(`${BN}/api/v3/depth?symbol=MEMEUSDT&limit=500`)).json(), f = +K[K.length - 1][4], top = (L, a, b) => L.filter(([p]) => +p >= a && +p <= b).reduce((t, [p, q]) => t + +p*+q, 0);
  for(const y of [.01, .02, .03, .05]) console.log(`DERINLIK %${y*100}: alis ${(top(D.bids, f*(1 - y), f)/1e3).toFixed(0)}k$ satis ${(top(D.asks, f, f*(1 + y))/1e3).toFixed(0)}k$`);
  const big = (L, n) => [...L].sort((a, b) => +b[0]*+b[1] - +a[0]*+a[1]).slice(0, n).map(([p, q]) => `${(+p*kur).toFixed(5)}:${(+p*+q/1e3).toFixed(0)}k$`).join(" ");
  console.log("BUYUK ALIS", big(D.bids.filter(([p]) => +p > f*.85), 5)); console.log("BUYUK SATIS", big(D.asks.filter(([p]) => +p < f*1.15), 5)); })();
