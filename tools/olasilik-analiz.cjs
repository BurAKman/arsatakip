// OLASILIK HARITASI — yerel analiz. Kullanim: node tools/olasilik-analiz.cjs <olasilik.cjs Actions log dosyasi> [tablo.json]
// Log icindeki "@@" satirlarini (gzip+base64 sayim tablolari) cozer; docs/olasilik-raporu.md'deki tablolari basar.
// Ikinci arguman verilirse motorun (docs/olasilik-motoru.js) gomulu tablolarini JSON olarak o dosyaya yazar.
const fs = require("fs"), zlib = require("zlib");
const log = fs.readFileSync(process.argv[2], "utf8"), PR = []; for(const ln of log.split("\n")){ const m = ln.match(/@@(\d+):([A-Za-z0-9+/=]+)/); if(m) PR[+m[1]] = m[2]; }
const buf = zlib.gunzipSync(Buffer.from(PR.join(""), "base64")), n0 = buf.readUInt32LE(0), n1 = buf.readUInt32LE(4), n2 = buf.readUInt32LE(8), n3 = buf.readUInt32LE(12);
const H = JSON.parse(buf.subarray(16, 16 + n0).toString()); let of = 16 + n0; const al = (n, T) => { const b = Buffer.from(buf.subarray(of, of + n)); of += n; return new T(b.buffer, b.byteOffset, n/T.BYTES_PER_ELEMENT); };
const PT = al(n1, Float32Array), PN = al(n2, Float32Array), HI = al(n3, Uint32Array);
const { HX, SY, UF, VK, BK, ND, NT, NR, NL, NB, NV, NK, NA, HB, HN, CN, QB, QN, QCN, HT } = H;
const gun = i => new Date(H.T0 + i*H.M15).toISOString().slice(0, 10);
console.log(`coin ${H.coin} · ornek tum=${H.say[0]} sinyal=${H.say[1]} · ${gun(H.iBas)} → ${gun(H.iSon)} · egitim < ${gun(H.iKes)} <= test · egitim yarisi ${gun(H.iYar)} · son 200 gun >= ${gun(H.iAyi)}`);
const EG = [0, 1], TE = [2, 3], HEP = [0, 1, 2, 3], RA = ["iyi", "karisik", "kotu"], yz = (v, k = 0) => (v*100).toFixed(k), ki = (x, y, u) => (HX.indexOf(x)*SY.length + SY.indexOf(y))*2 + u;
const tum = n => [...Array(n).keys()];
// s: { d:[..], tip, rj:[..], lf:[..], bb:[..], vb:[..] } -> { n, a:Float64Array(NK*NA) }
function top(s){ const a = new Float64Array(NK*NA); let n = 0;
  for(const d of s.d || HEP) for(const rj of s.rj || tum(NR)) for(const lf of s.lf || tum(NL)) for(const bb of s.bb || tum(NB)) for(const vb of s.vb || tum(NV)){ const hc = ((((d*NT + (s.tip || 0))*NR + rj)*NL + lf)*NB + bb)*NV + vb; if(!PN[hc]) continue; n += PN[hc]; const p = hc*NK*NA; for(let k = 0; k < NK*NA; k++) a[k] += PT[p + k]; }
  return { n, a }; }
const pT = (g, k) => g.n ? g.a[k*NA]/g.n : NaN, pS = (g, k) => g.n ? g.a[k*NA + 1]/g.n : NaN, E = (g, k) => g.n ? g.a[k*NA + 2]/g.n : NaN, SE = (g, k) => g.n > 1 ? Math.sqrt(Math.max(0, g.a[k*NA + 3]/g.n - E(g, k)**2)/g.n) : NaN;
const bas = s => console.log("\n== " + s + " ==");
const PX = [.03, .05, .08, .10], PY = [.02, .03, .05, .08];
function izgara(ad, s){ for(let u = 0; u < 2; u++){ const e = top({ ...s, d:EG }), t = top({ ...s, d:TE }); console.log(`${ad} · ${UF[u]/4} saat · n egitim ${e.n} test ${t.n} · hucre: once hedef % (egitim/test) [once stop % test]`);
    console.log("hedef\\stop  " + PY.map(y => ("-%" + y*100).padEnd(22)).join("")); for(const x of PX) console.log(("+%" + x*100).padEnd(11), PY.map(y => { const k = ki(x, y, u); return `${yz(pT(e, k))}/${yz(pT(t, k))} [${yz(pS(t, k))}]`.padEnd(22); }).join("")); } }
