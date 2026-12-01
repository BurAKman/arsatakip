// GECICI: (1) radarin canli oto karnesi ozeti (Supabase otoKayit), (2) BIST kirilim kurali 350 TL kasa ile ay ay simulasyon
const fs = require("fs"), MOD = "bist", UA = { headers:{ "User-Agent":"Mozilla/5.0" } }, bekle = ms => new Promise(r => setTimeout(r, ms));
const AYAR = { bist:{ M:.003, HED:[.03, .05, .08, .12], STP:[.05, .08, 9], SURE:[5, 10, 20], VUR:[20, 1.5], STD:[.05, .05, 10], BOL:"2024-12-01" },
  kripto:{ M:.0075, HED:[.05, .1, .2, .5], STP:[.08, .15, .25, 9], SURE:[3, 7, 14, 30], VUR:[30, 2], STD:[.05, .08, 7], BOL:"2025-07-15" },
  kripto4s:{ M:.0075, HED:[.03, .05, .1, .2], STP:[.05, .1, 9], SURE:[6, 18, 42], VUR:[42, 1.5], STD:[.05, .05, 18], BOL:null } }[MOD];
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, p = (v, d = 1) => isFinite(v) ? (v > 0 ? "+" : "") + (v*100).toFixed(d) + "%" : "  -  ";

// ---------- VERI ----------
async function yh(s){ for(let d = 0; d < 3; d++){ try{ const r = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s)}?interval=1d&range=5y`, UA)).json(), x = r.chart.result[0], q = x.indicators.quote[0];
  return x.timestamp.map((t, i) => ({ t:t*1000, o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:(q.volume[i] || 0)*q.close[i] })).filter(k => k.c && k.o && k.h && k.l); }catch(e){ await bekle(800); } } return null; }
async function bistListe(){ const r = await fetch("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers }, body:JSON.stringify({ filter:[{ left:"type", operation:"equal", right:"stock" }], markets:["turkey"], columns:["name"], sort:{ sortBy:"Value.Traded", sortOrder:"desc" }, range:[0, 700] }) });
  return ((await r.json())?.data || []).map(x => x.d[0]).filter(k => /^[A-Z0-9]{3,6}$/.test(k)); }
async function bn(sym, iv, sayfa){ let son = null, T = []; for(let s = 0; s < sayfa; s++){ let j = null; for(let d = 0; d < 3 && !j; d++){ try{ const r = await fetch(`https://data-api.binance.vision/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000${son ? "&endTime=" + son : ""}`); j = r.ok ? await r.json() : []; }catch(e){ await bekle(500); } }
  if(!j?.length) break; T = j.map(k => ({ t:k[0], o:+k[1], h:+k[2], l:+k[3], c:+k[4], v:+k[7] })).concat(T); son = j[0][0] - 1; if(j.length < 1000) break; } return T.length ? T.slice(0, -1) : null; } // son (bitmemis) mumu at
const anah = t => MOD === "bist" ? new Date(t + 3*3600e3).toISOString().slice(0, 10) : t;
const D_ = D => { const IX = D.S0, II = hazirla(IX); D.__REJIM = new Map(IX.map((k, i) => [anah(k.t), k.c > II.s50[i]])); return D; };
async function veri(){ const D = {}; let L, getir; if(process.env.SENTETIK){ for(let s = 0; s < 30; s++){ let c = 100; D["S" + s] = Array.from({ length:800 }, (_, i) => { const o = c; c *= Math.exp((Math.random() - .5)*.06); return { t:Date.parse("2023-12-01") + i*864e5, o, h:Math.max(o, c)*1.01, l:Math.min(o, c)*.99, c, v:3e7*(.5 + Math.random()*(Math.random() < .05 ? 8 : 1)) }; }); } return D_(D); }
  if(MOD === "bist"){ L = await bistListe(); getir = s => yh(s + ".IS"); }
  else { const h = fs.readFileSync("index.html", "utf8"), m = h.match(/RD_MIDAS_LISTE = new Set\("([^"]+)"/), es = { MANTRA:"OM", BEAMX:"BEAM" };
    L = m[1].split(",").filter(b => !/^(USDT|USDC|PYUSD|FDUSD|TUSD|DAI|EURI|USD1|PAXG|XAUT|BFUSD|USDE)$/.test(b)).map(b => es[b] || b); getir = b => bn(b + "USDT", MOD === "kripto" ? "1d" : "4h", MOD === "kripto" ? 1 : 2); }
  const q = [...L]; await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const s = q.shift(); const K = await getir(s); if(K && K.length > 260) D[s] = K; await bekle(100); } }));
  const IX = MOD === "bist" ? await yh("XU100.IS") : await bn("BTCUSDT", MOD === "kripto" ? "1d" : "4h", MOD === "kripto" ? 1 : 2); const II = hazirla(IX); D.__REJIM = new Map(IX.map((k, i) => [anah(k.t), k.c > II.s50[i]])); return D; }

