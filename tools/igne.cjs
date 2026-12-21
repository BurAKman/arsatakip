// IGNE OLCUMU (21 Ara 2026): son 14 gunde fiyat son 2 saatin dibini kirinca kac kez sahte cikti (30 dk icinde 5dk kapanis dibin ustune dondu) ve igne ne kadar derine indi.
// Stopun dibin altina ne kadar tampon istedigini OLCER. Kullanim: igne:INIT SKYAI  (Binance USDT, yoksa Gate)
const B = "https://data-api.binance.vision/api/v3", G = "https://api.gateio.ws/api/v4/spot";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
(async () => { for(const c of (process.env.C || "INIT").toUpperCase().split(/[ ,]+/).filter(Boolean)){
  let K = [], kay = "Binance", son = Date.now();
  for(let i = 0; i < 5; i++){ const d = await J(`${B}/klines?symbol=${c}USDT&interval=5m&limit=1000&endTime=${son}`); if(!Array.isArray(d) || !d.length) break; K = d.map(k => ({ t:+k[0], h:+k[2], l:+k[3], c:+k[4] })).concat(K); son = d[0][0] - 1; }
  if(!K.length){ kay = "Gate"; let to = Math.floor(Date.now()/1e3); for(let i = 0; i < 5; i++){ const d = await J(`${G}/candlesticks?currency_pair=${c}_USDT&interval=5m&limit=900&to=${to}`); if(!Array.isArray(d) || !d.length) break; K = d.map(k => ({ t:+k[0]*1e3, h:+k[3], l:+k[4], c:+k[2] })).concat(K); to = +d[0][0] - 300; } }
  K = K.filter(k => k.t >= Date.now() - 14*864e5); if(K.length < 100){ console.log("IGNE", c, "veri yok"); continue; }
  const sahte = [], gercek = [];
  for(let i = 24; i < K.length - 6; i++){ const dip = Math.min(...K.slice(i - 24, i).map(k => k.l)); if(K[i].l >= dip) continue;
    let en = Infinity, don = -1; for(let j = i; j <= i + 6; j++){ en = Math.min(en, K[j].l); if(K[j].c > dip){ don = j; break; } }
    (don >= 0 ? sahte : gercek).push((1 - en/dip)*100); i = don >= 0 ? don : i + 6; }
  const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p*s.length))].toFixed(2) : "-"; }, n = sahte.length + gercek.length;
  console.log(`IGNE ${c} (${kay}) ${(K.length/288).toFixed(1)} gun · 2s dibi ${n} kez kirildi · sahte ${sahte.length} (%${Math.round(sahte.length/n*100)}) · gercek ${gercek.length} · sahte igne derinligi: medyan %${q(sahte, .5)} · %75'i %${q(sahte, .75)} · %90'i %${q(sahte, .9)}`);
  console.log(`IGNE ${c} tampona gore ayakta kalan sahte igne: ` + [0.3, 0.7, 1, 1.5, 2, 2.5, 3].map(t => `%${t}: %${Math.round(sahte.filter(x => x < t).length/sahte.length*100)}`).join(" · "));
  console.log(`IGNE ${c} tampona gore gercek kirilimda stop calisan: ` + [0.7, 1, 1.5, 2, 3].map(t => `%${t}: %${Math.round(gercek.filter(x => x >= t).length/Math.max(1, gercek.length)*100)}`).join(" · "));
  const kur = +((await J(`${B}/ticker/price?symbol=USDTTRY`))?.price || 0), lo = n => (Math.min(...K.slice(-n).map(k => k.l))*kur).toFixed(3), hi = n => (Math.max(...K.slice(-n).map(k => k.h))*kur).toFixed(3);
  console.log(`IGNE ${c} SON (TL): fiyat ${(K[K.length - 1].c*kur).toFixed(3)} · dip 30dk ${lo(6)} · 60dk ${lo(12)} · 75dk ${lo(15)} · 120dk ${lo(24)} · tepe 60dk ${hi(12)} · 120dk ${hi(24)}`);
} })();
