// BIRIKIM TARAMASI (21 Ara 2026): "%200 yurumeden onceki yerden maliyet almak" (AKE tipi oyun).
// Midas'taki tum coinler (av-cekirdek MIDAS listesi), veri Gate.io (Binance'te olmayanlar da dahil). Sartlar (her biri 1 puan):
//   ucuz    : fiyat 30 gunluk tepenin en az %50 altinda
//   dipte   : fiyat 30 gunluk dibin en fazla +%15 ustunde
//   sikisma : son 48 saatin araligi (tepe/dip) <= %15 (yatay bant)
//   kipirti : son 24s hacim, onceki 7 gunun gunluk ortalamasinin >= 1,2 kati YA DA son 6 saat, onceki 42 saatin 6s ortalamasinin >= 1,5 kati
//   duvar   : defterde -%5'e kadar alis >= +%5'e kadar satis (dip savunuluyor)
// Canli olmayan (24s < 300k$) coinler elenir. Cikti: "BIRIKIM <puan>/5 <COIN> ..." satirlari, en iyi 15.
const AV = require("../bot/av-cekirdek.js"), G = "https://api.gateio.ws/api/v4/spot";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); if(r.status === 429) await new Promise(r => setTimeout(r, 1500)); }catch(e){} await new Promise(r => setTimeout(r, 400)); } return null; };
const BUYUK = /^(BTC|ETH|USDT|BNB|USDC|XRP|SOL|TRX|DOGE|ADA|PYUSD|PAXG|WSTETH|EURC|LTC|BCH|XLM|LINK|AVAX|SHIB|DOT|HBAR|SUI|TON|UNI)$/;
const p = x => (x >= 0 ? "+" : "") + (x*100).toFixed(0) + "%";
(async () => {
  const kur = +(await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price || 0;
  const tl = v => { const x = v*kur; return x >= 100 ? x.toFixed(1) : x >= 1 ? x.toFixed(3) : x.toPrecision(4); };
  const TK = (await J(`${G}/tickers`)) || [], TM = {}; for(const t of TK) TM[t.currency_pair] = t;
  const sec = (process.env.C || "").toUpperCase().split(/[ ,]+/).filter(Boolean);
  const L = [...AV.MIDAS].filter(b => !BUYUK.test(b) && TM[b + "_USDT"] && (sec.length ? sec.includes(b) : +TM[b + "_USDT"].quote_volume >= 3e5));
  const R = [];
  for(let i = 0; i < L.length; i += 6){
    await Promise.all(L.slice(i, i + 6).map(async b => {
      const pr = b + "_USDT", t = TM[pr], f = +t.last;
      const [D, H, O] = await Promise.all([J(`${G}/candlesticks?currency_pair=${pr}&interval=1d&limit=31`), J(`${G}/candlesticks?currency_pair=${pr}&interval=1h&limit=49`), J(`${G}/order_book?currency_pair=${pr}&limit=100`)]);
      if(!Array.isArray(D) || D.length < 10 || !Array.isArray(H) || H.length < 30) return;
      // Gate mum: [t, quoteVol, close, high, low, open, baseVol, closed]
      const hi30 = Math.max(f, ...D.map(k => +k[3])), lo30 = Math.min(f, ...D.map(k => +k[4]));
      const h48 = H.slice(-48), bHi = Math.max(...h48.map(k => +k[3])), bLo = Math.min(...h48.map(k => +k[4]));
      const dq = D.map(k => +k[1]), v24 = +t.quote_volume, ort7 = dq.slice(-8, -1).reduce((a, v) => a + v, 0)/7;
      const hq = H.map(k => +k[1]), son6 = hq.slice(-6).reduce((a, v) => a + v, 0), once = hq.slice(-48, -6), ort6 = once.length ? once.reduce((a, v) => a + v, 0)/once.length*6 : 0;
      const bid = (O?.bids || []).filter(([x]) => +x >= f*0.95).reduce((a, [x, y]) => a + x*y, 0), ask = (O?.asks || []).filter(([x]) => +x <= f*1.05).reduce((a, [x, y]) => a + x*y, 0);
      const tepe = f/hi30 - 1, dip = f/lo30 - 1, bant = bHi/bLo - 1, k24 = ort7 ? v24/ort7 : 0, k6 = ort6 ? son6/ort6 : 0, df = ask ? bid/ask : 0;
      const s = { ucuz:tepe <= -0.5, dipte:dip <= 0.15, sikisma:bant <= 0.15, kipirti:k24 >= 1.2 || k6 >= 1.5, duvar:df >= 1 };
      const puan = Object.values(s).filter(Boolean).length;
      R.push({ b, f, tepe, dip, bant, bLo, bHi, k24, k6, df, v24, s, puan });
    }));
    await new Promise(r => setTimeout(r, 250));
  }
  console.log(`BIRIKIM TARAMA · ${new Date(Date.now() + 3*36e5).toISOString().slice(11, 16)} TR · ${L.length} Midas coini (Gate, 24s >= 300k$) · USDTTRY ${kur.toFixed(2)}`);
  console.log("sart: ucuz(30g tepeden <= -%50) · dipte(30g dibinden <= +%15) · sikisma(48s bant <= %15) · kipirti(24s >= 1,2x ya da 6s >= 1,5x) · duvar(alis-5% >= satis+5%)");
  R.sort((a, b) => b.puan - a.puan || a.dip - b.dip).slice(0, sec.length ? 99 : 15).forEach(x => console.log(`BIRIKIM ${x.puan}/5 ${x.b.padEnd(8)} ${tl(x.f)} TL · 30g tepeden ${p(x.tepe)} dibinden ${p(x.dip)} · 48s bant ${tl(x.bLo)}-${tl(x.bHi)} (%${(x.bant*100).toFixed(0)}) · hacim 24s ${x.k24.toFixed(1)}x 6s ${x.k6.toFixed(1)}x · defter ${x.df.toFixed(1)} · 24s ${(x.v24/1e6).toFixed(1)}M$ · ${Object.entries(x.s).filter(([, v]) => v).map(([k]) => k).join(",")}`));
})();
