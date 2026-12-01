// GECICI: Bay Pipo analist cizimi (v6.29/6.30) gecmiste tuttu mu? Her 2 gunde bir, sadece o ana kadarki veriyle cizim.
// 1) Kisa vade hedef (1A = son 720 saatlik mum): 14 gun icinde hedefe (yuksek) degdi mi, ONCE gecersizlik (saatlik kapanis < 1A en yakin destek alti) gelmeden?
// 2) Orta vade hedef (6A = son 180 gunluk mum): 90 gun icinde, gunluk kapanis < 6A destek alti olmadan?
// 3) Destek bolgesine temas: 14 gun icinde fiyat 1A destek bolgesinin ustune (hi) inerse, bolge alti (lo) kapanistan once hi*1,05'e cikti mi?
// Kontrol: AYNI coin, rastgele baska bir ornek zamanda, AYNI yuzde uzakliklarla ayni kural (seviye bilgisi yok, sadece mesafe). Fark = cizimin bilgisi.
// Ayrica TRUMP icin bugunku tahmin kaydi (piyasa_analiz kaynak=cizimTahmin).
const { v3Cizim } = require("./cizim-kod.js"); const BN = "https://data-api.binance.vision", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H1 = 3600e3, D1 = 864e5;
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, yz = v => isFinite(v) ? (v*100).toFixed(1) + "%" : "-";
let tohum = 5; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, o); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(1000); } } }
async function kl(s, iv, gun){ const ms = iv === "1h" ? H1 : D1, son = Date.now(); let t = son - gun*D1, A = []; while(t < son){ const r = await j(`${BN}/api/v3/klines?symbol=${s}&interval=${iv}&startTime=${t}&limit=1000`); if(!Array.isArray(r) || !r.length) break; A = A.concat(r.filter(k => +k[6] < son)); t = +r[r.length - 1][0] + ms; if(r.length < 1000) break; await bekle(60); }
  const R = { t:[], o:[], h:[], l:[], c:[], v:[] }; for(const k of A){ R.t.push(+k[0]); R.o.push(+k[1]); R.h.push(+k[2]); R.l.push(+k[3]); R.c.push(+k[4]); R.v.push(+k[7]); } return R; }
const dilim = (R, a, b) => ({ t:R.t.slice(a, b), o:R.o.slice(a, b), h:R.h.slice(a, b), l:R.l.slice(a, b), c:R.c.slice(a, b), v:R.v.slice(a, b) });
function adaylar(X, R, f){ if(!X) return []; const L = [...X.Z.res.map(z => ({ f:z.m, ne:"direnc" })), ...X.FIB.filter(o => o.o > 1).map(o => ({ f:o.f, ne:o.ad }))]; const ust = Math.max(...R.h); if(ust > f*1.01) L.push({ f:ust, ne:"zirve" }); return L.filter(x => x.f > f*1.01).sort((a, b) => a.f - b.f); }
function cizimAn(Rh, ih, Rd, id){ const Rk = dilim(Rh, ih - 720, ih), Ro = dilim(Rd, Math.max(0, id - 180), id), f = Rk.c[Rk.c.length - 1]; const Xk = v3Cizim(Rk), Xo = Ro.c.length > 60 ? v3Cizim(Ro) : null; if(!Xk) return null;
  const Kc = adaylar(Xk, Rk, f), Oc = adaylar(Xo, Ro, f), kisa = Kc[0] || Oc[0] || null, orta = (Oc.find(x => x.f >= (kisa?.f || f)*1.03)) || null;
  return { f, kisa, orta, dK:Xk.Z.sup[0]?.lo ?? null, dO:Xo?.Z.sup[0]?.lo ?? null, sup:Xk.Z.sup[0] || null, yapi:Xk.yapi }; }
