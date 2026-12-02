// GECICI: EVAA CoinGecko saatlik (TL)
const CG = "https://api.coingecko.com/api/v3", j = async u => { for(let i = 0; i < 4; i++){ const r = await fetch(u, { headers:{ accept:"application/json" } }); if(r.ok) return r.json(); await new Promise(z => setTimeout(z, 4000)); } throw new Error("cg " + u); };
(async () => { const S = await j(`${CG}/search?query=evaa`); console.log("ARAMA", JSON.stringify((S.coins || []).slice(0, 6).map(c => [c.id, c.symbol, c.name, c.market_cap_rank])));
  const id = (S.coins || []).find(c => c.symbol.toUpperCase() === "EVAA")?.id; if(!id) return console.log("bulunamadi");
  const D = await j(`${CG}/coins/${id}?localization=false&tickers=true&community_data=false&developer_data=false`);
  console.log("COIN", id, D.name, "mcap$", D.market_data?.market_cap?.usd, "fdv$", D.market_data?.fully_diluted_valuation?.usd, "hacim24$", D.market_data?.total_volume?.usd, "ath$", D.market_data?.ath?.usd, D.market_data?.ath_date?.usd, "dolasim", D.market_data?.circulating_supply, "toplam", D.market_data?.total_supply, "genesis", D.genesis_date, "kategori", (D.categories || []).join("/"));
  console.log("DEG", "1g", D.market_data?.price_change_percentage_24h, "7g", D.market_data?.price_change_percentage_7d, "30g", D.market_data?.price_change_percentage_30d);
  console.log("BORSALAR", JSON.stringify((D.tickers || []).slice(0, 15).map(t => [t.market?.name, t.target, Math.round(t.converted_volume?.usd || 0)])));
  const M = await j(`${CG}/coins/${id}/market_chart?vs_currency=try&days=7`); const P = M.prices, V = M.total_volumes;
  const saat = {}; P.forEach(([t, p]) => { const k = new Date(t + 3*36e5).toISOString().slice(5, 13).replace("T", " "); (saat[k] = saat[k] || []).push(p); });
  for(const [k, a] of Object.entries(saat)) console.log(`S ${k}:00 A ${a[0].toFixed(1)} Y ${Math.max(...a).toFixed(1)} D ${Math.min(...a).toFixed(1)} K ${a[a.length - 1].toFixed(1)}`);
  const vg = {}; V.forEach(([t, v]) => { vg[new Date(t + 3*36e5).toISOString().slice(5, 10)] = Math.round(v); }); console.log("HACIM24_TL", JSON.stringify(vg));
  const M2 = await j(`${CG}/coins/${id}/market_chart?vs_currency=try&days=90&interval=daily`); console.log("GUNLUK", JSON.stringify(M2.prices.map(([t, p]) => [new Date(t).toISOString().slice(5, 10), +p.toFixed(1)]))); })().catch(e => console.log("HATA", e.message));