bas("1. KOSULSUZ TABAN: tum anlar (2 saatte bir ornek)"); izgara("TUM ANLAR", { tip:0 });
bas("1b. SINYAL ANLARI (hacim >=3 kat + >= +%1,5 yesil 15dk mum)"); izgara("SINYAL", { tip:1 });
const ANA = [[.03, .02], [.05, .03], [.05, .05], [.08, .05], [.10, .05], [.10, .08]];
function satir(ad, s, u = 0){ const e = top({ ...s, d:EG }), t = top({ ...s, d:TE }); console.log(ad.padEnd(34), ("n " + e.n + "/" + t.n).padEnd(18), ANA.map(([x, y]) => { const k = ki(x, y, u); return `${yz(pT(e, k))}/${yz(pT(t, k))}`.padEnd(9); }).join(" ")); }
const basl = u => console.log("".padEnd(34), "".padEnd(18), ANA.map(([x, y]) => `+${x*100}/-${y*100}`.padEnd(9)).join(" "), ` (once hedef %, egitim/test, ${UF[u]/4}s)`);
const VA = VK.map((v, i) => (i ? yz(VK[i - 1], 1) : "0") + "-" + yz(v, 1)).concat(yz(VK[VK.length - 1]) + "+"), BA = BK.map((v, i) => (i ? BK[i - 1] : 0) + "-" + v).concat(BK[BK.length - 1] + "+"), LA = ["0", "1", "2+"];
for(const tip of [0, 1]){ const T = tip ? "SINYAL" : "TUM";
  bas(`2. TEK KOSUL (${T})`); basl(0); satir("hepsi", { tip });
  RA.forEach((r, i) => satir("rejim " + r, { tip, rj:[i] })); LA.forEach((r, i) => satir("gec kalma isareti " + r, { tip, lf:[i] })); BA.forEach((r, i) => satir("saatlik hacim kati " + r, { tip, bb:[i] })); VA.forEach((r, i) => satir("24s bant % " + r, { tip, vb:[i] }));
  bas(`2b. REJIM x BANT (${T})`); basl(0); for(let v = 0; v < NV; v++) RA.forEach((r, i) => satir(`bant ${VA[v]} · ${r}`, { tip, rj:[i], vb:[v] }));
  bas(`2c. BANT SABITKEN gec kalma ve hacim kati (${T})`); basl(0); for(let v = 0; v < NV; v++){ LA.forEach((r, i) => satir(`bant ${VA[v]} · gec ${r}`, { tip, lf:[i], vb:[v] })); } for(let v = 0; v < NV; v++){ BA.forEach((r, i) => satir(`bant ${VA[v]} · hacim ${r}`, { tip, bb:[i], vb:[v] })); } }
// ---- histogram / yuzdelikler
function hist(s, hangi){ const [o0, n] = { mfe:[0, HN], mae:[HN, HN], cls:[2*HN, CN], qmfe:[2*HN + CN, QN], qmae:[2*HN + CN + QN, QN], qcls:[2*HN + CN + 2*QN, QCN] }[hangi]; const a = new Float64Array(n);
  for(const d of s.d || HEP) for(const tip of s.tipler || [s.tip || 0]) for(const rj of s.rj || tum(NR)) for(const lf of s.lf || tum(NL)) for(const vb of s.vb || tum(NV)){ const p = ((((d*NT + tip)*NR + rj)*NL + lf)*NV + vb)*HT + o0; for(let k = 0; k < n; k++) a[k] += HI[p + k]; }
  const adim = hangi[0] === "q" ? QB : HB, kay = hangi === "cls" ? -160 : hangi === "qcls" ? -200 : 0; let N = 0; for(const v of a) N += v;
  return { N, q(p){ let c = 0; const h = p*N; for(let k = 0; k < n; k++){ if(c + a[k] >= h && a[k] > 0) return (k + kay + (h - c)/a[k])*adim; c += a[k]; } return (n + kay)*adim; },
    F(v){ const x = v/adim - kay; let c = 0; for(let k = 0; k < n; k++){ if(x >= k + 1) c += a[k]; else { c += a[k]*Math.max(0, x - k); break; } } return N ? c/N : NaN; } }; }