// hedef mi gecersizlik mi once: R ileri seri, i0 baslangic, son indeks, hedef T, gecersizlik D (kapanis alti)
function once(R, i0, i1, T, D){ for(let i = i0; i <= Math.min(i1, R.c.length - 1); i++){ if(R.h[i] >= T) return 1; if(D != null && R.c[i] < D) return 0; } return i1 < R.c.length ? -1 : null; }
function sekme(R, i0, i1, hi, lo){ let dok = -1; for(let i = i0; i <= Math.min(i1, R.c.length - 1); i++){ if(dok < 0){ if(R.l[i] <= hi){ dok = i; if(R.c[i] < lo) return 0; } continue; } if(R.h[i] >= hi*1.05) return 1; if(R.c[i] < lo) return 0; } return dok < 0 ? null : (i1 < R.c.length ? -1 : null); }
(async () => { const t0 = Date.now();
  const tr = await j(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } }), TR = new Set(tr[0].veri.L);
  const tk = await j(`${BN}/api/v3/ticker/24hr`), SY = tk.filter(x => x.symbol.endsWith("USDT") && TR.has(x.symbol.slice(0, -4)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY)USDT$/.test(x.symbol)).sort((a, b) => b.quoteVolume - a.quoteVolume).slice(0, 60).map(x => x.symbol);
  if(!SY.includes("TRUMPUSDT")) SY.push("TRUMPUSDT");
  const D = {}, q = [...SY]; await Promise.all(Array.from({ length:4 }, async () => { while(q.length){ const s = q.shift(); try{ const h = await kl(s, "1h", 420), d = await kl(s, "1d", 800); if(h.c.length > 1500 && d.c.length > 200) D[s] = { h, d }; }catch(e){} } }));
  const S = Object.keys(D); console.log(`coin ${S.length} · veri ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // TRUMP bugun
  if(D.TRUMPUSDT){ const { h, d } = D.TRUMPUSDT, A = cizimAn(h, h.c.length, d, d.c.length), Ru = dilim(d, Math.max(0, d.c.length - 730), d.c.length), Xu = v3Cizim(Ru), Uc = adaylar(Xu, Ru, A.f), uzun = Uc.find(x => x.f >= (A.orta?.f || A.kisa?.f || A.f)*1.05) || null;
    const kayit = { t:Date.now(), coin:"TRUMP", f:A.f, kisa:A.kisa, dK:A.dK, orta:A.orta, dO:A.dO, uzun, dU:Xu?.Z.sup[0]?.lo ?? null, sup:A.sup, yapi:A.yapi, surum:"v6.30" };
    console.log("TRUMP bugun:", JSON.stringify(kayit));
    try{ await fetch(`${SB}/rest/v1/piyasa_analiz`, { method:"POST", headers:{ apikey:KEY, Authorization:`Bearer ${KEY}`, "Content-Type":"application/json", Prefer:"return=minimal" }, body:JSON.stringify([{ sembol:"TRUMP", kaynak:"cizimTahmin", veri:kayit }]) }); console.log("kaydedildi"); }catch(e){ console.log("kayit hata", e.message); } }
  // gecmis
  const E = [];
  for(const s of S){ const { h, d } = D[s], dIx = t => { let lo = 0, hi = d.t.length; while(lo < hi){ const m = (lo + hi) >> 1; if(d.t[m] + D1 <= t) lo = m + 1; else hi = m; } return lo; };
    for(let ih = 720; ih < h.c.length - 24; ih += 48){ const ts = h.t[ih], id = dIx(ts); if(id < 120) continue; const A = cizimAn(h, ih, d, id); if(!A) continue;
      const e = { s, ts, ay:new Date(ts).toISOString().slice(0, 7), f:A.f };
      if(A.kisa){ e.kU = A.kisa.f/A.f - 1; e.kD = A.dK != null ? 1 - A.dK/A.f : null; e.k = once(h, ih, ih + 14*24 - 1, A.kisa.f, A.dK); e.kNe = A.kisa.ne; }
      if(A.orta){ e.oU = A.orta.f/A.f - 1; e.oD = A.dO != null ? 1 - A.dO/A.f : null; e.o = once(d, id, id + 89, A.orta.f, A.dO); }
      if(A.sup){ e.sHi = 1 - A.sup.hi/A.f; e.sLo = 1 - A.sup.lo/A.f; e.b = sekme(h, ih, ih + 14*24 - 1, A.sup.hi, A.sup.lo); }
      e.ih = ih; e.id = id; E.push(e); } }
  console.log(`ornek an: ${E.length} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  // kontrol: ayni coin, rastgele baska an, ayni mesafeler
  const kon = (e, tip) => { const { h, d } = D[e.s]; for(let deneme = 0; deneme < 20; deneme++){ const ih = 720 + Math.floor(rnd()*(h.c.length - 744)); if(Math.abs(ih - e.ih) < 24*14) continue; const f = h.c[ih - 1];
      if(tip === "k") return once(h, ih, ih + 14*24 - 1, f*(1 + e.kU), e.kD != null ? f*(1 - e.kD) : null);
      if(tip === "b") return sekme(h, ih, ih + 14*24 - 1, f*(1 - e.sHi), f*(1 - e.sLo));
      if(tip === "o"){ let lo = 0, hi = d.t.length; const ts = h.t[ih]; while(lo < hi){ const m = (lo + hi) >> 1; if(d.t[m] + D1 <= ts) lo = m + 1; else hi = m; } if(lo < 120) continue; const fd = d.c[lo - 1]; return once(d, lo, lo + 89, fd*(1 + e.oU), e.oD != null ? fd*(1 - e.oD) : null); } } return null; };
  const rap = (ad, alan, tip) => { const X = E.filter(e => e[alan] === 0 || e[alan] === 1); if(X.length < 30) return console.log(`${ad}: n${X.length} az`); const K = X.map(e => kon(e, tip)).filter(v => v === 0 || v === 1);
    const p = ort(X.map(e => e[alan])), pk = ort(K), yari = Math.floor(X.length/2), Xs = [...X].sort((a, b) => a.ts - b.ts), p1 = ort(Xs.slice(0, yari).map(e => e[alan])), p2 = ort(Xs.slice(yari).map(e => e[alan])), se = Math.sqrt(p*(1 - p)/X.length + pk*(1 - pk)/K.length);
    const uz = tip === "b" ? `ort. mesafe: destek ust ${yz(ort(X.map(e => e.sHi)))}` : `ort. hedef ${yz(ort(X.map(e => e[tip + "U"])))} / gecersizlik ${yz(ort(X.filter(e => e[tip + "D"] != null).map(e => e[tip + "D"])))}`;
    console.log(`${ad.padEnd(40)} n${String(X.length).padEnd(5)} tuttu %${(p*100).toFixed(1)} (yarilar %${(p1*100).toFixed(1)} / %${(p2*100).toFixed(1)}) · ayni mesafe rastgele an %${(pk*100).toFixed(1)} (n${K.length}) · FARK ${((p - pk)*100).toFixed(1)} puan ±${(1.96*se*100).toFixed(1)} (kaba %95, ornekler birbirinden bagimsiz degil) · ${uz} · sonucsuz ${E.filter(e => e[alan] === -1).length}`); };
  console.log("\n== SONUC ==");
  rap("Kisa vade hedef (14 gun)", "k", "k"); rap("Orta vade hedef (90 gun)", "o", "o"); rap("Destek bolgesinden +%5 sekme (14 gun)", "b", "b");
  const nk = {}; for(const e of E.filter(e => e.k === 0 || e.k === 1)) (nk[e.kNe] = nk[e.kNe] || []).push(e.k); console.log("kisa hedef turune gore:", Object.entries(nk).map(([k, v]) => `${k}: n${v.length} %${(ort(v)*100).toFixed(0)}`).join(" · "));
  // islem olarak: destekte al, +%5 hedef, bolge alti kapanis stop -> beklenen getiri (kaba, maliyet %0,75)
  const B = E.filter(e => e.b === 0 || e.b === 1); if(B.length){ const g = ort(B.map(e => e.b ? .05 : -((e.sLo - e.sHi)/(1 - e.sHi)) - .005)) - .0075; console.log(`destekte al / +%5 sat / bolge alti cik: islem basi kaba net ${yz(g)} (stop bolge genisligi + %0,5 kayma, maliyet %0,75)`); }
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
