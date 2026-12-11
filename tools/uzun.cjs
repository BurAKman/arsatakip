// UZUN VADE BAKIS (5 Ara 2026): coinin 1 yillik/tum-zaman konumu, haftalik mumlar, Upbit akisi. Liste: L
const L = process.env.C ? process.env.C.split(/[ ,]+/).filter(Boolean) : ["EGLD", "AAVE", "ALGO", "VANA"];
const BN = "https://data-api.binance.vision", bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return await r.json(); }catch(e){} await bk(700); } return null; }
(async () => { const kur = +(await J(`${BN}/api/v3/ticker/price?symbol=USDTTRY`))?.price;
  for(const b of L){ const s = b + "USDT", D = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1d&limit=1000`), W = await J(`${BN}/api/v3/klines?symbol=${s}&interval=1w&limit=12`); if(!D) { console.log(b, "veri yok"); continue; }
    const f = +D[D.length - 1][4], y = D.slice(-365), lo1 = Math.min(...y.map(k => +k[3])), hi1 = Math.max(...y.map(k => +k[2])), loA = Math.min(...D.map(k => +k[3])), hiA = Math.max(...D.map(k => +k[2]));
    const tl = v => (v*kur).toFixed(v*kur < 10 ? 3 : 1);
    console.log(`\n== ${b} ${tl(f)} TL · 1y dip ${tl(lo1)} (+${((f/lo1 - 1)*100).toFixed(1)}%) · 1y tepe ${tl(hi1)} (${((f/hi1 - 1)*100).toFixed(0)}%) · ${D.length}g dip ${tl(loA)} tepe ${tl(hiA)}`);
    console.log("  haftalik: " + (W || []).map(k => `${new Date(+k[0]).toISOString().slice(5, 10)} ${tl(+k[4])} (${(((+k[4])/(+k[1]) - 1)*100).toFixed(0)}%)`).join(" | "));
    const son30 = D.slice(-30).map(k => +k[7]), ort = son30.slice(0, 29).reduce((a, c) => a + c, 0)/29; console.log(`  gunluk hacim bugun ${(son30[29]/1e6).toFixed(1)}M$ · 30g ort ${(ort/1e6).toFixed(1)}M$ · son 7 gun kapanis: ${D.slice(-7).map(k => tl(+k[4])).join(", ")}`);
    const U = await J(`https://api.upbit.com/v1/trades/ticks?market=KRW-${b}&count=500`); if(Array.isArray(U) && U.length){ const al = U.filter(t => t.ask_bid === "BID").reduce((a, t) => a + t.trade_price*t.trade_volume, 0), top = U.reduce((a, t) => a + t.trade_price*t.trade_volume, 0); console.log(`  Upbit son ${U.length} islem: alici %${Math.round(al/top*100)} · ${(top/1e6).toFixed(0)}M KRW`); }
    await bk(300); } })();
