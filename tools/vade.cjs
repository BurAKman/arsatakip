// GECICI: VADE TARAMASI. 150 Binance TR coini, gunluk mum ~3 yil. 5 strateji x 5 vade (1,3,7,14,30 gun, kapanista cikis, stopsuz) x BTC filtresi.
// Giris: sinyal gunu kapanisindan sonra ertesi gun acilisi. Maliyet %0,75. Kontrol: ayni gun, sinyalsiz, uygun TUM coinlerin ortalamasi (ayni vade).
// Istatistik: gun agirlikli; fark = sinyal - ayni gun kontrol; 30 gunluk blok bootstrap; donem iki yariya bolunur.
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, BN = "https://data-api.binance.vision", D1 = 864e5, MAL = .75, VADE = [1, 3, 7, 14, 30];
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) : "-", bekle = ms => new Promise(r => setTimeout(r, ms));
let tohum = 41; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
(async () => { const t0 = Date.now();
  const tr = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(), TR = new Set(tr[0].veri.L);
  const tk = await j(`${BN}/api/v3/ticker/24hr`), SY = tk.filter(x => x.symbol.endsWith("USDT") && TR.has(x.symbol.slice(0, -4)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|WBTC|RWUSD|BFUSD)USDT$/.test(x.symbol) && !/[A-Z]{2,6}BUSDT$/.test(x.symbol)).map(x => x.symbol);
  if(!SY.includes("BTCUSDT")) SY.unshift("BTCUSDT");
  const D = {}, q = [...SY], son = Math.floor(Date.now()/D1)*D1, bas = son - 1150*D1;
  await Promise.all(Array.from({ length:5 }, async () => { while(q.length){ const s = q.shift(); try{ let t = bas, A = []; while(t < son){ const r = await j(`${BN}/api/v3/klines?symbol=${s}&interval=1d&startTime=${t}&limit=1000`); if(!Array.isArray(r) || !r.length) break; A = A.concat(r.filter(k => +k[6] < Date.now())); t = +r[r.length - 1][0] + D1; if(r.length < 1000) break; }
        if(A.length > 120) D[s] = { t:A.map(k => +k[0]), o:A.map(k => +k[1]), h:A.map(k => +k[2]), l:A.map(k => +k[3]), c:A.map(k => +k[4]), v:A.map(k => +k[7]) }; }catch(e){} } }));
  const C = Object.keys(D); for(const s of C){ D[s].ix = new Map(D[s].t.map((t, i) => [t, i])); } console.log(`veri ${C.length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const B = D.BTCUSDT, btcUst = t => { const i = B.ix.get(t); if(i == null || i < 50) return null; return B.c[i] > ort(B.c.slice(i - 49, i + 1)); };
  const likit = (K, i) => ort(K.v.slice(Math.max(0, i - 20), i)) >= (+process.env.LIKIT || 1e6);
  const getiri = (K, i, h) => { const i0 = i + 1, i1 = i0 + h - 1; if(i1 >= K.t.length || K.t[i1] - K.t[i0] !== (h - 1)*D1) return null; return (K.c[i1]/K.o[i0] - 1)*100 - MAL; };
  const rsi2 = (c, i) => { let up = 0, dn = 0; for(let k = i - 1; k <= i; k++){ const d = c[k] - c[k - 1]; if(d > 0) up += d; else dn -= d; } return dn === 0 ? 100 : 100 - 100/(1 + up/dn); };
  const vort = (K, i, n) => ort(K.v.slice(i - n, i));
  const STR = {
    "kirilim 1 yil zirve + hacim 1,5x": (K, i) => i >= 366 && K.c[i] > Math.max(...K.c.slice(i - 365, i)) && K.v[i] >= 1.5*vort(K, i, 20),
    "derin tepki (5 gun <= -%25, donus mumu)": (K, i) => i >= 25 && K.c[i - 1]/K.c[i - 5] - 1 <= -.25 && K.c[i] > K.h[i - 1] && K.v[i] >= 1.25*vort(K, i, 20),
    "gunluk patlama (+%10, hacim 3x)": (K, i) => i >= 25 && K.c[i]/K.c[i - 1] - 1 >= .10 && K.v[i] >= 3*vort(K, i, 20),
    "dipte alim (RSI2<10, 200 gun ort. ustu)": (K, i) => i >= 201 && K.c[i] > ort(K.c.slice(i - 199, i + 1)) && rsi2(K.c, i) < 10 };
  const tumGun = [...new Set(C.flatMap(s => D[s].t))].sort((a, b) => a - b), yari = tumGun[Math.floor(tumGun.length*.55)];
  // kontrol: her gun x vade icin tum uygun coinlerin ortalamasi
  const KON = new Map(); for(const t of tumGun){ const m = {}; for(const h of VADE){ const R = []; for(const s of C){ if(s === "BTCUSDT") continue; const K = D[s], i = K.ix.get(t); if(i == null || i < 30 || !likit(K, i)) continue; const g = getiri(K, i, h); if(g != null) R.push(g); } m[h] = R.length >= 10 ? ort(R) : null; } KON.set(t, m); }
  const SIG = {}; for(const ad of Object.keys(STR)) SIG[ad] = [];
  for(const s of C){ if(s === "BTCUSDT") continue; const K = D[s]; const son_ = {}; for(let i = 30; i < K.t.length - 1; i++){ for(const [ad, f] of Object.entries(STR)){ if(son_[ad] != null && i - son_[ad] < 7) continue; if(!likit(K, i)) continue; let ok = false; try{ ok = f(K, i); }catch(e){} if(!ok) continue; son_[ad] = i; const R = {}; for(const h of VADE) R[h] = getiri(K, i, h); SIG[ad].push({ s, t:K.t[i], R, btc:btcUst(K.t[i]) }); } } }
  // goreli momentum: her pazartesi 28 gun getirisi en yuksek 5
  SIG["goreli momentum: 4 haftanin en guclu 5'i"] = []; for(const t of tumGun){ if(new Date(t).getUTCDay() !== 1) continue; const L = C.filter(s => s !== "BTCUSDT").map(s => { const K = D[s], i = K.ix.get(t); return i != null && i >= 28 && likit(K, i) ? { s, i, m:K.c[i]/K.c[i - 28] - 1 } : null; }).filter(Boolean); if(L.length < 30) continue; L.sort((a, b) => b.m - a.m); for(const x of L.slice(0, 5)){ const R = {}; for(const h of VADE) R[h] = getiri(D[x.s], x.i, h); SIG["goreli momentum: 4 haftanin en guclu 5'i"].push({ s:x.s, t, R, btc:btcUst(t) }); } }
  const boot = m => { if(m.length < 15) return [NaN, NaN]; const B_ = []; for(let b = 0; b < 1500; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < 30 && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B_.push(ort(s)); } B_.sort((a, b) => a - b); return [B_[37], B_[1462]]; };
  console.log(`donem ${new Date(tumGun[0]).toISOString().slice(0, 10)} → ${new Date(tumGun[tumGun.length - 1]).toISOString().slice(0, 10)} · ikinci yari ${new Date(yari).toISOString().slice(0, 10)}'den itibaren`);
  console.log("bicim: vade -> net% (kontrole fark [%95]) {1.yari fark / 2.yari fark}");
  for(const [ad, X0] of Object.entries(SIG)){ for(const [fad, X] of [["hepsi", X0], ["BTC ustte", X0.filter(x => x.btc === true)], ["BTC altta", X0.filter(x => x.btc === false)]]){ if(X.length < 25){ console.log(`${(ad + " · " + fad).padEnd(58)} n${X.length} az`); continue; }
      const p = []; for(const h of VADE){ const G = {}, GD = {}; for(const x of X){ const v = x.R[h]; if(v == null) continue; const k = KON.get(x.t)?.[h]; (G[x.t] = G[x.t] || []).push(v); if(k != null) (GD[x.t] = GD[x.t] || []).push(v - k); }
        const g = Object.keys(G).sort((a, b) => a - b), m = g.map(z => ort(G[z])), dk = Object.keys(GD).sort((a, b) => a - b), dm = dk.map(z => ort(GD[z])), ci = boot(dm), d1 = dk.filter(z => +z < yari).map(z => ort(GD[z])), d2 = dk.filter(z => +z >= yari).map(z => ort(GD[z]));
        p.push(`${h}g ${f2(ort(m))} (${f2(ort(dm))} [${f2(ci[0])},${f2(ci[1])}]) {${f2(ort(d1))}/${f2(ort(d2))}}`); }
      console.log(`${(ad + " · " + fad).padEnd(58)} n${String(X.length).padEnd(5)} ${p.join("  ")}`); } }
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
