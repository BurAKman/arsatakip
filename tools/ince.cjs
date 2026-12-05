// INCE GIRIS (5 Ara 2026): Binance TL paritesinde hassas giris noktasi. C=WLFI
// 5m mumlardan hacim profili (fiyatin %0,5'lik dilimleri), son 1000 islem buyukluk dagilimi, tam defter kumeleri, 1m son 60 dk dip/tepe.
const C = (process.env.C || "WLFI").toUpperCase(), B = "https://data-api.binance.vision/api/v3", S = C + "TRY";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 700)); } return null; };
const f = x => x >= 100 ? x.toFixed(2) : x >= 1 ? x.toFixed(3) : x.toFixed(4), m = x => (x/1e6).toFixed(2) + "M", k = x => Math.round(x/1e3) + "k";
(async () => {
  const T = await J(`${B}/ticker/24hr?symbol=${S}`); if(!T){ console.log("HATA parite yok " + S); return; }
  const P = +T.lastPrice, W = P*0.005, bin = x => Math.floor(x/W)*W;
  console.log(`=== ${S} ${f(P)} TL · 24s ${(+T.priceChangePercent).toFixed(1)}% · Y ${f(+T.highPrice)} D ${f(+T.lowPrice)} · hacim ${m(+T.quoteVolume)} TL`);
  for(const [iv, ad] of [["5m", "3,5 gun"], ["1m", "son 16 saat"]]){
    const K = (await J(`${B}/klines?symbol=${S}&interval=${iv}&limit=1000`)) || [], H = {}, Al = {};
    for(const x of K){ const h = +x[2], l = +x[3], q = +x[7], tb = +x[10]; for(let b = bin(l); b <= h; b += W){ const n = Math.max(1, Math.round((h - l)/W) + 1); H[b.toFixed(6)] = (H[b.toFixed(6)] || 0) + q/n; Al[b.toFixed(6)] = (Al[b.toFixed(6)] || 0) + tb/n; } }
    const ks = Object.keys(H).map(Number).filter(b => b >= P*0.88 && b <= P*1.12).sort((a, b) => b - a), mx = Math.max(...ks.map(b => H[b.toFixed(6)]));
    console.log(`--- HACIM PROFILI ${iv} (${ad}) · dilim %0,5 · [alici%]`);
    ks.forEach(b => { const h = H[b.toFixed(6)]; console.log(`${f(b)}-${f(b + W)} ${m(h).padStart(7)} a%${Math.round(Al[b.toFixed(6)]/h*100)} ${"#".repeat(Math.round(h/mx*30))}${P >= b && P < b + W ? "  <== FIYAT" : ""}`); });
  }
  const M = (await J(`${B}/klines?symbol=${S}&interval=1m&limit=60`)) || [];
  console.log("SON 60 DK 1m dipler: " + M.map(x => f(+x[3])).filter((v, i, a) => i % 5 === 0).join(" ") + " · en dusuk " + f(Math.min(...M.map(x => +x[3]))) + " en yuksek " + f(Math.max(...M.map(x => +x[2]))));
  const A = (await J(`${B}/aggTrades?symbol=${S}&limit=1000`)) || [], Kv = { "0-5k": [0, 0, 0, 0], "5-25k": [0, 0, 0, 0], "25-100k": [0, 0, 0, 0], "100k+": [0, 0, 0, 0] }, PF = {};
  A.forEach(t => { const q = +t.p*+t.q, al = !t.m, g = q < 5e3 ? "0-5k" : q < 25e3 ? "5-25k" : q < 1e5 ? "25-100k" : "100k+"; Kv[g][al ? 0 : 2]++; Kv[g][al ? 1 : 3] += q; const pb = f(+t.p); PF[pb] = PF[pb] || [0, 0]; PF[pb][al ? 0 : 1] += q; });
  if(A.length) console.log(`SON ${A.length} ISLEM ${new Date(A[0].T + 3*3600e3).toISOString().slice(11, 16)}-${new Date(A.at(-1).T + 3*3600e3).toISOString().slice(11, 16)}: ` + Object.entries(Kv).map(([g, v]) => `${g} AL ${v[0]}/${k(v[1])} SAT ${v[2]}/${k(v[3])}`).join(" · "));
  console.log("FIYAT BASINA (al/sat): " + Object.keys(PF).sort((a, b) => b - a).map(p => `${p}:${k(PF[p][0])}/${k(PF[p][1])}`).join(" "));
  console.log("EN BUYUK 10: " + [...A].sort((a, b) => b.p*b.q - a.p*a.q).slice(0, 10).map(t => `${new Date(t.T + 3*3600e3).toISOString().slice(11, 16)} ${t.m ? "SAT" : "AL"} ${k(+t.p*+t.q)}@${f(+t.p)}`).join(" | "));
  const O = await J(`${B}/depth?symbol=${S}&limit=5000`), Bd = {}, Ad = {}; (O?.bids || []).forEach(([x, y]) => { const b = bin(+x).toFixed(6); Bd[b] = (Bd[b] || 0) + +x*+y; }); (O?.asks || []).forEach(([x, y]) => { const b = bin(+x).toFixed(6); Ad[b] = (Ad[b] || 0) + +x*+y; });
  console.log("DEFTER ALIS %0,5 dilim: " + Object.keys(Bd).map(Number).sort((a, b) => b - a).slice(0, 16).map(b => `${f(b)}:${k(Bd[b.toFixed(6)])}`).join(" "));
  console.log("DEFTER SATIS %0,5 dilim: " + Object.keys(Ad).map(Number).sort((a, b) => a - b).slice(0, 16).map(b => `${f(b)}:${k(Ad[b.toFixed(6)])}`).join(" "));
  console.log("BUYUK TEK EMIRLER alis: " + (O?.bids || []).map(([x, y]) => [+x, +x*+y]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x, q]) => `${f(x)}:${k(q)}`).join(" ") + " · satis: " + (O?.asks || []).map(([x, y]) => [+x, +x*+y]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x, q]) => `${f(x)}:${k(q)}`).join(" "));
})();
