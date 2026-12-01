// GECICI: AKIS testi tur 2 (GPT tasarimi). Karar anlari: her 4 saatte bir (00,04,...,20 UTC). Giris: karar anindan sonraki saatin acilisi (elle gecikme <= 1 sa).
// B: son 24 saatin akis dengesi 2*B/Q-1 (kline taker alis / toplam), coinin onceki 30 gunluk (180 adet 4 saatlik) dagilimina gore yuzdelik. Veri: 1 sa mum, ~6 ay.
// C: ayni olcum sadece buyuk islemlerle: islem tutari > coinin ONCEKI AY aggTrades tutarlarinin 99. yuzdeligi (sabit $ yok). Veri: aggTrades Eylul (esik) + Ekim (test).
// Sonuc: 24 sa (birincil), 4 sa (ikincil), +%7/-%7 (96 sa) net. Kontrol: ayni anda, son 24 sa getirisi ayni ucte birlik dilimde, sinyalsiz rastgele coin.
const { execSync } = require("node:child_process"), fs = require("node:fs"), readline = require("node:readline");
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, BN = "https://data-api.binance.vision", H1 = 36e5, MAL = .75;
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", bekle = ms => new Promise(r => setTimeout(r, ms));
let tohum = 31; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
const boot = m => { if(m.length < 8) return [NaN, NaN]; const B = []; for(let b = 0; b < 2000; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < 4 && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B.push(ort(s)); } B.sort((a, b) => a - b); return [B[50], B[1949]]; };
function rap(ad, X){ if(X.length < 20) return console.log(`${ad.padEnd(46)} n${X.length} (az)`); const parca = []; for(const [k, kad, mal] of [["r24", "24sa", 0], ["r4", "4sa", 0], ["r77", "+7/-7 net", MAL]]){ const G = {}, GD = {}; for(const x of X){ const v = x.R[k]*100 - mal; (G[x.gun] = G[x.gun] || []).push(v); if(x.K) (GD[x.gun] = GD[x.gun] || []).push(v - (x.K[k]*100 - mal)); }
    const g = Object.keys(G).sort(), m = g.map(z => ort(G[z])), dm = Object.keys(GD).sort().map(z => ort(GD[z])), h = Math.floor(dm.length/2), ci = boot(dm); parca.push(`${kad} ${f2(ort(m))} fark ${f2(ort(dm))} [${f2(ci[0])},${f2(ci[1])}] (yarilar ${f2(ort(dm.slice(0, h)))}/${f2(ort(dm.slice(h)))})`); }
  console.log(`${ad.padEnd(46)} n${String(X.length).padEnd(5)} ${new Set(X.map(x => x.gun)).size} gun · ${parca.join(" · ")}`); }
