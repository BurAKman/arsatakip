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
// ---- MODEL (motorun yaptiginin aynisi): taban tablo rejim x bant (tum anlar) ya da sinyal tablosu; gec kalma -> stop log-odds kaydirma; hacim kati -> kucuk kaydirma (yalniz tum anlar)
const lg = p => Math.log(p/(1 - p)), sg = z => 1/(1 + Math.exp(-z)), kis = p => Math.min(.995, Math.max(.005, p));
const SV = [[0, 1], [2], [3], [4], [5], [6], [7]], SMIN = 1500;                    // sinyal tablosunun bant kovalari (ilk ikisi birlesik)
function sinHuc(D, r, v){ const rj = r < NR ? [r] : undefined; let g = top({ tip:1, d:D, rj, vb:SV[v] }); if(g.n >= SMIN) return g;
  const kom = [...new Set([].concat(SV[Math.max(0, v - 1)], SV[v], SV[Math.min(SV.length - 1, v + 1)]))]; g = top({ tip:1, d:D, rj, vb:kom }); if(g.n >= SMIN || r === NR) return g; return sinHuc(D, NR, v); }
function model(D){ const tab = [], sin = []; for(let r = 0; r <= NR; r++){ tab[r] = []; sin[r] = []; for(let v = 0; v < NV; v++) tab[r][v] = top({ tip:0, d:D, vb:[v], ...(r < NR ? { rj:[r] } : {}) }); for(let v = 0; v < SV.length; v++) sin[r][v] = sinHuc(D, r, v); }
  // kaydirma: (rejim,bant) hucresi icinde alt grup - referans grup; n agirlikli; [hedef logit, stop logit, beklenti farki] x ufuk
  const kay = (tip, alt, ref) => { const o = [[0, 0], [0, 0], [0, 0]], w = [[0, 0], [0, 0], [0, 0]]; for(let r = 0; r < NR; r++) for(let v = 0; v < NV; v++){ const g = top({ tip, d:D, rj:[r], vb:[v], ...alt }), b = top({ tip, d:D, rj:[r], vb:[v], ...ref }); if(g.n < 150 || b.n < 150) continue;
      for(const x of PX) for(const y of PY) for(let u = 0; u < 2; u++){ const k = ki(x, y, u); for(let j = 0; j < 3; j++){ if(j === 2){ o[2][u] += g.n*(E(g, k) - E(b, k)); w[2][u] += g.n; continue; } const pa = j ? pS(g, k) : pT(g, k), pb = j ? pS(b, k) : pT(b, k); if(pa < .01 || pb < .01 || pa > .99 || pb > .99) continue; o[j][u] += g.n*(lg(pa) - lg(pb)); w[j][u] += g.n; } } }
    return o.map((a, j) => a.map((s, u) => w[j][u] ? s/w[j][u] : 0)); };
  return { tab, sin, gec:[0, 1].map(tip => [null, kay(tip, { lf:[1] }, { lf:[0] }), kay(tip, { lf:[2] }, { lf:[0] })]), hac:tum(NB).map(i => i === 1 ? null : kay(0, { bb:[i] }, { bb:[1] })) }; }
// kul: { gec, hac } hangi kaydirmalar uygulansin. Donus [pHedef, pStop]
function tahmin(M, r, v, lf, bb, tip, k, kul){ const u = k % 2, g = tip ? M.sin[r][v <= 1 ? 0 : v - 1] : M.tab[r][v]; let zt = lg(kis(pT(g, k))), zs = lg(kis(pS(g, k)));
  if(kul.gec && lf > 0){ zs += M.gec[tip][lf][1][u]; } if(kul.hac && !tip && M.hac[bb]){ zt += M.hac[bb][0][u]; zs += M.hac[bb][1][u]; }
  let a = sg(zt), b = sg(zs); if(a + b > 1){ const t = a + b; a /= t; b /= t; } return [a, b]; }
