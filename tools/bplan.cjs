// GECICI: (1) GPT'nin B cikisi: yarisi +%7'de, kalan yarisi "tamamlanmis son iki 4 saatlik mumun dibi" iz suren stopla (yalniz yukari), en gec 10 gun.
// A = tamami +%7 / -%7 / 96 saat. Ayni girisler, ayni maliyet (%0,75). (2) Buyuk sicrama (96 saatte +%20 ve +%50 gorme) onceden tahmin edilebilir mi?
const fs = require("fs"); let src = fs.readFileSync("bot/piyasa-bot.js", "utf8"); src = src.slice(0, src.indexOf("async function buyukGun("));
const BOT = new Function("require", "process", src + "\nreturn { gbEgit, gbTahmin, bgOz, bgKl, binanceTrSet };")(require, process);
const BN = "https://data-api.binance.vision", H1 = 36e5, GUN = 240, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
let tohum = 5; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648; Math.random = rnd;
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(800); } } }
async function kl(sem, bas, son){ const R = []; let s = bas; while(s < son){ const r = await j(`${BN}/api/v3/klines?symbol=${sem}&interval=1h&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r) if(+m[6] < Date.now()) R.push(m); s = +r[r.length - 1][0] + H1; if(r.length < 1000) break; } return R; }
function cikis(K, i, BT, bix){ const n = K.t.length; if(i + 241 >= n) return null; const p0 = K.o[i + 1], T = p0*1.07, ST = p0*.93;
  const iki4 = k => { const sb = Math.floor((K.t[k] + H1)/(4*H1))*4*H1; let lo = Infinity; for(let q = k; q >= Math.max(0, k - 12); q--){ if(K.t[q] >= sb) continue; if(K.t[q] < sb - 8*H1) break; lo = Math.min(lo, K.l[q]); } return lo; };
  // ortak on kisim: +%7'ye kadar -%7 stop / 96 saat
  let hk = null, tip = "zaman", Aon = null; for(let k = i + 1; k <= i + 96; k++){ if(K.l[k] <= ST){ tip = "stop"; Aon = -7; break; } if(K.h[k] >= T){ tip = "hedef"; hk = k; break; } } if(tip === "zaman") Aon = (K.c[i + 96]/p0 - 1)*100;
  const r = { tip, A:null, B:null, C:null, D:null, sa7:null, btcRel:null, y14:null, bitA:i + 96, bitB:i + 96, bitC:i + 96, bitD:i + 240 };
  if(tip !== "hedef"){ for(const k of "ABCD") r[k] = Aon - .75; r.bitA = r.bitB = r.bitC = r.bitD = i + 96; return r; }
  r.A = 7 - .75; r.bitA = hk; r.sa7 = hk - i; const b0 = bix.get(K.t[i]), b1 = bix.get(K.t[hk]); if(b0 != null && b1 != null) r.btcRel = (T/p0 - 1) - (BT.c[b1]/BT.c[b0] - 1);
  // ikinci karar etiketi: +%7 anindan sonra 96 saat icinde once +%14 mu, once giris fiyati mi
  for(let k = hk + 1; k <= Math.min(n - 1, hk + 96); k++){ if(K.l[k] <= p0){ r.y14 = 0; break; } if(K.h[k] >= p0*1.14){ r.y14 = 1; break; } }
  const kalan = (son, izli) => { let st = ST, iz = izli ? Math.max(ST, iki4(hk)) : ST; if(izli && K.l[hk] <= iz && iz > ST) return { r:(iz/p0 - 1)*100, k:hk };
    for(let k = hk + 1; k <= son; k++){ const stop = izli ? iz : st; if(K.l[k] <= stop) return { r:(Math.min(stop, K.o[k])/p0 - 1)*100, k }; if(izli) iz = Math.max(iz, iki4(k)); }
    return { r:(K.c[son]/p0 - 1)*100, k:son }; };
  const Bk = kalan(i + 96, false), Ck = kalan(i + 96, true), Dk = kalan(i + 240, true);
  r.B = .5*7 + .5*Bk.r - .75; r.bitB = Bk.k; r.C = .5*7 + .5*Ck.r - .75; r.bitC = Ck.k; r.D = .5*7 + .5*Dk.r - .75; r.bitD = Dk.k; return r; }
(async () => { const t0 = Date.now(), SON = Math.floor(Date.now()/H1)*H1, BAS = SON - GUN*864e5;
  const TR = await BOT.binanceTrSet(); const T = await j(`${BN}/api/v3/ticker/24hr`);
  const SY = T.filter(x => /USDT$/.test(x.symbol) && TR.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 3e5 && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)USDT$/.test(x.symbol)).map(x => x.symbol);
  const BT = BOT.bgKl(await kl("BTCUSDT", BAS - 60*864e5, SON)), bix = new Map(BT.t.map((t, i) => [t, i])), S = [];
  await Promise.all(Array.from({ length:6 }, async () => { while(SY.length){ const s = SY.shift(); let K; try{ K = BOT.bgKl(await kl(s, BAS, SON)); }catch(e){ continue; } const n = K.t.length;
      for(let i = 199; i + 241 < n; i += 3){ const bi = bix.get(K.t[i]); if(bi == null) continue; const x = BOT.bgOz(K, i, BT, bi); if(!x) continue; const c = cikis(K, i, BT, bix); if(!c) continue;
        S.push({ t:K.t[i], bt:K.t, g:new Date(K.t[i] + 3*H1).toISOString().slice(0, 10), b:s.slice(0, -4), x, ...c, bitAt:K.t[c.bitA], bitBt:K.t[c.bitB], bitCt:K.t[c.bitC], bitDt:K.t[c.bitD] }); } } }));
  S.sort((a, b) => a.t - b.t); console.log(`ornek ${S.length} · ${S[0].g} → ${S[S.length - 1].g} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  for(const z of S) delete z.bt;
  const E = S.filter(z => z.x[19] === 1), byT = {}; for(const z of S) if(z.x[19] !== 1) (byT[z.t] ||= []).push(z);
  const KO = []; for(const e of E){ const C = (byT[e.t] || []).filter(z => z.x[7] >= e.x[7]/1.5 && z.x[7] <= e.x[7]*1.5 && Math.abs(z.x[13] - e.x[13]) <= .5); if(C.length) KO.push(C[Math.floor(rnd()*C.length)]); }
  const yz = v => (v*100).toFixed(1) + "%";
  const t1 = (ad, X) => { const h = X.filter(z => z.tip === "hedef").length, st = X.filter(z => z.tip === "stop").length, zm = X.length - h - st; console.log(`  ${ad.padEnd(28)} n${String(X.length).padEnd(7)} once +%7 ${yz(h/X.length)} · once -%7 ${yz(st/X.length)} · 96 sa doldu ${yz(zm/X.length)} · bariyere degenlerde hedef payi ${yz(h/Math.max(1, h + st))} · net(A) ${f2(ort(X.map(z => z.A)))}`); };
  console.log("\n== T1: YON mu, sadece HAREKET mi? (ayni saat, benzer oynaklik+likidite kontrolu) =="); t1("radar-erken benzeri", E); t1("eslesmis kontrol", KO); t1("tum anlar", S);
  const t2 = (ad, X) => { const h = Math.floor(X.length/2); const enI = k => { const so = [...X.map(z => z[k])].sort((a, b) => b - a); return (X.reduce((t, z) => t + z[k], 0) - so[0])/(X.length - 1); };
    console.log(`  ${ad.padEnd(22)} ` + "ABCD".split("").map(k => `${k} ${f2(ort(X.map(z => z[k])))} (${f2(ort(X.slice(0, h).map(z => z[k])))}/${f2(ort(X.slice(h).map(z => z[k])))}; en iyi cikinca ${f2(enI(k))})`).join(" · ")); };
  console.log("\n== T2: CIKIS SURUMLERI (islem basi net; A tamami +%7 · B yarisi +%7, kalan 96 sa/-%7 · C = B + 4 sa iz stop · D = C ama 10 gun) =="); t2("radar-erken benzeri", E); t2("eslesmis kontrol", KO); t2("tum anlar", S);
  // T3: tek kasa, 3 slot, para kapanana kadar bagli
  console.log("\n== T3: TEK KASA (radar-erken benzeri sinyaller, 3 slot, her biri ozsermayenin 1/3'u, ayni coin acikken tekrar yok) ==");
  for(const k of "ABCD"){ const bitK = { A:"bitAt", B:"bitBt", C:"bitCt", D:"bitDt" }[k]; let nakit = 1, acik = [], kac = 0, isl = 0, tepe = 1, mdd = 0;
    for(const e of [...E].sort((a, b) => a.t - b.t)){ acik = acik.filter(o => { if(o.bit <= e.t){ nakit += o.pay*(1 + o.r/100); return false; } return true; }); const oz = nakit + acik.reduce((t, o) => t + o.pay, 0); tepe = Math.max(tepe, oz); mdd = Math.min(mdd, oz/tepe - 1);
      if(acik.length >= 3 || acik.some(o => o.b === e.b)){ kac++; continue; } const pay = Math.min(nakit, oz/3); if(pay <= 0){ kac++; continue; } nakit -= pay; acik.push({ b:e.b, pay, r:e[k], bit:e[bitK] }); isl++; }
    for(const o of acik) nakit += o.pay*(1 + o.r/100); console.log(`  ${k}: 1 TL → ${nakit.toFixed(3)} · ${isl} islem · bagli para yuzunden kacan ${kac} · en derin dusus ${f2(mdd*100)}`); }
  // T4: ikinci karar: +%7 gorulduktan sonra once +%14 mu, once giris mi
  console.log("\n== T4: IKINCI KARAR (+%7 goruldu: 96 sa icinde once +%14 mu, once giris fiyati mi?) ==");
  for(const [ad, X0] of [["radar-erken benzeri", E], ["tum anlar", S]]){ const X = X0.filter(z => z.tip === "hedef" && z.y14 != null && z.btcRel != null), h = Math.floor(X.length/2), I = X.slice(0, h), II = X.slice(h);
    const q = (A, f) => { const v = A.map(f).sort((a, b) => a - b); return [v[Math.floor(v.length/3)], v[Math.floor(v.length*2/3)]]; };
    for(const [fad, f] of [["+%7'ye kac saatte", z => z.sa7], ["ayni surede BTC'ye gore fazla", z => z.btcRel]]){ const [e1, e2] = q(I, f), dil = A => [A.filter(z => f(z) <= e1), A.filter(z => f(z) > e1 && f(z) <= e2), A.filter(z => f(z) > e2)];
      console.log(`  ${ad} · ${fad} (esikler ilk yaridan: ${+e1.toPrecision(3)}, ${+e2.toPrecision(3)}): ilk yari ${dil(I).map(A => yz(ort(A.map(z => z.y14))) + " n" + A.length).join(" | ")} · ikinci yari ${dil(II).map(A => yz(ort(A.map(z => z.y14))) + " n" + A.length).join(" | ")}`); }
    console.log(`  ${ad} · taban: +%7 gorenlerde once +%14 ${yz(ort(X.map(z => z.y14)))} (n${X.length})`); }
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })().catch(e => console.log("HATA", e.stack));
