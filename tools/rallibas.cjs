// RALLI BASI GERI TESTI (21 Ara 2026): hacim patlamasiyla yukselisin ILK dakikalarinda girmek kazandiriyor mu? Midas+Binance coinleri, 30 gun, 5dk mum.
// Sinyal: son 15dk hacmi >= HX x onceki 24s'in 15dk ortalamasi, son 15dk +%P..+%8, 15dk taker alici >= %55, 15dk hacim >= 50k$, son 6 saatte zaten sinyal yok. Giris: SONRAKI mumun kapanisi (gecikme payi ~5dk).
// Cikis: stop -%S (dolum %0,5 kotu), hedef +%H ya da tepeden -%Z takip; en fazla 6 saat. Ayni mumda ikisi: STOP. Komisyon %0,30.
const AV = require("../bot/av-cekirdek.js"), B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 4; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); if(r.status === 400) return null; await new Promise(x => setTimeout(x, r.status === 429 ? 15000 : 1000)); }catch(e){ await new Promise(x => setTimeout(x, 1000)); } } return null; };
(async () => {
  const L = [...AV.MIDAS].filter(b => !AV.HARIC.test(b)), SIN = [[3, 0.02], [5, 0.02], [8, 0.03]], CIK = [[0.03, 0.06, 0], [0.04, 0.10, 0], [0.04, 0, 0.04], [0.05, 0.05, 0]], R = {}; let n = 0; const bas = Date.now() - 30*864e5, orta = Date.now() - 15*864e5;
  const cek5 = async s => { let K = [], son = Date.now(); for(let i = 0; i < 9; i++){ const d = await J(`${B}/klines?symbol=${s}&interval=5m&limit=1000&endTime=${son}`); if(!Array.isArray(d) || !d.length) break; K = d.map(k => ({ t:+k[0], h:+k[2], l:+k[3], c:+k[4], v:+k[7], a:+k[10] })).concat(K); son = d[0][0] - 1; } return K; };
  for(let i = 0; i < L.length; i += 10) await Promise.all(L.slice(i, i + 10).map(async b => { const K = await cek5(b + "USDT"); if(K.length < 1500 || Date.now() - K[K.length - 1].t > 36e5) return; n++;
    const V = [0]; for(const k of K) V.push(V[V.length - 1] + k.v);
    for(const [hx, p] of SIN){ let son = -99; for(let q = 292; q < K.length - 74; q++){ if(q - son < 72) continue; const v3 = V[q + 1] - V[q - 2], o = (V[q - 2] - V[q - 290])/96, y = K[q].c/K[q - 3].c - 1; if(v3 < 5e4 || !o || v3 < hx*o || y < p || y > 0.08) continue; if((K[q].a + K[q - 1].a + K[q - 2].a)/v3 < 0.55) continue; son = q;
      const g = q + 1, f = K[g].c, h = (new Date(K[q].t).getUTCHours() + 3)%24;
      for(const [s, H, z] of CIK){ let st = f*(1 - s), m = f, r = null; for(let j = g + 1; j <= g + 72; j++){ if(K[j].l <= st){ r = st*0.995/f - 1; break; } if(H && K[j].h >= f*(1 + H)){ r = H; break; } m = Math.max(m, K[j].h); if(z) st = Math.max(st, m*(1 - z)); } if(r === null) r = K[g + 72].c/f - 1; (R[`${hx}|${p}|${s}|${H}|${z}`] ||= []).push({ t:K[q].t, h, r:r - 0.003 }); } } } }));
  console.log(`RBAS ${n} coin`); const o = X => X.length ? X.reduce((a, x) => a + x.r, 0)/X.length*100 : 0;
  for(const [k, X] of Object.entries(R)){ const [hx, p, s, H, z] = k.split("|"), G = X.filter(x => x.h >= 3 && x.h < 9), A = X.filter(x => x.h >= 15 && x.h < 19); const y = Y => `${Y.length} islem %${o(Y).toFixed(2)} (artida %${Y.length ? Math.round(Y.filter(x => x.r > 0).length/Y.length*100) : 0}, yari1 %${o(Y.filter(x => x.t < orta)).toFixed(2)} yari2 %${o(Y.filter(x => x.t >= orta)).toFixed(2)})`;
    console.log(`RBAS hacim ${hx}x +%${p*100} · stop %${s*100} ${+H ? "hedef %" + Math.round(H*100) : "takip %" + z*100} · TUM ${y(X)} · 03-09 ${y(G)} · 15-19 ${y(A)}`); }
})();
