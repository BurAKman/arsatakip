// HISSE (13 Ara 2026): tek BIST hissesi icin teknik + temel ozet. C=KOD. Yahoo grafik (gunluk 1y, saatlik 60g) + TradingView tarayici temel alanlari.
const K = (process.env.C || "KTLEV").toUpperCase(), UA = { headers:{ "User-Agent":"Mozilla/5.0", Accept:"application/json" } };
const bk = ms => new Promise(r => setTimeout(r, ms));
async function J(u, o){ for(let i = 0; i < 3; i++){ try{ const r = await fetch(u, o); if(r.ok) return await r.json(); }catch(e){} await bk(1500*(i + 1)); } return null; }
const yh = async (iv, rng) => { const j = await J(`https://query1.finance.yahoo.com/v8/finance/chart/${K}.IS?interval=${iv}&range=${rng}`, UA); const r = j?.chart?.result?.[0]; if(!r) return [];
  const q = r.indicators.quote[0]; return r.timestamp.map((t, i) => ({ t:t*1000, o:q.open[i], h:q.high[i], l:q.low[i], c:q.close[i], v:q.volume[i] })).filter(x => x.c != null); };
const f = (x, d = 2) => x == null || !isFinite(x) ? "—" : x.toFixed(d), p = x => (x >= 0 ? "+" : "") + (x*100).toFixed(1) + "%";
const sma = (a, n) => a.length >= n ? a.slice(-n).reduce((s, x) => s + x, 0)/n : NaN;
const rsi = c => { if(c.length < 15) return NaN; let g = 0, l = 0; for(let k = 1; k <= 14; k++){ const d = c[k] - c[k-1]; if(d > 0) g += d; else l -= d; } g /= 14; l /= 14;
  for(let k = 15; k < c.length; k++){ const d = c[k] - c[k-1]; g = (g*13 + Math.max(d, 0))/14; l = (l*13 + Math.max(-d, 0))/14; } return 100 - 100/(1 + g/(l || 1e-9)); };
const tr = new Date(Date.now() + 3*3600e3);
(async () => {
  const G = await yh("1d", "1y"), S = await yh("60m", "60d");
  if(!G.length){ console.log("HATA veri yok", K); return; }
  const c = G.map(x => x.c), son = G.at(-1), on = G.at(-2);
  console.log(`=== ${K} · son gunluk kapanis ${new Date(son.t).toISOString().slice(0, 10)} · ${f(son.c)} TL (${p(son.c/on.c - 1)}) A ${f(son.o)} Y ${f(son.h)} D ${f(son.l)} hacim ${Math.round(son.v).toLocaleString("tr-TR")} lot (~${(son.v*son.c/1e6).toFixed(1)} M TL)`);
  const v20 = sma(G.map(x => x.v), 20); console.log(`hacim / 20g ort: ${f(son.v/v20)}x · 20g ort hacim ~${(v20*son.c/1e6).toFixed(1)} M TL/gun`);
  console.log(`SMA20 ${f(sma(c, 20))} · SMA50 ${f(sma(c, 50))} · SMA200 ${f(sma(c, 200))} · RSI14(g) ${f(rsi(c), 0)}`);
  let atr = 0; for(let i = G.length - 14; i < G.length; i++) atr += Math.max(G[i].h - G[i].l, Math.abs(G[i].h - G[i-1].c), Math.abs(G[i].l - G[i-1].c)); atr /= 14; console.log(`ATR14(g) ${f(atr)} TL (%${f(atr/son.c*100, 1)})`);
  const Y = arr => Math.max(...arr.map(x => x.h)), D = arr => Math.min(...arr.map(x => x.l));
  for(const n of [5, 20, 60, 250]){ const a = G.slice(-n); console.log(`${n} gun: Y ${f(Y(a))} D ${f(D(a))} · degisim ${p(son.c/a[0].o - 1)}`); }
  console.log("son 15 gun (tarih A/Y/D/K hacimX):"); G.slice(-15).forEach(x => console.log(`  ${new Date(x.t).toISOString().slice(5, 10)} ${f(x.o)}/${f(x.h)}/${f(x.l)}/${f(x.c)} ${f(x.v/v20, 1)}x ${x.c >= x.o ? "+" : "-"}`));
  // salinim seviyeleri (son 120 gun, 3 gun pencereli)
  const L = G.slice(-120), P = []; for(let i = 3; i < L.length - 3; i++){ let u = true, a = true; for(let j = i - 3; j <= i + 3; j++){ if(L[j].h > L[i].h) u = false; if(L[j].l < L[i].l) a = false; } if(u) P.push(["R", L[i].h]); if(a) P.push(["S", L[i].l]); }
  console.log("direncler (ustte): " + P.filter(x => x[0] === "R" && x[1] > son.c).map(x => f(x[1])).sort((a, b) => a - b).slice(0, 6).join(" · "));
  console.log("destekler (altta): " + P.filter(x => x[0] === "S" && x[1] < son.c).map(x => f(x[1])).sort((a, b) => b - a).slice(0, 6).join(" · "));
  if(S.length){ const s = S.slice(-14); console.log("son saatlik mumlar (TR saat K hacim):"); s.forEach(x => { const d = new Date(x.t + 3*3600e3); console.log(`  ${d.toISOString().slice(5, 13).replace("T", " ")}:00 ${f(x.c)} ${Math.round(x.v).toLocaleString("tr-TR")}`); });
    console.log(`RSI14(saatlik) ${f(rsi(S.map(x => x.c)), 0)}`); }
  const tv = await J("https://scanner.tradingview.com/turkey/scan", { method:"POST", headers:{ "Content-Type":"application/json", ...UA.headers },
    body:JSON.stringify({ symbols:{ tickers:["BIST:" + K] }, columns:["name", "description", "sector", "industry", "market_cap_basic", "price_earnings_ttm", "price_book_ratio", "return_on_equity", "net_income", "total_revenue", "dividend_yield_recent", "Perf.W", "Perf.1M", "Perf.3M", "Perf.YTD", "Recommend.All", "float_shares_outstanding", "total_shares_outstanding", "debt_to_equity", "earnings_release_date", "earnings_release_next_date"] }) });
  const d = tv?.data?.[0]?.d; if(d){ const ad = ["kod", "ad", "sektor", "endustri", "piyasa degeri", "F/K", "PD/DD", "ROE%", "net kar", "gelir", "temettu%", "1h%", "1a%", "3a%", "YTD%", "TV teknik ozet(-1..1)", "halka acik lot", "toplam lot", "borc/ozkaynak", "son bilanco", "sonraki bilanco"];
    console.log("TEMEL (TradingView): " + d.map((x, i) => `${ad[i]}=${typeof x === "number" ? (Math.abs(x) > 1e6 ? (x/1e9).toFixed(2) + " mlr" : (i >= 19 ? new Date(x*1000).toISOString().slice(0, 10) : x.toFixed(2))) : x}`).join(" | ")); }
  else console.log("TEMEL: TradingView verisi alinamadi");
})();
