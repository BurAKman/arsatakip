// gecici geriye donuk test: radar kurallari (erken / cok erken / cokus donusu) MEXC'nin en hacimli coinlerinde son ~40 gun, isik kurallariyla sonuc
const J = async u => { const r = await fetch(u); if(!r.ok) throw new Error(r.status + " " + u); return r.json(); };
const mum = async s => { const a = await J(`https://api.mexc.com/api/v3/klines?symbol=${s}&interval=60m&limit=1000`); return a.map(k => ({ t:+k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], qv:+k[7] })); };
function isaretler(W){ const m = W.length, c = W.map(k => k.c), v = W.map(k => k.qv);
  const son2 = v[m - 1] + v[m - 2], tab = v.slice(m - 26, m - 2).reduce((a, b) => a + b, 0)/24*2, hk = tab > 0 ? son2/tab : 0, m4 = c[m - 1]/c[m - 5] - 1, dip24 = Math.min(...W.slice(m - 24).map(k => k.l)), dipten = c[m - 1]/dip24 - 1;
  let tp = 0, dd7 = 0; for(const k of W.slice(Math.max(0, m - 168), m - 4)){ tp = Math.max(tp, k.h); dd7 = Math.min(dd7, k.l/tp - 1); }
  let tp7 = 0; for(const k of W.slice(Math.max(0, m - 168))) tp7 = Math.max(tp7, k.h); const dip72 = Math.min(...W.slice(m - 72).map(k => k.l)), v7 = v.slice(Math.max(0, m - 170), m - 2), hk7 = son2/((v7.reduce((a, b) => a + b, 0)/v7.length || 1)*2);
  const L = [];
  if(hk >= 4 && m4 >= .06 && m4 <= .4 && dipten <= .6) L.push("erken");
  if(hk >= 2.5 && m4 >= .02 && m4 < .06 && dipten <= .3) L.push("ilk");
  if(dd7 <= -.5 && c[m - 1] <= tp7*.5 && c[m - 1]/dip72 - 1 >= .2 && m4 >= .05 && hk7 >= 2) L.push("donus");
  return L; }
function isik(K, i){ const g = K[i].c; let tepe = g; for(let j = i + 1; j < Math.min(K.length, i + 49); j++){ const k = K[j];
    if(k.l <= g*.88) return { net:-12 - .4, max:(tepe/g - 1)*100 }; if(k.h >= g*1.75) return { net:75 - .4, max:75 };
    tepe = Math.max(tepe, k.h); if(tepe >= g*1.15 && k.l <= tepe*.88) return { net:(tepe*.88/g - 1)*100 - .4, max:(tepe/g - 1)*100 }; }
  const son = K[Math.min(K.length - 1, i + 48)]; return { net:(son.c/g - 1)*100 - .4, max:(tepe/g - 1)*100 }; }
(async () => {
  const T = (await J("https://api.mexc.com/api/v3/ticker/24hr")).filter(t => /USDT$/.test(t.symbol) && +t.quoteVolume > 3e5 && !/^(USDC|FDUSD|TUSD|DAI|USDE|USD1|BTC|ETH)USDT$/.test(t.symbol)).sort((a, b) => +b.quoteVolume - +a.quoteVolume).slice(0, 260);
  const S = { erken:[], ilk:[], donus:[] }; let i0 = 0;
  for(const t of T){ let K; try{ K = await mum(t.symbol); }catch(e){ continue; } if(K.length < 300) continue; i0++; const son = {};
    for(let n = 200; n < K.length - 48; n++){ const L = isaretler(K.slice(0, n + 1)); for(const tur of L){ if(son[tur] && n - son[tur] < 24) continue; son[tur] = n; S[tur].push({ s:t.symbol, t:K[n].t, ...isik(K, n) }); } } }
  console.log(`test: ${i0} coin (MEXC, ~40 gun saatlik), isik kurallari: stop -12, +15 sonrasi tepeden -12, hedef +75, 48 saat, masraf %0,4`);
  for(const [tur, L] of Object.entries(S)){ const n = L.length, o = n ? L.reduce((a, x) => a + x.net, 0)/n : 0, k = L.filter(x => x.net > 0).length, b = L.filter(x => x.max >= 50).length, top = [...L].sort((a, b) => b.net - a.net).slice(0, 5).map(x => x.s.replace("USDT", "") + " " + x.net.toFixed(0) + "%");
    console.log(`${tur}: ${n} sinyal · islem basi ort %${o.toFixed(2)} · kazanan %${n ? Math.round(k/n*100) : 0} · +%50 goren ${b} · en iyiler ${top.join(", ")}`); }
  const ev = S.donus.filter(x => /^EVAA/.test(x.s)).map(x => new Date(x.t + 3*3600000).toISOString().slice(5, 16) + " net " + x.net.toFixed(0) + "% max " + x.max.toFixed(0) + "%"); console.log("EVAA donus sinyalleri:", ev.join(" | ") || "yok");
  const ev2 = [...S.erken, ...S.ilk].filter(x => /^EVAA/.test(x.s)).map(x => new Date(x.t + 3*3600000).toISOString().slice(5, 16) + " net " + x.net.toFixed(0) + "%"); console.log("EVAA erken/ilk:", ev2.join(" | ") || "yok");
})();
