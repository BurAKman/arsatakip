// ROKET TARAYICI (7 Ara 2026): roket.cjs analizinden cikan iki sinyali canli tarar (Midas TL pariteli coinler, Binance USDT).
//   ENKAZ  : 60g tepeden <= -%60 ve son 3 gunun hacmi (bugunku 24s dahil) 20g ortalamanin >= 2,5 kati  (gecmiste ertesi gun +%50 olasiligi ~%4, 14x)
//   DALGA2 : son 24s +%10..+%30 ve 24s hacim >= 2,5x  (ertesi gun +%50 ~%3,3, 11x; ama ort kapanis negatif -> hizli kar al)
//   DALGA3 : son 24s >= +%30 (ertesi gun +%50 ~%7,9, 27x; ort kapanis -%4,4 -> cok hizli, kademeli sat)
//   IZLE   : 60g tepeden <= -%50 ve 24s hacim >= 1,5x (uyaniyor olabilir)
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const p = x => (x >= 0 ? "+" : "") + (x*100).toFixed(0) + "%", tl = v => v >= 100 ? v.toFixed(1) : v >= 1 ? v.toFixed(3) : v.toPrecision(4);
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = {}; for(const x of T) if(/TRY$/.test(x.symbol)) TRY[x.symbol.slice(0, -3)] = { f:+x.lastPrice, q:+x.quoteVolume };
  const U = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b:x.symbol.slice(0, -4), s:x.symbol, ch:+x.priceChangePercent/100, qv:+x.quoteVolume, f:+x.lastPrice }))
    .filter(x => TRY[x.b] && !AV.HARIC.test(x.b) && AV.midasVar(x.b) && !/^(USDC|FDUSD|TUSD|EUR)$/.test(x.b));
  const R = [];
  for(let i = 0; i < U.length; i += 12) await Promise.all(U.slice(i, i + 12).map(async x => {
    const K = await J(`${B}/klines?symbol=${x.s}&interval=1d&limit=64`); if(!Array.isArray(K) || K.length < 25) return;
    const tam = K.slice(0, -1), q = tam.map(k => +k[7]), h = K.map(k => +k[2]);
    const q20 = q.slice(-20).reduce((a, v) => a + v, 0)/20; if(!(q20 > 2e5)) return;
    const tepe = x.f/Math.max(...h.slice(-60)) - 1, h1 = x.qv/q20, h3 = (q[q.length - 1] + q[q.length - 2] + x.qv)/3/q20;
    const tip = x.ch >= .3 ? "DALGA3" : (x.ch >= .1 && h1 >= 2.5) ? "DALGA2" : (tepe <= -.6 && h3 >= 2.5) ? "ENKAZ" : (tepe <= -.5 && h1 >= 1.5) ? "IZLE" : null;
    if(tip) R.push({ ...x, tip, tepe, h1, h3, q20, ftl:TRY[x.b].f, qTL:TRY[x.b].q });
  }));
  const sira = { DALGA3:0, DALGA2:1, ENKAZ:2, IZLE:3 };
  console.log(`ROKET TARAMA · ${new Date(Date.now() + 3*36e5).toISOString().slice(11, 16)} TR · ${U.length} coin · ${R.filter(x => x.tip !== "IZLE").length} sinyal, ${R.filter(x => x.tip === "IZLE").length} izle`);
  R.sort((a, b) => sira[a.tip] - sira[b.tip] || b.h1 - a.h1).forEach(x => console.log(`ROKET ${x.tip} ${x.b} ${tl(x.ftl)}TL · 24s ${p(x.ch)} · 60g tepeden ${p(x.tepe)} · hacim 24s ${x.h1.toFixed(1)}x 3g ${x.h3.toFixed(1)}x (20g ort ${(x.q20/1e6).toFixed(1)}M$) · TL ${(x.qTL/1e6).toFixed(1)}M`));
})().catch(e => console.log("HATA", e.stack));
