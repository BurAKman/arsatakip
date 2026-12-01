// GECICI: eski radar (v6.7: 24s ilk 60 + saatlik hacim) ile yeni radar (v6.11: + 15 dk ivme listesi) son 14 gunde ayni pompalar uzerinde.
// Veri: Binance kuresel spot 5 dk mumlari (TR evreni: uygulamanin son kaydettigi liste). Cikis: tek cikis motoru (isik). Maliyet %0,2.
const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY;
const GUN = +(process.env.GUN || 14), M5 = 300000, ISINMA = 288;
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function j(u, d = 3){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
async function trListe(){ try{ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(); if(r?.[0]?.veri?.L?.length) return r[0].veri.L; }catch(e){}
  const x = await j(`${BN}/api/v3/exchangeInfo?permissions=SPOT`); return [...new Set(x.symbols.filter(s => s.quoteAsset === "TRY" && s.status === "TRADING").map(s => s.baseAsset))]; }
const ISIK = { stop:.8, aktif:1.15, iz:.7, saat:96 };
function cikis(K, i0, g){ let st = g*ISIK.stop, tepe = g; const son = Math.min(K.n - 1, i0 + ISIK.saat*12);
  for(let i = i0; i <= son; i++){ if(K.l[i] <= st) return { net:(Math.min(st, K.o[i])/g - 1)*100 - .2, bar:i - i0, kilit:st > g*ISIK.stop + 1e-12 }; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*ISIK.aktif) st = Math.max(st, tepe*ISIK.iz); }
  return { net:(K.c[son]/g - 1)*100 - .2, bar:son - i0, sure:true }; }
