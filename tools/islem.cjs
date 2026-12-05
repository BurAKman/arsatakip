// Gate son islemler: buyukluk dagilimi, en buyuk islemler, dakikalik akis. C=EVAA
const C = process.env.C || "EVAA", G = "https://api.gateio.ws/api/v4/spot", J = async u => { try{ const r = await fetch(u); return r.ok ? r.json() : null; }catch(e){ return null; } };
(async () => { const kur = +(await J("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY"))?.price, p = C + "_USDT";
  let R = (await J(`${G}/trades?currency_pair=${p}&limit=1000`)) || []; const son = R.length ? R[R.length - 1].id : null;
  if(son){ const R2 = (await J(`${G}/trades?currency_pair=${p}&limit=1000&last_id=${son}`)) || []; R = R.concat(R2); }
  const X = R.map(x => ({ t:+x.create_time_ms, s:x.side, p:+x.price*kur, v:+x.price*+x.amount*kur })).sort((a, b) => a.t - b.t), t0 = X[0]?.t, t1 = X[X.length - 1]?.t;
  console.log(`=== ${C} Gate son ${X.length} islem · ${new Date(t0 + 3*3600e3).toISOString().slice(11, 19)} -> ${new Date(t1 + 3*3600e3).toISOString().slice(11, 19)} TR`);
  const kov = [[0, 5e3], [5e3, 25e3], [25e3, 100e3], [100e3, 1e9]]; for(const [a, b] of kov){ const al = X.filter(x => x.s === "buy" && x.v >= a && x.v < b), sa = X.filter(x => x.s === "sell" && x.v >= a && x.v < b), f = L => (L.reduce((q, x) => q + x.v, 0)/1e3).toFixed(0); console.log(`${(a/1e3) + "-" + (b >= 1e9 ? "ust" : b/1e3)}k TL: ALIM ${al.length} adet ${f(al)}k · SATIM ${sa.length} adet ${f(sa)}k`); }
  console.log("EN BUYUK 15: " + [...X].sort((a, b) => b.v - a.v).slice(0, 15).map(x => `${new Date(x.t + 3*3600e3).toISOString().slice(11, 16)} ${x.s === "buy" ? "AL" : "SAT"} ${Math.round(x.v/1e3)}k@${x.p.toFixed(2)}`).join(" | "));
  const D = {}; X.forEach(x => { const k = new Date(x.t + 3*3600e3).toISOString().slice(11, 16); D[k] = D[k] || { a:0, s:0, lo:1e9, hi:0 }; D[k][x.s === "buy" ? "a" : "s"] += x.v; D[k].lo = Math.min(D[k].lo, x.p); D[k].hi = Math.max(D[k].hi, x.p); });
  console.log("DAKIKALIK: " + Object.entries(D).slice(-25).map(([k, d]) => `${k} al${Math.round(d.a/1e3)}k/sat${Math.round(d.s/1e3)}k ${d.lo.toFixed(1)}-${d.hi.toFixed(1)}`).join(" | "));
  const O = await J(`${G}/order_book?currency_pair=${p}&limit=1000`), B = {}, A = {}; (O?.bids || []).forEach(([x, y]) => { const b = Math.floor(+x*kur); B[b] = (B[b] || 0) + +x*+y*kur; }); (O?.asks || []).forEach(([x, y]) => { const b = Math.floor(+x*kur); A[b] = (A[b] || 0) + +x*+y*kur; });
  console.log("DEFTER ALIS: " + Object.keys(B).map(Number).sort((a, b) => b - a).slice(0, 12).map(b => `${b}:${Math.round(B[b]/1e3)}k`).join(" ")); console.log("DEFTER SATIS: " + Object.keys(A).map(Number).sort((a, b) => a - b).slice(0, 15).map(b => `${b}:${Math.round(A[b]/1e3)}k`).join(" "));
})();
