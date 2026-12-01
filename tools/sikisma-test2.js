// GECICI: vadeli piyasa sikismasi pompayi onceden goruyor mu? Veri: uygulamanin TR'den indirdigi saatlik OI + long/short + fonlama (vadeliGecmis). Sonuc: Binance spot 1 saatlik mum.
// Karar: saat t'de (o saatin verisiyle), giris t+1 saat acilisi. Kontrol: ayni saatlerde tum coinler. Maliyet %0,75.
const SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H = { apikey:KEY, Authorization:"Bearer " + KEY }, BN = "https://data-api.binance.vision", S1 = 3600e3, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + (v*100).toFixed(2) + "%" : "-", iso = t => new Date(t + 3*3600e3).toISOString().slice(5, 16).replace("T", " ");
(async () => { let R = [], o = 0; while(true){ const r = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.vadeliGecmis&select=veri&order=created_at.desc&offset=${o}&limit=100`, { headers:H })).json(); if(!Array.isArray(r)) break; R = R.concat(r); if(r.length < 100) break; o += 100; }
  const V = {}; for(const x of R){ const v = x.veri; if(v?.b && !V[v.b]) V[v.b] = v; } const C = Object.keys(V); console.log(`vadeli gecmis: ${C.length} coin`); if(C.length < 20) return;
  // spot 1h mumlar
  const K = {}, q = [...C]; await Promise.all(Array.from({ length:6 }, async () => { while(q.length){ const b = q.shift(), t0 = V[b].oi[0][0] - 48*S1; for(let d = 0; d < 4 && !K[b]; d++){ try{ const rr = await fetch(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1h&startTime=${t0}&limit=1000`); if(rr.status === 400) break; const r = await rr.json(); if(Array.isArray(r) && r.length > 100) K[b] = { t:r.map(k => +k[0]), o:r.map(k => +k[1]), h:r.map(k => +k[2]), l:r.map(k => +k[3]), c:r.map(k => +k[4]), q:r.map(k => +k[7]) }; }catch(e){ await bekle(1500); } } await bekle(60); } }));
  const CK = C.filter(b => K[b]); console.log(`spot verisi olmayan: ${C.filter(b => !K[b]).slice(0, 40).join(",")}`); console.log(`spot verisi olan: ${CK.length} coin · donem ${iso(Math.min(...CK.map(b => V[b].oi[0][0])))} → ${iso(Math.max(...CK.map(b => V[b].oi.at(-1)[0])))}`);
  // her coin-saat icin ozellikler
  const OL = []; for(const b of CK){ const v = V[b], k = K[b], ix = new Map(k.t.map((t, i) => [t, i])), oiM = new Map(v.oi), lsM = new Map(v.ls), fr = v.fr.sort((a, b2) => a[0] - b2[0]);
    for(const [t] of v.oi){ const i = ix.get(t); if(i == null || i < 24 || i + 25 >= k.t.length) continue; const oi = oiM.get(t), oi3 = oiM.get(t - 3*S1), oi24 = oiM.get(t - 24*S1), ls = lsM.get(t); let fon = null; for(const f of fr){ if(f[0] <= t + S1) fon = f[1]; else break; } if(oi == null || oi3 == null) continue;
      const oiD = oi/oi3 - 1; let sk = 0; if(fon != null && fon < -.01) sk += Math.min(3, -fon*50); if(oiD > .05) sk += Math.min(3, oiD*20); if(ls != null && ls < 1) sk += (1 - ls)*3; if(fon != null && fon > .05) sk -= 2;
      const g = k.o[i + 1]; let mx = 0, r10 = null; for(let j = i + 1; j <= i + 24; j++){ mx = Math.max(mx, k.h[j]/g - 1); if(r10 == null){ if(k.l[j] <= g*.92) r10 = -.08; else if(k.h[j] >= g*1.1) r10 = .1; } }
      let mx12 = 0; for(let j = i + 1; j <= i + 12; j++) mx12 = Math.max(mx12, k.h[j]/g - 1);
      OL.push({ b, t, sk, fon, oiD, oi24:oi24 ? oi/oi24 - 1 : null, ls, ch3:k.c[i]/k.c[i - 3] - 1, ch24:k.c[i]/k.c[i - 24] - 1, m12:mx12, m24:mx, r10:(r10 ?? k.c[i + 24]/g - 1) - .0075, tut:k.c[i + 24]/g - 1 - .0075 }); } }
  console.log(`coin-saat: ${OL.length}`);
  const tablo = (ad, X) => { if(X.length < 15) return console.log(ad.padEnd(58) + ` n${X.length} (az)`); const coin = new Set(X.map(x => x.b)).size, gun = new Set(X.map(x => Math.floor(x.t/864e5))).size;
    console.log(`${ad.padEnd(58)} n${String(X.length).padEnd(6)} ${String(coin).padStart(3)} coin ${String(gun).padStart(2)} gun · 12sa +%20: %${(X.filter(x => x.m12 >= .2).length/X.length*100).toFixed(2).padStart(5)} · 24sa +%20: %${(X.filter(x => x.m24 >= .2).length/X.length*100).toFixed(2).padStart(5)} · +%10/-%8: ${f2(ort(X.map(x => x.r10))).padStart(7)} · 24sa tut: ${f2(ort(X.map(x => x.tut))).padStart(7)}`); };
  // ayni coin icin olay ayiklama: kosul ilk saglandiginda, 24 saatte bir
  const olay = f => { const son = {}, out = []; for(const x of [...OL].sort((a, b) => a.t - b.t)){ if(!f(x)) continue; if(son[x.b] && x.t - son[x.b] < 24*S1) continue; son[x.b] = x.t; out.push(x); } return out; };
  tablo("KONTROL: tum coin-saatler", OL);
  for(const e of [3, 4, 5, 6]) tablo(`bot skoru >= ${e} (olay)`, olay(x => x.sk >= e));
  tablo("fonlama < -%0,03 (olay)", olay(x => x.fon != null && x.fon < -.03));
  tablo("fonlama < -%0,1 (olay)", olay(x => x.fon != null && x.fon < -.1));
  tablo("3 saatte acik pozisyon +%10 (olay)", olay(x => x.oiD > .1));
  tablo("3 saatte acik pozisyon +%20 (olay)", olay(x => x.oiD > .2));
  tablo("24 saatte acik pozisyon +%30 (olay)", olay(x => x.oi24 > .3));
  tablo("long/short < 0,8 (olay)", olay(x => x.ls != null && x.ls < .8));
  tablo("fonlama eksi + OI 3sa +%10 (olay)", olay(x => x.fon != null && x.fon < 0 && x.oiD > .1));
  tablo("fonlama eksi + OI 3sa +%10 + fiyat 3sa < +%5 (sessiz birikim)", olay(x => x.fon != null && x.fon < 0 && x.oiD > .1 && x.ch3 < .05));
  tablo("OI 3sa +%10 + fiyat 3sa < +%3 (sessiz birikim)", olay(x => x.oiD > .1 && x.ch3 < .03));
  tablo("skor >= 5 + fiyat 3sa < +%5", olay(x => x.sk >= 5 && x.ch3 < .05));
  // VANA ve son pompalar: olaydan once skor neydi
  const pompa = OL.filter(x => x.m12 >= .3).sort((a, b) => a.t - b.t), gor = {}; const P = []; for(const x of pompa){ if(gor[x.b] && x.t - gor[x.b] < 48*S1) continue; gor[x.b] = x.t; P.push(x); }
  console.log(`\n12 saatte +%30 yapan olaylar (${P.length}), basladigi saatteki degerler:`); for(const x of P.slice(-25)) console.log(`  ${x.b.padEnd(9)} ${iso(x.t)} skor ${x.sk.toFixed(1)} · fon ${x.fon ?? "-"} · OI 3sa ${f2(x.oiD)} · OI 24sa ${f2(x.oi24)} · L/S ${x.ls ?? "-"} · fiyat 3sa ${f2(x.ch3)} · 12sa tepe ${f2(x.m12)}`); })();
