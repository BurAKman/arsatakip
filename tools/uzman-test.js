// GECICI: "uzman yontemleri" geriye donuk testi. node tools/uzman-test.js bist|kripto|kripto4s
// Karar: mum kapanisinda (o mumun verisiyle), giris SONRAKI mumun acilisi. Hedef/stop ayni mumda ikisi de degerse STOP sayilir (temkinli).
// Kalibrasyon: once yari (EGITIM) icinde en iyi hedef/stop/sure secilir, sonra yari (SINAV) sadece raporlanir. Kontrol: ayni kurallarla rastgele giris (tum uygun gunler).
const fs = require("fs"), MOD = process.argv[2] || "bist", UA = { headers:{ "User-Agent":"Mozilla/5.0" } }, bekle = ms => new Promise(r => setTimeout(r, ms));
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
const Y = {
  "RSI2 asiri satim + uzun trend (Connors)": (K, I, i) => I.r2[i] < 10 && K[i].c > I.s200[i],
  "RSI2 < 5 (trend sartsiz)": (K, I, i) => I.r2[i] < 5,
  "Bollinger alt bant donusu": (K, I, i) => K[i - 1].c < I.bbL[i - 1] && K[i].c > I.bbL[i] && K[i].c > K[i].o,
  "Sert dusus sonrasi yutan mum (tepki)": (K, I, i) => K[i].c/K[i - 5].c - 1 < (MOD === "bist" ? -.15 : -.25) && K[i].c > K[i - 1].h,
  "3 kirmizi + 20g dipte cekic": (K, I, i) => { const k = K[i], g = Math.abs(k.c - k.o), alt = Math.min(k.o, k.c) - k.l; return K[i - 1].c < K[i - 2].c && K[i - 2].c < K[i - 3].c && K[i - 3].c < K[i - 4].c && k.l <= I.ll20[i] && alt > 2*Math.max(g, (k.h - k.l)*.05) && (k.c - k.l) > .66*(k.h - k.l); },
  "20g zirve kirilimi + 2x hacim (Turtle)": (K, I, i) => K[i].c > I.hh20[i] && K[i].v > 2*I.vA20[i],
  "1 yillik zirve kirilimi + hacim": (K, I, i) => K[i].c > I.hh250[i] && K[i].v > 1.5*I.vA20[i],
  "Bollinger sikisma kirilimi (TTM/VCP)": (K, I, i) => I.bbw[i - 1] <= I.bbwMin[i - 1]*1.1 && K[i].c > I.bbU[i] && K[i].v > 1.5*I.vA20[i],
  "Trendde geri cekilme (RSI14 40 ustune)": (K, I, i) => K[i].c > I.s50[i] && I.s50[i] > I.s200[i] && I.r14[i - 1] < 40 && I.r14[i] >= 40,
  "MACD sifir alti kesisim": (K, I, i) => I.macd[i] < 0 && I.macd[i - 1] < I.sig[i - 1] && I.macd[i] > I.sig[i],
  "Altin kesisim (50/200)": (K, I, i) => I.s50[i - 1] < I.s200[i - 1] && I.s50[i] >= I.s200[i],
  "Bosluklu acilis tutundu + 3x hacim": (K, I, i) => K[i].o/K[i - 1].c - 1 > .03 && K[i].c > K[i].o && K[i].v > 3*I.vA20[i] && (MOD !== "bist" || K[i].c/K[i - 1].c < 1.095),
  "NR7 kirilimi trend icinde": (K, I, i) => I.nr7[i - 1] === 1 && K[i].c > K[i - 1].h && K[i].c > I.s50[i],
  "Hacim kurudu sonra patladi (birikim)": (K, I, i) => I.vA10[i] < .6*I.vA60[i] && K[i].v > 3*I.vA20[i] && K[i].c/K[i - 1].c > 1.03,
  "Dip + RSI14 uyumsuzluk (pozitif diverjans)": (K, I, i) => { if(!(K[i].l <= I.ll20[i] && K[i].c > K[i].o)) return false; let j = -1; for(let q = i - 5; q >= i - 30; q--) if(K[q].l <= I.ll20[q] && I.r14[q] < 35){ j = q; break; } return j > 0 && K[i].l < K[j].l && I.r14[i] > I.r14[j] + 5; },
};
// ---------- SONUC ----------
function sonuc(K, i, hed, stp, H){ const e = K[i + 1].o, T = e*(1 + hed), S = e*(1 - stp); for(let j = i + 1; j <= i + H && j < K.length; j++){ const k = K[j];
    if(j > i + 1 && k.o <= S) return { hit:0, r:k.o/e - 1 }; if(j > i + 1 && k.o >= T) return { hit:1, r:k.o/e - 1 };
    if(k.l <= S) return { hit:0, r:-stp }; if(k.h >= T) return { hit:1, r:hed }; } const j = Math.min(i + H, K.length - 1); return { hit:0, r:K[j].c/e - 1, sure:1 }; }
