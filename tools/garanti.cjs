// GARANTI OYUN TESTI (kilitli surum: +X gorunce stop maliyet ustune; bantgeri.cjs'den)
// BANT GERI TEST (21 Ara 2026): "dipten al, hedefte sat, stop dibin altinda" kurali 30 gunluk 5dk veride.
// Giris: 5dk kapanis son 75dk dibinin en fazla %1,2 ustunde + 15dk taker alici >= %50 (+ varyant: 60dk >= %55). Giris fiyati = kapanis. Stop = 75dk dibi x (1 - tampon), dolum tetikten %0,5 asagi. Ayni mumda ikisi de olursa STOP sayilir.
// Komisyon %0,30 gidis-donus. Ayni anda tek pozisyon (coin basina). 24 saatte bitmezse kapanistan cik.
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); if(r.status === 400) return null; }catch(e){} await new Promise(r => setTimeout(r, 1000)); } return null; };
const cek5 = async s => { let K = [], son = Date.now(); for(let i = 0; i < 9; i++){ const d = await J(`${B}/klines?symbol=${s}&interval=5m&limit=1000&endTime=${son}`); if(!Array.isArray(d) || !d.length) break; K = d.map(k => ({ t:+k[0], h:+k[2], l:+k[3], c:+k[4], v:+k[7], a:+k[10] })).concat(K); son = d[0][0] - 1; } return K; };
const dene = (K, hd, tam, a60, kx, ks) => { const R = []; for(let i = 24; i < K.length - 1; i++){ const dip = Math.min(...K.slice(i - 14, i + 1).map(k => k.l)), f = K[i].c; if(f > dip*1.012) continue;
  const pay = n => { const S = K.slice(i - n + 1, i + 1), v = S.reduce((q, k) => q + k.v, 0); return v ? S.reduce((q, k) => q + k.a, 0)/v : 0; }; if(pay(3) < 0.5 || (a60 && pay(12) < 0.55)) continue;
  let st = dip*(1 - tam); const H = f*(1 + hd); let r = null, j = i + 1; for(; j < K.length && j <= i + 288; j++){ if(K[j].l <= st){ r = st*0.995/f - 1; break; } if(K[j].h >= H){ r = hd; break; } if(kx && K[j].h >= f*(1 + kx)) st = Math.max(st, f*(1 + ks)/0.995); } if(r === null){ if(j >= K.length) break; r = K[Math.min(j, K.length - 1)].c/f - 1; }
  R.push({ t:K[i].t, r:r - 0.003, w:r - 0.003 > 0 }); i = j; } return R; };
const yaz = (ad, R) => { const n = R.length, w = R.filter(x => x.w).length, ort = n ? R.reduce((a, x) => a + x.r, 0)/n : 0, orta = R.length ? [...R].sort((a, b) => a.t - b.t)[Math.floor(n/2)].t : 0, y = R.filter(x => x.t < orta), z = R.filter(x => x.t >= orta), o = X => X.length ? X.reduce((a, x) => a + x.r, 0)/X.length*100 : 0;
  console.log(`GARANTI ${ad} · ${n} islem · artida kapandi %${n ? Math.round(w/n*100) : 0} · islem basi net %${(ort*100).toFixed(2)} (15.000 TL'de ${Math.round(ort*15000)} TL) · ilk yari %${o(y).toFixed(2)} ikinci yari %${o(z).toFixed(2)}`); };
(async () => {
  const T = (await J(`${B}/ticker/24hr`)) || [], TRY = new Set(T.filter(x => /TRY$/.test(x.symbol)).map(x => x.symbol.slice(0, -3)));
  const U = T.filter(x => /USDT$/.test(x.symbol)).map(x => ({ b:x.symbol.slice(0, -4), q:+x.quoteVolume })).filter(x => TRY.has(x.b) && !AV.HARIC.test(x.b) && AV.midasVar(x.b) && x.q >= 2e6).map(x => x.b); if(!U.includes("INIT")) U.push("INIT");
  const D = {}; for(let i = 0; i < U.length; i += 6) await Promise.all(U.slice(i, i + 6).map(async b => { const K = await cek5(b + "USDT"); if(K.length > 2000) D[b] = K; }));
  const oy = b => { const K = D[b], X = []; for(let i = 0; i + 12 <= K.length; i += 12) X.push(Math.max(...K.slice(i, i + 12).map(k => k.h))/Math.min(...K.slice(i, i + 12).map(k => k.l)) - 1); X.sort((a, c) => a - c); return X[Math.floor(X.length/2)]; };
  const OY = Object.keys(D).filter(b => oy(b) >= 0.018);
  console.log(`GARANTI ${Object.keys(D).length} coin, oynak (saatlik medyan >= %1,8): ${OY.join(" ")}`);
  for(const [hd, tam, kx, ks] of [[0.052, 0.015, 0, 0], [0.052, 0.015, 0.03, 0.006], [0.043, 0.015, 0.03, 0.006], [0.043, 0.015, 0.02, 0.006], [0.03, 0.015, 0.015, 0.005], [0.043, 0.025, 0.03, 0.006], [0.052, 0.025, 0.03, 0.006]]){ const ad = `hedef %${(hd*100).toFixed(1)} tampon %${(tam*100).toFixed(1)}` + (kx ? ` kilit +%${kx*100} -> +%${ks*100}` : " kilitsiz");
    if(D.INIT) yaz("INIT  | " + ad, dene(D.INIT, hd, tam, 0, kx, ks)); yaz("OYNAK | " + ad, OY.flatMap(b => dene(D[b], hd, tam, 0, kx, ks))); }
})();