const QS = [.10, .15, .25, .50, .75, .85, .90];
bas("3. 24 SAATLIK ARALIK: yuzdelikler (tum anlar; egitim | test), % olarak");
for(const [hk, ad] of [["cls", "kapanis getirisi"], ["mfe", "en yuksek (yukari max)"], ["mae", "en dusuk (asagi max, eksi)"]]){ console.log(`-- ${ad}: p10 p15 p25 p50 p75 p85 p90`);
  for(let v = 0; v < NV; v++) for(let r = 0; r < NR; r++){ const e = hist({ d:EG, rj:[r], vb:[v] }, hk), t = hist({ d:TE, rj:[r], vb:[v] }, hk), sg = hk === "mae" ? -1 : 1; console.log(`bant ${VA[v]} ${RA[r]}`.padEnd(24), ("n " + e.N + "/" + t.N).padEnd(16), QS.map(p => yz(sg*e.q(p), 1).padStart(6)).join(""), " |", QS.map(p => yz(sg*t.q(p), 1).padStart(6)).join("")); } }
bas("3b. BANDA BOLUNMUS yuzdelikler (getiri / 24s bant); egitim | test");
for(const [hk, ad] of [["qcls", "kapanis"], ["qmfe", "yukari max"], ["qmae", "asagi max"]]){ console.log(`-- ${ad}: p10 p15 p25 p50 p75 p85 p90`);
  for(let v = 0; v < NV; v++) for(let r = 0; r < NR; r++){ const e = hist({ d:EG, rj:[r], vb:[v] }, hk), t = hist({ d:TE, rj:[r], vb:[v] }, hk); console.log(`bant ${VA[v]} ${RA[r]}`.padEnd(24), QS.map(p => e.q(p).toFixed(2).padStart(6)).join(""), " |", QS.map(p => t.q(p).toFixed(2).padStart(6)).join("")); } }
bas("3c. ARALIK KAPSAMA: egitimde bulunan araliklar testte gercekten o oranda tuttu mu? (rejim x bant hucreleri, banda bolunmus)");
{ const kap = {}; for(const [ad, a, b] of [["%50 (p25-p75)", .25, .75], ["%70 (p15-p85)", .15, .85], ["%80 (p10-p90)", .10, .90]]){ let w = 0, s = 0; const R3 = [0, 0, 0], W3 = [0, 0, 0]; for(let v = 0; v < NV; v++) for(let r = 0; r < NR; r++){ const e = hist({ d:EG, rj:[r], vb:[v] }, "qcls"), t = hist({ d:TE, rj:[r], vb:[v] }, "qcls"); if(!e.N || !t.N) continue; const c = t.F(e.q(b)) - t.F(e.q(a)); w += t.N; s += c*t.N; R3[r] += c*t.N; W3[r] += t.N; }
    console.log(`kapanis ${ad}: testte kapsama %${yz(s/w, 1)} · rejime gore ${RA.map((r, i) => r + " %" + yz(R3[i]/W3[i], 1)).join(" · ")}`); }
  for(const [hk, ad] of [["qmfe", "yukari max"], ["qmae", "asagi max"]]) for(const p of [.5, .75, .9]){ let w = 0, s = 0; for(let v = 0; v < NV; v++) for(let r = 0; r < NR; r++){ const e = hist({ d:EG, rj:[r], vb:[v] }, hk), t = hist({ d:TE, rj:[r], vb:[v] }, hk); if(!e.N || !t.N) continue; w += t.N; s += t.F(e.q(p))*t.N; } console.log(`${ad} p${p*100}: testte altinda kalma %${yz(s/w, 1)}`); } }