(async () => { const t0 = Date.now(), D = await veri(), REJ = D.__REJIM; delete D.__REJIM; const H = Object.keys(D); for(const y of Object.keys(Y)){ const f = Y[y]; Y[y + " +REJIM"] = (K, I, i) => REJ.get(anah(K[i].t)) === true && f(K, I, i); } console.log(`MOD ${MOD} · veri ${H.length} sembol · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const tAll = H.flatMap(s => D[s].map(k => k.t)).sort((a, b) => a - b), BOL = AYAR.BOL ? Date.parse(AYAR.BOL) : tAll[Math.floor(tAll.length*.55)];
  console.log(`donem ${new Date(tAll[0]).toISOString().slice(0, 10)} → ${new Date(tAll.at(-1)).toISOString().slice(0, 10)} · EGITIM < ${new Date(BOL).toISOString().slice(0, 10)} ≤ SINAV · maliyet %${AYAR.M*100}`);
  const KOMB = []; for(const h of AYAR.HED) for(const s of AYAR.STP) for(const u of AYAR.SURE) KOMB.push([h, s, u]); const Hmax = Math.max(...AYAR.SURE, AYAR.VUR[0]);
  const top = Object.fromEntries([...Object.keys(Y), "RASTGELE (tum uygun gunler)", "RASTGELE +REJIM"].map(k => [k, { E:KOMB.map(() => []), S:KOMB.map(() => []), vurE:[], vurS:[], n:[0, 0], gun:[new Set(), new Set()], yil:{} }]));
  for(const s of H){ const K = D[s], I = hazirla(K);
    for(let i = 251; i < K.length - Hmax - 1; i++){ const k = K[i]; if(!(I.vA20[i] >= (MOD === "bist" ? 2e7 : 5e5))) continue; if(MOD === "bist" && (k.c > 350 || K[i + 1].o >= k.c*1.095)) continue;
      const rj = REJ.get(anah(k.t)) === true, yari = K[i + 1].t < BOL ? 0 : 1, uyan = Object.keys(Y).filter(y => { try{ return Y[y](K, I, i); }catch(e){ return false; } }); if(i % 2 === 0) uyan.push("RASTGELE (tum uygun gunler)"); if(i % 2 === 0 && rj) uyan.push("RASTGELE +REJIM"); if(!uyan.length) continue;
      const R = KOMB.map(([h, st, u]) => sonuc(K, i, h, st, u)); let mx = 0; for(let j = i + 1; j <= i + AYAR.VUR[0]; j++) mx = Math.max(mx, K[j].h); const vur = mx/K[i + 1].o >= AYAR.VUR[1] ? 1 : 0, yil = new Date(K[i + 1].t).getUTCFullYear(), stdI = KOMB.findIndex(x => x.join() === AYAR.STD.join());
      for(const y of uyan){ const T = top[y]; T.n[yari]++; T.gun[yari].add(Math.floor(k.t/864e5)); (yari ? T.vurS : T.vurE).push(vur); R.forEach((r, j) => (yari ? T.S : T.E)[j].push(r)); (T.yil[yil] ||= []).push(R[stdI].r - AYAR.M); } } }
  const ozet = A => ({ n:A.length, hit:ort(A.map(x => x.hit)), r:ort(A.map(x => x.r)) - AYAR.M }), RG = top["RASTGELE (tum uygun gunler)"], stdI = KOMB.findIndex(x => x.join() === AYAR.STD.join()), kad = k => `+${k[0]*100}%/${k[1] > 1 ? "stopsuz" : "-" + k[1]*100 + "%"}/${k[2]}${MOD === "kripto4s" ? "mum" : "g"}`;
  const tablo = [];
  for(const [ad, T] of Object.entries(top)){ let en = -1, enR = -Infinity; KOMB.forEach((k, j) => { const o = ozet(T.E[j]); if(o.n >= 30 && o.r > enR){ enR = o.r; en = j; } }); if(en < 0) en = stdI;
    const sE = ozet(T.E[stdI]), sS = ozet(T.S[stdI]), bE = ozet(T.E[en]), bS = ozet(T.S[en]), rbS = ozet((ad.endsWith("+REJIM") ? top["RASTGELE +REJIM"] : RG).S[en]), vurL = ort(T.vurS.concat(T.vurE))/ort(RG.vurS.concat(RG.vurE));
    tablo.push({ ad, nE:T.n[0], nS:T.n[1], gunS:T.gun[1].size, sE, sS, kom:kad(KOMB[en]), bE, bS, rbS, vur:ort(T.vurS.concat(T.vurE)), vurL, yil:Object.entries(T.yil).map(([y, a]) => `${y}:${p(ort(a))}(${a.length})`).join(" ") }); }
  const rg = tablo.find(t => t.ad.startsWith("RASTGELE"));
  console.log(`\n=== A) STANDART kural ${kad(AYAR.STD)} · isabet = sure dolmadan hedefe degdi · net ort. (maliyet dusulmus) ===`);
  console.log("yontem".padEnd(52) + "n egit/sinav  isabetE  ortE    isabetS  ortS    | yillar (net ort.)");
  for(const t of tablo) console.log(t.ad.padEnd(52) + `${String(t.nE).padStart(6)}/${String(t.nS).padEnd(6)} %${(t.sE.hit*100).toFixed(0).padStart(3)}  ${p(t.sE.r).padStart(7)}  %${(t.sS.hit*100).toFixed(0).padStart(3)}  ${p(t.sS.r).padStart(7)}  | ${t.yil}`);
  console.log(`\n=== B) EGITIMDE EN IYI hedef/stop/sure secildi → SINAVDA ne yapti (yanina ayni kuralla rastgele giris) ===`);
  console.log("yontem".padEnd(52) + "secilen kural           egitim(isb/ort)   SINAV(isb/ort)   rastgele-SINAV   fark   sinav gun");
  for(const t of tablo) console.log(t.ad.padEnd(52) + t.kom.padEnd(24) + `%${(t.bE.hit*100).toFixed(0)} ${p(t.bE.r)}`.padEnd(18) + `%${(t.bS.hit*100).toFixed(0)} ${p(t.bS.r)} (n${t.bS.n})`.padEnd(17) + `%${(t.rbS.hit*100).toFixed(0)} ${p(t.rbS.r)}`.padEnd(17) + p(t.bS.r - t.rbS.r).padEnd(8) + t.gunS);
  console.log(`\n=== C) VURGUN: girişten sonraki ${AYAR.VUR[0]} ${MOD === "kripto4s" ? "mum" : "gün"} içinde +%${Math.round((AYAR.VUR[1] - 1)*100)} görme olasılığı (rastgele girise gore kat) ===`);
  for(const t of [...tablo].sort((a, b) => b.vurL - a.vurL)) console.log(t.ad.padEnd(52) + `%${(t.vur*100).toFixed(2).padStart(6)}  x${t.vurL.toFixed(2)}`);
  // tum kombinasyonlarda "5'te 3" isabet + pozitif beklenti: sinavda tutan var mi (egitimde de tutmus olmali)
  console.log(`\n=== D) "5'te 3" filtresi: EGITIM ve SINAVDA isabet >= %60 VE net ort >= +%0,5 VE rastgeleden en az 0,5 puan iyi (n>=30) · rastgele veride bu esik bos cikiyor ===`); let say = 0;
  for(const [ad, T] of Object.entries(top)){ if(ad.startsWith("RASTGELE")) continue; KOMB.forEach((k, j) => { const e = ozet(T.E[j]), s = ozet(T.S[j]), r = ozet((ad.endsWith("+REJIM") ? top["RASTGELE +REJIM"] : RG).S[j]); if(e.n >= 30 && s.n >= 30 && e.hit >= .6 && s.hit >= .6 && e.r >= .005 && s.r >= .005 && s.r - r.r >= .005){ say++; console.log(`${ad.padEnd(52)} ${kad(k).padEnd(24)} E %${(e.hit*100).toFixed(0)} ${p(e.r)} · S %${(s.hit*100).toFixed(0)} ${p(s.r)} n${s.n} · rastgele S %${(r.hit*100).toFixed(0)} ${p(r.r)}`); } }); }
  if(!say) console.log("yok");
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
