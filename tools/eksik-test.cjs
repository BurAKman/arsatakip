// GECICI: eksik iki test. Maliyet %0,75 (al+sat). Evren: Binance TR'deki en likit coinler (bugunku liste: hayatta kalan yanliligi var, kiyaslara da ayni sekilde etki eder).
const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H4 = 4*3600e3, D1 = 864e5, MAL = .0075;
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, yz = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-";
let tohum = 11; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, o); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
async function kl(s, iv, gun){ const ms = iv === "4h" ? H4 : D1, son = Date.now(); let t = son - gun*D1, A = []; while(t < son){ const r = await j(`${BN}/api/v3/klines?symbol=${s}&interval=${iv}&startTime=${t}&limit=1000`); if(!Array.isArray(r) || !r.length) break; A = A.concat(r.filter(k => +k[6] < son)); t = +r[r.length - 1][0] + ms; if(r.length < 1000) break; await bekle(60); }
  return { t:A.map(k => +k[0]), o:A.map(k => +k[1]), h:A.map(k => +k[2]), l:A.map(k => +k[3]), c:A.map(k => +k[4]), v:A.map(k => +k[7]) }; }
// ---- Bay Pipo bolge mantigi (v6.29 ile ayni: pivot k, medyan gercek aralik, 0,6 ATR kume, >=2 temas), sadece o ana kadarki veri
function bolgeler(R, a, b, k){ const H = [], L = []; for(let i = a + k; i < b - k; i++){ let u = true, al = true; for(let j2 = i - k; j2 <= i + k; j2++){ if(j2 === i) continue; if(R.h[j2] > R.h[i]) u = false; if(R.l[j2] < R.l[i]) al = false; } if(u) H.push({ i, f:R.h[i] }); if(al) L.push({ i, f:R.l[i] }); }
  const TR = []; for(let i = Math.max(a + 1, b - 100); i < b; i++) TR.push(Math.max(R.h[i] - R.l[i], Math.abs(R.h[i] - R.c[i - 1]), Math.abs(R.l[i] - R.c[i - 1]))); TR.sort((x, y) => x - y); const atr = TR[TR.length >> 1] || R.c[b - 1]*.01;
  const P = [...H, ...L].sort((x, y) => x.f - y.f), K = []; for(const p of P){ const s = K[K.length - 1]; if(s && p.f - s.hi <= .6*atr){ s.hi = p.f; s.n++; } else K.push({ lo:p.f, hi:p.f, n:1 }); }
  const Z = K.filter(z => z.n >= 2).map(z => { const m = (z.lo + z.hi)/2, g = Math.max(z.hi - z.lo, .3*atr); return { lo:m - g/2, hi:m + g/2, m, n:z.n }; });
  const h1 = H[H.length - 1], h0 = H[H.length - 2], l1 = L[L.length - 1], l0 = L[L.length - 2]; const yapi = h0 && h1 && l0 && l1 ? (h1.f > h0.f && l1.f > l0.f ? "yukari" : h1.f < h0.f && l1.f < l0.f ? "asagi" : "kararsiz") : "yok";
  return { Z, yapi, atr }; }
// islem: giris ib acilis E, stop: kapanis < S -> sonraki acilis, hedef T (dokununca), en fazla N mum
function islem(R, ib, E, S, T, N){ for(let i = ib; i < Math.min(R.c.length, ib + N); i++){ if(i > ib && R.o[i] >= T) return { r:R.o[i]/E - 1, n:"hedef" }; if(R.h[i] >= T) return { r:T/E - 1, n:"hedef" }; if(R.c[i] < S) return i + 1 < R.c.length ? { r:R.o[i + 1]/E - 1, n:"stop" } : { r:R.c[i]/E - 1, n:"stop" }; }
  const z = Math.min(R.c.length - 1, ib + N - 1); return { r:R.c[z]/E - 1, n:"sure" }; }
