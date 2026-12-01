// GECICI: "skor >= 50 + %7'de kar al" hipotezi. Botun bulut radari (v6.36) birebir yeniden kuruldu: her saat basi, o ana kadarki veriyle
// aday secimi (24s +%1 ustu ilk 60 + 15 dk ivmesi gecenler), skor (hacim kati, 4 sa fiyat, 7 gun cokus, 15 dk ivme, kucuk coin, alici payi; CoinGecko trend +10 EKSIK: tarihsel veri yok), tur (erken / cok erken / ucmus).
// Giris: sinyal saatinden sonraki 5 dk mumunun acilisi. Cikislar: ISIK v2 (96 sa) · +%7 kar al / -%20 · +%7 / -%7 · +%10 / -%20 (ayni mumda ikisi: stop). Maliyet %0,75.
// Kontrol: ayni saatte, 24 saatlik hacmi 1/3x-3x olan, sinyal vermeyen rastgele coin, ayni cikis.
const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, M5 = 3e5, H1 = 36e5, GUN = +(process.env.GUN || 90), MAL = .75;
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
let tohum = 21; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
(async () => { const t0 = Date.now(), SON = Math.floor(Date.now()/H1)*H1, BAS = SON - (GUN + 8)*864e5;
  const tr = await j(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`.replace(/^/, ""), 4).catch(() => null);
  let TRL; try{ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(); TRL = r[0].veri.L; }catch(e){ console.log("TR evreni yok"); return; }
  const SY = TRL.filter(b => !/^(USDT|USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR)$/.test(b)), D = {}, q = [...SY];
  await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const b = q.shift(), K = { t:[], o:[], h:[], l:[], c:[], v:[], n:[], tb:[] }; let s = BAS;
      try{ while(s < SON + 4*864e5){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=5m&startTime=${s}&limit=1000`); if(!Array.isArray(r) || !r.length) break; for(const m of r){ if(+m[6] >= Date.now()) break; K.t.push(+m[0]); K.o.push(+m[1]); K.h.push(+m[2]); K.l.push(+m[3]); K.c.push(+m[4]); K.v.push(+m[7]); K.n.push(+m[8]); K.tb.push(+m[10]); } s = +r[r.length - 1][0] + M5; if(r.length < 1000) break; await bekle(40); } }catch(e){ continue; }
      if(K.t.length > 3000){ K.ix = new Map(K.t.map((t, i) => [t, i])); const P = [0], N = [0], TB = [0]; for(let i = 0; i < K.t.length; i++){ P.push(P[i] + K.v[i]); N.push(N[i] + K.n[i]); TB.push(TB[i] + K.tb[i]); } K.P = P; K.N = N; K.TB = TB; D[b] = K; } } }));
  const BD = await j(`${BN}/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=400`), BG = BD.map(k => [+k[0], +k[4]]);
  const btcDurum = T => { const g = BG.filter(x => x[0] + 864e5 <= T); if(g.length < 51) return null; const c = g.map(x => x[1]), n = c.length, ma = (k) => c.slice(n - k, n).reduce((a, b) => a + b, 0)/k; return { u50:c[n - 1] > ma(50), u20:c[n - 1] > ma(20), r7:c[n - 1]/c[n - 8] - 1 }; };
  const C = Object.keys(D); console.log(`veri ${C.length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // saatlik degerlendirme
  const SIG = [], son = {}, cik = (K, i0, kur) => { const g = K.o[i0]; if(!(g > 0)) return null; const S = { g, st:g*.8, tepe:g }; let r = {};
      for(let i = i0; i < Math.min(K.t.length, i0 + 1152); i++){ const o = K.o[i], h = K.h[i], l = K.l[i], c = K.c[i], son_ = i === Math.min(K.t.length, i0 + 1152) - 1;
        if(r.A == null){ if(l <= S.st) r.A = Math.min(S.st, o)/g - 1; else { if(h > S.tepe) S.tepe = h; if(S.tepe >= g*1.15) S.st = Math.max(S.st, S.tepe*.7); if(S.tepe >= g*1.25) S.st = Math.max(S.st, g*1.004); if(S.tepe >= g*1.35) S.st = Math.max(S.st, S.tepe*.88); if(son_) r.A = c/g - 1; } }
        for(const [k, tp, sl] of [["B", 1.07, .8], ["C", 1.07, .93], ["D", 1.10, .8]]){ if(r[k] != null) continue; if(l <= g*sl) r[k] = Math.min(o, g*sl)/g - 1; else if(h >= g*tp) r[k] = Math.max(o, g*tp)/g - 1; else if(son_) r[k] = c/g - 1; }
        if(r.A != null && r.B != null && r.C != null && r.D != null) break; }
      if(i0 + 1152 > K.t.length) return null; r.tepe = 0; for(let i = i0; i < i0 + 1152; i++) r.tepe = Math.max(r.tepe, K.h[i]/g - 1); return r; };
  for(let T = BAS + 8*864e5; T <= SON - 4*864e5; T += H1){ const L = [];
    for(const b of C){ const K = D[b], i = K.ix.get(T - M5); if(i == null || i < 2016) continue; if(K.t[i] - K.t[i - 2015] !== 2015*M5) continue;
      const q24 = K.P[i + 1] - K.P[i - 287]; if(q24 < 15e4) continue; const n24 = K.N[i + 1] - K.N[i - 287], q15 = K.P[i + 1] - K.P[i - 2], n15 = K.N[i + 1] - K.N[i - 2];
      const x = { b, i, q24, ch:(K.c[i]/K.c[i - 288] - 1)*100, iv15:q15/(q24/96), ic15:n15/(n24/96), m15:(K.c[i]/K.o[i - 2] - 1)*100, q15, n15 }; x.ivmeGecti = x.iv15 >= 3 && x.ic15 >= 2 && x.m15 > .5 && x.q15 >= 20000 && x.n15 >= 40; L.push(x); }
    const aday = L.filter(x => x.ch > 1).sort((a, b) => b.ch - a.ch).slice(0, 60); L.filter(x => !aday.includes(x) && x.ivmeGecti).sort((a, b) => b.iv15 - a.iv15).slice(0, 30).forEach(x => aday.push(x));
    const sinyalci = new Set();
    for(const x of aday){ const K = D[x.b], i = x.i, sa = j2 => K.P[i + 1 - j2*12] - K.P[i + 1 - (j2 + 1)*12];   // j2. onceki saat hacmi (0 = son saat)
      const son2 = sa(0) + sa(1); let tab = 0; for(let k = 2; k < 26; k++) tab += sa(k); tab = tab/24*2; const hk = tab > 0 ? son2/tab : 0;
      const cS = k => K.c[i - k*12], m4 = cS(0)/cS(4) - 1; let dip24 = Infinity; for(let k = i - 287; k <= i; k++) dip24 = Math.min(dip24, K.l[k]); const dipten = K.c[i]/dip24 - 1;
      let tp = 0, dd7 = 0; for(let k = i - 2015; k <= i - 48; k++){ tp = Math.max(tp, K.h[k]); dd7 = Math.min(dd7, K.l[k]/tp - 1); }
      const alici = (() => { const a = K.TB[i + 1] - K.TB[i + 1 - 72], t = K.P[i + 1] - K.P[i + 1 - 72]; return t > 0 ? Math.round(a/t*100) : null; })();
      const iv = (bonus) => x.iv15 >= 6 && x.ic15 >= 3 && (bonus || x.m15 >= 3) && x.q15 >= 20000 && x.n15 >= 40;
      let p = Math.min(hk, 10)*3.5, mad = 0; if(hk >= 4) mad++; if(m4 >= .06 && m4 <= .4) p += 12; else if(m4 > .4) p -= 10; if(dd7 <= -.4){ p += 15; mad++; } else if(dd7 <= -.25){ p += 8; mad++; }
      if(iv(true)){ p += 5; mad++; } if(x.q24 < 20e6){ p += 5; mad++; } if(alici >= 58){ p += 6; mad++; } const skor = Math.max(0, Math.min(100, Math.round(p)));
      let tur = null; if((hk >= 4 && m4 >= .06 || iv(false)) && m4 <= .4 && dipten <= .6) tur = "erken"; else if(hk >= 2.5 && m4 >= .02 && m4 < .06 && (alici == null || alici >= 55) && dipten <= .3) tur = "ilk"; else if(hk >= 3 && (m4 > .4 || dipten > .6)) tur = "gec";
      if(!tur) continue; sinyalci.add(x.b); if(son[x.b] && T - son[x.b] < 24*H1) continue; son[x.b] = T;
      const r = cik(K, i + 1); if(!r) continue; SIG.push({ b:x.b, T, gun:new Date(T + 3*H1).toISOString().slice(0, 10), tur, skor, mad, hk, m4, alici, q24:x.q24, r, btc:btcDurum(T) }); }
    // kontrol: bu saatin sinyallerine
    for(const s of SIG.filter(z => z.T === T)){ const ad = L.filter(y => !sinyalci.has(y.b) && y.q24 >= s.q24/3 && y.q24 <= s.q24*3); if(!ad.length) continue; const y = ad[Math.floor(rnd()*ad.length)]; s.k = cik(D[y.b], y.i + 1); } }
  console.log(`sinyal ${SIG.length} · donem ${new Date(BAS + 8*864e5).toISOString().slice(0, 10)} → ${new Date(SON - 4*864e5).toISOString().slice(0, 10)} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const boot = m => { if(m.length < 8) return [NaN, NaN]; const B = []; for(let b = 0; b < 2000; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < 5 && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B.push(ort(s)); } B.sort((a, b) => a - b); return [B[50], B[1949]]; };
  const rap = (ad, X) => { if(X.length < 15) return console.log(`${ad.padEnd(30)} n${X.length} (az)`); const sat = []; for(const [k, kad] of [["A", "isik"], ["B", "+7/-20"], ["C", "+7/-7"], ["D", "+10/-20"]]){ const G = {}, GD = {}; for(const x of X){ const v = x.r[k]*100 - MAL; (G[x.gun] = G[x.gun] || []).push(v); if(x.k && x.k[k] != null) (GD[x.gun] = GD[x.gun] || []).push(v - (x.k[k]*100 - MAL)); }
      const g = Object.keys(G).sort(), m = g.map(z => ort(G[z])), dm = Object.keys(GD).sort().map(z => ort(GD[z])), h = Math.floor(m.length/2), ci = boot(dm); sat.push(`${kad} ${f2(ort(m))} (${f2(ort(m.slice(0, h)))}/${f2(ort(m.slice(h)))}) fark ${f2(ort(dm))}[${f2(ci[0])},${f2(ci[1])}]`); }
    console.log(`${ad.padEnd(30)} n${String(X.length).padEnd(5)} +%7 goren %${(X.filter(x => x.r.tepe >= .07).length/X.length*100).toFixed(0).padStart(2)} (kontrol %${(X.filter(x => x.k).filter(x => x.k.tepe >= .07).length/Math.max(1, X.filter(x => x.k).length)*100).toFixed(0)}) · ${sat.join(" · ")}`); };
  console.log("\n(net = gun agirlikli islem basi, %0,75 maliyet sonrasi; parantez: ilk yari/ikinci yari; fark = ayni saatte rastgele coine gore [%95])");
  const U = x => x.btc?.u50 === true, A_ = x => x.btc?.u50 === false, U20 = x => x.btc?.u20 === true, A20 = x => x.btc?.u20 === false;
  rap("HEPSI", SIG); rap("BTC 50g ort. USTUNDE", SIG.filter(U)); rap("BTC 50g ort. ALTINDA", SIG.filter(A_)); rap("BTC 20g ort. ustunde", SIG.filter(U20)); rap("BTC 20g ort. altinda", SIG.filter(A20)); rap("BTC son 7 gun arti", SIG.filter(x => x.btc?.r7 > 0)); rap("BTC son 7 gun eksi", SIG.filter(x => x.btc && x.btc.r7 <= 0));
  rap("erken + BTC 50 ustu", SIG.filter(x => x.tur === "erken" && U(x))); rap("erken + BTC 50 alti", SIG.filter(x => x.tur === "erken" && A_(x))); rap("cok erken + BTC 50 ustu", SIG.filter(x => x.tur === "ilk" && U(x))); rap("skor>=50 + BTC 50 ustu", SIG.filter(x => x.skor >= 50 && U(x)));
  console.log(`BTC 50 ustu gun orani: %${(new Set(SIG.filter(U).map(x => x.gun)).size/new Set(SIG.map(x => x.gun)).size*100).toFixed(0)}`);
  console.log(`\nsure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
