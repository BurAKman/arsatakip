// gecici: USO/BNO icin haftalik (kaldiracsiz) swing kurallari geriye donuk test, 10 yil gunluk (Yahoo)
const UA = { headers:{ "User-Agent":"Mozilla/5.0" } };
const yh = async s => { const r = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${s}?interval=1d&range=10y`, UA)).json(), x = r.chart.result[0], q = x.indicators.quote[0];
  return x.timestamp.map((t, i) => ({ t:t*1000, o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i] })).filter(k => k.c != null && k.h != null && k.l != null); };
const ema = (a, n) => { const k = 2/(n + 1); let e = a[0]; return a.map(v => e = v*k + e*(1 - k)); };
const rsi = (c, n) => { const o = Array(c.length).fill(50); let g = 0, l = 0; for(let i = 1; i < c.length; i++){ const d = c[i] - c[i - 1]; g = (g*(n - 1) + Math.max(0, d))/n; l = (l*(n - 1) + Math.max(0, -d))/n; o[i] = l === 0 ? 100 : 100 - 100/(1 + g/l); } return o; };
const atr = (K, n) => { let a = K[0].h - K[0].l; return K.map((k, i) => { const tr = i ? Math.max(k.h - k.l, Math.abs(k.h - K[i - 1].c), Math.abs(k.l - K[i - 1].c)) : k.h - k.l; return a = (a*(n - 1) + tr)/n; }); };
function test(K, giris, P){ const c = K.map(k => k.c), e20 = ema(c, 20), e50 = ema(c, 50), e200 = ema(c, 200), r2 = rsi(c, 2), r14 = rsi(c, 14), A = atr(K, 14), T = [];
  for(let i = 210; i < K.length - 1; i++){ if(!giris({ i, c, e20, e50, e200, r2, r14, K, A })) continue; const g = K[i + 1].o, a = A[i], hed = g + P.h*a, st = g - P.s*a; let cik = null, j;
    for(j = i + 1; j < Math.min(K.length, i + 1 + P.gun); j++){ const k = K[j]; if(k.l <= st){ cik = st; break; } if(k.h >= hed){ cik = hed; break; } if(P.r2c && r2[j] > P.r2c){ cik = k.c; break; } }
    if(cik == null){ j = Math.min(K.length - 1, i + P.gun); cik = K[j].c; } T.push({ t:K[i].t, net:(cik/g - 1)*100 - .1, gun:j - i, g, hed, st, cik }); i = j; }
  return T; }
const ozet = T => { const n = T.length, o = n ? T.reduce((a, x) => a + x.net, 0)/n : 0, k = T.filter(x => x.net > 0).length, top = T.reduce((a, x) => a*(1 + x.net/100), 1); let tp = 1, dd = 0, v = 1; for(const x of T){ v *= 1 + x.net/100; tp = Math.max(tp, v); dd = Math.min(dd, v/tp - 1); }
  const yil = {}; T.forEach(x => { const y = new Date(x.t).getFullYear(); yil[y] = (yil[y] || 1)*(1 + x.net/100); }); return `${n} islem · ort %${o.toFixed(2)} · isabet %${n ? Math.round(k/n*100) : 0} · toplam %${((top - 1)*100).toFixed(0)} · en derin dusus %${(dd*100).toFixed(0)} · ort ${(T.reduce((a, x) => a + x.gun, 0)/(n || 1)).toFixed(1)} gun · yillar ${Object.entries(yil).map(([y, v]) => y.slice(2) + ":" + ((v - 1)*100).toFixed(0)).join(" ")}`; };
const KUR = {
  "rsi2 geri cekilme (trend ustu)": [o => o.c[o.i] > o.e200[o.i] && o.r2[o.i] < 10, { h:2, s:2, gun:7, r2c:70 }],
  "rsi2 geri cekilme (trend sartsiz)": [o => o.r2[o.i] < 5, { h:2, s:2, gun:7, r2c:70 }],
  "ema20 geri cekilme (yukselen trend)": [o => o.e20[o.i] > o.e50[o.i] && o.e50[o.i] > o.e50[o.i - 5] && o.K[o.i].l <= o.e20[o.i] && o.c[o.i] > o.e20[o.i] && o.r14[o.i] < 60, { h:2.5, s:1.5, gun:7 }],
  "20 gun kirilimi": [o => o.c[o.i] > Math.max(...o.c.slice(o.i - 20, o.i)) && o.c[o.i] > o.e50[o.i], { h:3, s:1.5, gun:7 }],
  "asiri satim donus (rsi14<30 + yesil mum)": [o => o.r14[o.i - 1] < 30 && o.c[o.i] > o.K[o.i].o && o.c[o.i] > o.c[o.i - 1], { h:2, s:1.5, gun:7 }],
};
(async () => { for(const s of ["USO", "BNO"]){ const K = await yh(s); console.log(`\n== ${s}: ${K.length} gun (${new Date(K[0].t).toISOString().slice(0, 10)} - ${new Date(K[K.length - 1].t).toISOString().slice(0, 10)}) · al-tut ${(((K[K.length - 1].c/K[0].c) - 1)*100).toFixed(0)}%`);
    for(const [ad, [g, P]] of Object.entries(KUR)){ for(const v of [P, { ...P, h:P.h*1.5 }, { ...P, s:P.s*1.5 }]){ const T = test(K, g, v); console.log(`${ad} ${JSON.stringify(v)}: ${ozet(T)}`); } }
    const T = test(K, KUR["rsi2 geri cekilme (trend sartsiz)"][0], KUR["rsi2 geri cekilme (trend sartsiz)"][1]).slice(-4); T.forEach(x => console.log(`  son islem ${new Date(x.t).toISOString().slice(0, 10)} giris ${x.g.toFixed(2)} hedef ${x.hed.toFixed(2)} stop ${x.st.toFixed(2)} cikis ${x.cik.toFixed(2)} %${x.net.toFixed(1)} ${x.gun} gun`));
    const L = K.slice(-8).map(k => new Date(k.t).toISOString().slice(5, 10) + " " + k.c.toFixed(2)); console.log("  son gunler:", L.join(" | ")); } })();
