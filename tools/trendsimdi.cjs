// GECICI: su anki CoinGecko trend coinleri: listeye ilk girdigi andan beri fiyat, bugunun gunluk mumu ve son 4 saatlik mum rengi
const SB = process.env.SB_URL.replace(/\/+$/, ""), KEY = process.env.SB_SERVICE_KEY, BN = "https://data-api.binance.vision", H1 = 36e5;
const j = async (u, o) => { const r = await fetch(u, o); if(!r.ok) throw new Error(r.status); return r.json(); };
(async () => { const H = { apikey:KEY, Authorization:`Bearer ${KEY}` }, G = [];
  for(let off = 0; off < 5000; off += 1000){ const r = await j(`${SB}/rest/v1/piyasa_analiz?kaynak=eq.cgTrend&select=created_at,veri&order=created_at.asc&limit=1000&offset=${off}`, { headers:H }); for(const x of r){ const L = (x.veri?.L || []).map(z => String(typeof z === "string" ? z : z?.symbol || z?.s || z?.b || "").toUpperCase()).filter(Boolean); if(L.length) G.push({ t:Date.parse(x.created_at), L }); } if(r.length < 1000) break; }
  const cg = await j("https://api.coingecko.com/api/v3/search/trending"), simdi = (cg.coins || []).map(c => String(c.item?.symbol || "").toUpperCase());
  console.log(`simdiki trend (${new Date(Date.now() + 3*H1).toISOString().slice(11, 16)} TR): ${simdi.join(", ")}`);
  let yesil4 = 0, yesilG = 0, n = 0, art = 0;
  for(const [i, b] of simdi.entries()){ let ilk = null; for(const g of G){ if(g.L.includes(b)){ ilk = g.t; break; } } try{
      const D = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1d&limit=2`), K4 = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=4h&limit=2`), f = +D[D.length - 1][4];
      const gun = (f/+D[D.length - 1][1] - 1)*100, m4 = K4[K4.length - 1], dort = (+m4[4]/+m4[1] - 1)*100; let ilkF = null;
      if(ilk){ const k = await j(`${BN}/api/v3/klines?symbol=${b}USDT&interval=1h&startTime=${Math.floor(ilk/H1)*H1}&limit=1`); ilkF = +k?.[0]?.[1]; }
      n++; if(dort >= 0) yesil4++; if(gun >= 0) yesilG++; const ilkY = ilkF ? (f/ilkF - 1)*100 : null; if(ilkY != null && ilkY > 0) art++;
      console.log(`#${String(i + 1).padEnd(3)}${b.padEnd(8)} bugunku gunluk mum ${gun >= 0 ? "YESIL" : "kirmizi"} ${gun.toFixed(1)}% · son 4 sa mumu ${dort >= 0 ? "YESIL" : "kirmizi"} ${dort.toFixed(1)}% · listede ilk gorulme ${ilk ? new Date(ilk + 3*H1).toISOString().slice(5, 16).replace("T", " ") : "bugun/yeni"}${ilkY != null ? ` → o zamandan beri ${ilkY >= 0 ? "+" : ""}${ilkY.toFixed(1)}%` : ""}`); }catch(e){ console.log(`#${i + 1} ${b}: Binance USDT paritesi yok`); } }
  console.log(`OZET: ${n} coin · son 4 sa mumu yesil ${yesil4}/${n} · bugunku gunluk mum yesil ${yesilG}/${n} · listeye girdigi andan beri artida ${art}`);
  const B = await j(`${BN}/api/v3/klines?symbol=BTCUSDT&interval=4h&limit=1`); console.log(`kiyas: BTC son 4 sa ${((+B[0][4]/+B[0][1] - 1)*100).toFixed(2)}%`); })().catch(e => console.log("HATA", e.message));