function e60(K, i0, g){ for(let i = i0; i < Math.min(K.n, i0 + 12); i++){ const y = K.h[i] >= g*1.2, d = K.l[i] <= g*.9; if(y && d) return null; if(y) return 1; if(d) return 0; } return 0; }
(async () => { const t0 = Date.now(), L = await trListe(); console.log(`TR evreni: ${L.length} coin`);
  const bitis = Math.floor(Date.now()/M5)*M5 - M5, bas = bitis - (GUN*288 + ISINMA)*M5, D = {};
  let say = 0; const kuyruk = [...L];
  await Promise.all(Array.from({ length:6 }, async () => { while(kuyruk.length){ const b = kuyruk.shift(); const K = { t:[], o:[], h:[], l:[], c:[], q:[], cnt:[], tb:[] }; let s = bas;
      try{ while(s < bitis){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=5m&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r){ if(+m[0] > bitis) break; K.t.push(+m[0]); K.o.push(+m[1]); K.h.push(+m[2]); K.l.push(+m[3]); K.c.push(+m[4]); K.q.push(+m[7]); K.cnt.push(+m[8]); K.tb.push(+m[10]); } s = +r[r.length - 1][0] + M5; if(r.length < 1000) break; await bekle(60); } }catch(e){}
      if(K.t.length > ISINMA + 300){ K.n0 = K.t.length; K.n = K.t.length; D[b] = K; } if(++say % 100 === 0) console.log(`veri: ${say}/${L.length}`); } }));
  const C = Object.keys(D); console.log(`5 dk verisi olan: ${C.length} coin · ${GUN} gün · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // ortak zaman ekseni ve onek toplamlar
  const ZT = []; for(let t = bas + ISINMA*M5; t <= bitis; t += M5) ZT.push(t);
  for(const b of C){ const K = D[b], P = [0], N = [0], T = [0]; for(let i = 0; i < K.n; i++){ P.push(P[i] + K.q[i]); N.push(N[i] + K.cnt[i]); T.push(T[i] + K.tb[i]); } K.P = P; K.N = N; K.T = T; K.idx = new Map(K.t.map((t, i) => [t, i])); }
  const top = (K, a, b, A) => A[b] - A[a];   // [a, b)
  function oz(K, i){ if(i < ISINMA + 30) return null; const c = K.c[i], q24 = top(K, i - 287, i + 1, K.P), ch = c/K.c[i - 288] - 1;
    const son2 = top(K, i - 23, i + 1, K.P), tab = top(K, i - 311, i - 23, K.P)/24*2, hk = tab > 0 ? son2/tab : 0, m4 = c/K.c[i - 48] - 1;
    let dip = Infinity; for(let k = i - 287; k <= i; k++) dip = Math.min(dip, K.l[k]); const dipten = c/dip - 1;
    const q15 = top(K, i - 2, i + 1, K.P), n15 = top(K, i - 2, i + 1, K.N), iv = q24 > 0 ? q15/(q24/96) : 0, ic = top(K, i - 287, i + 1, K.N) > 0 ? n15/(top(K, i - 287, i + 1, K.N)/96) : 0, m15 = c/K.o[i - 2] - 1;
    const al6 = top(K, i - 71, i + 1, K.P) > 0 ? top(K, i - 71, i + 1, K.T)/top(K, i - 71, i + 1, K.P) : null;
    return { c, q24, ch, hk, m4, dipten, q15, n15, iv, ic, m15, al6 }; }
  // pompa olaylari: herhangi bir 5 dk baslangicindan 60 dk icinde +%20 (t_hit = ilk degme), coin basina 6 saatte bir
  const POMPA = []; for(const b of C){ const K = D[b]; let son = -Infinity; for(let i = ISINMA; i < K.n - 1; i++){ if(K.t[i] - son < 6*3600000) continue; const f0 = K.c[i]; for(let k = i + 1; k <= Math.min(K.n - 1, i + 12); k++) if(K.h[k] >= f0*1.2){ POMPA.push({ b, bas:K.t[i], tHit:K.t[k], y:+((Math.max(...K.h.slice(i + 1, Math.min(K.n, i + 25)))/f0 - 1)*100).toFixed(0) }); son = K.t[i]; break; } } }
  console.log(`pompa olayi (60 dk'da +%20): ${POMPA.length}`);
  // radar varyantlari
  const ESIK = (v, x) => x.q24 >= 150000;
  const V = {
    "ESKI (24s ilk 60, hk>=4)": { ivme:false, adim:3 },
    "YENI 15dk tarama (+ivme 6x/3x/+%3)": { ivme:true, adim:3, iv:6, ic:3, m:.03 },
    "YENI 5dk tarama (PC acikken ~4 dk)": { ivme:true, adim:1, iv:6, ic:3, m:.03 },
    "YENI ivme esigi 4x/2x/+%2": { ivme:true, adim:3, iv:4, ic:2, m:.02 },
    "YENI ivme esigi 8x/4x/+%4": { ivme:true, adim:3, iv:8, ic:4, m:.04 } };
  const TUM = {}; const BTC = D.BTC;
  for(const [ad, v] of Object.entries(V)){ const SIN = [], gor = {}; TUM[ad] = SIN;
    for(let zi = 0; zi < ZT.length; zi += v.adim){ const t = ZT[zi], X = [];
      for(const b of C){ const K = D[b], i = K.idx.get(t); if(i == null) continue; const x = oz(K, i); if(!x || !ESIK(v, x)) continue; X.push({ b, i, ...x }); }
      const top60 = X.filter(x => x.ch > .01).sort((a, b) => b.ch - a.ch).slice(0, 60), set = new Set(top60.map(x => x.b));
      const aday = v.ivme ? top60.concat(X.filter(x => !set.has(x.b) && x.iv >= 3 && x.ic >= 2 && x.m15 > .005 && x.q15 >= 20000 && x.n15 >= 40).sort((a, b) => b.iv - a.iv).slice(0, 30)) : top60;
      for(const x of aday){ const klasik = x.hk >= 4 && x.m4 >= .06, ivm = v.ivme && x.iv >= v.iv && x.ic >= v.ic && x.m15 >= v.m && x.q15 >= 20000 && x.n15 >= 40;
        if((klasik || ivm) && x.m4 <= .4 && x.dipten <= .6 && !(t - (gor[x.b] || 0) < 12*3600000)){ gor[x.b] = t; const K = D[x.b], g = K.o[x.i + 1]; if(!(g > 0)) continue; const r = cikis(K, x.i + 1, g);
          const bi = BTC?.idx.get(t), btc4 = bi != null && bi >= 48 ? (BTC.c[bi]/BTC.c[bi - 48] - 1)*100 : null, btc1 = bi != null && bi >= 12 ? (BTC.c[bi]/BTC.c[bi - 12] - 1)*100 : null;
          SIN.push({ i:x.i, g, ivm, klasik, ozl:{ hk:x.hk, iv:x.iv, ic:x.ic, m4:x.m4*100, m15:x.m15*100, ch:x.ch*100, dipten:x.dipten*100, al6:x.al6 == null ? null : x.al6*100, q24:Math.log10(x.q24 + 1), btc4, btc1 }, b:x.b, t, net:r.net, e60:e60(K, x.i + 1, g), mfe:(Math.max(...K.h.slice(x.i + 1, Math.min(K.n, x.i + 289)))/g - 1)*100, sadeceIvme:ivm && !klasik, set60:set.has(x.b) }); } } }
    const n = SIN.length, ort = A => A.length ? A.reduce((s, x) => s + x.net, 0)/A.length : 0, med = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : 0; };
    let zam = 0, gec = 0; const onc = [];
    for(const p of POMPA){ const s = SIN.filter(x => x.b === p.b && x.t >= p.bas - 2*3600000 && x.t <= p.tHit + 3600000).sort((a, b) => a.t - b.t)[0]; if(!s) continue; if(s.t + M5 <= p.tHit - 5*60000){ zam++; onc.push((p.tHit - s.t)/60000); } else gec++; }
    const E = SIN.filter(x => x.e60 != null), I = SIN.filter(x => x.sadeceIvme);
    console.log(`\n== ${ad}\n  sinyal ${n} (günde ${(n/GUN).toFixed(1)}) · A çıkışı ort ${ort(SIN).toFixed(2)}% · medyan ${med(SIN.map(x => x.net)).toFixed(2)}% · kârda kapanan %${Math.round(SIN.filter(x => x.net > 0).length/(n || 1)*100)} · 60 dk'da +%20 önce %${Math.round(E.filter(x => x.e60 === 1).length/(E.length || 1)*100)} · 24 saatte +%20 gören %${Math.round(SIN.filter(x => x.mfe >= 20).length/(n || 1)*100)}`);
    console.log(`  pompa ${POMPA.length}: zamanında ${zam} (%${Math.round(zam/(POMPA.length || 1)*100)}), geç ${gec}, hiç ${POMPA.length - zam - gec} · medyan öncülük ${med(onc).toFixed(0)} dk`);
    if(I.length) console.log(`  sadece ivme kuralından gelen: ${I.length} sinyal · ort ${ort(I).toFixed(2)}% · kârda %${Math.round(I.filter(x => x.net > 0).length/I.length*100)} · 24s +%20 gören %${Math.round(I.filter(x => x.mfe >= 20).length/I.length*100)}`);
    const en = [...SIN].sort((a, b) => b.mfe - a.mfe).slice(0, 5); console.log(`  en büyük 5: ${en.map(x => `${x.b} tepe +${x.mfe.toFixed(0)}% / A ${x.net.toFixed(1)}%`).join(" · ")}`);
    const yarim = Math.floor(n/2), A1 = SIN.slice(0, yarim), A2 = SIN.slice(yarim); console.log(`  ilk yarı ort ${ort(A1).toFixed(2)}% (${A1.length}) · ikinci yarı ort ${ort(A2).toFixed(2)}% (${A2.length})`); }
  // ---- CIKIS KURALLARI ayni sinyallerde (YENI 15 dk ve 5 dk)
  const CK = {
    "A isik (-%20, +%15 sonra tepe x0,7)": (K, i0, g) => cikis(K, i0, g).net,
    "S10 (-%10, sonra ayni iz)": (K, i0, g) => { let st = g*.9, tepe = g; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st) return (Math.min(st, K.o[i])/g - 1)*100 - .2; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.15) st = Math.max(st, tepe*.7); } return (K.c[son]/g - 1)*100 - .2; },
    "Z2 (2 saatte +%5 gormediyse cik, yoksa A)": (K, i0, g) => { let st = g*.8, tepe = g; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st) return (Math.min(st, K.o[i])/g - 1)*100 - .2; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.15) st = Math.max(st, tepe*.7); if(i - i0 === 23 && tepe < g*1.05) return (K.c[i]/g - 1)*100 - .2; } return (K.c[son]/g - 1)*100 - .2; },
    "Z1 (1 saatte +%3 gormediyse cik, yoksa A)": (K, i0, g) => { let st = g*.8, tepe = g; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st) return (Math.min(st, K.o[i])/g - 1)*100 - .2; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.15) st = Math.max(st, tepe*.7); if(i - i0 === 11 && tepe < g*1.03) return (K.c[i]/g - 1)*100 - .2; } return (K.c[son]/g - 1)*100 - .2; },
    "B kismi (1/3 +%15, +%25 basa bas, +%35 iz %12)": (K, i0, g) => { let st = g*.8, tepe = g, kal = 1, real = 0, p15 = false; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st){ real += kal*(Math.min(st, K.o[i])/g - 1); return real*100 - .2; } if(K.h[i] > tepe) tepe = K.h[i]; if(!p15 && tepe >= g*1.15){ real += .15/3; kal -= 1/3; p15 = true; } if(tepe >= g*1.25) st = Math.max(st, g*1.004); if(tepe >= g*1.35) st = Math.max(st, tepe*.88); else if(tepe >= g*1.15) st = Math.max(st, tepe*.7); } real += kal*(K.c[son]/g - 1); return real*100 - .2; },
    "B2 kismisiz (+%25 basa bas, +%35 iz %12)": (K, i0, g) => { let st = g*.8, tepe = g; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st) return (Math.min(st, K.o[i])/g - 1)*100 - .2; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.25) st = Math.max(st, g*1.004); if(tepe >= g*1.35) st = Math.max(st, tepe*.88); else if(tepe >= g*1.15) st = Math.max(st, tepe*.7); } return (K.c[son]/g - 1)*100 - .2; },
    "B3 kismisiz (+%12 basa bas, +%25 iz %15)": (K, i0, g) => { let st = g*.8, tepe = g; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st) return (Math.min(st, K.o[i])/g - 1)*100 - .2; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.12) st = Math.max(st, g*1.004); if(tepe >= g*1.25) st = Math.max(st, tepe*.85); } return (K.c[son]/g - 1)*100 - .2; },
    "B4 yari (1/2 +%15, kalan B)": (K, i0, g) => { let st = g*.8, tepe = g, kal = 1, real = 0, p15 = false; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st){ real += kal*(Math.min(st, K.o[i])/g - 1); return real*100 - .2; } if(K.h[i] > tepe) tepe = K.h[i]; if(!p15 && tepe >= g*1.15){ real += .15/2; kal -= .5; p15 = true; } if(tepe >= g*1.25) st = Math.max(st, g*1.004); if(tepe >= g*1.35) st = Math.max(st, tepe*.88); else if(tepe >= g*1.15) st = Math.max(st, tepe*.7); } real += kal*(K.c[son]/g - 1); return real*100 - .2; },
    "T (-%12, +%8 sonra tepe x0,88)": (K, i0, g) => { let st = g*.88, tepe = g; const son = Math.min(K.n - 1, i0 + 1152); for(let i = i0; i <= son; i++){ if(K.l[i] <= st) return (Math.min(st, K.o[i])/g - 1)*100 - .2; if(K.h[i] > tepe) tepe = K.h[i]; if(tepe >= g*1.08) st = Math.max(st, tepe*.88); } return (K.c[son]/g - 1)*100 - .2; } };
  const ortA = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : 0, medA = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : 0; };
  for(const ad of ["YENI 15dk tarama (+ivme 6x/3x/+%3)", "YENI 5dk tarama (PC acikken ~4 dk)"]){ const S = TUM[ad], y = Math.floor(S.length/2); console.log(`\n#### Cikis kurallari · ${ad} (${S.length} sinyal; ilk yari / ikinci yari)`);
    for(const [ck, f] of Object.entries(CK)){ const R = S.map(x => f(D[x.b], x.i + 1, x.g)); S.forEach((x, k) => (x.ck = x.ck || {})[ck] = R[k]); console.log(`  ${ck.padEnd(46)} ort ${ortA(R).toFixed(2)}% · medyan ${medA(R).toFixed(2)}% · karda %${Math.round(R.filter(v => v > 0).length/R.length*100)} · ilk ${ortA(R.slice(0, y)).toFixed(2)}% / ikinci ${ortA(R.slice(y)).toFixed(2)}%`); } }
  // ---- FILTRE: ozellik ucte birlikleri ILK YARIDA belirlenir, sonuc iki yarida ayri gosterilir (A ve Z2)
  { const S = TUM["YENI 5dk tarama (PC acikken ~4 dk)"], y = Math.floor(S.length/2), I1 = S.slice(0, y), I2 = S.slice(y); console.log(`\n#### Filtreler (YENI 5dk; esikler ilk yaridan, sonuc: ilk yari | ikinci yari)`);
    for(const k of ["hk", "iv", "ic", "m4", "m15", "ch", "dipten", "al6", "q24", "btc4", "btc1"]){ const v1 = I1.map(x => x.ozl[k]).filter(v => v != null).sort((a, b) => a - b); if(v1.length < 30) continue; const q1 = v1[Math.floor(v1.length/3)], q2 = v1[Math.floor(v1.length*2/3)];
      const dil = A => [A.filter(x => x.ozl[k] != null && x.ozl[k] < q1), A.filter(x => x.ozl[k] >= q1 && x.ozl[k] < q2), A.filter(x => x.ozl[k] >= q2)];
      const yaz = (A, c) => A.length ? `${ortA(A.map(x => x.ck[c])).toFixed(1)}(${A.length})` : "-";
      const d1 = dil(I1), d2 = dil(I2); console.log(`  ${k.padEnd(6)} esik ${q1.toFixed(2)} / ${q2.toFixed(2)} · A: dusuk ${yaz(d1[0], "A isik (-%20, +%15 sonra tepe x0,7)")}|${yaz(d2[0], "A isik (-%20, +%15 sonra tepe x0,7)")} orta ${yaz(d1[1], "A isik (-%20, +%15 sonra tepe x0,7)")}|${yaz(d2[1], "A isik (-%20, +%15 sonra tepe x0,7)")} yuksek ${yaz(d1[2], "A isik (-%20, +%15 sonra tepe x0,7)")}|${yaz(d2[2], "A isik (-%20, +%15 sonra tepe x0,7)")}`); } }
  // ---- BIRLESIK FILTRE: "henuz kosmamis" (dipten <= %12, 24s <= %9, 4s <= %7) — esikler ilk yari ucte birliklerinden
  for(const ad of ["YENI 15dk tarama (+ivme 6x/3x/+%3)", "YENI 5dk tarama (PC acikken ~4 dk)"]){ const S = TUM[ad], y = Math.floor(S.length/2);
    const F = { "hepsi":x => true, "dipten<=12":x => x.ozl.dipten <= 12, "dipten<=12 & 24s<=9":x => x.ozl.dipten <= 12 && x.ozl.ch <= 9, "dipten<=12 & 24s<=9 & 4s<=7":x => x.ozl.dipten <= 12 && x.ozl.ch <= 9 && x.ozl.m4 <= 7 };
    console.log(`\n#### Birlesik filtre · ${ad}`); for(const [fa, f] of Object.entries(F)){ const S1 = S.slice(0, y).filter(f), S2 = S.slice(y).filter(f), A = "A isik (-%20, +%15 sonra tepe x0,7)", B = "B kismi (1/3 +%15, +%25 basa bas, +%35 iz %12)";
      const m = (X, c) => X.length ? (X.reduce((t, x) => t + x.ck[c], 0)/X.length).toFixed(2) : "-"; const pom = POMPA.filter(p => S.filter(f).some(x => x.b === p.b && x.t >= p.bas - 2*3600000 && x.t + M5 <= p.tHit - 5*60000)).length;
      console.log(`  ${fa.padEnd(30)} sinyal ${S1.length + S2.length} (günde ${((S1.length + S2.length)/GUN).toFixed(1)}) · A ${m(S1, A)} | ${m(S2, A)} · B ${m(S1, B)} | ${m(S2, B)} · zamanında pompa ${pom}`); } }
  console.log(`\nsüre ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
