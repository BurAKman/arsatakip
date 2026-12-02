const BN = "https://data-api.binance.vision", J = async u => (await fetch(u)).json();
(async () => { const kur = +(await J(`${BN}/api/v3/ticker/price?symbol=USDTTRY`)).price, s = "MARSCOINUSDT", t = x => (x*kur).toPrecision(4);
  const T = await J(`${BN}/api/v3/ticker/24hr?symbol=${s}`); if(!T.lastPrice) return console.log("YOK", JSON.stringify(T)); const f = +T.lastPrice;
  console.log(`### TL ${t(f)} 24s %${(+T.priceChangePercent).toFixed(1)} Y ${t(+T.highPrice)} D ${t(+T.lowPrice)} hacim24 ${(+T.quoteVolume/1e6).toFixed(2)}M$`);
  const H = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1h&limit=26`); console.log("1S " + H.map(k => `${new Date(+k[0] + 3*36e5).toISOString().slice(11, 13)}:${t(+k[4])}(Y${t(+k[2])},${(+k[7]/1e3).toFixed(0)}k)`).join(" "));
  const K4 = await J(`${BN}/api/v3/klines?symbol=${s}&interval=4h&limit=30`), c = K4.map(k => +k[4]); let g = 0, l = 0; for(let i = c.length - 14; i < c.length; i++){ const d = c[i] - c[i - 1]; if(d > 0) g += d; else l -= d; } console.log(`RSI4s ${(100 - 100/(1 + g/(l || 1e-9))).toFixed(0)} 3g %${((c[c.length - 1]/c[c.length - 19] - 1)*100).toFixed(1)}`); })();