(async () => { const t0 = Date.now();
  const tr = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(), TR = new Set(tr[0].veri.L);
  const tk = await j(`${BN}/api/v3/ticker/24hr`), SY = tk.filter(x => x.symbol.endsWith("USDT") && TR.has(x.symbol.slice(0, -4)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|WBTC|RWUSD)USDT$/.test(x.symbol) && !/B?USDT$/.test(x.symbol.replace(/USDT$/, "") + "") === false).sort((a, b) => b.quoteVolume - a.quoteVolume).slice(10, 90).map(x => x.symbol).filter(s => !/[A-Z]{2,6}BUSDT$/.test(s) || /^(BNB|BOME|BLUR|BB|BIO|BABY)/.test(s));
  // ---------- B: 1 saatlik mumlar ~200 gun ----------
  const D = {}, q = [...SY], son = Math.floor(Date.now()/H1)*H1, bas = son - 200*864e5;
  await Promise.all(Array.from({ length:5 }, async () => { while(q.length){ const s = q.shift(); try{ let t = bas, A = []; while(t < son){ const r = await j(`${BN}/api/v3/klines?symbol=${s}&interval=1h&startTime=${t}&limit=1000`); if(!Array.isArray(r) || !r.length) break; A = A.concat(r.filter(k => +k[6] < Date.now())); t = +r[r.length - 1][0] + H1; if(r.length < 1000) break; await bekle(50); }
        if(A.length > 2500){ const K = { t:A.map(k => +k[0]), o:A.map(k => +k[1]), h:A.map(k => +k[2]), l:A.map(k => +k[3]), c:A.map(k => +k[4]), q:A.map(k => +k[7]), b:A.map(k => +k[10]) }; K.ix = new Map(K.t.map((x, i) => [x, i])); D[s] = K; } }catch(e){} } }));
  const C = Object.keys(D); console.log(`B verisi ${C.length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const sonuc = (K, i) => { const i0 = i + 1; if(i0 + 96 > K.t.length || K.t[i0 + 95] - K.t[i0] !== 95*H1) return null; const g = K.o[i0]; let r77 = null; for(let k = i0; k < i0 + 96; k++){ if(K.l[k] <= g*.93){ r77 = Math.min(K.o[k], g*.93)/g - 1; break; } if(K.h[k] >= g*1.07){ r77 = Math.max(K.o[k], g*1.07)/g - 1; break; } } return { r4:K.c[i0 + 3]/g - 1, r24:K.c[i0 + 23]/g - 1, r77:(r77 ?? K.c[i0 + 95]/g - 1) }; };
  // her coin: 4 saatte bir akis(24s) serisi ve yuzdelik
  const OZ = {}; for(const s of C){ const K = D[s], n = K.t.length; const P = { q:[0], b:[0] }; for(let i = 0; i < n; i++){ P.q.push(P.q[i] + K.q[i]); P.b.push(P.b[i] + K.b[i]); } const ak = i => { const Q = P.q[i + 1] - P.q[i - 23], B = P.b[i + 1] - P.b[i - 23]; return Q > 0 ? 2*B/Q - 1 : null; };
    const L = []; for(let i = 24; i < n; i++){ if(new Date(K.t[i] + H1).getUTCHours() % 4) continue; const a = ak(i); if(a == null) continue; L.push({ i, a }); }
    for(let k = 0; k < L.length; k++){ const W = L.slice(Math.max(0, k - 180), k).map(x => x.a); if(W.length < 90) continue; L[k].p = W.filter(x => x < L[k].a).length/W.length; L[k].r24g = K.c[L[k].i]/K.c[L[k].i - 24] - 1; } OZ[s] = new Map(L.filter(x => x.p != null).map(x => [K.t[x.i], x])); }
  const zam = [...new Set(C.flatMap(s => [...OZ[s].keys()]))].sort((a, b) => a - b); const SB_ = { ust:[], alt:[] }, sonS = {};
  for(const t of zam){ const L = C.filter(s => OZ[s].has(t)).map(s => ({ s, ...OZ[s].get(t) })); if(L.length < 20) continue; const r = L.map(x => x.r24g).sort((a, b) => a - b), t1 = r[Math.floor(r.length/3)], t2 = r[Math.floor(2*r.length/3)], dil = v => v < t1 ? 0 : v < t2 ? 1 : 2;
    for(const x of L){ const tip = x.p >= .9 ? "ust" : x.p <= .1 ? "alt" : null; if(!tip) continue; const key = x.s + tip; if(sonS[key] && t - sonS[key] < 24*H1) continue; sonS[key] = t; const R = sonuc(D[x.s], x.i); if(!R) continue;
      const ad = L.filter(y => y.s !== x.s && y.p > .1 && y.p < .9 && dil(y.r24g) === dil(x.r24g)); let K = null; for(let d = 0; d < 8 && ad.length && !K; d++){ const y = ad[Math.floor(rnd()*ad.length)]; K = sonuc(D[y.s], y.i); }
      SB_[tip].push({ s:x.s, t, gun:new Date(t + 3*H1).toISOString().slice(0, 10), R, K, r24g:x.r24g }); } }
  console.log("\n== B: GENEL AKIS (son 24 sa agresif alici payi, coinin kendi 30 gunune gore) · kontrol: ayni anda ayni 24 sa getiri diliminde ==");
  rap("B ust %10 (alici baskisi yuksek)", SB_.ust); rap("  ... ve 24 sa getiri < +%5 (henuz kosmamis)", SB_.ust.filter(x => x.r24g < .05)); rap("B alt %10 (satici baskisi)", SB_.alt);
  const yari = Math.floor(zam.length/2); console.log(`B donem ${new Date(zam[0]).toISOString().slice(0, 10)} → ${new Date(zam[zam.length - 1]).toISOString().slice(0, 10)}`);
  // ---------- C: aggTrades, esik = Eylul 99. yuzdelik, test Ekim ----------
  fs.mkdirSync("/tmp/ag", { recursive:true }); const CC = C.slice(0, 45), BIG = {};
  for(const s of CC){ try{ const H = new Map(); let esik = null;
      for(const ay of ["2026-09", "2026-10"]){ const f = `/tmp/ag/${s}-${ay}.zip`; execSync(`curl -sfL -o ${f} https://data.binance.vision/data/spot/monthly/aggTrades/${s}/${s}-aggTrades-${ay}.zip`, { timeout:300000 }); execSync(`unzip -o -q ${f} -d /tmp/ag/`); fs.unlinkSync(f); const csv = `/tmp/ag/${s}-aggTrades-${ay}.csv`;
        if(ay === "2026-09"){ const T = []; const rl = readline.createInterface({ input:fs.createReadStream(csv), crlfDelay:Infinity }); let k = 0; for await (const sat of rl){ const p = sat.split(","); const u = +p[1]*+p[2]; if(u > 0 && (k++ % 3 === 0)) T.push(u); } T.sort((a, b) => a - b); esik = T[Math.floor(T.length*.99)]; }
        else { const rl = readline.createInterface({ input:fs.createReadStream(csv), crlfDelay:Infinity }); for await (const sat of rl){ const p = sat.split(","); const u = +p[1]*+p[2]; if(!(u >= esik)) continue; let t = +p[5]; if(t > 1e14) t = Math.floor(t/1000); const sa = Math.floor(t/H1)*H1, al = p[6] === "False" || p[6] === "false"; const r = H.get(sa) || [0, 0]; if(al) r[0] += u; r[1] += u; H.set(sa, r); } }
        fs.unlinkSync(csv); }
      BIG[s] = { H, esik }; process.stdout.write("."); }catch(e){ process.stdout.write("x"); } }
  console.log(`\nC verisi ${Object.keys(BIG).length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const ekBas = Date.parse("2026-10-01T00:00:00Z"), ekSon = Date.parse("2026-11-01T00:00:00Z"), CK = Object.keys(BIG), OZC = {};
  for(const s of CK){ const K = D[s]; if(!K) continue; const L = []; for(let t = ekBas + 24*H1; t < ekSon; t += 4*H1){ const i = K.ix.get(t - H1); if(i == null) continue; let a = 0, tt = 0; for(let h = 0; h < 24; h++){ const r = BIG[s].H.get(t - (h + 1)*H1); if(r){ a += r[0]; tt += r[1]; } } if(tt <= 0) continue; L.push({ t, i, a:2*a/tt - 1, r24g:K.c[i]/K.c[i - 24] - 1, pB:OZ[s].get(K.t[i])?.p ?? null }); }
    for(let k = 0; k < L.length; k++){ const W = L.slice(Math.max(0, k - 60), k).map(x => x.a); if(W.length < 30) continue; L[k].p = W.filter(x => x < L[k].a).length/W.length; } OZC[s] = new Map(L.filter(x => x.p != null).map(x => [x.t, x])); }
  const zC = [...new Set(Object.values(OZC).flatMap(m => [...m.keys()]))].sort((a, b) => a - b), SC = { ust:[], ustBdegil:[], alt:[] }, sonC = {};
  for(const t of zC){ const L = Object.keys(OZC).filter(s => OZC[s].has(t)).map(s => ({ s, ...OZC[s].get(t) })); if(L.length < 15) continue; const r = L.map(x => x.r24g).sort((a, b) => a - b), t1 = r[Math.floor(r.length/3)], t2 = r[Math.floor(2*r.length/3)], dil = v => v < t1 ? 0 : v < t2 ? 1 : 2;
    for(const x of L){ const tip = x.p >= .9 ? "ust" : x.p <= .1 ? "alt" : null; if(!tip) continue; const key = x.s + tip; if(sonC[key] && t - sonC[key] < 24*H1) continue; sonC[key] = t; const R = sonuc(D[x.s], x.i); if(!R) continue;
      const ad = L.filter(y => y.s !== x.s && y.p > .1 && y.p < .9 && dil(y.r24g) === dil(x.r24g)); let K = null; for(let d = 0; d < 8 && ad.length && !K; d++){ const y = ad[Math.floor(rnd()*ad.length)]; K = sonuc(D[y.s], y.i); }
      const o = { s:x.s, t, gun:new Date(t + 3*H1).toISOString().slice(0, 10), R, K }; SC[tip].push(o); if(tip === "ust" && (x.pB == null || x.pB < .9)) SC.ustBdegil.push(o); } }
  console.log("\n== C: BUYUK ISLEM AKISI (coinin onceki ay 99. yuzdelik ustu islemler) · Ekim 2026 ==");
  rap("C ust %10 (balinalar agresif aliyor)", SC.ust); rap("  ... ve genel akis (B) ust %10'da DEGIL", SC.ustBdegil); rap("C alt %10 (balinalar agresif satiyor)", SC.alt);
  console.log("ayni donemde B (Ekim):"); rap("B ust %10 · Ekim", SB_.ust.filter(x => x.t >= ekBas && x.t < ekSon)); rap("B alt %10 · Ekim", SB_.alt.filter(x => x.t >= ekBas && x.t < ekSon));
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
