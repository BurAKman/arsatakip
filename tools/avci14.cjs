// AVCI14 TEST (13 Ara 2026): Melkor 1.4 "coin avcisi" saatlik Donus/Kirilim kurallari (hunt.js setup/replay ile birebir ayni; esitlik
// 30 sentetik seride dogrulandi) 1 yillik Binance 1s veride. Evren: Midas listesindeki Binance USDT coinleri (survivorship VAR).
// Giris: kurulum mumunun kapanisindan 1 saat sonraki acilis, bolge icindeyse. 24 saat, %0,75 masraf, ayni mumda stop once, ust uste binme yok.
// Kontrol: ayni coinde rastgele 20 saat, ayni % stop/hedef mesafesi ve ayni 24 saat (taban oran). Ek: BTC rejimi, zaman yarilari, en iyi islemi cikar.
const B = "https://data-api.binance.vision/api/v3", HS = 3600e3, HF = 0.0075, GUN = +((process.env.C || "").split("|")[0] || process.env.GUN || 365), LIM = +((process.env.C || "").split("|")[1] || 9999);
const J = async u => { for(let i = 0; i < 5; i++){ try{ const r = await fetch(u); if(r.ok) return r.json(); }catch(e){} await new Promise(r => setTimeout(r, 600 + i*700)); } return null; };
const src = require("fs").readFileSync(__dirname + "/../piyasa.js", "utf8");
const MIDAS = src.match(/const MIDAS = \("([^"]+)"\)/)[1].split(",");
const fn = new Function(src.slice(src.indexOf("const HS = 3600e3"), src.indexOf("/* 1.4 dakikalik teyit")) + ";return {kurulum}")();
async function mumlar(s){ const son = Math.floor(Date.now()/HS)*HS, bas = son - (GUN*24 + 60)*HS; let rows = [], t = bas;
  while(t < son){ const k = await J(`${B}/klines?symbol=${s}USDT&interval=1h&startTime=${t}&limit=1000`); if(!k || !k.length) break; rows.push(...k); t = +k.at(-1)[0] + HS; if(k.length < 1000) break; }
  while(rows.length && +rows.at(-1)[6] >= Date.now()) rows.pop(); return rows.map(x => ({ t:+x[0], o:+x[1], h:+x[2], l:+x[3], c:+x[4], q:+x[7] })); }
function cik(a, g, st, hd){ const e = a[g].o; for(let j = g; j < g + 24; j++){ const b = a[j]; if(!b || (j > g && b.t !== a[j-1].t + HS)) return null;
  if(b.o <= st) return b.o/e - 1 - HF; if(b.o >= hd) return hd/e - 1 - HF; if(b.l <= st) return st/e - 1 - HF; if(b.h >= hd) return hd/e - 1 - HF; if(j === g + 23) return b.c/e - 1 - HF; } return null; }
let seed = 12345; const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
const ort = a => a.length ? a.reduce((x, y) => x + y, 0)/a.length : NaN, pc = x => (x*100).toFixed(2) + "%";
(async () => {
  const btc = await mumlar("BTC"), bt = new Map(); { const g = []; for(const x of btc){ g.push(x.c); bt.set(x.t, g.length >= 24*200 ? x.c > ort(g.slice(-24*200)) : null); } }
  const R = []; let coin = 0;
  for(const b of MIDAS.slice(0, LIM)){ if(/^(USDT|PAXG)$/.test(b)) continue; const a = await mumlar(b); if(a.length < 24*30) continue; coin++;
    for(let i = 24; i + 25 < a.length; i++){ const z = fn.kurulum(a, i); if(!z) continue; const g = i + 2; if(a[g].t - (a[i].t + HS) !== HS) continue; const e = a[g].o;
      if(e < z.alt || e > z.ust){ R.push({ b, mod:z.mod, kac:true, t:a[g].t }); continue; }
      const net = cik(a, g, z.stop, z.hedef); if(net == null) continue; const sp = z.stop/e, hp = z.hedef/e, K = [];
      for(let k = 0; k < 20; k++){ const r = 24 + Math.floor(rnd()*(a.length - 50)); const n2 = cik(a, r, a[r].o*sp, a[r].o*hp); if(n2 != null) K.push(n2); }
      R.push({ b, mod:z.mod, t:a[g].t, net, kon:ort(K), btc:bt.get(a[i].t) ?? null }); i += 24; } }
  const ozet = (ad, L) => { const n = L.length; if(!n){ console.log(ad, "olay yok"); return; } const s = [...L].sort((x, y) => y.net - x.net), fark = L.map(x => x.net - x.kon);
    const ss = Math.sqrt(ort(fark.map(v => (v - ort(fark))**2))/n);
    console.log(`${ad.padEnd(28)} n=${String(n).padStart(4)} gun=${new Set(L.map(x => Math.floor(x.t/864e5))).size} isabet=${pc(L.filter(x => x.net > 0).length/n)} ort.net=${pc(ort(L.map(x => x.net)))} kontrol=${pc(ort(L.map(x => x.kon)))} fark=${pc(ort(fark))} (t=${(ort(fark)/ss).toFixed(2)}) enIyisiz=${pc(ort(s.slice(1).map(x => x.net)))} medyan=${pc(s[Math.floor(n/2)].net)}`); };
  const T = R.filter(x => !x.kac), ts = T.map(x => x.t).sort((a, b) => a - b), orta = ts[Math.floor(ts.length/2)];
  console.log(`AVCI14 · ${coin} coin · ${GUN} gun · kurulum ${R.length} · bolge kacti ${R.filter(x => x.kac).length} (${pc(R.filter(x => x.kac).length/R.length)})`);
  for(const m of ["Dönüş", "Kırılım"]){ const L = T.filter(x => x.mod === m); ozet(m + " · tumu", L); ozet(m + " · ilk yari", L.filter(x => x.t < orta)); ozet(m + " · ikinci yari", L.filter(x => x.t >= orta));
    ozet(m + " · BTC>SMA200", L.filter(x => x.btc === true)); ozet(m + " · BTC<SMA200", L.filter(x => x.btc === false)); ozet(m + " · son 30 gun", L.filter(x => x.t > Date.now() - 30*864e5)); }
  ozet("TUMU", T);
})();
