// SATIS MERDIVENI (8 Ara 2026): elimizdeki coinlerde yukaridaki satis duvarlari (TL), kirilabilirlik ve akis.
// HYPE/RENDER: Binance USDT defteri (kuresel likidite) + TRY defteri. EVAA/RITUAL: Gate USDT defteri.
// Her duvar icin: fiyat, TL buyuklugu, son 1 saatlik ortalama islem hacmine orani ("kac dakikalik hacim").
// Kirilabilirlik: duvar <= 15 dk hacim → kolay, 15-60 dk → orta, > 60 dk → sert.
const B = "https://data-api.binance.vision/api/v3", G = "https://api.gateio.ws/api/v4/spot";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
const POZ = { EVAA:{ adet:128, mal:24.07, src:"gate", ust:1.6 }, HYPE:{ adet:.491, mal:2968, src:"bn", ust:.45 }, RENDER:{ adet:28.19, mal:55.3, src:"bn", ust:.5 }, MORPHO:{ adet:11.85, mal:64.95, src:"bn", ust:.6 }, LPT:{ adet:21.31, mal:47.9, src:"bn", ust:1.0 } };
const M = v => v >= 1e6 ? (v/1e6).toFixed(2) + "M" : Math.round(v/1e3) + "k", F = v => v < 10 ? v.toFixed(3) : v < 100 ? v.toFixed(2) : v.toFixed(0);
(async () => {
  const kur = +(await J(`${B}/ticker/price?symbol=USDTTRY`))?.price;
  const sec = (process.env.C || "EVAA HYPE RENDER MORPHO LPT").toUpperCase().split(/\s+/);
  for(const c of sec){ const P = POZ[c]; if(!P) continue;
    let asks = [], f = 0, saatTL = 0, al15 = null, al60 = null;
    if(P.src === "bn"){
      const [D, K, A, DT] = await Promise.all([J(`${B}/depth?symbol=${c}USDT&limit=5000`), J(`${B}/klines?symbol=${c}USDT&interval=1h&limit=24`), J(`${B}/aggTrades?symbol=${c}USDT&limit=1000`), J(`${B}/depth?symbol=${c}TRY&limit=1000`)]);
      if(!D || !K){ console.log(`${c}: veri yok`); continue; }
      f = +K[K.length - 1][4]*kur; saatTL = K.reduce((a, k) => a + +k[7], 0)/K.length*kur;
      asks = D.asks.map(([p, q]) => [+p*kur, +p*+q*kur]); if(DT) asks = asks.concat(DT.asks.map(([p, q]) => [+p, +p*+q]));
      if(A){ const now = Date.now(), s = m => { const X = A.filter(x => x.T >= now - m*6e4), t = X.reduce((a, x) => a + x.p*x.q, 0); return t ? X.filter(x => !x.m).reduce((a, x) => a + x.p*x.q, 0)/t : null; }; al15 = s(15); al60 = s(60); }
    } else {
      const p = `${c}_USDT`, [D, K, T] = await Promise.all([J(`${G}/order_book?currency_pair=${p}&limit=1000`), J(`${G}/candlesticks?currency_pair=${p}&interval=1h&limit=24`), J(`${G}/trades?currency_pair=${p}&limit=1000`)]);
      if(!D || !K){ console.log(`${c}: veri yok`); continue; }
      f = +K[K.length - 1][2]*kur; saatTL = K.reduce((a, k) => a + +k[1], 0)/K.length*kur;
      asks = D.asks.map(([pp, q]) => [+pp*kur, +pp*+q*kur]);
      if(T){ const now = Date.now()/1e3, s = m => { const X = T.filter(x => +x.create_time >= now - m*60), t = X.reduce((a, x) => a + +x.amount*+x.price, 0); return t ? X.filter(x => x.side === "buy").reduce((a, x) => a + +x.amount*+x.price, 0)/t : null; }; al15 = s(15); al60 = s(60); }
    }
    // %2'lik kovalar, fiyattan ust sinira kadar
    const adim = .02, n = Math.ceil(P.ust/adim), kv = Array(n).fill(0);
    asks.forEach(([p, v]) => { const i = Math.floor((p/f - 1)/adim); if(i >= 0 && i < n) kv[i] += v; });
    const dk = saatTL/60, ort = kv.reduce((a, b) => a + b, 0)/n || 1;
    const kar = fy => (fy - P.mal)*P.adet;
    console.log(`\n${c} · fiyat ${F(f)} TL · maliyet ${F(P.mal)} (${((f/P.mal - 1)*100).toFixed(1)}%) · ${P.adet} adet · saatlik ort islem ${M(saatTL)} TL (dk ${M(dk)}) · alici 15dk ${al15 == null ? "-" : Math.round(al15*100) + "%"} 60dk ${al60 == null ? "-" : Math.round(al60*100) + "%"}`);
    let kum = 0; const satir = [];
    kv.forEach((v, i) => { kum += v; const a = f*(1 + i*adim); if(v >= ort*1.8 || v >= saatTL*.25) satir.push(`   DUVAR ${F(a)}-${F(a*(1 + adim))} (+${Math.round(i*adim*100)}%) ${M(v)} TL = ${(v/dk).toFixed(0)} dk hacim ${v/dk <= 15 ? "KOLAY" : v/dk <= 60 ? "ORTA" : "SERT"} · oraya kadar toplam ${M(kum)} · o fiyatta tum adet kar ${kar(a).toFixed(0)} TL`); });
    console.log(satir.length ? satir.join("\n") : "   belirgin duvar yok (ince defter)");
    const bos = []; let s0 = -1; kv.forEach((v, i) => { if(v < ort*.5){ if(s0 < 0) s0 = i; } else { if(s0 >= 0 && i - s0 >= 3) bos.push(`+${Math.round(s0*adim*100)}..+${Math.round(i*adim*100)}%`); s0 = -1; } });
    if(bos.length) console.log(`   BOS YOL (ince bolgeler, hizli gecilir): ${bos.join(" · ")}`);
    console.log(`   toplam satis +${Math.round(P.ust*100)}%'e kadar ${M(kv.reduce((a, b) => a + b, 0))} TL = ${(kv.reduce((a, b) => a + b, 0)/saatTL).toFixed(1)} saatlik hacim`);
  }
})().catch(e => console.log("HATA", e.stack));