// ---------- GOSTERGELER ----------
function hazirla(K){ const n = K.length, c = K.map(k => k.c), A = f => new Array(n).fill(NaN), sma = (x, w) => { const r = A(); let s = 0; for(let i = 0; i < n; i++){ s += x[i]; if(i >= w) s -= x[i - w]; if(i >= w - 1) r[i] = s/w; } return r; };
  const ema = (x, w) => { const r = A(), a = 2/(w + 1); let e = x[0]; for(let i = 0; i < n; i++){ e = i ? a*x[i] + (1 - a)*e : x[0]; r[i] = e; } return r; };
  const rsi = w => { const r = A(); let g = 0, l = 0; for(let i = 1; i < n; i++){ const d = c[i] - c[i - 1], G = Math.max(d, 0), L = Math.max(-d, 0); if(i <= w){ g += G/w; l += L/w; } else { g = (g*(w - 1) + G)/w; l = (l*(w - 1) + L)/w; } if(i >= w) r[i] = l === 0 ? 100 : 100 - 100/(1 + g/l); } return r; };
  const tr = K.map((k, i) => i ? Math.max(k.h - k.l, Math.abs(k.h - K[i - 1].c), Math.abs(k.l - K[i - 1].c)) : k.h - k.l);
  const s20 = sma(c, 20), sd = A(); for(let i = 19; i < n; i++){ let q = 0; for(let j = i - 19; j <= i; j++) q += (c[j] - s20[i])**2; sd[i] = Math.sqrt(q/20); }
  const bbw = s20.map((m, i) => 4*sd[i]/m), e12 = ema(c, 12), e26 = ema(c, 26), macd = e12.map((v, i) => v - e26[i]), sig = ema(macd, 9);
  const v = K.map(k => k.v), HI = K.map(k => k.h), LO = K.map(k => k.l), vA20 = A(), vA10 = A(), vA60 = A(), hh20 = A(), ll20 = A(), hh250 = A(), bbwMin = A(), nr7 = A();
  for(let i = 1; i < n; i++){ const W = (a, w, f) => { let r = f === "max" ? -Infinity : f === "min" ? Infinity : 0; for(let j = Math.max(0, i - w); j < i; j++) r = f === "max" ? Math.max(r, a[j]) : f === "min" ? Math.min(r, a[j]) : r + a[j]/w; return r; };
    if(i >= 60){ vA20[i] = W(v, 20); vA10[i] = W(v, 10); vA60[i] = W(v, 60); hh20[i] = W(HI, 20, "max"); ll20[i] = W(LO, 20, "min"); }
    if(i >= 250) hh250[i] = W(c, 250, "max"); if(i >= 140){ let m = Infinity; for(let j = i - 119; j <= i; j++) m = Math.min(m, bbw[j]); bbwMin[i] = m; }
    if(i >= 7){ let m = Infinity; for(let j = i - 6; j < i; j++) m = Math.min(m, K[j].h - K[j].l); nr7[i] = (K[i].h - K[i].l) < m ? 1 : 0; } }
  return { c, s5:sma(c, 5), s20, s50:sma(c, 50), s200:sma(c, 200), r2:rsi(2), r14:rsi(14), atr:sma(tr, 14), bbU:s20.map((m, i) => m + 2*sd[i]), bbL:s20.map((m, i) => m - 2*sd[i]), bbw, bbwMin, macd, sig, vA20, vA10, vA60, hh20, ll20, hh250, nr7 }; }
