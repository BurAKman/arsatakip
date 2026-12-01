// GECICI: (1) GPT'nin B cikisi: yarisi +%7'de, kalan yarisi "tamamlanmis son iki 4 saatlik mumun dibi" iz suren stopla (yalniz yukari), en gec 10 gun.
// A = tamami +%7 / -%7 / 96 saat. Ayni girisler, ayni maliyet (%0,75). (2) Buyuk sicrama (96 saatte +%20 ve +%50 gorme) onceden tahmin edilebilir mi?
const fs = require("fs"); let src = fs.readFileSync("bot/piyasa-bot.js", "utf8"); src = src.slice(0, src.indexOf("async function buyukGun("));
const BOT = new Function("require", "process", src + "\nreturn { gbEgit, gbTahmin, bgOz, bgKl, binanceTrSet };")(require, process);
const BN = "https://data-api.binance.vision", H1 = 36e5, GUN = 240, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
let tohum = 5; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648; Math.random = rnd;
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(800); } } }
async function kl(sem, bas, son){ const R = []; let s = bas; while(s < son){ const r = await j(`${BN}/api/v3/klines?symbol=${sem}&interval=1h&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r) if(+m[6] < Date.now()) R.push(m); s = +r[r.length - 1][0] + H1; if(r.length < 1000) break; } return R; }
function cikis(K, i){ const n = K.t.length; if(i + 241 >= n) return null; const p0 = K.o[i + 1], T = p0*1.07, ST = p0*.93; let A = null, B = null, yarim = false, iz = 0, maks = 0;
  const iki4 = k => { // k. mumun kapanisi itibariyle tamamlanmis son iki 4 saatlik blogun en dusugu (UTC 0,4,8.. hizali)
    const sonBlokBitis = Math.floor((K.t[k] + H1)/(4*H1))*4*H1; let lo = Infinity; for(let q = k; q >= Math.max(0, k - 12); q--){ if(K.t[q] >= sonBlokBitis) continue; if(K.t[q] < sonBlokBitis - 8*H1) break; lo = Math.min(lo, K.l[q]); } return lo; };
  for(let k = i + 1; k <= i + 240; k++){ maks = Math.max(maks, K.h[k]/p0 - 1);
    if(A == null && k <= i + 96){ if(K.l[k] <= ST) A = -7; else if(K.h[k] >= T) A = 7; else if(k === i + 96) A = (K.c[k]/p0 - 1)*100; }
    if(B == null){ if(!yarim){ if(K.l[k] <= ST){ B = -7; } else if(K.h[k] >= T){ yarim = true; iz = iki4(k); if(K.l[k] <= iz) B = .5*7 + .5*(iz/p0 - 1)*100; } else if(k === i + 96){ B = (K.c[k]/p0 - 1)*100; } }
      else { if(K.l[k] <= iz){ B = .5*7 + .5*(Math.min(iz, K.o[k])/p0 - 1)*100; } else { iz = Math.max(iz, iki4(k)); if(k === i + 240) B = .5*7 + .5*(K.c[k]/p0 - 1)*100; } } }
    if(A != null && B != null && k > i + 96) break; }
  let m96 = 0; for(let k = i + 1; k <= i + 96; k++) m96 = Math.max(m96, K.h[k]/p0 - 1);
  return { A:A - .75, B:B - .75, m96 }; }
(async () => { const t0 = Date.now(), SON = Math.floor(Date.now()/H1)*H1, BAS = SON - GUN*864e5;
  const TR = await BOT.binanceTrSet(); const T = await j(`${BN}/api/v3/ticker/24hr`);
  const SY = T.filter(x => /USDT$/.test(x.symbol) && TR.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 3e5 && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)USDT$/.test(x.symbol)).map(x => x.symbol);
  const BT = BOT.bgKl(await kl("BTCUSDT", BAS - 60*864e5, SON)), bix = new Map(BT.t.map((t, i) => [t, i])), S = [];
  await Promise.all(Array.from({ length:6 }, async () => { while(SY.length){ const s = SY.shift(); let K; try{ K = BOT.bgKl(await kl(s, BAS, SON)); }catch(e){ continue; } const n = K.t.length;
      for(let i = 199; i + 241 < n; i += 3){ const bi = bix.get(K.t[i]); if(bi == null) continue; const x = BOT.bgOz(K, i, BT, bi); if(!x) continue; const c = cikis(K, i); if(!c) continue;
        S.push({ t:K.t[i], g:new Date(K.t[i] + 3*H1).toISOString().slice(0, 10), b:s.slice(0, -4), x, ...c, j20:c.m96 >= .2 ? 1 : 0, j10:c.m96 >= .1 ? 1 : 0, j50:c.m96 >= .5 ? 1 : 0 }); } } }));
  S.sort((a, b) => a.t - b.t); console.log(`ornek ${S.length} · ${S[0].g} → ${S[S.length - 1].g} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const rap = (ad, X) => { if(X.length < 20) return console.log(`  ${ad}: az (${X.length})`); const h = Math.floor(X.length/2), enB = X.reduce((m, s) => Math.max(m, s.B), -1e9), enA = X.reduce((m, s) => Math.max(m, s.A), -1e9), sA = X.reduce((t, s) => t + s.A, 0), sB = X.reduce((t, s) => t + s.B, 0);
    console.log(`  ${ad.padEnd(34)} n${String(X.length).padEnd(6)} A ${f2(ort(X.map(s => s.A)))} (yarilar ${f2(ort(X.slice(0, h).map(s => s.A)))}/${f2(ort(X.slice(h).map(s => s.A)))}) · B ${f2(ort(X.map(s => s.B)))} (yarilar ${f2(ort(X.slice(0, h).map(s => s.B)))}/${f2(ort(X.slice(h).map(s => s.B)))}) · B-A ${f2(ort(X.map(s => s.B - s.A)))} · en iyi tek islem cikinca A ${f2((sA - enA)/(X.length - 1))} B ${f2((sB - enB)/(X.length - 1))} · 96 sa'te +%10 %${(ort(X.map(s => s.j10))*100).toFixed(0)} +%20 %${(ort(X.map(s => s.j20))*100).toFixed(1)} +%50 %${(ort(X.map(s => s.j50))*100).toFixed(2)}`); };
  console.log("\n== (1) A vs B (islem basi net, maliyet dahil) =="); rap("tum anlar", S); rap("radar-erken benzeri (hacim 4x, 4s +%6-40)", S.filter(s => s.x[19] === 1)); rap("hacim 2 saat >= 3x", S.filter(s => s.x[5] >= 3)); rap("24 saatte +%10 ustu", S.filter(s => s.x[2] >= .1));
  // (2) buyuk sicrama tahmini: GB, etiket = 96 saatte +%20 gorme; yuruyen pencere 3 kat
  console.log("\n== (2) BUYUK SICRAMA (96 saat icinde +%20) tahmini, yuruyen pencere ==");
  const tA = S[0].t, tZ = S[S.length - 1].t, dil = q => tA + (tZ - tA)*q, TOP = { 1:[], 2:[], 5:[] };
  for(const [q0, q1] of [[.5, .667], [.667, .833], [.833, 1.001]]){ const Tr = S.filter(s => s.t < dil(q0) - 4*864e5), Te = S.filter(s => s.t >= dil(q0) && s.t < dil(q1)); const sub = Tr.length > 180000 ? Tr.filter(() => rnd() < 180000/Tr.length) : Tr;
    const M = BOT.gbEgit(sub.map(s => s.x), sub.map(s => s.j20), { T:150, d:3, lr:.06, minY:200 }); const pt = sub.map(s => BOT.gbTahmin(M, s.x)).sort((a, b) => a - b); for(const s of Te) s.p = BOT.gbTahmin(M, s.x);
    const tb = ort(Te.map(s => s.j20)); let sat = `  kat ${Te[0].g}: taban +%20 orani %${(tb*100).toFixed(1)}`;
    for(const k of [1, 2, 5]){ const e = pt[Math.floor(pt.length*(1 - k/100))], X = Te.filter(s => s.p >= e); TOP[k].push(...X); sat += ` · ust %${k}: n${X.length} +%20 %${(ort(X.map(s => s.j20))*100).toFixed(1)} A ${f2(ort(X.map(s => s.A)))} B ${f2(ort(X.map(s => s.B)))}`; }
    console.log(sat + ` · onem ${M.onemG.map((v, f) => [["m1","m4","m24","m72","m168","hacim2s","hacim24s","oyn24","oyn168","tepeden7","dipten7","konum200","alici6","logHacim","btc4","btc24","btcOrt50","saat","gun","erken","btcGor24","aralik24","islem2s"][f], v]).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([a, v]) => `${a} ${v.toFixed(0)}`).join(", ")}`); }
  for(const k of [1, 2, 5]) rap(`3 kat birlikte, model ust %${k}`, TOP[k].sort((a, b) => a.t - b.t));
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })().catch(e => console.log("HATA", e.stack));
