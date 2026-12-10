// BOLGE (10 Ara 2026): coin bazinda "kim aliyor, ne zaman yukseliyor".
// 1) 24s hacmin borsalara/bolgelere dagilimi: KORE (Upbit+Bithumb), ABD (Coinbase), GLOBAL-ASYA (Binance+OKX+Bybit+Gate), TR (Binance TRY).
// 2) Prim: Kore primi (Upbit KRW vs Binance), Coinbase primi (CB USD vs Binance) -> hangi bolge pahali aliyor.
// 3) Seans deseni (son 14 gun, 1s mum): ASYA 03-11 TR, AVRUPA 11-17 TR, ABD 17-24 TR, GECE 00-03 TR -> toplam getiri, hacim payi, yesil kapanis orani.
// C = "HYPE,INJ,TAO" (bos ise sepet + izleme listesi)
const bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); }catch(e){} await bk(600); } return null; }
const LISTE = (process.env.C || "HYPE,INJ,TAO,CKB,RAD,RITUAL,AERO,QNT,NMR,STX,RARE,DOGE,EDEN").split(/[ ,]+/).filter(Boolean).map(s => s.toUpperCase());
const SEANS = h => { const tr = (h + 3) % 24; return tr < 3 ? "GECE" : tr < 11 ? "ASYA" : tr < 17 ? "AVRUPA" : "ABD"; };
const M = v => (v/1e6).toFixed(v >= 1e7 ? 0 : 1) + "M$";
(async () => {
  const BT = await J("https://data-api.binance.vision/api/v3/ticker/24hr") || [];
  const bmap = new Map(BT.map(x => [x.symbol, x]));
  const krw = +((await J("https://api.upbit.com/v1/ticker?markets=KRW-USDT")) || [{}])[0].trade_price || 1400;
  const usdtry = +(bmap.get("USDTTRY")?.lastPrice || 42);
  const UM = new Set(((await J("https://api.upbit.com/v1/market/all")) || []).map(m => m.market));
  const BH = (await J("https://api.bithumb.com/public/ticker/ALL_KRW"))?.data || {};
  console.log(`BOLGE · ${LISTE.length} coin · KRW/USDT ${krw} · USDT/TRY ${usdtry} · seanslar TR saati: ASYA 03-11 · AVRUPA 11-17 · ABD 17-24 · GECE 00-03`);
  for(const c of LISTE){
    const v = { BIN:0, TR:0, UPB:0, BTH:0, CB:0, OKX:0, BYB:0, GATE:0 }; let ref = 0, up = 0, cbp = 0;
    const bu = bmap.get(c + "USDT"); if(bu){ v.BIN += +bu.quoteVolume; ref = +bu.lastPrice; }
    for(const q of ["USDC", "FDUSD"]){ const x = bmap.get(c + q); if(x) v.BIN += +x.quoteVolume; }
    const bt = bmap.get(c + "TRY"); if(bt){ v.TR = +bt.quoteVolume/usdtry; v.BIN += v.TR; }
    if(UM.has("KRW-" + c)){ const t = (await J("https://api.upbit.com/v1/ticker?markets=KRW-" + c) || [])[0]; if(t){ v.UPB = t.acc_trade_price_24h/krw; up = t.trade_price/krw; } }
    if(BH[c] && BH[c].acc_trade_value_24H){ v.BTH = +BH[c].acc_trade_value_24H/krw; if(!up) up = +BH[c].closing_price/krw; }
    const cs = await J(`https://api.exchange.coinbase.com/products/${c}-USD/stats`); if(cs && cs.last){ v.CB = +cs.volume*+cs.last; cbp = +cs.last; }
    const ok = (await J(`https://www.okx.com/api/v5/market/ticker?instId=${c}-USDT`))?.data?.[0]; if(ok){ v.OKX = +ok.volCcy24h; if(!ref) ref = +ok.last; }
    const by = (await J(`https://api.bybit.com/v5/market/tickers?category=spot&symbol=${c}USDT`))?.result?.list?.[0]; if(by){ v.BYB = +by.turnover24h; if(!ref) ref = +by.lastPrice; }
    const gt = (await J(`https://api.gateio.ws/api/v4/spot/tickers?currency_pair=${c}_USDT`) || [])[0]; if(gt){ v.GATE = +gt.quote_volume; if(!ref) ref = +gt.last; }
    const KORE = v.UPB + v.BTH, ABD = v.CB, GA = v.BIN - v.TR + v.OKX + v.BYB + v.GATE, TOP = KORE + ABD + GA + v.TR;
    if(!TOP){ console.log(`BOLGE ${c} veri yok`); continue; }
    const p = x => Math.round(x/TOP*100);
    const bas = [["KORE", KORE], ["ABD", ABD], ["GLOBAL", GA], ["TR", v.TR]].sort((a, b) => b[1] - a[1])[0][0];
    const prim = [up && ref ? `Kore primi ${((up/ref - 1)*100).toFixed(1)}%` : null, cbp && ref ? `CB primi ${((cbp/ref - 1)*100).toFixed(1)}%` : null].filter(Boolean).join(" · ") || "prim yok";
    console.log(`\nBOLGE ${c} · toplam ${M(TOP)} · BASKIN ${bas} · KORE %${p(KORE)} (Upbit ${M(v.UPB)} Bithumb ${M(v.BTH)}) · ABD %${p(ABD)} (Coinbase ${M(v.CB)}) · GLOBAL %${p(GA)} (Binance ${M(v.BIN - v.TR)} OKX ${M(v.OKX)} Bybit ${M(v.BYB)} Gate ${M(v.GATE)}) · TR %${p(v.TR)} · ${prim}`);
    // seans deseni
    let K = [];
    if(bu){ const b = await J(`https://data-api.binance.vision/api/v3/klines?symbol=${c}USDT&interval=1h&limit=336`); K = (b || []).slice(-336).map(x => ({ t:+x[0], o:+x[1], c:+x[4], q:+x[7] })); }
    else if(gt){ const g = await J(`https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=${c}_USDT&interval=1h&limit=336`); K = (g || []).map(x => ({ t:+x[0]*1000, o:+x[5], c:+x[2], q:+x[1] })); }
    if(K.length < 48){ console.log(`SEANS ${c} mum yok`); continue; }
    const S = {}; for(const k of ["ASYA", "AVRUPA", "ABD", "GECE"]) S[k] = { r:0, q:0, y:0, n:0 };
    let QT = 0;
    for(const k of K){ const s = S[SEANS(new Date(k.t).getUTCHours())]; s.r += Math.log(k.c/k.o); s.q += k.q; s.n++; if(k.c > k.o) s.y++; QT += k.q; }
    const sira = Object.entries(S).sort((a, b) => b[1].r - a[1].r);
    console.log(`SEANS ${c} (${Math.round(K.length/24)}g) · ` + ["ASYA", "AVRUPA", "ABD", "GECE"].map(k => `${k} ${(S[k].r*100 >= 0 ? "+" : "")}${(S[k].r*100).toFixed(1)}% hacim %${Math.round(S[k].q/QT*100)} yesil %${Math.round(S[k].y/S[k].n*100)}`).join(" · ") + ` · YUKSELTEN ${sira[0][0]} · DUSUREN ${sira[3][0]}`);
    await bk(200);
  }
  console.log("\nBOLGE BITTI");
})();
