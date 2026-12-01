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
  let k20 = null, ks = null; for(let k = i + 1; k <= i + 96; k++){ if(ks == null && K.l[k] <= ST) ks = k; if(k20 == null && K.h[k] >= p0*1.2) k20 = k; }
  const r = { k20, ks, j20:k20 != null ? 1 : 0, jOnce:k20 != null && (ks == null || k20 < ks) ? 1 : 0, dAcik:0, tip, A:null, B:null, C:null, D:null, sa7:null, btcRel:null, y14:null, bitA:i + 96, bitB:i + 96, bitC:i + 96, bitD:i + 240 };
  if(tip !== "hedef"){ for(const k of "ABCD") r[k] = Aon - .75; r.bitA = r.bitB = r.bitC = r.bitD = i + 96; return r; }
  r.A = 7 - .75; r.bitA = hk; r.sa7 = hk - i; const b0 = bix.get(K.t[i]), b1 = bix.get(K.t[hk]); if(b0 != null && b1 != null) r.btcRel = (T/p0 - 1) - (BT.c[b1]/BT.c[b0] - 1);
  // ikinci karar etiketi: +%7 anindan sonra 96 saat icinde once +%14 mu, once giris fiyati mi
  for(let k = hk + 1; k <= Math.min(n - 1, hk + 96); k++){ if(K.l[k] <= p0){ r.y14 = 0; break; } if(K.h[k] >= p0*1.14){ r.y14 = 1; break; } }
  const kalan = (son, izli) => { let st = ST, iz = izli ? Math.max(ST, iki4(hk)) : ST; if(izli && K.l[hk] <= iz && iz > ST) return { r:(iz/p0 - 1)*100, k:hk };
    for(let k = hk + 1; k <= son; k++){ const stop = izli ? iz : st; if(K.l[k] <= stop) return { r:(Math.min(stop, K.o[k])/p0 - 1)*100, k }; if(izli) iz = Math.max(iz, iki4(k)); }
    return { r:(K.c[son]/p0 - 1)*100, k:son }; };
  const Bk = kalan(i + 96, false), Ck = kalan(i + 96, true), Dk = kalan(i + 240, true); if(k20 != null && (k20 === hk || Dk.k >= k20)) r.dAcik = 1;
  r.B = .5*7 + .5*Bk.r - .75; r.bitB = Bk.k; r.C = .5*7 + .5*Ck.r - .75; r.bitC = Ck.k; r.D = .5*7 + .5*Dk.r - .75; r.bitD = Dk.k; return r; }
function cikisD(K, i, sl){ const n = K.t.length; if(i + 241 >= n) return null; const p0 = K.o[i + 1], T = p0*1.07, ST = p0*(1 - sl);
  const iki4 = k => { const sb = Math.floor((K.t[k] + H1)/(4*H1))*4*H1; let lo = Infinity; for(let q = k; q >= Math.max(0, k - 12); q--){ if(K.t[q] >= sb) continue; if(K.t[q] < sb - 8*H1) break; lo = Math.min(lo, K.l[q]); } return lo; };
  let hk = null, ks = null; for(let k = i + 1; k <= i + 96; k++){ if(K.l[k] <= ST){ ks = k; break; } if(K.h[k] >= T){ hk = k; break; } }
  if(hk == null) return { D:(ks != null ? -sl*100 : (K.c[i + 96]/p0 - 1)*100) - .75, A:(ks != null ? -sl*100 : (K.c[i + 96]/p0 - 1)*100) - .75 };
  let iz = Math.max(ST, iki4(hk)), r = null; if(K.l[hk] <= iz && iz > ST) r = (iz/p0 - 1)*100; for(let k = hk + 1; r == null && k <= i + 240; k++){ if(K.l[k] <= iz) r = (Math.min(iz, K.o[k])/p0 - 1)*100; else iz = Math.max(iz, iki4(k)); } if(r == null) r = (K.c[i + 240]/p0 - 1)*100;
  return { D:.5*7 + .5*r - .75, A:7 - .75 }; }
