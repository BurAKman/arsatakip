const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, M5 = 300000, ISINMA = 320, UFUK = 1152;
const AS_OF = Math.floor(Date.now()/M5)*M5 - M5, SIG_END = Math.floor((AS_OF - 4*86400000 - M5)/86400000)*86400000, SIG_START = SIG_END - 28*86400000, VERI_BAS = SIG_START - ISINMA*M5;
const bekle = ms => new Promise(r => setTimeout(r, ms)), iso = t => new Date(t).toISOString().slice(0, 16);
async function j(u, d = 3){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
async function trListe(){ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(); if(!r?.[0]?.veri?.L?.length) throw new Error("TR evreni okunamadi"); return { L:r[0].veri.L, gun:r[0].veri.gun }; }
(async () => { const t0 = Date.now(), TR = await trListe();
  console.log(`AS_OF ${iso(AS_OF)} · sinyal donemi ${iso(SIG_START)} -> ${iso(SIG_END)} (14 gun) · sonuc verisi ${iso(SIG_END)} -> ${iso(AS_OF)} · TR evreni ${TR.L.length} (${TR.gun}, bugunku evren: tarihsel tekrar)`);
  const D = {}; let hata = 0; const kuyruk = [...TR.L];
  await Promise.all(Array.from({ length:6 }, async () => { while(kuyruk.length){ const b = kuyruk.shift(), K = { t:[], o:[], h:[], l:[], c:[], q:[], cnt:[] }; let s = VERI_BAS;
// ======== ERKEN YAKALAMA ARASTIRMASI ========
// An: coin son 1 saatte +%1..+%6 (henuz erken) VE son 15 dk hacmi kendi 24 saatlik ortalamasinin >= 3 kati (ilk kipirti). Coin basina 6 saatte bir.
// Etiket: giris (sonraki 5 dk acilis) sonrasi 2 saatte +%15'e degdi mi ("kacti") · 6 saatte +%10/-%8 net (%0,75 maliyet).
// Ozellikler o anda bilinen verilerle. Ilk 14 gun KESIF, son 14 gun SINAV.
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-";
(async () => { const t0 = Date.now(), TR = await trListe(); const D = {}; const kuyruk = [...TR.L];
  await Promise.all(Array.from({ length:6 }, async () => { while(kuyruk.length){ const b = kuyruk.shift(), K = { t:[], o:[], h:[], l:[], c:[], q:[], n:[], tb:[] }; let s = VERI_BAS;
      try{ while(s <= AS_OF){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=5m&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r){ if(+m[0] > AS_OF) break; K.t.push(+m[0]); K.o.push(+m[1]); K.h.push(+m[2]); K.l.push(+m[3]); K.c.push(+m[4]); K.q.push(+m[7]); K.n.push(+m[8]); K.tb.push(+m[10]); } s = +r[r.length - 1][0] + M5; if(r.length < 1000) break; } }catch(e){}
      if(K.t.length > 400) D[b] = K; } }));
  const C = Object.keys(D); console.log(`veri ${C.length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn · donem ${iso(SIG_START)} → ${iso(SIG_END)}`);
  const BT = D.BTC, BTi = new Map(BT.t.map((t, i) => [t, i])), YARI = SIG_START + 14*864e5, OL = [];
  for(const b of C){ if(b === "BTC") continue; const K = D[b], n = K.t.length, P = [0], N = [0], TB = [0]; for(let i = 0; i < n; i++){ P.push(P[i] + K.q[i]); N.push(N[i] + K.n[i]); TB.push(TB[i] + K.tb[i]); } let son = -Infinity;
    for(let i = 300; i < n - 73; i++){ const t = K.t[i] + M5; if(t < SIG_START || t > SIG_END) continue; if(K.t[i] - K.t[i - 288] !== 288*M5) continue;
      const q24 = P[i + 1] - P[i - 287]; if(q24 < 150000) continue; const q15 = P[i + 1] - P[i - 2], iv = q15/(q24/96), m60 = K.c[i]/K.c[i - 12] - 1; if(!(iv >= 3 && m60 >= .01 && m60 <= .06)) continue; if(t - son < 6*3600e3) continue; son = t;
      const n24 = N[i + 1] - N[i - 287], ic = (N[i + 1] - N[i - 2])/(n24/96), tbr = (TB[i + 1] - TB[i - 2])/Math.max(1, q15), m4 = K.c[i]/K.c[i - 48] - 1, ch24 = K.c[i]/K.c[i - 288] - 1; let hi24 = 0, lo24 = Infinity; for(let k = i - 287; k <= i; k++){ hi24 = Math.max(hi24, K.h[k]); lo24 = Math.min(lo24, K.l[k]); }
      const bi = BTi.get(K.t[i]), btc1 = bi != null && bi >= 12 ? BT.c[bi]/BT.c[bi - 12] - 1 : 0, q1 = P[i + 1] - P[i - 11], ivs = q1/(q24/24), sa = new Date(t + 3*3600e3).getUTCHours(), m15 = K.c[i]/K.o[i - 2] - 1;
      const g = K.o[i + 1]; let mx = 0, r10 = null; for(let k = i + 1; k <= i + 72; k++){ if(k <= i + 24) mx = Math.max(mx, K.h[k]/g - 1); if(r10 == null){ if(K.l[k] <= g*.92) r10 = -.08; else if(K.h[k] >= g*1.1) r10 = .1; } }
      OL.push({ b, t, yari:t < YARI ? 0 : 1, iv, ic, tbr, m60, m15, m4, ch24, poz:(K.c[i] - lo24)/Math.max(1e-12, hi24 - lo24), btc1, ivs, sa, q24, kac:mx >= .15 ? 1 : 0, mx, r10:(r10 ?? K.c[i + 72]/g - 1) - .0075 }); } }
  const ozet = X => ({ n:X.length, kac:ort(X.map(x => x.kac)), r10:ort(X.map(x => x.r10)) }), Y = [OL.filter(x => !x.yari), OL.filter(x => x.yari)], tb = [ozet(Y[0]), ozet(Y[1])];
  console.log(`\nERKEN AN sayisi: kesif ${tb[0].n} · sinav ${tb[1].n} · 2 saatte +%15 kacan: %${(tb[0].kac*100).toFixed(2)} / %${(tb[1].kac*100).toFixed(2)} · +%10/-%8 net ${f2(tb[0].r10)} / ${f2(tb[1].r10)}`);
  const OZ = { "15dk hacim kati (iv)":[x => x.iv, [3, 5, 8, 15, 30]], "15dk islem sayisi kati (ic)":[x => x.ic, [2, 4, 8, 15]], "15dk alici payi (taker)":[x => x.tbr, [.4, .5, .6, .7]], "1sa fiyat":[x => x.m60, [.01, .02, .03, .045]], "15dk fiyat":[x => x.m15, [0, .01, .02, .03]], "4sa fiyat":[x => x.m4, [-.05, 0, .03, .06, .1]], "24sa fiyat":[x => x.ch24, [-.1, -.03, 0, .05, .15]], "24sa bant konumu":[x => x.poz, [.2, .5, .8, .95]], "BTC 1sa":[x => x.btc1, [-.005, 0, .005]], "1sa hacim kati":[x => x.ivs, [2, 3, 5, 10]], "24sa hacim $":[x => x.q24, [5e5, 2e6, 1e7, 5e7]], "saat (TR)":[x => x.sa, [3, 9, 15, 18, 21]] };
  console.log(`\n=== Tek ozellik dilimleri · "kacti" = 2 sa icinde +%15 · lift = dilimin kacma orani / tumunun · KESIF | SINAV ===`);
  for(const [ad, [f, es]] of Object.entries(OZ)){ console.log(`-- ${ad}`); const sin = [-Infinity, ...es, Infinity];
    for(let k = 0; k < sin.length - 1; k++){ const d = x => f(x) >= sin[k] && f(x) < sin[k + 1], a = ozet(Y[0].filter(d)), c = ozet(Y[1].filter(d)); if(a.n + c.n < 30) continue;
      console.log(`   [${sin[k] === -Infinity ? "-∞" : sin[k]} , ${sin[k + 1] === Infinity ? "∞" : sin[k + 1]})`.padEnd(28) + `n ${String(a.n).padStart(5)}|${String(c.n).padEnd(5)} kacti %${(a.kac*100).toFixed(1).padStart(4)}|%${(c.kac*100).toFixed(1).padEnd(5)} lift x${(a.kac/tb[0].kac).toFixed(2)}|x${(c.kac/tb[1].kac).toFixed(2)}   +10/-8 net ${f2(a.r10)}|${f2(c.r10)}`); } }
  // iki ozellikli kurallar: kesifte sec (n>=40, en yuksek +10/-8 net), sinavda raporla
  const KUR = []; const ad = Object.keys(OZ); for(let p = 0; p < ad.length; p++) for(let q2 = p + 1; q2 < ad.length; q2++){ const [f1, e1] = OZ[ad[p]], [f2_, e2] = OZ[ad[q2]];
    for(const a of e1) for(const yon1 of [1, -1]) for(const c of e2) for(const yon2 of [1, -1]){ const kos = x => (yon1 > 0 ? f1(x) >= a : f1(x) < a) && (yon2 > 0 ? f2_(x) >= c : f2_(x) < c); const A = ozet(Y[0].filter(kos)); if(A.n >= 40) KUR.push({ ad:`${ad[p]} ${yon1 > 0 ? ">=" : "<"} ${a} & ${ad[q2]} ${yon2 > 0 ? ">=" : "<"} ${c}`, kos, A }); } }
  KUR.sort((x, y) => y.A.r10 - x.A.r10); console.log(`\n=== Iki ozellikli ${KUR.length} kural · KESIF'te en iyi 15 (net +10/-8) → SINAV'da ne yapti ===`);
  for(const k of KUR.slice(0, 15)){ const B = ozet(Y[1].filter(k.kos)); console.log(`${k.ad.padEnd(80)} kesif n${k.A.n} kacti %${(k.A.kac*100).toFixed(1)} net ${f2(k.A.r10)} → SINAV n${B.n} kacti %${(B.kac*100).toFixed(1)} net ${f2(B.r10)}`); }
  KUR.sort((x, y) => y.A.kac - x.A.kac); console.log(`\n=== KESIF'te kacma orani en yuksek 10 kural → SINAV ===`);
  for(const k of KUR.slice(0, 10)){ const B = ozet(Y[1].filter(k.kos)); console.log(`${k.ad.padEnd(80)} kesif n${k.A.n} kacti %${(k.A.kac*100).toFixed(1)} net ${f2(k.A.r10)} → SINAV n${B.n} kacti %${(B.kac*100).toFixed(1)} net ${f2(B.r10)}`); }
  const ornek = OL.filter(x => ["COW", "ENSO", "VANA"].includes(x.b)).slice(-12); console.log(`\nornekler: ` + ornek.map(x => `${x.b} ${iso(x.t)} iv${x.iv.toFixed(1)} ic${x.ic.toFixed(1)} alici${(x.tbr*100).toFixed(0)} 1sa${f2(x.m60)} → 2sa tepe ${f2(x.mx)}`).join(" · "));
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
