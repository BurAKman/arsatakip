// HIZ90 (13 Ara 2026): GPT test istegi 1 + 5. Binance 1 dk mum, son 90 gun (+1 gun isinma), Midas evrenindeki Binance USDT coinleri
// (24 sa hacmi >= 300 B$ olanlar; survivorship VAR). Cikti: out/hiz90_olaylar.csv (ham), out/hiz90_ozet.txt.
// Sinyal: dakika i kapanisinda yukselis = c[i] / min(c[i-2], c[i-3], c[i-4]) - 1 (son 2-4 dk); gruplar %0,4-1, 1-2, 2-4, 4-8.
//   Her grup AYRI olay kumesidir: yukselis grubun alt sinirini o dakikada ilk kez gecer (onceki dakikada alt sinirin altinda) ve ust sinirin altindadir;
//   24 sa kayan hacim >= 500 B$; ayni coin + ayni grupta son 60 dk icinde olay yok. Ayni hareket birden fazla grupta (farkli dakikalarda) gorunebilir.
//   sep24 = ayni coin + grupta onceki 24 saatte olay yok (24 sa ufku yalnizca bu altkumede raporlanir).
// Giris: i + d dakikasinin acilisi (d = 1, 5, 15). Ufuk h = 15, 60, 240, 1440 dk: brut = kapanis(e+h-1)/acilis(e) - 1; MFE/MAE ayni pencerede.
// Kontrol: ayni dakikada 3 farkli coin; 24 sa hacim orani 0,5-2, onceki 24 sa 1 dk oynaklik orani 0,67-1,5, son 15 dk icinde >= %0,4 sinyal yok;
//   en yakin 3 (|ln hacim orani| + |ln oynaklik orani|). Ayni giris dakikasi ve ufuk. 3 kontrol bulunamayan olay esli analizden cikar.
// Dogrulama: ilk 60 gun arastirma, son 30 gun dokunulmamis test. Gun bloklu bootstrap (2000), en iyi 1 ve en iyi %1 cikarma, %0,50/0,75/1 maliyet.
const fs = require("fs"); fs.mkdirSync("out", { recursive:true });
const B = "https://data-api.binance.vision/api/v3", M = 60e3, GUN = +((process.env.C || "").split("|")[0] || 90), LIM = +((process.env.C || "").split("|")[1] || 9999);
const J = async u => { for(let i = 0; i < 6; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); if(r.status === 400) return null; }catch(e){} await new Promise(r => setTimeout(r, 500 + i*900)); } return null; };
const src = fs.readFileSync(__dirname + "/../piyasa.js", "utf8"), MIDAS = src.match(/const MIDAS = \("([^"]+)"\)/)[1].split(",");
const out = []; const log = s => { console.log(s); out.push(s); };
const T1 = Math.floor(Date.now()/M)*M - 2*M, T0 = T1 - (GUN + 1)*1440*M, N = (T1 - T0)/M;
async function yukle(b){ const A = { b, o:new Float32Array(N).fill(NaN), h:new Float32Array(N).fill(NaN), l:new Float32Array(N).fill(NaN), c:new Float32Array(N).fill(NaN), q:new Float32Array(N) };
  let t = T0, adet = 0; while(t < T1){ const k = await J(`${B}/klines?symbol=${b}USDT&interval=1m&startTime=${t}&endTime=${T1 - 1}&limit=1000`); if(!k || !k.length) break;
    for(const x of k){ const i = (+x[0] - T0)/M; if(i < 0 || i >= N) continue; A.o[i] = +x[1]; A.h[i] = +x[2]; A.l[i] = +x[3]; A.c[i] = +x[4]; A.q[i] = +x[7]; adet++; } t = +k.at(-1)[0] + M; if(k.length < 1000) break; }
  return adet > N*0.5 ? A : null; }