// giris fiyati ve bari verilen D cikisi: once +%7/-sl/96 bar, +%7 gelirse yarisi, kalan yarisi 4 sa iz stop (sl'nin altina inmez), toplam 240 bar. donus: {r, bit (bar), j20Once, stop}
function exitD(K, e, p0, sl, ayniBarStop){ const n = K.t.length; if(e + 241 >= n) return null; const T = p0*1.07, ST = p0*(1 - sl);
  const iki4 = k => { const sb = Math.floor((K.t[k] + H1)/(4*H1))*4*H1; let lo = Infinity; for(let q = k; q >= Math.max(0, k - 12); q--){ if(K.t[q] >= sb) continue; if(K.t[q] < sb - 8*H1) break; lo = Math.min(lo, K.l[q]); } return lo; };
  if(ayniBarStop && K.l[e] <= ST) return { r:-sl*100 - .75, bit:e, stop:1, hedef:0 };
  let hk = null; for(let k = e + 1; k <= e + 96; k++){ if(K.l[k] <= ST) return { r:(Math.min(ST, K.o[k])/p0 - 1)*100 - .75, bit:k, stop:1, hedef:0 }; if(K.h[k] >= T){ hk = k; break; } }
  if(hk == null) return { r:(K.c[e + 96]/p0 - 1)*100 - .75, bit:e + 96, stop:0, hedef:0 };
  let iz = Math.max(ST, iki4(hk)), r = null, bit = null; if(K.l[hk] <= iz && iz > ST){ r = (iz/p0 - 1)*100; bit = hk; }
  for(let k = hk + 1; r == null && k <= e + 240; k++){ if(K.l[k] <= iz){ r = (Math.min(iz, K.o[k])/p0 - 1)*100; bit = k; } else iz = Math.max(iz, iki4(k)); } if(r == null){ r = (K.c[e + 240]/p0 - 1)*100; bit = e + 240; }
  return { r:.5*7 + .5*r - .75, bit, stop:0, hedef:1 }; }
function girisVaryant(K, i){ const out = {}; const p0 = K.o[i + 1];
  for(const sl of [.07, .15]){ const a = exitD(K, i + 1, p0, sl, false); if(!a) return null; out["hemen" + Math.round(sl*100)] = { ...a, dolum:1, bas:i + 1 };
    // sabirli: sinyal anindaki fiyatin %3 alti limit, 12 saat gecerli
    const lim = p0*.97; let f = null, fk = null; for(let k = i + 1; k <= i + 12; k++){ if(K.l[k] <= lim){ f = Math.min(lim, K.o[k]); fk = k; break; } }
    if(f == null) out["sabir" + Math.round(sl*100)] = { r:0, bit:i + 12, stop:0, hedef:0, dolum:0, bas:i + 1 };
    else { const b = exitD(K, fk, f, sl, true); if(!b) return null; out["sabir" + Math.round(sl*100)] = { ...b, dolum:1, bas:i + 1 }; } }
  return out; }