bas("5. MODEL ve KALIBRASYON (egitimde kur, testte sina)");
const M = model(EG), Mt = model(TE), MA = model(HEP), f2 = a => a ? `hedef ${a[0].map(v => v.toFixed(2)).join("/")} · stop ${a[1].map(v => v.toFixed(2)).join("/")} · beklenti ${a[2].map(v => yz(v, 2)).join("/")}` : "-";
for(const [ad, X] of [["egitim", M], ["test", Mt], ["hepsi", MA]]){ console.log(`log-odds kaydirma (24s/48s) ve beklenti farki (puan) · ${ad}:`); for(const tip of [0, 1]) for(const l of [1, 2]) console.log(`  ${tip ? "sinyal" : "tum   "} gec kalma ${LA[l].padEnd(2)}:`, f2(X.gec[tip][l])); BA.forEach((b, i) => console.log(`  tum    hacim ${b.padEnd(8)}:`, f2(X.hac[i]))); }
function kalib(ad, kul, tipler, hangi = 0){ const NBIN = 10, bn = Array.from({ length:NBIN }, () => [0, 0, 0]); let br = 0, br0 = 0, W = 0, mae = 0; const eg = {};
  for(const tip of tipler) for(let r = 0; r < NR; r++) for(let lf = 0; lf < NL; lf++) for(let bb = 0; bb < NB; bb++) for(let v = 0; v < NV; v++){ const t = top({ tip, d:TE, rj:[r], lf:[lf], bb:[bb], vb:[v] }); if(!t.n) continue;
      for(const x of PX) for(const y of PY) for(let u = 0; u < 2; u++){ const k = ki(x, y, u), p = tahmin(M, r, v, lf, bb, tip, k, kul)[hangi], o = hangi ? pS(t, k) : pT(t, k), kk = k + "_" + hangi, p0 = (eg[kk] = eg[kk] || (hangi ? pS : pT)(top({ tip:0, d:EG }), k));
        const b = Math.min(NBIN - 1, Math.floor(p*NBIN)); bn[b][0] += t.n; bn[b][1] += p*t.n; bn[b][2] += o*t.n; W += t.n; br += t.n*(o*(1 - p)**2 + (1 - o)*p*p); br0 += t.n*(o*(1 - p0)**2 + (1 - o)*p0*p0); mae += t.n*Math.abs(p - o); } }
  if(ad) console.log(`${ad.padEnd(44)} Brier ${(br/W).toFixed(4)} (kosulsuz taban ${(br0/W).toFixed(4)}; iyilesme %${yz(1 - br/br0, 1)}) · ince hucre basi ort. mutlak sapma ${yz(mae/W, 1)} puan`);
  return bn; }
for(const [h, had] of [[0, "ONCE HEDEF"], [1, "ONCE STOP"]]){ console.log("-- " + had); kalib("tum anlar: yalniz rejim x bant", {}, [0], h); kalib("tum anlar: + gec kalma (stop)", { gec:1 }, [0], h); kalib("tum anlar: + gec kalma + hacim kati", { gec:1, hac:1 }, [0], h);
  kalib("sinyal anlari: sinyal tablosu", {}, [1], h); kalib("sinyal anlari: + gec kalma (stop)", { gec:1 }, [1], h); }
