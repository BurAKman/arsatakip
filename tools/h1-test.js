// GECICI: GPT H1 (buyuk likit coinlerde yavas goreli guc) + H3 (BTC 4s rejim filtresi). Sabit tarih, olgun sonuc, +15 dk manuel gecikme, %0,75 maliyet.
const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, M5 = 300000;
const MIDAS = new Set("".split(","));
const AS_OF = Math.floor(Date.now()/M5)*M5 - M5, SIG_END = Math.floor((AS_OF - 86400000 - M5)/86400000)*86400000, SIG_START = SIG_END - 21*86400000, VERI_BAS = SIG_START - 600*M5;
const bekle = ms => new Promise(r => setTimeout(r, ms)), iso = t => new Date(t).toISOString().slice(0, 16);
async function j(u, d = 3){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
(async () => { const t0 = Date.now(); const r0 = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(), TR = new Set(r0[0].veri.L);
  const EV = [...TR].filter(b => MIDAS.has(b) && b !== "USDT" && b !== "USDC" && b !== "PYUSD" && b !== "PAXG"); if(!EV.includes("BTC")) EV.push("BTC");
  console.log(`sinyal donemi ${iso(SIG_START)} -> ${iso(SIG_END)} (21 gun) · Midas ∩ TR: ${EV.length} coin`);
  const D = {}; const q = [...EV]; await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const b = q.shift(), K = { t:[], o:[], h:[], l:[], c:[], qv:[] }; let s = VERI_BAS;
      try{ while(s <= AS_OF){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=5m&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r){ if(+m[0] > AS_OF) break; K.t.push(+m[0]); K.o.push(+m[1]); K.h.push(+m[2]); K.l.push(+m[3]); K.c.push(+m[4]); K.qv.push(+m[7]); } s = +r[r.length - 1][0] + M5; if(r.length < 1000) break; await bekle(40); } }catch(e){ continue; }
      if(K.t.length > 1000){ K.n = K.t.length; K.idx = new Map(K.t.map((t, i) => [t, i])); D[b] = K; } } }));
  const C = Object.keys(D).filter(b => b !== "BTC"), B = D.BTC; console.log(`veri: ${C.length} coin + BTC`);
  const tam = (K, i, k) => i >= 0 && i + k <= K.n && K.t[i + k - 1] - K.t[i] === (k - 1)*M5;
  // BTC 4s rejim: kapanmis 4s mumlar (48 x 5dk), EMA50 ve 3 mum oncesi
  const rejim = t => { const i = B.idx.get(t); if(i == null) return null; const kap = []; for(let k = i; k >= 47 && kap.length < 120; k -= 48) kap.unshift(B.c[k]); if(kap.length < 60) return null; let e = kap[0]; const E = kap.map(v => e = v*2/51 + e*49/51); const n = E.length - 1; return kap[n] > E[n] && E[n] > E[n - 3]; };
  // her gun basi: onceki 24 saat hacmine gore en likit 50
  const gunEvren = {}; for(let g = SIG_START; g < SIG_END; g += 86400000){ gunEvren[g] = C.map(b => { const K = D[b], i = K.idx.get(g - M5); if(i == null || i < 288) return null; let s = 0; for(let k = i - 287; k <= i; k++) s += K.qv[k]; return { b, s }; }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 50).map(x => x.b); }
  const S = [], gor = {}, GEC = 3, MAL = .0075;
  for(let t = SIG_START; t < SIG_END; t += 3*M5){ const g = Math.floor(t/86400000)*86400000, ev = gunEvren[g]; if(!ev) continue; const bi = B.idx.get(t); if(bi == null || bi < 48) continue; const btc4 = B.c[bi]/B.c[bi - 48] - 1, rj = rejim(t), A = [];
    for(const b of ev){ const K = D[b], i = K.idx.get(t); if(i == null || !tam(K, i - 48, 49)) continue; const r4 = K.c[i]/K.c[i - 48] - 1; if(!(r4 > 0) || r4 - btc4 <= 0) continue;
      let poz = 0; for(let h = 0; h < 4; h++){ if(K.c[i - h*12] > K.c[i - (h + 1)*12]) poz++; } if(poz < 3) continue; const r15 = K.c[i]/K.c[i - 3] - 1; if(r15 >= r4/2) continue; A.push({ b, i, rel:r4 - btc4, r4 }); }
    A.sort((a, b) => b.rel - a.rel); for(const x of A.slice(0, 2)){ if(t - (gor[x.b] || 0) < 24*3600000) continue; gor[x.b] = t; S.push({ ...x, t, rj, btc4 }); } }
  // sonuc: +15 dk sonraki acilistan 4s ve 24s; kontrol: ayni andaki gun evreninin esit agirlikli getirisi ve BTC
  const sonra = (K, i0, k) => tam(K, i0, k + 1) ? K.c[i0 + k]/K.o[i0] - 1 : null;
  const R = S.map(s => { const K = D[s.b], i0 = s.i + 1 + GEC, ev = gunEvren[Math.floor(s.t/86400000)*86400000]; const r4 = sonra(K, i0, 47), r24 = sonra(K, i0, 287); if(r4 == null || r24 == null) return null;
      const kont = k => { const v = ev.map(b => { const Q = D[b], j = Q.idx.get(K.t[i0]); return j == null ? null : sonra(Q, j, k); }).filter(v => v != null); return v.length ? v.reduce((a, b) => a + b, 0)/v.length : 0; };
      const bj = B.idx.get(K.t[i0]); return { ...s, n4:r4 - MAL, n24:r24 - MAL, k4:kont(47), k24:kont(287), b4:bj != null ? sonra(B, bj, 47) : 0, b24:bj != null ? sonra(B, bj, 287) : 0 }; }).filter(Boolean);
  const o = A => A.length ? (A.reduce((a, b) => a + b, 0)/A.length*100).toFixed(2) + "%" : "-", md = A => { const z = [...A].sort((a, b) => a - b); return z.length ? (z[Math.floor(z.length/2)]*100).toFixed(2) + "%" : "-"; };
  const yaz = (ad, X) => { if(!X.length) return console.log(`  ${ad}: yok`); const ilk = X.filter(x => x.t < SIG_START + 10.5*86400000), son = X.filter(x => x.t >= SIG_START + 10.5*86400000), ust5 = k => [...X].sort((a, b) => b[k] - a[k]).slice(5).map(x => x[k]);
    console.log(`  ${ad.padEnd(26)} n=${String(X.length).padEnd(4)} 4s net ort ${o(X.map(x => x.n4))} med ${md(X.map(x => x.n4))} artida %${Math.round(X.filter(x => x.n4 > 0).length/X.length*100)} · evren ustu ${o(X.map(x => x.n4 + MAL - x.k4))} · BTC ustu ${o(X.map(x => x.n4 + MAL - x.b4))} || 24s net ort ${o(X.map(x => x.n24))} med ${md(X.map(x => x.n24))} artida %${Math.round(X.filter(x => x.n24 > 0).length/X.length*100)} · evren ustu ${o(X.map(x => x.n24 + MAL - x.k24))} · ilk5 haric ${o(ust5("n24"))} · ilk 10,5 gun ${o(ilk.map(x => x.n24))} / son ${o(son.map(x => x.n24))}`); };
  console.log(`\n######## H1 yavas goreli guc (gun basi en likit 50 Midas∩TR coin, 15 dk'da en guclu 2, +15 dk giris, %0,75)`);
  yaz("hepsi", R); yaz("BTC rejimi ACIK (H3)", R.filter(x => x.rj === true)); yaz("BTC rejimi KAPALI", R.filter(x => x.rj === false));
  yaz("BTC 4s yukari", R.filter(x => x.btc4 > 0)); yaz("BTC 4s asagi", R.filter(x => x.btc4 <= 0));
  // kontrol: ayni kural ama EN ZAYIF 2 (goreli guc negatif ve tersi) -> etkinin gercekligi icin
  console.log(`  (gunluk ortalama sinyal ${(R.length/21).toFixed(1)}; BTC rejimi acik gun orani %${Math.round(R.filter(x => x.rj).length/R.length*100)})`);
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
