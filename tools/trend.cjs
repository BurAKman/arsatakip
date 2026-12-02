// GECICI: CoinGecko trend listesi tahmin ediyor mu? Botun kaydettigi cgTrend anlik goruntuleri (piyasa_analiz) + Binance 1 sa mumlari.
// Her goruntude listedeki Binance TR coinleri (ayni coin 24 sa icinde tekrar sayilmaz) -> giris: sonraki saat acilisi, +%7 / -%7 / 96 sa, maliyet %0,75.
// Kontrol: ayni saatte, 24 sa hacmi benzer (1/3x-3x) rastgele TR coini. Kirilimlar: sira 1-5 / 6-15, o anki 24 sa degisim eksi / arti.
const SB = process.env.SB_URL.replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, BN = "https://data-api.binance.vision", H1 = 36e5, bekle = ms => new Promise(r => setTimeout(r, ms));
const ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-", yz = v => isFinite(v) ? (v*100).toFixed(1) + "%" : "-";
let tohum = 3; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, o = {}, d = 4){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, o); if(r.status === 429 || r.status === 418){ await bekle(5000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(800); } } }
(async () => { const H = { apikey:KEY, Authorization:`Bearer ${KEY}` }, G = [];
  for(let off = 0; off < 60000; off += 1000){ const r = await j(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.cgTrend&select=created_at,veri&order=created_at.asc&limit=1000&offset=${off}`, { headers:H }); if(!r.length) break; for(const x of r){ const L = (x.veri?.L || []).map(z => String(typeof z === "string" ? z : z?.symbol || z?.s || z?.b || "").toUpperCase()).filter(Boolean); if(L.length) G.push({ t:Date.parse(x.created_at), L }); } if(r.length < 1000) break; }
  console.log(`trend goruntusu ${G.length} · ${G.length ? new Date(G[0].t).toISOString().slice(0, 16) + " → " + new Date(G[G.length - 1].t).toISOString().slice(0, 16) : "-"}`); if(G.length < 10) return;
  const T = await j(`${BN}/api/v3/ticker/24hr`), EI = await j(`${BN}/api/v3/exchangeInfo?permissions=SPOT`), USDT = new Set(EI.symbols.filter(x => x.quoteAsset === "USDT" && x.status === "TRADING").map(x => x.baseAsset));
  let TRs = null; try{ const r = await j(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:H }); TRs = new Set(r[0].veri.L); }catch(e){}
  const evren = [...USDT].filter(b => (!TRs || TRs.has(b)) && !/^(USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR|BFUSD|XUSD)$/.test(b));
  const bas = G[0].t - 30*H1, son = Date.now(), K = {}, q = [...evren];
  await Promise.all(Array.from({ length:8 }, async () => { while(q.length){ const b = q.shift(); const R = []; let s = bas; try{ while(s < son){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1h&startTime=${s}&limit=1000`); if(!r.length) break; for(const m of r) if(+m[6] < Date.now()) R.push(m); s = +r[r.length - 1][0] + H1; if(r.length < 1000) break; } }catch(e){ continue; }
      if(R.length > 50) K[b] = { t:R.map(m => +m[0]), o:R.map(m => +m[1]), h:R.map(m => +m[2]), l:R.map(m => +m[3]), c:R.map(m => +m[4]), v:R.map(m => +m[7]), ix:new Map(R.map((m, i) => [+m[0], i])) }; } }));
  const sonuc = (b, t) => { const k = K[b]; if(!k) return null; const sa = Math.floor(t/H1)*H1 + H1, i = k.ix.get(sa); if(i == null || i < 25 || i + 96 >= k.t.length) return null; const p0 = k.o[i]; let y = 0, net = null;
    for(let q2 = i; q2 < i + 96; q2++){ if(k.l[q2] <= p0*.93){ net = -7.75; break; } if(k.h[q2] >= p0*1.07){ net = 6.25; y = 1; break; } } if(net == null) net = (k.c[i + 95]/p0 - 1)*100 - .75;
    let v24 = 0; for(let q2 = i - 24; q2 < i; q2++) v24 += k.v[q2]; return { y, net, ch24:(k.c[i - 1]/k.c[i - 25] - 1)*100, v24 }; };
  const S = [], C = [], gor = {}; for(const g of G){ g.L.forEach((b, rank) => { if(!K[b]) return; if(gor[b] && g.t - gor[b] < 24*H1) return; const r = sonuc(b, g.t); if(!r) return; gor[b] = g.t; S.push({ b, t:g.t, rank, ...r });
      const ad = Object.keys(K).filter(x => !g.L.includes(x)).map(x => [x, sonuc(x, g.t)]).filter(([, z]) => z && z.v24 >= r.v24/3 && z.v24 <= r.v24*3); if(ad.length){ const [cb, cz] = ad[Math.floor(rnd()*ad.length)]; C.push({ b:cb, t:g.t, rank, ...cz, es:r.ch24 }); } }); }
  const sat = (ad, X) => console.log(`  ${ad.padEnd(36)} n${String(X.length).padEnd(5)} coin ${String(new Set(X.map(x => x.b)).size).padEnd(4)} once +%7 ${yz(ort(X.map(x => x.y)))} · net ${f2(ort(X.map(x => x.net)))} · yarilar ${f2(ort(X.slice(0, X.length >> 1).map(x => x.net)))}/${f2(ort(X.slice(X.length >> 1).map(x => x.net)))}`);
  console.log("\n== TREND LISTESI (her coin 24 saatte bir kez) =="); sat("trenddeki coinler", S); sat("eslesmis kontrol (hacim benzer)", C);
  sat("sira 1-5", S.filter(x => x.rank < 5)); sat("sira 6-15", S.filter(x => x.rank >= 5));
  sat("o an 24 sa EKSI (trendde ama dusmus)", S.filter(x => x.ch24 < 0)); sat("  kontrol, o an 24 sa eksi", C.filter(x => x.ch24 < 0));
  sat("o an 24 sa +%0-15", S.filter(x => x.ch24 >= 0 && x.ch24 < 15)); sat("o an 24 sa +%15 ustu", S.filter(x => x.ch24 >= 15)); sat("  kontrol, o an 24 sa +%15 ustu", C.filter(x => x.ch24 >= 15)); })().catch(e => console.log("HATA", e.stack));
