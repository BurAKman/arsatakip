// GECICI: ANLATI / KATEGORI BULASMASI testi. Kategoriler: CoinGecko (bugunku etiketler). Fiyat: Binance 1 saatlik, ~120 gun.
// Olay (lider): bir coin 4 saatte >= +%12 (son 24 saatte ayni coinde olay yok). An = o saatin kapanisi.
// Takipci: ayni kategoride (TR evreninde 3-40 uyeli dar kategoriler), o anda 4 saatlik getirisi < +%5 olan coinler.
// Sonuc: giris sonraki saatin acilisi; 4 sa ve 24 sa getiri, 24 sa icinde +%7 goren mi, +%7 / -%7 (96 sa) net. Maliyet %0,75.
// Kontrol: ayni saatte, lider kategorisiyle hic ortak kategorisi olmayan, 4 sa getirisi < +%5, hacmi 1/3x-3x rastgele coin.
const BN = "https://data-api.binance.vision", CG = "https://api.coingecko.com/api/v3", SB = (process.env.SB_URL || "").replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, H1 = 36e5, GUN = 120, MAL = .75;
const bekle = ms => new Promise(r => setTimeout(r, ms)), ort = A => A.length ? A.reduce((s, x) => s + x, 0)/A.length : NaN, f2 = v => isFinite(v) ? (v >= 0 ? "+" : "") + v.toFixed(2) + "%" : "-";
let tohum = 8; const rnd = () => (tohum = (tohum*1103515245 + 12345) % 2147483648)/2147483648;
async function j(u, d = 4, b0 = 1500){ for(let i = 0; i < d; i++){ try{ const r = await fetch(u, { headers:{ accept:"application/json" } }); if(r.status === 429 || r.status === 418){ await bekle(20000); continue; } if(!r.ok) throw new Error(r.status); return await r.json(); }catch(e){ if(i === d - 1) throw e; await bekle(b0); } } }
(async () => { const t0 = Date.now();
  const tr = await (await fetch(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.trEvren&order=created_at.desc&limit=1&select=veri`, { headers:{ apikey:KEY, Authorization:`Bearer ${KEY}` } })).json(), TR = new Set(tr[0].veri.L.filter(b => !/^(USDT|USDC|FDUSD|TUSD|DAI|USD1|USDE|PAXG|XAUT|EUR|EURI|TRY|BUSD|AEUR)$/.test(b)));
  // sembol -> CoinGecko id (piyasa degerine gore ilk 1000 icinde en buyuk)
  const id = {}; for(let p = 1; p <= 4; p++){ try{ const r = await j(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${p}`); for(const c of r || []){ const s = String(c.symbol).toUpperCase(); if(TR.has(s) && !id[s]) id[s] = c.id; } }catch(e){ console.log("markets", p, e.message); } await bekle(2500); }
  console.log(`CoinGecko eslesen ${Object.keys(id).length}/${TR.size} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const KAT = {}; let say = 0; for(const [s, cid] of Object.entries(id)){ try{ const r = await j(`${CG}/coins/${cid}?localization=false&tickers=false&market_data=false&community_data=false&developer_data=false&sparkline=false`, 3, 3000); KAT[s] = (r?.categories || []).filter(Boolean); say++; }catch(e){} await bekle(2300); }
  console.log(`kategori alinan ${say} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const uye = {}; for(const [s, L] of Object.entries(KAT)) for(const k of L) (uye[k] = uye[k] || []).push(s);
  const dar = Object.fromEntries(Object.entries(uye).filter(([k, L]) => L.length >= 3 && L.length <= 40 && !/ecosystem|portfolio|launchpool|launchpad|holdings|binance|coinbase|alleged|fan token|made in|world liberty|smart contract platform|layer 1|proof of|exchange-based|centralized/i.test(k) || /trump|politi|meme|ai|agent|gaming|defi|rwa|depin|privacy|layer 2|dog|cat|frog|solana meme|base meme/i.test(k) && L.length >= 3 && L.length <= 60));
  console.log(`dar kategori ${Object.keys(dar).length}: ${Object.entries(dar).sort((a, b) => b[1].length - a[1].length).slice(0, 25).map(([k, L]) => `${k}(${L.length})`).join(", ")}`);
  const ktg = {}; for(const [k, L] of Object.entries(dar)) for(const s of L) (ktg[s] = ktg[s] || new Set()).add(k);
  // fiyat
  const S = Object.keys(ktg), D = {}, q = [...S], son = Math.floor(Date.now()/H1)*H1;
  await Promise.all(Array.from({ length:5 }, async () => { while(q.length){ const b = q.shift(); try{ let t = son - GUN*864e5, A = []; while(t < son){ const r = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1h&startTime=${t}&limit=1000`); if(!Array.isArray(r) || !r.length) break; A = A.concat(r.filter(k => +k[6] < Date.now())); t = +r[r.length - 1][0] + H1; if(r.length < 1000) break; }
        if(A.length > 600){ const K = { t:A.map(k => +k[0]), o:A.map(k => +k[1]), h:A.map(k => +k[2]), l:A.map(k => +k[3]), c:A.map(k => +k[4]), v:A.map(k => +k[7]) }; K.ix = new Map(K.t.map((x, i) => [x, i])); D[b] = K; } }catch(e){} } }));
  const C = Object.keys(D); console.log(`fiyat ${C.length} coin · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const sonuc = (K, i) => { const i0 = i + 1; if(i0 + 96 > K.t.length) return null; const g = K.o[i0]; let tp = 0, r77 = null; for(let k = i0; k < i0 + 96; k++){ if(k < i0 + 24) tp = Math.max(tp, K.h[k]/g - 1); if(r77 == null){ if(K.l[k] <= g*.93) r77 = Math.min(K.o[k], g*.93)/g - 1; else if(K.h[k] >= g*1.07) r77 = Math.max(K.o[k], g*1.07)/g - 1; } }
    return { r4:K.c[i0 + 3]/g - 1, r24:K.c[i0 + 23]/g - 1, tp24:tp, r77:(r77 ?? K.c[i0 + 95]/g - 1) }; };
  const ret4 = (K, i) => i >= 4 ? K.c[i]/K.c[i - 4] - 1 : null, v24 = (K, i) => { let s = 0; for(let k = Math.max(0, i - 23); k <= i; k++) s += K.v[k]; return s; };
  const OLAY = [], sonO = {}, T0 = son - (GUN - 2)*864e5;
  for(let T = T0; T < son - 5*864e5; T += H1){
    for(const b of C){ const K = D[b], i = K.ix.get(T); if(i == null) continue; const r = ret4(K, i); if(r == null || r < .12) continue; if(sonO[b] && T - sonO[b] < 24*H1) continue; sonO[b] = T;
      const kat = ktg[b], es = new Set(); for(const k of kat) for(const s of dar[k]) if(s !== b) es.add(s);
      const tk = [...es].filter(s => D[s] && D[s].ix.has(T)).map(s => ({ s, i:D[s].ix.get(T) })).filter(x => (ret4(D[x.s], x.i) ?? 1) < .05);
      const yabanci = C.filter(s => s !== b && !es.has(s) && D[s].ix.has(T)).map(s => ({ s, i:D[s].ix.get(T) })).filter(x => (ret4(D[x.s], x.i) ?? 1) < .05);
      for(const x of tk){ const R = sonuc(D[x.s], x.i); if(!R) continue; const vv = v24(D[x.s], x.i), ad = yabanci.filter(y => { const w = v24(D[y.s], y.i); return w >= vv/3 && w <= vv*3; }), y = ad.length ? ad[Math.floor(rnd()*ad.length)] : null;
        OLAY.push({ lider:b, s:x.s, T, gun:new Date(T + 3*H1).toISOString().slice(0, 10), lr:r, kat:[...kat].filter(k => dar[k].includes(x.s)), R, K:y ? sonuc(D[y.s], y.i) : null }); } } }
  const lid = new Set(OLAY.map(o => o.lider + o.T)).size; console.log(`lider olay ${lid} · takipci gozlem ${OLAY.length} · ${((Date.now() - t0)/1000).toFixed(0)} sn`);
  const boot = m => { if(m.length < 8) return [NaN, NaN]; const B = []; for(let b = 0; b < 2000; b++){ const s = []; while(s.length < m.length){ const st = Math.floor(rnd()*m.length); for(let k = 0; k < 5 && s.length < m.length; k++) s.push(m[(st + k) % m.length]); } B.push(ort(s)); } B.sort((a, b) => a - b); return [B[50], B[1949]]; };
  const rap = (ad, X) => { if(X.length < 20) return console.log(`${ad.padEnd(36)} n${X.length} (az)`); const parca = [];
    for(const [k, kad, mal] of [["r4", "4sa", 0], ["r24", "24sa", 0], ["r77", "+7/-7 net", MAL]]){ const G = {}, GD = {}; for(const x of X){ const v = x.R[k]*100 - mal; (G[x.gun] = G[x.gun] || []).push(v); if(x.K) (GD[x.gun] = GD[x.gun] || []).push(v - (x.K[k]*100 - mal)); } const g = Object.keys(G).sort(), m = g.map(z => ort(G[z])), dm = Object.keys(GD).sort().map(z => ort(GD[z])), h = Math.floor(dm.length/2), ci = boot(dm); parca.push(`${kad} ${f2(ort(m))} fark ${f2(ort(dm))} [${f2(ci[0])},${f2(ci[1])}] (yarilar ${f2(ort(dm.slice(0, h)))}/${f2(ort(dm.slice(h)))})`); }
    const kc = X.filter(x => x.K); console.log(`${ad.padEnd(36)} n${String(X.length).padEnd(5)} ${new Set(X.map(x => x.gun)).size} gun · 24sa icinde +%7 goren %${(X.filter(x => x.R.tp24 >= .07).length/X.length*100).toFixed(0)} (kontrol %${(kc.filter(x => x.K.tp24 >= .07).length/Math.max(1, kc.length)*100).toFixed(0)}) · ${parca.join(" · ")}`); };
  console.log("\n== SONUC (fark = ayni saatte kategori disi rastgele coine gore, gun agirlikli, %95 aralik) ==");
  rap("HEPSI (lider 4sa >= +%12)", OLAY); rap("lider >= +%20", OLAY.filter(o => o.lr >= .2)); rap("lider >= +%30", OLAY.filter(o => o.lr >= .3));
  const katS = {}; for(const o of OLAY) for(const k of o.kat) (katS[k] = katS[k] || []).push(o); console.log("\n-- kategori bazinda (en az 40 gozlem) --");
  for(const [k, X] of Object.entries(katS).filter(([, X]) => X.length >= 40).sort((a, b) => b[1].length - a[1].length).slice(0, 15)) rap(k.slice(0, 36), X);
  // ayni kategoride 2. lider (iki coin birden kalkmis) -> 3. coin
  const ikili = OLAY.filter(o => OLAY.some(p => p !== o && p.T === o.T && p.lider !== o.lider && p.s === o.s)); rap("ayni saatte 2+ kardesi ucmus", ikili);
  console.log(`sure ${((Date.now() - t0)/1000).toFixed(0)} sn`); })();