// ---- en iyi hedef/stop
bas("4. EN IYI HEDEF/STOP: masraf (%0,3) sonrasi islem basi beklenti %, rejim x bant (tum anlar ve sinyal anlari)");
const VG = [[0, 1], [2, 3], [4], [5], [6, 7]], VGA = ["<%4,5", "%4,5-8", "%8-11", "%11-15", "%15+"];
for(const tip of [0, 1]){ console.log(tip ? "-- SINYAL ANLARI" : "-- TUM ANLAR");
  for(let r = -1; r < NR; r++) for(let v = 0; v < VG.length; v++){ const s = { tip, vb:VG[v] }; if(r >= 0) s.rj = [r]; const e = top({ ...s, d:EG }), t = top({ ...s, d:TE }), a = top(s); if(e.n < 300 || t.n < 300) continue;
      let be = 0, bt = 0, mn = 1, mx = -1, poz = 0; for(let k = 0; k < NK; k++){ if(E(e, k) > E(e, be)) be = k; if(E(t, k) > E(t, bt)) bt = k; const v2 = E(a, k); if(v2 < mn) mn = v2; if(v2 > mx) mx = v2; if(E(e, k) > 0 && E(t, k) > 0) poz++; }
      const kad = k => { const u = k % 2, y = (k >> 1) % SY.length, x = Math.floor((k >> 1)/SY.length); return `+${HX[x]*100}/-${SY[y]*100}/${UF[u]/4}s`; }, ks = ki(.05, .03, 0), kg = ki(.05, .05, 1);
      console.log(`${(r < 0 ? "hepsi" : RA[r]).padEnd(8)} bant ${VGA[v].padEnd(8)} n ${String(e.n).padStart(7)}/${String(t.n).padEnd(7)} egitimde en iyi ${kad(be).padEnd(13)} E ${yz(E(e, be), 2).padStart(6)} → testte ${yz(E(t, be), 2).padStart(6)} (±${yz(2*SE(t, be), 2)}) · testte en iyi ${kad(bt).padEnd(13)} ${yz(E(t, bt), 2).padStart(6)} · tum izgara ${yz(mn, 2)}…${yz(mx, 2)} · iki donemde de arti: ${poz}/${NK} · +5/-3/24s ${yz(E(e, ks), 2)}/${yz(E(t, ks), 2)} · +5/-5/48s ${yz(E(e, kg), 2)}/${yz(E(t, kg), 2)}`); } }
bas("4b. BEKLENTI IZGARASI ornek: tum anlar, hepsi, 48 saat (egitim/test, %)"); { const e = top({ tip:0, d:EG }), t = top({ tip:0, d:TE }); console.log("hedef\\stop " + SY.map(y => ("-%" + y*100).padEnd(13)).join("")); for(const x of HX) console.log(("+%" + x*100).padEnd(10), SY.map(y => { const k = ki(x, y, 1); return `${yz(E(e, k), 2)}/${yz(E(t, k), 2)}`.padEnd(13); }).join("")); }
for(const [ad, s] of [["sinyal · iyi rejim · gec 0", { tip:1, rj:[0], lf:[0] }], ["sinyal · kotu rejim", { tip:1, rj:[2] }], ["sinyal · gec 2+", { tip:1, lf:[2] }], ["tum · kotu rejim", { tip:0, rj:[2] }], ["tum · iyi rejim", { tip:0, rj:[0] }]]){ const e = top({ ...s, d:EG }), t = top({ ...s, d:TE }); console.log(`-- ${ad} · 48 saat (egitim/test, %) n ${e.n}/${t.n}`); for(const x of HX) console.log(("+%" + x*100).padEnd(10), SY.map(y => { const k = ki(x, y, 1); return `${yz(E(e, k), 2)}/${yz(E(t, k), 2)}`.padEnd(13); }).join("")); }
// ---- MODEL: taban tablo (rejim x bant) + log-odds kaydirma (gec kalma, hacim kati, sinyal) ; kalibrasyon
const lg = p => Math.log(p/(1 - p)), sg = z => 1/(1 + Math.exp(-z)), kis = p => Math.min(.995, Math.max(.005, p));
function model(D){ // D: egitim donemleri
  const tab = []; for(let r = 0; r < NR; r++){ tab[r] = []; for(let v = 0; v < NV; v++) tab[r][v] = top({ tip:0, d:D, rj:[r], vb:[v] }); }
  // kaydirma: her (rejim,bant) hucresinde alt grubun logit farki, n agirlikli ortalama; hedef ve stop icin ayri, ufuk basina tek sayi (izgaranin ana ciftleri uzerinden)
  const kay = (alt) => { const o = [[0, 0], [0, 0]], w = [[0, 0], [0, 0]]; for(let r = 0; r < NR; r++) for(let v = 0; v < NV; v++){ const g = top({ tip:0, d:D, rj:[r], vb:[v], ...alt }); if(g.n < 200) continue; const b = alt.tip ? tab[r][v] : top({ tip:0, d:D, rj:[r], vb:[v], ...(alt.lf ? { lf:[0] } : { bb:[1] }) });
      for(const x of PX) for(const y of PY) for(let u = 0; u < 2; u++){ const k = ki(x, y, u); for(let j = 0; j < 2; j++){ const pa = j ? pS(g, k) : pT(g, k), pb = j ? pS(b, k) : pT(b, k); if(pa < .01 || pb < .01 || pa > .99 || pb > .99) continue; o[j][u] += g.n*(lg(pa) - lg(pb)); w[j][u] += g.n; } } }
    return o.map((a, j) => a.map((s, u) => w[j][u] ? s/w[j][u] : 0)); };
  return { tab, gec:[null, kay({ lf:[1] }), kay({ lf:[2] })], hac:BK.map((_, i) => i === 0 ? null : 0).concat([0]).map((_, i) => i === 1 ? null : kay({ bb:[i] })), sin:kay({ tip:1 }) }; }