// ---------- UZMAN YONTEMLERI (hepsi i gunu kapanisinda bilinenle) ----------
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, sbH = { apikey:KEY, Authorization:"Bearer " + KEY };
const md = A => { const z = [...A].sort((a, b) => a - b); return z.length ? z[Math.floor(z.length/2)] : NaN; }, f1 = v => isFinite(v) ? (v > 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
(async () => {
  // ---------- 1) CANLI RADAR KARNESI ----------
  try{ let R = [], o = 0; while(true){ const r = await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.otoKayit&select=veri,created_at&order=created_at.asc&offset=${o}&limit=1000`, { headers:sbH }); const j = await r.json(); if(!Array.isArray(j)) { console.log("sb", JSON.stringify(j).slice(0, 200)); break; } R = R.concat(j); if(j.length < 1000) break; o += 1000; }
    console.log("satir", R.length, R[0] ? Object.keys(R[0].veri || {}).join(",").slice(0, 300) : ""); const V = R.map(x => x.veri).filter(v => v && !v.eski && v.net != null); console.log(`\n=== 1) RADAR CANLI KARNESI · ${V.length} kapanmis gozlem (eski surum haric) · ilk ${V[0] ? new Date(V[0].t).toISOString().slice(0, 16) : "-"} ===`);
    console.log("A = isik v2 cikisi (net), tepe = gozlem boyunca gorulen en yuksek (+), dip = en dusuk");
    for(const tur of ["ilk", "erken", "gec", null]){ const X = V.filter(v => tur ? v.tur === tur : true); if(!X.length) continue;
      console.log(`${(tur || "HEPSI").padEnd(6)} n${String(X.length).padEnd(5)} A ort ${f1(md(X.map(v => v.net)))} medyan / ${f1(X.reduce((t, v) => t + v.net, 0)/X.length)} ort · B ort ${f1(X.filter(v => v.netB != null).reduce((t, v) => t + v.netB, 0)/X.filter(v => v.netB != null).length)} · tepe >= +3: %${(X.filter(v => v.tepeY >= 3).length/X.length*100).toFixed(0)} · >= +5: %${(X.filter(v => v.tepeY >= 5).length/X.length*100).toFixed(0)} · >= +15: %${(X.filter(v => v.tepeY >= 15).length/X.length*100).toFixed(0)} · dip <= -10: %${(X.filter(v => v.dipY <= -10).length/X.length*100).toFixed(0)} · kazanan %${(X.filter(v => v.net > 0).length/X.length*100).toFixed(0)}`); }
    const G = {}; for(const v of V.filter(v => v.tur === "erken")){ const g = new Date(v.t + 3*3600e3).toISOString().slice(0, 10); (G[g] ||= []).push(v.net); }
    console.log("gun bazinda 'erken' sinyaller (her birine 250 TL girseydik, isik v2 ile):"); let top = 0; for(const [g, a] of Object.entries(G).sort()){ const tl = a.reduce((t, v) => t + 2.5*v, 0); top += tl; console.log(`  ${g}  ${String(a.length).padStart(3)} sinyal  ort ${f1(a.reduce((t, v) => t + v, 0)/a.length).padStart(8)}  gunluk ${tl >= 0 ? "+" : ""}${tl.toFixed(0)} TL   kumulatif ${top >= 0 ? "+" : ""}${top.toFixed(0)} TL`); } }catch(e){ console.log("radar karne hatasi", e.message); }
  if(process.env.SADECE1) return;
  // ---------- 2) BIST KASA SIMULASYONU ----------
  const D = await veri(); delete D.__REJIM; const H = Object.keys(D); const tg = t => new Date(t + 3*3600e3).toISOString().slice(0, 10), C = 0.0015;
  const kapanis = {}; for(const s of H){ kapanis[s] = new Map(D[s].map(k => [tg(k.t), k.c])); }
  const islem = { A:[], B:[] };
  for(const s of H){ const K = D[s], I = hazirla(K); for(let i = 260; i < K.length - 1; i++){ const k = K[i]; if(!(I.vA20[i] >= 2e7) || k.c > 350 || !(k.c > I.hh250[i] && k.v > 1.5*I.vA20[i])) continue; const e = K[i + 1].o; if(e >= k.c*1.095) continue; const hk = k.v/I.vA20[i], i0 = i + 1, n = K.length;
      { let cik = null; for(let j = i0; j < n && j <= i0 + 19; j++){ if(j > i0 && K[j].o >= e*1.08){ cik = [j, K[j].o]; break; } if(K[j].h >= e*1.08){ cik = [j, e*1.08]; break; } if(j === i0 + 19) cik = [j, K[j].c]; } islem.A.push({ s, sinyal:tg(k.t), giris:tg(K[i0].t), e, hk, cikG:cik ? tg(K[cik[0]].t) : null, cikF:cik?.[1] }); }
      { let cik = null; for(let j = i0; j < n; j++){ let dip = Infinity; for(let q = j - 10; q < j; q++) dip = Math.min(dip, K[q].l); const kir = j <= i0 + 2 ? K[j].c < I.hh250[i] : K[j].c < dip; if(kir && j + 1 < n){ cik = [j + 1, K[j + 1].o]; break; } if(j >= i0 + 119){ cik = [j, K[j].c]; break; } } islem.B.push({ s, sinyal:tg(k.t), giris:tg(K[i0].t), e, hk, cikG:cik ? tg(K[cik[0]].t) : null, cikF:cik?.[1] }); } } }
  const takvim = [...new Set(H.flatMap(s => D[s].map(k => tg(k.t))))].sort().filter(g => g >= "2023-01-01");
  function sim(plan, maxPoz, kasa0){ let nakit = kasa0; const acik = [], ay = {}; let gecen = 0, alinmadi = 0; const L = islem[plan], byG = {}; L.forEach(x => (byG[x.giris] ||= []).push(x));
    for(const g of takvim){
      for(let p = acik.length - 1; p >= 0; p--){ const x = acik[p]; if(x.t.cikG && x.t.cikG <= g){ nakit += x.lot*x.t.cikF*(1 - C); acik.splice(p, 1); gecen++; } }
      const ad = (byG[g] || []).sort((a, b) => b.hk - a.hk);
      for(const t of ad){ if(acik.length >= maxPoz) { alinmadi++; continue; } if(acik.some(x => x.t.s === t.s)) continue; const pay = nakit/(maxPoz - acik.length), lot = Math.floor(pay/(t.e*(1 + C))); if(lot < 1){ alinmadi++; continue; } nakit -= lot*t.e*(1 + C); acik.push({ t, lot }); }
      const ozk = nakit + acik.reduce((s, x) => s + x.lot*(kapanis[x.t.s].get(g) ?? x.t.e), 0); ay[g.slice(0, 7)] = ozk; }
    const ayl = Object.entries(ay), getiri = ayl.map(([m, v], i) => [m, (v/(i ? ayl[i - 1][1] : kasa0) - 1)*100]); return { getiri, son:ayl.at(-1)[1], gecen, alinmadi }; }
  console.log(`\n=== 2) BIST KASA SIMULASYONU · 1 yillik zirve + hacim kirilimi · sinyal ertesi acilis · maliyet %0,15 + %0,15 · tam lot · ayni anda en fazla N hisse · ayni gun en yuksek hacim katli once · 2023-01'den ===`);
  for(const plan of ["A", "B"]) for(const N of [1, 2, 3]) for(const kasa of [350, 3500]){ const r = sim(plan, N, kasa), G = r.getiri, tum = G.map(x => x[1]), son24 = G.filter(x => x[0] >= "2024-12").map(x => x[1]);
    console.log(`Plan ${plan} · en fazla ${N} hisse · kasa ${kasa} TL → ${r.son.toFixed(0)} TL · ${r.gecen} islem · ${G.length} ay: artida %${(tum.filter(v => v > 0).length/tum.length*100).toFixed(0)}, ort ${f1(tum.reduce((t, v) => t + v, 0)/tum.length)}, medyan ${f1(md(tum))}, en kotu ${f1(Math.min(...tum))}, en iyi ${f1(Math.max(...tum))} | son 24 ay: artida %${(son24.filter(v => v > 0).length/son24.length*100).toFixed(0)}, ort ${f1(son24.reduce((t, v) => t + v, 0)/son24.length)}, medyan ${f1(md(son24))}`); 
    if(kasa === 350 && N === 2) console.log("   aylar: " + G.map(([m, v]) => `${m.slice(2)} ${v >= 0 ? "+" : ""}${v.toFixed(0)}`).join(" · ")); }
  const X = await yh("XU100.IS"), xa = {}; X.forEach(k => xa[tg(k.t).slice(0, 7)] = k.c); const xe = Object.entries(xa).filter(([m]) => m >= "2022-12"), xg = xe.slice(1).map(([m, v], i) => (v/xe[i][1] - 1)*100);
  console.log(`karsilastirma XU100 (TL, 2023-01'den): ${xg.length} ay artida %${(xg.filter(v => v > 0).length/xg.length*100).toFixed(0)}, ort ${f1(xg.reduce((t, v) => t + v, 0)/xg.length)}`); })();