for(const [ad, tp, h] of [["TUM ANLAR · once hedef", [0], 0], ["TUM ANLAR · once stop", [0], 1], ["SINYAL ANLARI · once hedef", [1], 0], ["SINYAL ANLARI · once stop", [1], 1]]){ console.log(`guvenilirlik tablosu · ${ad}: tahmin dilimi → testte gerceklesen`); const bn = kalib("", { gec:1, hac:1 }, tp, h), W = bn.reduce((a, x) => a + x[0], 0); bn.forEach((b, i) => { if(b[0]/W > .0005) console.log(`  tahmin %${i*10}-${i*10 + 10}: ort. tahmin %${yz(b[1]/b[0], 1)} · gerceklesen %${yz(b[2]/b[0], 1)} · agirlik %${yz(b[0]/W, 1)}`); }); }
console.log("rejim bazinda (tum anlar): egitim → test (son 200g) · once hedef [once stop]"); for(const [x, y, u] of [[.05, .03, 0], [.05, .05, 1], [.03, .02, 0], [.08, .05, 1]]) for(let r = 0; r < NR; r++){ const e = top({ tip:0, d:EG, rj:[r] }), t = top({ tip:0, d:TE, rj:[r] }), t3 = top({ tip:0, d:[3], rj:[r] }), k = ki(x, y, u); console.log(`  +${x*100}/-${y*100} ${UF[u]/4}s ${RA[r].padEnd(8)} ${yz(pT(e, k), 1)} → ${yz(pT(t, k), 1)} (${yz(pT(t3, k), 1)}) [${yz(pS(e, k), 1)} → ${yz(pS(t, k), 1)}]`); }
console.log("ayni bantta rejim farki (tum veri, bant 6-8 ve 8-11 birlikte): once hedef / once stop / beklenti"); for(const [x, y, u] of [[.05, .03, 0], [.05, .05, 1], [.08, .05, 1]]) console.log(`  +${x*100}/-${y*100} ${UF[u]/4}s: ` + RA.map((ra, r) => { const g = top({ tip:0, rj:[r], vb:[3, 4] }), k = ki(x, y, u); return `${ra} ${yz(pT(g, k), 1)}/${yz(pS(g, k), 1)}/${yz(E(g, k), 2)}`; }).join(" · "));
console.log("donem bazinda kosulsuz (tum anlar) +5/-3 24s · +5/-5 48s:", HEP.map(d => { const g = top({ tip:0, d:[d] }); return `D${d} ${yz(pT(g, ki(.05, .03, 0)), 1)}·${yz(pT(g, ki(.05, .05, 1)), 1)}`; }).join("  "));
const ATR = (() => { const [n, sx, sy, sxx, sxy] = H.REG, b = (n*sxy - sx*sy)/(n*sxx - sx*sx); return [(sy - b*sx)/n, b]; })();
console.log(`log(24s bant) = a + b·log(1s ATR): a=${ATR[0].toFixed(3)} b=${ATR[1].toFixed(3)} → ATR %1 ise bant ≈ %${yz(Math.exp(ATR[0] + ATR[1]*Math.log(.01)), 1)} · ATR %2 → %${yz(Math.exp(ATR[0] + ATR[1]*Math.log(.02)), 1)}`);
// ---- sinyal anlarinda aralik
bas("6. SINYAL ANLARINDA 24s ARALIK (banda bolunmus; rejimler birlikte; tum veri) — tum anlarla karsilastirma");
for(const [hk, ad] of [["qcls", "kapanis"], ["qmfe", "yukari max"], ["qmae", "asagi max"]]){ console.log(`-- ${ad}: p10 p15 p25 p50 p75 p85 p90  (sinyal | tum anlar)`); SV.forEach((vb, v) => { const a = hist({ tip:1, vb }, hk), b = hist({ tip:0, vb }, hk); console.log(`bant ${vb.map(i => VA[i]).join("+")}`.padEnd(22), ("n " + a.N).padEnd(9), QS.map(p => a.q(p).toFixed(2).padStart(6)).join(""), " |", QS.map(p => b.q(p).toFixed(2).padStart(6)).join("")); }); }
// ---- onerilen cift: pratik izgarada (hedef 3..10, stop 3..8) egitim ve testin KOTUSUNU en iyi yapan (maximin)
const OX = [.03, .04, .05, .06, .08, .10], OY = [.03, .04, .05, .06, .08];
// Yuzey duz oldugu icin: en iyinin 0,05 puan yakinindaki ciftler "esdeger" sayilir; aralarindan varsayilan tarza (+%5/-%3/24s) en yakin olan secilir (kart her bantta baska cift gostermesin).
function oner(e, t, a){ let ed = -9, mn = 9, mx = -9; const L = []; for(const x of OX) for(const y of OY) for(let u = 0; u < 2; u++){ const k = ki(x, y, u), d = Math.min(E(e, k), E(t, k)); L.push([k, d, Math.abs(x - .05) + Math.abs(y - .03) + u*.001]); if(d > ed) ed = d; const v = E(a, k); if(v < mn) mn = v; if(v > mx) mx = v; }
  const en = L.filter(z => z[1] >= ed - .0005).sort((p, q) => p[2] - q[2])[0][0], esd = L.filter(z => z[1] >= ed - .0005).length;
  return { k:en, eE:E(e, en), eT:E(t, en), e:E(a, en), mn, mx, n:a.n, esd, enIyi:ed }; }