function tahmin(M, r, v, lf, bb, tip, k, kullan){ const u = k % 2, g = M.tab[r][v]; let zt = lg(kis(pT(g, k))), zs = lg(kis(pS(g, k)));
  // taban tablo "tum anlar"in ortalamasidir; kaydirmalar gec=0 / hacim 0.7-1.5 referansina goredir -> referans farki kucuk kabul edilir (rapor: kalibrasyonla sinanir)
  if(kullan.gec && M.gec[lf]){ zt += M.gec[lf][0][u]; zs += M.gec[lf][1][u]; } if(kullan.hac && M.hac[bb]){ zt += M.hac[bb][0][u]; zs += M.hac[bb][1][u]; } if(kullan.sin && tip){ zt += M.sin[0][u]; zs += M.sin[1][u]; }
  let a = sg(zt), b = sg(zs); if(a + b > 1){ const t = a + b; a /= t; b /= t; } return [a, b]; }
bas("5. MODEL ve KALIBRASYON (egitimde kur, testte sina)");
const M = model(EG), f2 = a => a ? a.map(x => x.map(v => v.toFixed(2)).join("/")).join(" · stop ") : "-";
console.log("log-odds kaydirma (hedef 24s/48s · stop 24s/48s), egitim:"); console.log("  gec kalma 1  :", f2(M.gec[1])); console.log("  gec kalma 2+ :", f2(M.gec[2])); BA.forEach((b, i) => console.log(`  hacim ${b.padEnd(8)}:`, f2(M.hac[i]))); console.log("  sinyal ani   :", f2(M.sin));
{ const Mt = model(TE); console.log("ayni kaydirmalar testte olculseydi:"); console.log("  gec kalma 1  :", f2(Mt.gec[1])); console.log("  gec kalma 2+ :", f2(Mt.gec[2])); BA.forEach((b, i) => console.log(`  hacim ${b.padEnd(8)}:`, f2(Mt.hac[i]))); console.log("  sinyal ani   :", f2(Mt.sin)); }
function kalib(ad, kullan, tipler, dT = TE){ const NBIN = 10, bn = Array.from({ length:NBIN }, () => [0, 0, 0]); let br = 0, br0 = 0, W = 0, mae = 0; const eg = {};
  for(const tip of tipler) for(let r = 0; r < NR; r++) for(let lf = 0; lf < NL; lf++) for(let bb = 0; bb < NB; bb++) for(let v = 0; v < NV; v++){ const t = top({ tip, d:dT, rj:[r], lf:[lf], bb:[bb], vb:[v] }); if(!t.n) continue;
      for(const x of PX) for(const y of PY) for(let u = 0; u < 2; u++){ const k = ki(x, y, u), p = tahmin(M, r, v, lf, bb, tip, k, kullan)[0], o = pT(t, k), p0 = (eg[k] = eg[k] || pT(top({ tip:0, d:EG }), k));
        const b = Math.min(NBIN - 1, Math.floor(p*NBIN)); bn[b][0] += t.n; bn[b][1] += p*t.n; bn[b][2] += o*t.n; W += t.n; br += t.n*(o*(1 - p)**2 + (1 - o)*p*p); br0 += t.n*(o*(1 - p0)**2 + (1 - o)*p0*p0); mae += t.n*Math.abs(p - o); } }
  console.log(`${ad.padEnd(40)} Brier ${(br/W).toFixed(4)} (kosulsuz taban ${(br0/W).toFixed(4)}; iyilesme %${yz(1 - br/br0, 1)}) · hucre basi ort. mutlak sapma ${yz(mae/W, 1)} puan`);
  return bn; }