(async () => { const t0 = Date.now(), SON = Math.floor(Date.now()/H1)*H1, BAS = SON - GUN*864e5;
  const TR = await BOT.binanceTrSet(); const T = await j(`${BN}/api/v3/ticker/24hr`);
  const SY = T.filter(x => /USDT$/.test(x.symbol) && TR.has(x.symbol.slice(0, -4)) && +x.quoteVolume >= 3e5 && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)USDT$/.test(x.symbol)).map(x => x.symbol);
  const BT = BOT.bgKl(await kl("BTCUSDT", BAS - 60*864e5, SON)), bix = new Map(BT.t.map((t, i) => [t, i])), S = [];
  await Promise.all(Array.from({ length:6 }, async () => { while(SY.length){ const s = SY.shift(); let K; try{ K = BOT.bgKl(await kl(s, BAS, SON)); }catch(e){ continue; } const n = K.t.length;
      for(let i = 199; i + 241 < n; i += 3){ const bi = bix.get(K.t[i]); if(bi == null) continue; const x = BOT.bgOz(K, i, BT, bi); if(!x) continue; const c = cikis(K, i, BT, bix); if(!c) continue; const SV = {}; for(const sl of [.07, .10, .15, .20, .30]){ const d = cikisD(K, i, sl); if(!d) { SV.x = 1; break; } SV['D' + Math.round(sl*100)] = d.D; SV['A' + Math.round(sl*100)] = d.A; } if(SV.x) continue;
        const GV = girisVaryant(K, i); if(!GV) continue; S.push({ GV, kt:K.t, ...SV, t:K.t[i], bt:K.t, g:new Date(K.t[i] + 3*H1).toISOString().slice(0, 10), b:s.slice(0, -4), x, ...c, bitAt:K.t[c.bitA], bitBt:K.t[c.bitB], bitCt:K.t[c.bitC], bitDt:K.t[c.bitD] }); } } }));
  S.sort((a, b) => a.t - b.t); console.log(`ornek ${S.length} · ${S[0].g} → ${S[S.length - 1].g} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  for(const z of S) delete z.bt;
  const kasa = (X, sec, slot = 3) => { let nakit = 1, acik = [], tepe = 1, mdd = 0, isl = 0, kac = 0; for(const e of [...X].sort((a, b) => a.t - b.t)){ acik = acik.filter(o => { if(o.bitT <= e.t){ nakit += o.pay*(1 + o.r/100); return false; } return true; }); const oz = nakit + acik.reduce((t, o) => t + o.pay, 0); tepe = Math.max(tepe, oz); mdd = Math.min(mdd, oz/tepe - 1); if(acik.length >= slot || acik.some(o => o.b === e.b)){ kac++; continue; } const v = sec(e), pay = Math.min(nakit, oz/slot); if(pay <= 0){ kac++; continue; } nakit -= pay; acik.push({ b:e.b, pay, r:v.r, bitT:e.kt[v.bit] }); isl++; } for(const o of acik) nakit += o.pay*(1 + o.r/100); return { son:nakit, mdd:mdd*100, isl, kac }; };
  const tA = S[0].t, tZ = S[S.length - 1].t, dil = q => tA + (tZ - tA)*q, yz = v => (v*100).toFixed(1) + "%";
  console.log("\n== SICRAMA MODELI EN UST %1: YOL TABLOSU (esik egitimde donduruldu; tekrar = ayni coin 96 saat icinde yeniden sayilmaz) ==");
  const HEP = [];
  for(const [q0, q1] of [[.5, .667], [.667, .833], [.833, 1.001]]){ const Tr = S.filter(s => s.t < dil(q0) - 4*864e5), Te = S.filter(s => s.t >= dil(q0) && s.t < dil(q1)); const sub = Tr.length > 180000 ? Tr.filter(() => rnd() < 180000/Tr.length) : Tr;
    const M = BOT.gbEgit(sub.map(s => s.x), sub.map(s => s.j20), { T:150, d:3, lr:.06, minY:200 }); const pt = sub.map(s => BOT.gbTahmin(M, s.x)).sort((a, b) => a - b), e = pt[Math.floor(pt.length*.99)];
    const X = Te.filter(s => BOT.gbTahmin(M, s.x) >= e).sort((a, b) => a.t - b.t), son = {}, U = []; for(const z of X){ if(son[z.b] && z.t - son[z.b] < 96*H1) continue; son[z.b] = z.t; U.push(z); } HEP.push(...U);
    const sat = (ad, A) => `${ad}: n${A.length} · ${new Set(A.map(z => z.b)).size} coin · ${new Set(A.map(z => z.g)).size} gun · +%20 gordu ${A.filter(z => z.j20).length} (${yz(ort(A.map(z => z.j20)))}) · -%7'den ONCE +%20 ${A.filter(z => z.jOnce).length} (${yz(ort(A.map(z => z.jOnce)))}) · +%20 aninda D'nin kalan yarisi acik ${A.filter(z => z.dAcik).length} · net A ${f2(ort(A.map(z => z.A)))} D ${f2(ort(A.map(z => z.D)))} · kaybedenlerin ort. ${f2(ort(A.filter(z => z.D < 0).map(z => z.D)))}`;
    console.log(`  kat ${Te[0].g}→${Te[Te.length - 1].g} · taban +%20 ${yz(ort(Te.map(z => z.j20)))}\n    ham (tekrarli)   ${sat("", X)}\n    tekrarsiz        ${sat("", U)}`); }
  const H = HEP; console.log(`  3 KAT TEKRARSIZ  n${H.length} · ${new Set(H.map(z => z.b)).size} coin · +%20 ${yz(ort(H.map(z => z.j20)))} · stoptan once +%20 ${yz(ort(H.map(z => z.jOnce)))} · D kalan yari acikken +%20 ${yz(ort(H.map(z => z.dAcik)))} · net A ${f2(ort(H.map(z => z.A)))} D ${f2(ort(H.map(z => z.D)))}`);
  console.log("  STOP GENISLIGI (3 kat tekrarsiz, ayni sinyaller): " + [7, 10, 15, 20, 30].map(q => `-%${q}: A ${f2(ort(H.map(z => z['A' + q])))} D ${f2(ort(H.map(z => z['D' + q])))}`).join(" · "));
  console.log("  ayni stoplar TUM ANLARDA (kiyas): " + [7, 10, 15, 20, 30].map(q => `-%${q}: D ${f2(ort(S.map(z => z['D' + q])))}`).join(" · "));
  // == GIRIS YARISI (GPT): hemen vs 12 sa gecerli -%3 limit; ayni D cikisi; dolmayan = 0 getiri; tum sinyal basina ve tek kasa ==
  console.log("\n== GIRIS YARISI: sicrama ust %1 tekrarsiz sinyaller (3 kat, orneklem disi), D cikisi ==");
  console.log(`  ham sayi: +%20 goren ${H.filter(z => z.j20).length} olayin ${H.filter(z => z.j20 && !z.jOnce).length}'i once -%7'ye dustu (veya ayni mumda)`);
  for(const sl of [7, 15]) for(const ad of ["hemen", "sabir"]){ const k = ad + sl, V = H.map(z => z.GV[k]), K0 = kasa(H, z => z.GV[k]), so = [...V.map(v => v.r)].sort((a, b) => a - b);
    const kacan = ad === "sabir" ? H.filter(z => z.GV[k].dolum === 0 && z.j20).length : 0, onlenen = ad === "sabir" ? H.filter(z => z.GV["hemen" + sl].stop && !z.GV[k].stop).length : 0, yeniStop = ad === "sabir" ? H.filter(z => !z.GV["hemen" + sl].stop && z.GV[k].stop).length : 0;
    console.log(`  ${ad.padEnd(6)} stop -%${sl}: dolum ${V.filter(v => v.dolum).length}/${V.length} · sinyal basina net ${f2(ort(V.map(v => v.r)))} (yarilar ${f2(ort(V.slice(0, Math.floor(V.length/2)).map(v => v.r)))}/${f2(ort(V.slice(Math.floor(V.length/2)).map(v => v.r)))}) · stop ${V.filter(v => v.stop).length} · en kotu 5 toplam ${f2(so.slice(0, 5).reduce((t, v) => t + v, 0))} · KASA 1→${K0.son.toFixed(3)} en derin ${f2(K0.mdd)} (${K0.isl} islem)${ad === "sabir" ? ` · dolmadigi icin kacan +%20: ${kacan} · onlenen stop ${onlenen} · yeni stop ${yeniStop}` : ""}`); }
  // GPT madde 4: kontrol coinlerine de D uygulayinca kasa
  { const E2 = S.filter(z => z.x[19] === 1), byT2 = {}; for(const z of S) if(z.x[19] !== 1) (byT2[z.t] ||= []).push(z); const KO2 = []; for(const e of E2){ const C = (byT2[e.t] || []).filter(z => z.x[7] >= e.x[7]/1.5 && z.x[7] <= e.x[7]*1.5 && Math.abs(z.x[13] - e.x[13]) <= .5); if(C.length) KO2.push(C[Math.floor(rnd()*C.length)]); }
    for(const [ad, X] of [["radar-erken", E2], ["eslesmis kontrol", KO2]]){ const a = kasa(X, z => z.GV.hemen7), d = kasa(X, z => ({ r:z.GV.hemen7.r, bit:z.GV.hemen7.bit })); const A7 = kasa(X, z => ({ r:z.A, bit:z.tip === "hedef" ? z.k20 ?? 0 : 0 })); console.log(`  KASA D (-%7) ${ad}: 1→${a.son.toFixed(3)} en derin ${f2(a.mdd)} (${a.isl} islem)`); } }
  console.log("  coin dagilimi: " + Object.entries(H.reduce((m, z) => (m[z.b] = (m[z.b] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([b, n]) => `${b} ${n}`).join(", "));
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })().catch(e => console.log("HATA", e.stack));
