// Gate hacim profili: son ~3,5 gun 5 dk mumlardan fiyat basina islem hacmi (TL) + tam defterde alis kumeleri (1 TL dilim). C=EVAA
const C = process.env.C || "EVAA", G = "https://api.gateio.ws/api/v4/spot", J = async u => { try{ const r = await fetch(u); return r.ok ? r.json() : null; }catch(e){ return null; } };
(async () => { const kur = +(await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price, p = C + "_USDT";
  const K = (await J(`${G}/candlesticks?currency_pair=${p}&interval=5m&limit=1000`)) || [], H = {}, Hs = {};
  for(const k of K){ const q = +k[1]*kur, h = +k[3]*kur, l = +k[4]*kur, c = +k[2]*kur, o = +k[5]*kur, t = +k[0]; if(!q) continue; const lo = Math.floor(l), hi = Math.floor(h), n = hi - lo + 1; for(let b = lo; b <= hi; b++){ H[b] = (H[b] || 0) + q/n; if(Date.now()/1000 - t < 30*3600) Hs[b] = (Hs[b] || 0) + q/n; } }
  console.log(`=== ${C} hacim profili · ${K.length} mum (${new Date((+K[0]?.[0] + 3*3600)*1000).toISOString().slice(5, 16)} -> simdi) · kur ${kur.toFixed(2)}`);
  const ks = Object.keys(H).map(Number).sort((a, b) => a - b), mx = Math.max(...Object.values(H));
  for(const b of ks.filter(b => b <= 60)) console.log(`${String(b).padStart(3)}-${b + 1} TL ${(H[b]/1e6).toFixed(1).padStart(6)}M  son30s ${((Hs[b] || 0)/1e6).toFixed(1).padStart(5)}M ${"#".repeat(Math.round(H[b]/mx*40))}`);
  // gunluk dipler/kapanislar
  const D = (await J(`${G}/candlesticks?currency_pair=${p}&interval=1h&limit=48`)) || []; console.log("son 48 saat saatlik (kapanis/dusuk): " + D.map(k => `${new Date((+k[0] + 3*3600)*1000).toISOString().slice(8, 13).replace("T", " ")}h:${(+k[2]*kur).toFixed(1)}/${(+k[4]*kur).toFixed(1)}`).join(" "));
  const O = await J(`${G}/order_book?currency_pair=${p}&limit=1000`), B = {}, A = {}; (O?.bids || []).forEach(([x, y]) => { const b = Math.floor(+x*kur); B[b] = (B[b] || 0) + +x*+y*kur; }); (O?.asks || []).forEach(([x, y]) => { const b = Math.floor(+x*kur); A[b] = (A[b] || 0) + +x*+y*kur; });
  console.log("DEFTER ALIS (1 TL dilim): " + Object.keys(B).map(Number).sort((a, b) => b - a).slice(0, 20).map(b => `${b}:${Math.round(B[b]/1e3)}k`).join(" "));
  console.log("DEFTER SATIS (1 TL dilim): " + Object.keys(A).map(Number).sort((a, b) => a - b).slice(0, 25).map(b => `${b}:${Math.round(A[b]/1e3)}k`).join(" "));
})();