kalib("yalniz rejim x bant (tum anlar)", {}, [0]); kalib("+ gec kalma", { gec:1 }, [0]); kalib("+ gec kalma + hacim", { gec:1, hac:1 }, [0]);
kalib("sinyal anlari: yalniz rejim x bant", {}, [1]); kalib("sinyal anlari: + sinyal kaydirma", { sin:1 }, [1]); kalib("sinyal anlari: + sinyal + gec", { sin:1, gec:1 }, [1]); kalib("sinyal anlari: + sinyal + gec + hacim", { sin:1, gec:1, hac:1 }, [1]);
for(const [ad, ku, tp] of [["TUM ANLAR (rejim x bant + gec kalma)", { gec:1 }, [0]], ["SINYAL ANLARI (+ sinyal + gec kalma)", { sin:1, gec:1 }, [1]]]){ console.log(`guvenilirlik tablosu · ${ad}: tahmin dilimi → testte gerceklesen`); const bn = kalib("", ku, tp); bn.forEach((b, i) => { if(b[0]) console.log(`  tahmin %${i*10}-${i*10 + 10}: ort. tahmin %${yz(b[1]/b[0], 1)} · gerceklesen %${yz(b[2]/b[0], 1)} · agirlik %${yz(b[0]/bn.reduce((a, x) => a + x[0], 0), 1)}`); }); }
console.log("rejim bazinda kalibrasyon (tum anlar, +5/-3 24s ve +5/-5 48s): egitim tahmini → test gerceklesen"); for(let r = 0; r < NR; r++){ const e = top({ tip:0, d:EG, rj:[r] }), t = top({ tip:0, d:TE, rj:[r] }), t3 = top({ tip:0, d:[3], rj:[r] }); const k1 = ki(.05, .03, 0), k2 = ki(.05, .05, 1); console.log(`  ${RA[r].padEnd(8)} +5/-3 24s: ${yz(pT(e, k1), 1)} → ${yz(pT(t, k1), 1)} (son 200g ${yz(pT(t3, k1), 1)}) · +5/-5 48s: ${yz(pT(e, k2), 1)} → ${yz(pT(t, k2), 1)} (son 200g ${yz(pT(t3, k2), 1)})`); }
console.log("donem bazinda kosulsuz (tum anlar) +5/-3 24s · +5/-5 48s:", HEP.map(d => { const g = top({ tip:0, d:[d] }); return `D${d} ${yz(pT(g, ki(.05, .03, 0)), 1)}·${yz(pT(g, ki(.05, .05, 1)), 1)}`; }).join("  "));
console.log("log(24s bant) = a + b·log(1s ATR):", (() => { const [n, sx, sy, sxx, sxy] = H.REG, b = (n*sxy - sx*sy)/(n*sxx - sx*sx), a = (sy - b*sx)/n; return `a=${a.toFixed(3)} b=${b.toFixed(3)} (n=${n}) → ATR %1 ise bant ≈ %${yz(Math.exp(a + b*Math.log(.01)), 1)} · ATR %2 → %${yz(Math.exp(a + b*Math.log(.02)), 1)}`; })());
// ---- motor tablolari (tum veriyle yeniden kurulur)
if(process.argv[3]){ const MA = model(HEP), r3 = v => Math.round(v*1000), cikti = { HX, SY, UF:UF.map(u => u/4), VK, BK, n:H.say, coin:H.coin, tarih:[gun(H.iBas), gun(H.iSon)], P:[], Q:[], kay:{ gec:MA.gec, hac:MA.hac, sin:MA.sin }, atr:(() => { const [n, sx, sy, sxx, sxy] = H.REG, b = (n*sxy - sx*sy)/(n*sxx - sx*sx); return [(sy - b*sx)/n, b]; })(), E:{} };
  for(let r = 0; r <= NR; r++){ cikti.P[r] = []; cikti.Q[r] = []; for(let v = 0; v < NV; v++){ const s = { tip:0, vb:[v] }; if(r < NR) s.rj = [r]; const g = top(s), a = []; for(let k = 0; k < NK; k++) a.push(r3(pT(g, k)), r3(pS(g, k))); cikti.P[r][v] = a;
      cikti.Q[r][v] = ["qcls", "qmfe", "qmae"].map(hk => { const h = hist(s, hk); return QS.map(p => +h.q(p).toFixed(3)); }); } }
  for(const tip of [0, 1]) for(let r = 0; r <= NR; r++) for(let v = 0; v < VG.length; v++){ const s = { tip, vb:VG[v] }; if(r < NR) s.rj = [r]; const g = top(s); cikti.E[tip + "_" + r + "_" + v] = { n:g.n, e:[...Array(NK).keys()].map(k => Math.round(E(g, k)*1e4)) }; }
  fs.writeFileSync(process.argv[3], JSON.stringify(cikti)); console.log("\ntablo yazildi:", process.argv[3]); }