let seed = 987654; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : NaN, pc = (x, d = 2) => isFinite(x) ? (x*100).toFixed(d) + "%" : "—";
(async () => {
  const tk = await J(B + "/ticker/24hr"), var_ = new Set((tk || []).filter(x => x.symbol.endsWith("USDT") && +x.quoteVolume >= 3e5).map(x => x.symbol.slice(0, -4)));
  const evren = [...new Set(["BTC", ...MIDAS.slice(0, LIM)])].filter(b => var_.has(b) && !/^(USDT|PAXG|USDC|FDUSD)$/.test(b));
  log(`HIZ90 · ${GUN} gun · aday ${evren.length} coin · indiriliyor…`);
  const C = []; let ix = 0; await Promise.all(Array.from({ length:8 }, async () => { while(ix < evren.length){ const b = evren[ix++]; const A = await yukle(b); if(A) C.push(A); } }));
  C.sort((a, b) => (a.b === "BTC" ? -1 : b.b === "BTC" ? 1 : a.b.localeCompare(b.b))); const btc = C.find(x => x.b === "BTC");
  log(`yuklenen ${C.length} coin · ${N} dakika`);
  // on hesap: kayan 24 sa hacim, 24 sa 1 dk oynaklik, yukselis, son sicak dakika
  for(const A of C){ const P = new Float64Array(N + 1), S1 = new Float64Array(N + 1), S2 = new Float64Array(N + 1), K = new Int32Array(N + 1);
    for(let i = 0; i < N; i++){ P[i+1] = P[i] + (A.q[i] || 0); const r = i && A.c[i] > 0 && A.c[i-1] > 0 ? Math.log(A.c[i]/A.c[i-1]) : NaN; const ok = isFinite(r);
      S1[i+1] = S1[i] + (ok ? r : 0); S2[i+1] = S2[i] + (ok ? r*r : 0); K[i+1] = K[i] + (ok ? 1 : 0); }
    A.v24 = i => i >= 1440 ? P[i+1] - P[i-1439] : NaN; A.vol = i => { if(i < 1440) return NaN; const n = K[i+1] - K[i-1439]; if(n < 600) return NaN; const m = (S1[i+1] - S1[i-1439])/n; return Math.sqrt(Math.max(0, (S2[i+1] - S2[i-1439])/n - m*m)); };
    A.r = new Float32Array(N).fill(NaN); A.sicak = new Int32Array(N).fill(-1e9); let son = -1e9;
    for(let i = 4; i < N; i++){ const mn = Math.min(A.c[i-2], A.c[i-3], A.c[i-4]); A.r[i] = A.c[i]/mn - 1; if(A.r[i] >= .004) son = i; A.sicak[i] = son; } }
  function sonuc(A, e){ if(!(A.o[e] > 0) || e + 1440 > N) return null; const g = A.o[e], R = {}; let mx = -Infinity, mn = Infinity;
    for(let k = 0; k < 1440; k++){ const j = e + k; if(!(A.c[j] > 0)) return null; if(A.h[j] > mx) mx = A.h[j]; if(A.l[j] < mn) mn = A.l[j];
      if(k === 14 || k === 59 || k === 239 || k === 1439) R[k + 1] = { g:A.c[j]/g - 1, mfe:mx/g - 1, mae:mn/g - 1 }; } return R; }
  const D = [1, 5, 15], H = [15, 60, 240, 1440], GR = [[.004, .01], [.01, .02], [.02, .04], [.04, .08]], GAD = ["%0,4-1", "%1-2", "%2-4", "%4-8"];
  const SES = h => h >= 3 && h < 11 ? "Asya" : h >= 11 && h < 17 ? "Avrupa" : h >= 17 ? "ABD" : "Gece";
  const E = [], sonOlay = new Map(); let kontrolYok = 0;
  for(let i = 1441; i < N - 1440 - 16; i++){ for(const A of C){ if(A === btc) continue; const r = A.r[i]; if(!(r >= .004)) continue;
    for(let gr = 0; gr < 4; gr++){ const [lo, hi] = GR[gr];
      if(!(r >= lo && r < hi) || !(A.r[i-1] < lo)) continue; const v = A.v24(i); if(!(v >= 5e5)) continue; const so = sonOlay.get(A.b + gr) ?? -1e9; if(i - so < 60) continue;
      const vol = A.vol(i); if(!(vol > 0)) continue;
      const Rs = D.map(d => sonuc(A, i + d)); if(Rs.some(x => !x)) continue;
      // kontroller
      const ad = []; for(const B2 of C){ if(B2 === A || B2 === btc) continue; if(!(B2.c[i] > 0) || B2.sicak[i] > i - 15) continue; const v2 = B2.v24(i), o2 = B2.vol(i);
        if(!(v2 > 0 && o2 > 0)) continue; const lv = Math.log(v2/v), lo = Math.log(o2/vol); if(Math.abs(lv) > Math.log(2) || Math.abs(lo) > Math.log(1.5)) continue; ad.push({ B2, s:Math.abs(lv) + Math.abs(lo) }); }
      ad.sort((a, b) => a.s - b.s); const kon = []; for(const x of ad){ const Rk = D.map(d => sonuc(x.B2, i + d)); if(Rk.some(y => !y)) continue; kon.push(Rk); if(kon.length === 3) break; }
      if(kon.length < 3) kontrolYok++;
      const t = T0 + i*M, saat = (new Date(t).getUTCHours() + 3) % 24, q3 = A.q[i] + A.q[i-1] + A.q[i-2]; let q60 = 0; for(let k = i - 63; k < i - 3; k++) q60 += A.q[k] || 0;
      const ev = { b:A.b, t, gun:Math.floor((t - T0)/864e5), gr, r, volr:q60 > 0 ? q3/3/(q60/60) : NaN, btcr:btc.c[i]/btc.c[i-3] - 1, ch24:A.c[i]/A.c[i-1440] - 1, ses:SES(saat), sep24:i - so >= 1440, nk:kon.length, R:Rs, K:kon.length === 3 ? kon : null };
      E.push(ev); sonOlay.set(A.b + gr, i); } } }
  const ARAS = 60; // ilk 60 gun arastirma (isinma gunu haric: gun 1..60), sonrasi test
  log(`olay ${E.length} · 3 kontrol bulunamayan ${kontrolYok} · arastirma gun < ${ARAS + 1}, test sonrasi`);
  // ham CSV
  const GADc = ["0.4-1%", "1-2%", "2-4%", "4-8%"]; const bas = ["coin", "zaman_utc", "gun", "grup", "yukselis", "hacim_orani_3dk", "btc_3dk", "degisim_24s", "seans", "ayrik24", "kontrol_sayisi"];
  for(const d of D) for(const h of H) bas.push(`d${d}_h${h}_brut`, `d${d}_h${h}_mfe`, `d${d}_h${h}_mae`, `d${d}_h${h}_kontrol_brut`);
  const satir = [bas.join(",")]; for(const e of E){ const s = [e.b, new Date(e.t).toISOString(), e.gun, GADc[e.gr], e.r.toFixed(5), e.volr.toFixed(2), e.btcr.toFixed(5), e.ch24.toFixed(4), e.ses, e.sep24 ? 1 : 0, e.nk];
    D.forEach((d, di) => H.forEach(h => { const x = e.R[di][h]; s.push(x.g.toFixed(5), x.mfe.toFixed(5), x.mae.toFixed(5), e.K ? ort(e.K.map(k => k[di][h].g)).toFixed(5) : ""); })); satir.push(s.join(",")); }
  fs.writeFileSync("out/hiz90_olaylar.csv", satir.join("\n"));
  // istatistik
  function boot(L, f){ const G = new Map(); for(const x of L){ if(!G.has(x.gun)) G.set(x.gun, []); G.get(x.gun).push(f(x)); } const gs = [...G.values()]; if(gs.length < 5) return [NaN, NaN];
    const m = []; for(let r = 0; r < 2000; r++){ let s = 0, n = 0; for(let k = 0; k < gs.length; k++){ const g = gs[Math.floor(rnd()*gs.length)]; for(const v of g){ s += v; n++; } } m.push(s/n); } m.sort((a, b) => a - b); return [m[50], m[1949]]; }
  function ozet(L, di, h, c = .0075){ L = L.filter(x => x.K && (h < 1440 || x.sep24)); const n = L.length; if(n < 20) return null; const net = L.map(x => x.R[di][h].g - c), kn = L.map(x => ort(x.K.map(k => k[di][h].g)) - c), fark = net.map((v, k) => v - kn[k]);
    const s = [...net].sort((a, b) => b - a), top1 = Math.max(1, Math.floor(n*.01)); const [lo, hi] = boot(L, x => x.R[di][h].g - ort(x.K.map(k => k[di][h].g)));
    return { n, gun:new Set(L.map(x => x.gun)).size, net:ort(net), kon:ort(kn), fark:ort(fark), lo, hi, isabet:net.filter(v => v > 0).length/n, med:s[Math.floor(n/2)], eniyi1:ort(s.slice(1)), eniyiyuzde1:ort(s.slice(top1)),
      mfe:ort(L.map(x => x.R[di][h].mfe)), mae:ort(L.map(x => x.R[di][h].mae)), n05:ort(L.map(x => x.R[di][h].g - .005)), n10:ort(L.map(x => x.R[di][h].g - .01)) }; }
  const yaz = (ad, z) => z ? `${ad.padEnd(34)} n=${String(z.n).padStart(5)} gun=${String(z.gun).padStart(2)} net=${pc(z.net).padStart(7)} kontrol=${pc(z.kon).padStart(7)} fark=${pc(z.fark).padStart(7)} GA95[${pc(z.lo)} ${pc(z.hi)}] isabet=${pc(z.isabet, 0)} medyan=${pc(z.med)} -eniyi=${pc(z.eniyi1)} -eniyi%1=${pc(z.eniyiyuzde1)} MFE=${pc(z.mfe)} MAE=${pc(z.mae)} net@0,5=${pc(z.n05)} net@1=${pc(z.n10)}` : `${ad.padEnd(34)} az ornek`;
  const ar = E.filter(x => x.gun <= ARAS), te = E.filter(x => x.gun > ARAS);
  for(const [kad, KL] of [["ARASTIRMA (ilk 60 gun)", ar], ["TEST (son 30 gun, dokunulmamis)", te]]){ log(`\n===== ${kad} · maliyet %0,75 · net = brut - maliyet · fark = olay - esli 3 kontrol ortalamasi =====`);
    for(let g = 0; g < 4; g++){ const L = KL.filter(x => x.gr === g); for(const [di, d] of D.entries()) for(const h of H) log(yaz(`${g < 0 ? "TUMU" : GAD[g]} · gecikme ${d} dk · ${h} dk`, ozet(L, di, h))); log(""); } }
  // kosul taramasi: yalnizca arastirma doneminde, gecikme 1 dk; secim kurali onceden: n >= 150, net > 0 ve fark GA95 alt > 0
  const VR = v => v < 2 ? "hacim<2x" : v < 5 ? "hacim2-5x" : v < 15 ? "hacim5-15x" : "hacim>15x", BR = v => v < 0 ? "btc-" : v < .003 ? "btc0-0,3" : "btc>0,3", CR = v => v < -.05 ? "24s<-5" : v < .05 ? "24s-5..5" : "24s>5";
  const boyut = [["hacim", x => VR(x.volr)], ["btc", x => BR(x.btcr)], ["24s", x => CR(x.ch24)], ["seans", x => x.ses]];
  log(`\n===== KOSUL TARAMASI · gecikme 1 dk · arastirmada secim: n>=150, net>0 ve fark GA95 alt>0 · secilenler testte =====`);
  const hucre = []; for(let g = 0; g < 4; g++) for(const [bad, f] of boyut){ const deg = [...new Set(E.map(f))]; for(const dv of deg) for(const h of [60, 240]){
    const sec = x => (g < 0 || x.gr === g) && f(x) === dv, za = ozet(ar.filter(sec), 0, h), zt = ozet(te.filter(sec), 0, h); if(za) hucre.push({ ad:`${g < 0 ? "tum" : GAD[g]} & ${dv} · ${h} dk`, za, zt }); } }
  const secilen = hucre.filter(x => x.za.n >= 150 && x.za.net > 0 && x.za.lo > 0); log(`taranan hucre ${hucre.length} · secilen ${secilen.length}`);
  for(const x of secilen){ log(yaz("ARS " + x.ad, x.za)); log(yaz("TST " + x.ad, x.zt)); }
  log(`\n--- arastirmada farki en yuksek 12 hucre (n>=150), testteki karsiliklari ---`);
  for(const x of hucre.filter(x => x.za.n >= 150).sort((a, b) => b.za.fark - a.za.fark).slice(0, 12)){ log(yaz("ARS " + x.ad, x.za)); log(yaz("TST " + x.ad, x.zt)); }
  fs.writeFileSync("out/hiz90_ozet.txt", out.join("\n")); log("BITTI");
})().catch(e => { console.log("HATA", e); process.exit(1); });