(async () => { const t0 = Date.now();
  const tr = await j(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } }), TRs = new Set(tr[0].veri.L);
  const tk = await j(`${BN}/api/v3/ticker/24hr`), SY = tk.filter(x => x.symbol.endsWith("USDT") && TRs.has(x.symbol.slice(0, -4)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY)USDT$/.test(x.symbol)).sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, 70).map(x => x.symbol);
  const D = {}, q = [...SY]; await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const s = q.shift(); try{ const h = await kl(s, "4h", 400), d = await kl(s, "1d", 1150); D[s] = { h, d }; }catch(e){} } }));
  console.log(`veri: ${Object.keys(D).length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // ================= TEST 1: koşullu destek (analist kurulumu), 4 saatlik =================
  const E = [], U = [];
  for(const [s, { h:R }] of Object.entries(D)){ if(R.c.length < 400) continue; const n = R.c.length, vol = i => { const V = R.v.slice(i - 20, i).sort((a, b) => a - b); return V[10] || 0; };
    let sonK = -99, sonU = -99;
    for(let i = 180; i < n - 2; i++){ const B = bolgeler(R, i - 180, i, 4), sup = B.Z.filter(z => z.hi < R.c[i - 1]*1.02 && z.lo < R.c[i - 1]).sort((a, b) => b.m - a.m)[0]; if(!sup) continue;
      if(!(R.l[i] <= sup.hi && R.l[i] >= sup.lo - .5*B.atr)) continue;   // bu mum destek bolgesine degdi (asiri delmeden)
      const res = B.Z.filter(z => z.lo > R.c[i]*1.01).sort((a, b) => a.m - b.m)[0], E0 = R.o[i + 1], S = sup.lo, T = res ? res.lo : E0 + 2*(E0 - S); if(!(E0 > S) || T <= E0*1.005) continue;
      const govde = Math.abs(R.c[i] - R.o[i]), fitil = Math.min(R.o[i], R.c[i]) - R.l[i], aralik = R.h[i] - R.l[i] || 1e-12;
      const donus = R.c[i] > sup.hi && R.c[i] > R.o[i] && fitil >= govde*.8 && (R.c[i] - R.l[i])/aralik >= .6, hacim = R.v[i] >= 1.2*vol(i);
      const x = { s, i, yapi:B.yapi, donus, hacim, E:E0, S, T, rR:(T - E0)/(E0 - S), ...islem(R, i + 1, E0, S, T, 30) }; x.net = x.r - MAL;
      if(i - sonU >= 6){ U.push(x); sonU = i; } if(B.yapi === "yukari" && donus && hacim && i - sonK >= 6){ E.push(x); sonK = i; } } }
  const kon = X => X.map(x => { const R = D[x.s].h; for(let d = 0; d < 20; d++){ const i = 180 + Math.floor(rnd()*(R.c.length - 200)); if(Math.abs(i - x.i) < 30) continue; const E0 = R.o[i + 1], S = E0*(x.S/x.E), T = E0*(x.T/x.E); return islem(R, i + 1, E0, S, T, 30).r - MAL; } return null; }).filter(v => v != null);
  const rap = (ad, X) => { if(X.length < 20) return console.log(`${ad}: n${X.length} az`); const K = kon(X), Xs = [...X].sort((a, b) => D[a.s].h.t[a.i] - D[b.s].h.t[b.i]), y = Math.floor(X.length/2);
    const sd = Math.sqrt(ort(X.map(x => (x.net - ort(X.map(z => z.net)))**2))), se = sd/Math.sqrt(X.length);
    console.log(`${ad.padEnd(50)} n${String(X.length).padEnd(5)} kazanan %${(X.filter(x => x.net > 0).length/X.length*100).toFixed(0)} · hedef %${(X.filter(x => x.n === "hedef").length/X.length*100).toFixed(0)} · ort. R:R ${ort(X.map(x => x.rR)).toFixed(2)} · net ${yz(ort(X.map(x => x.net)))} ±${(1.96*se*100).toFixed(2)} (yarilar ${yz(ort(Xs.slice(0, y).map(x => x.net)))} / ${yz(ort(Xs.slice(y).map(x => x.net)))}) · ayni mesafe rastgele an ${yz(ort(K))}`); };
  console.log("\n===== TEST 1: KOSULLU DESTEK (4 saatlik, ~1 yil, stop bolge alti kapanis, hedef ust direnc ya da 2R, en fazla 5 gun) =====");
  rap("Kosulsuz: destege her temas", U);
  rap("Sadece yukselis yapisinda temas", U.filter(x => x.yapi === "yukari"));
  rap("Yukselis + donus mumu", U.filter(x => x.yapi === "yukari" && x.donus));
  rap("ANALIST KURULUMU: yukselis + donus mumu + hacim", E);
  rap("Donus mumu + hacim (yapi farketmez)", U.filter(x => x.donus && x.hacim));
  // ================= TEST 2: haftalik trend takibi (gunluk veriden, pazartesi kapanisi) =================
  console.log("\n===== TEST 2: HAFTALIK TREND TAKIBI (~3 yil) =====");
  const C = Object.entries(D).filter(([s, x]) => x.d.c.length > 400); const gunler = [...new Set(C.flatMap(([, x]) => x.d.t))].sort((a, b) => a - b);
  const pz = gunler.filter(t => new Date(t).getUTCDay() === 1), fiy = {}; for(const [s, x] of C){ fiy[s] = new Map(x.d.t.map((t, i) => [t, x.d.c[i]])); }
  const F = (s, t) => fiy[s].get(t), ret = (s, t0, t1) => { const a = F(s, t0), b = F(s, t1); return a && b ? b/a - 1 : null; };
  const W = pz.filter((t, i) => i >= 21);   // 20 hafta gecmis gerek
  const sim = (ad, sec) => { let eq = 1, tepe = 1, mdd = 0, onc = new Set(); const ay = {}; let devir = 0;
    for(let w = 0; w < W.length - 1; w++){ const t = W[w], t1 = W[w + 1], H = sec(t); const yeni = new Set(H); let deg = 0; for(const x of yeni) if(!onc.has(x)) deg++; for(const x of onc) if(!yeni.has(x)) deg++;
      const pay = H.length ? 1/H.length : 0, ciro = (onc.size || yeni.size) ? deg/Math.max(1, Math.max(onc.size, yeni.size)) : 0; devir += ciro;
      let r = 0; if(H.length){ const R = H.map(s => ret(s, t, t1)).filter(v => v != null); r = R.length ? ort(R) : 0; } eq *= (1 + r)*(1 - ciro*MAL/2*2); onc = yeni; tepe = Math.max(tepe, eq); mdd = Math.min(mdd, eq/tepe - 1); ay[new Date(t1).toISOString().slice(0, 7)] = eq; }
    const A = Object.keys(ay).sort(); let o = 1; const ag = A.map(m => { const r = ay[m]/o - 1; o = ay[m]; return r; }); const yil = W.length/52;
    const yarim = Math.floor(ag.length/2), c1 = ag.slice(0, yarim).reduce((p, r) => p*(1 + r), 1), c2 = ag.slice(yarim).reduce((p, r) => p*(1 + r), 1);
    console.log(`${ad.padEnd(52)} ${(eq).toFixed(2)}x (yillik ${yz(Math.pow(eq, 1/yil) - 1)}) · max dusus ${yz(mdd)} · arti ay ${ag.filter(r => r > 0).length}/${ag.length} · yarilar ${c1.toFixed(2)}x / ${c2.toFixed(2)}x · haftalik ort. devir %${(devir/W.length*100).toFixed(0)}`); };
  const var_ = t => C.map(([s]) => s).filter(s => F(s, t) != null), mom = (s, t, h) => { const i = pz.indexOf(t); return i >= h ? ret(s, pz[i - h], t) : null; };
  const btcMA = t => { const x = D.BTCUSDT?.d; if(!x) return null; const i = x.t.indexOf(t); if(i < 140) return null; return ort(x.c.slice(i - 139, i + 1)); };
  console.log(`donem: ${new Date(W[0]).toISOString().slice(0, 10)} → ${new Date(W[W.length - 1]).toISOString().slice(0, 10)} · ${C.length} coin`);
  sim("Kiyas: sepeti al-tut (esit agirlik, haftalik denge)", t => var_(t));
  sim("Kiyas: sadece BTC al-tut", t => ["BTCUSDT"]);
  sim("BTC 20 haftalik ortalamanin ustundeyse BTC, degilse nakit", t => { const m = btcMA(t); return m && F("BTCUSDT", t) > m ? ["BTCUSDT"] : []; });
  sim("Mutlak momentum: 4 haftalik getirisi arti olanlar", t => var_(t).filter(s => (mom(s, t, 4) ?? -1) > 0));
  sim("Mutlak momentum: 12 haftalik getirisi arti olanlar", t => var_(t).filter(s => (mom(s, t, 12) ?? -1) > 0));
  sim("Goreli momentum: 4 haftada en guclu 5", t => var_(t).filter(s => mom(s, t, 4) != null).sort((a, b) => mom(b, t, 4) - mom(a, t, 4)).slice(0, 5));
  sim("Goreli momentum: 12 haftada en guclu 5", t => var_(t).filter(s => mom(s, t, 12) != null).sort((a, b) => mom(b, t, 12) - mom(a, t, 12)).slice(0, 5));
  sim("BTC trend filtresi + 12 hafta en guclu 5", t => { const m = btcMA(t); if(!(m && F("BTCUSDT", t) > m)) return []; return var_(t).filter(s => mom(s, t, 12) != null).sort((a, b) => mom(b, t, 12) - mom(a, t, 12)).slice(0, 5); });
  sim("BTC trend filtresi + sepet", t => { const m = btcMA(t); return m && F("BTCUSDT", t) > m ? var_(t) : []; });
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