const kad = k => { const u = k % 2, y = (k >> 1) % SY.length, x = Math.floor((k >> 1)/SY.length); return `+${HX[x]*100}/-${SY[y]*100}/${UF[u]/4}s`; };
bas("7. ONERILEN HEDEF/STOP (pratik izgara: hedef %3-10, stop %3-8; olcut: egitim ve testin kotusu en yuksek)");
for(let r = 0; r <= NR; r++) for(let v = 0; v < NV; v++){ const s = { tip:0, vb:[v], ...(r < NR ? { rj:[r] } : {}) }, o = oner(top({ ...s, d:EG }), top({ ...s, d:TE }), top(s)); console.log(`tum    ${(RA[r] || "hepsi").padEnd(8)} bant ${VA[v].padEnd(10)} ${kad(o.k).padEnd(12)} beklenti egitim ${yz(o.eE, 2)} · test ${yz(o.eT, 2)} · hepsi ${yz(o.e, 2)} · pratik izgara ${yz(o.mn, 2)}…${yz(o.mx, 2)} · esdeger cift ${o.esd}/60 · en iyi olcut ${yz(o.enIyi, 2)}`); }
for(let r = 0; r <= NR; r++) for(const [la, lf] of [["gec 0", [0]], ["gec 1+", [1, 2]]]){ const s = { tip:1, lf, ...(r < NR ? { rj:[r] } : {}) }, o = oner(top({ ...s, d:EG }), top({ ...s, d:TE }), top(s)); console.log(`sinyal ${(RA[r] || "hepsi").padEnd(8)} ${la.padEnd(15)} ${kad(o.k).padEnd(12)} beklenti egitim ${yz(o.eE, 2)} · test ${yz(o.eT, 2)} · hepsi ${yz(o.e, 2)} · pratik izgara ${yz(o.mn, 2)}…${yz(o.mx, 2)} · n ${o.n}`); }
// ---- motor tablolari (tum veriyle yeniden kurulur)
if(process.argv[3]){ const r3 = v => Math.round(v*1000), paket = g => { const a = []; for(let k = 0; k < NK; k++) a.push(r3(pT(g, k)), r3(pS(g, k)), Math.round(E(g, k)*1e4)); return a; }, y2 = a => a ? a.map(x => x.map(v => +v.toFixed(j3(x, a)))) : null, j3 = (x, a) => a.indexOf(x) === 2 ? 4 : 2;
  const C = { HX, SY, UF:UF.map(u => u/4), VK, BK, SV, QS, OX, OY, n:H.say, coin:H.coin, tarih:[gun(H.iBas), gun(H.iSon)], P:[], PS:[], Q:[], QSN:[], ON:[], ONS:[], gec:MA.gec.map(t => t.map(y2)), hac:MA.hac.map(y2), atr:ATR.map(v => +v.toFixed(3)) };
  for(let r = 0; r <= NR; r++){ C.P[r] = []; C.PS[r] = []; C.Q[r] = []; C.ON[r] = []; C.ONS[r] = [];
    for(let v = 0; v < NV; v++){ const s = { tip:0, vb:[v], ...(r < NR ? { rj:[r] } : {}) }; C.P[r][v] = paket(MA.tab[r][v]); C.Q[r][v] = ["qcls", "qmfe", "qmae"].map(hk => { const h = hist(s, hk); return QS.map(p => +h.q(p).toFixed(3)); }); const o = oner(top({ ...s, d:EG }), top({ ...s, d:TE }), top(s)); C.ON[r][v] = [o.k, Math.round(o.eE*1e4), Math.round(o.eT*1e4), Math.round(o.e*1e4), Math.round(o.mn*1e4), Math.round(o.mx*1e4)]; }
    for(let v = 0; v < SV.length; v++) C.PS[r][v] = paket(MA.sin[r][v]);
    [[0], [1, 2]].forEach((lf, i) => { const s = { tip:1, lf, ...(r < NR ? { rj:[r] } : {}) }, o = oner(top({ ...s, d:EG }), top({ ...s, d:TE }), top(s)); C.ONS[r][i] = [o.k, Math.round(o.eE*1e4), Math.round(o.eT*1e4), Math.round(o.e*1e4), Math.round(o.mn*1e4), Math.round(o.mx*1e4)]; }); }
  SV.forEach((vb, v) => { C.QSN[v] = ["qcls", "qmfe", "qmae"].map(hk => { const h = hist({ tip:1, vb }, hk); return QS.map(p => +h.q(p).toFixed(3)); }); });
  const js = JSON.stringify(C), hedefD = process.argv[3];
  if(/\.js$/.test(hedefD)){ const m = fs.readFileSync(hedefD, "utf8"), i = m.indexOf("/*TABLO-BAS*/"), j = m.indexOf("/*TABLO-SON*/"); if(i < 0 || j < 0) throw new Error("isaret yok"); fs.writeFileSync(hedefD, m.slice(0, i + 13) + js + m.slice(j)); } else fs.writeFileSync(hedefD, js);
  console.log("\ntablo yazildi:", hedefD, js.length, "bayt"); }
