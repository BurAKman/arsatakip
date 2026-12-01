// GECICI: sikisma skoru (fonlama/acik pozisyon/long-short, uygulamanin TR'den topladigi pbVeri) pompa oncesini yakaliyor mu? Kontrol: ayni anlarda tum coinler.
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H = { apikey:KEY, Authorization:"Bearer " + KEY }, BN = "https://data-api.binance.vision", M5 = 300000, bekle = ms => new Promise(r => setTimeout(r, ms));
const iso = t => new Date(t + 3*3600e3).toISOString().slice(5, 16).replace("T", " "), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-";
(async () => { let R = [], o = 0; while(true){ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.pbVeri&select=veri,created_at&order=created_at.asc&offset=${o}&limit=500`, { headers:H })).json(); if(!Array.isArray(r)){ console.log(JSON.stringify(r).slice(0, 200)); break; } R = R.concat(r); if(r.length < 500) break; o += 500; }
  const S = R.map(x => x.veri).filter(v => v?.F && v.t).sort((a, b) => a.t - b.t); console.log(`pbVeri: ${S.length} anlik goruntu · ${S.length ? iso(S[0].t) + " → " + iso(S.at(-1).t) : ""} · ornek coin sayisi ${S.length ? Object.keys(S.at(-1).F).length : 0}`);
  if(S.length < 10) return; const ara = S.slice(1).map((s, i) => (s.t - S[i].t)/60000).sort((a, b) => a - b); console.log(`goruntuler arasi dk: medyan ${ara[Math.floor(ara.length/2)].toFixed(0)}, %90 ${ara[Math.floor(ara.length*.9)].toFixed(0)}`);
  // bot ile ayni skor: son ve 3 goruntu onceki
  const sk = (i, b) => { const v = S[i].F[b], once = S[Math.max(0, i - 3)].F?.[b]; if(!v) return null; const [fon, oi] = v, o0 = once?.[1], oiD = o0 ? oi/o0 - 1 : 0, ls = v[4]; let s = 0; if(fon < -.01) s += Math.min(3, -fon*50); if(oiD > .05) s += Math.min(3, oiD*20); if(ls != null && ls < 1) s += (1 - ls)*3; if(fon > .05) s -= 2; return s; };
  // VANA zaman cizgisi
  console.log("VANA skor: " + S.map((s, i) => [s.t, sk(i, "VANA")]).filter(x => x[1] != null && x[0] > Date.now() - 36*3600e3).map(x => `${iso(x[0]).slice(6)} ${x[1].toFixed(1)}`).join(" · "));
  // olaylar: her coin, skor esigi ilk asildiginda (24 saatte bir); kontrol: her goruntude rastgele 3 coin
  const coins = [...new Set(S.flatMap(s => Object.keys(s.F)))], ESIK = [3, 4, 5, 6], OLAY = {}, KON = []; ESIK.forEach(e => OLAY[e] = []); const son = {};
  let tohum = 5; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
  for(let i = 3; i < S.length; i++){ const t = S[i].t; if(t > Date.now() - 24*3600e3) break; const ks = Object.keys(S[i].F); for(const b of ks){ const v = sk(i, b); if(v == null) continue; for(const e of ESIK){ const k = b + e; if(v >= e && !(son[k] && t - son[k] < 24*3600e3)){ son[k] = t; OLAY[e].push({ b, t, sk:v }); } } }
    if(i % 3 === 0) for(let q = 0; q < 3; q++) KON.push({ b:ks[Math.floor(rnd()*ks.length)], t }); }
  console.log(`olay sayisi: ${ESIK.map(e => `sk>=${e}: ${OLAY[e].length}`).join(" · ")} · kontrol ${KON.length}`);
  // fiyat: 5m spot, olaydan sonraki ilk mum acilisi giris (gecikme 5 dk)
  const need = {}; for(const x of [...Object.values(OLAY).flat(), ...KON]) (need[x.b] ||= []).push(x.t); const K = {}, q = Object.keys(need);
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const b = q.shift(), t0 = Math.min(...need[b]) - M5, t1 = Math.max(...need[b]) + 25*3600e3; let s = t0, A = []; try{ while(s < t1 && s < Date.now()){ const r = await (await fetch(`${BN}/api/v3/klines?symbol=${b}USDT&interval=5m&startTime=${s}&limit=1000`)).json(); if(!Array.isArray(r) || !r.length) break; A = A.concat(r.map(k => [+k[0], +k[1], +k[2], +k[3], +k[4]])); s = +r.at(-1)[0] + M5; if(r.length < 1000) break; } }catch(e){} if(A.length) K[b] = A; await bekle(50); } }));
  const sonuc = x => { const A = K[x.b]; if(!A) return null; let i = A.findIndex(k => k[0] >= x.t + M5); if(i < 0 || A.length - i < 288) return null; const g = A[i][1]; let mx = 0, r10 = null, tepe = g, st = g*.8; const out = {};
    for(let j = i; j < i + 288; j++){ const k = A[j], d = (j - i + 1)*5; mx = Math.max(mx, k[2]/g - 1); if(d === 360) out.m6 = mx; if(d === 720) out.m12 = mx;
      if(r10 == null){ if(k[3] <= g*.92) r10 = -.08; else if(k[2] >= g*1.1) r10 = .1; } }
    out.m24 = mx; out.r10 = (r10 ?? A[i + 287][4]/g - 1) - .0075; out.tut24 = A[i + 287][4]/g - 1 - .0075; return out; };
  const tablo = (ad, X) => { const R = X.map(sonuc).filter(Boolean); if(!R.length) return console.log(ad.padEnd(22) + " veri yok"); const p = k => (R.filter(r => r[k] >= .2).length/R.length*100).toFixed(1);
    console.log(`${ad.padEnd(22)} n${String(R.length).padEnd(5)} 12 sa icinde +%20: %${p("m12").padStart(5)} · 24 sa +%20: %${p("m24").padStart(5)} · +%30: %${(R.filter(r => r.m24 >= .3).length/R.length*100).toFixed(1).padStart(5)} · +%10/-%8 (24sa) net ${f2(ort(R.map(r => r.r10))).padStart(7)} · 24 sa tut net ${f2(ort(R.map(r => r.tut24))).padStart(7)}`); };
  console.log("\n(giris: skor goruldukten sonraki 5 dk mumun acilisi; maliyet %0,75)"); tablo("KONTROL (rastgele)", KON); for(const e of ESIK) tablo(`sikisma skoru >= ${e}`, OLAY[e]);
  console.log("\nsk>=5 olaylari (son 30): " + OLAY[5].slice(-30).map(x => { const r = sonuc(x); return `${x.b} ${iso(x.t).slice(0, 11)}${r ? " → 24sa tepe " + f2(r.m24) : ""}`; }).join(" · ")); })();
