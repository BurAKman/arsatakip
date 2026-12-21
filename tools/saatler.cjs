// SAAT OLCUMU: son 30 gunde TR saat dilimlerine gore saatlik oynaklik (tepe/dip) ve hacim medyani. Kullanim: saatler:INIT ETH
const B = "https://data-api.binance.vision/api/v3";
const J = async u => { for(let i = 0; i < 3; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 500)); } return null; };
const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length/2)] : 0; };
(async () => { for(const c of (process.env.C || "INIT").toUpperCase().split(/[ ,]+/).filter(Boolean)){
  const K = await J(`${B}/klines?symbol=${c}USDT&interval=1h&limit=721`); if(!Array.isArray(K)){ console.log("SAAT", c, "veri yok"); continue; }
  const D = [["01-03", 1, 3], ["03-06", 3, 6], ["06-10", 6, 10], ["10-13", 10, 13], ["13-16", 13, 16], ["16-19", 16, 19], ["19-22", 19, 22], ["22-01", 22, 25]], T = med(K.slice(0, -1).map(k => +k[7]));
  console.log(`SAAT ${c} (30 gun, saatlik medyan): ` + D.map(([ad, a, b]) => { const X = K.slice(0, -1).filter(k => { const h = (new Date(k[0]).getUTCHours() + 3)%24, g = h < 1 ? h + 24 : h; return g >= a && g < b; }); return `${ad} oynaklik %${med(X.map(k => (k[2]/k[3] - 1)*100)).toFixed(1)} hacim ${(med(X.map(k => +k[7]))/T).toFixed(1)}x`; }).join(" · "));
} })();
