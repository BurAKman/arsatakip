// GECICI: vurgun listesi oku
const SB = process.env.SB_URL, K = process.env.SB_SERVICE_KEY, U = process.env.BOT_USER_ID;
(async () => { const r = await fetch(`${SB}/rest/v1/piyasa_bot?user_id=eq.${U}&select=durum`, { headers:{ apikey:K, Authorization:"Bearer " + K } }), d = (await r.json())[0]?.durum, V = d?.bulut?.vurgun, B = d?.bulut?.buyuk;
  console.log("T", new Date(V?.t || 0).toISOString(), "midasYok", JSON.stringify(d?.bulut?.midasYok || []));
  for(const x of V?.L || []) console.log("V", JSON.stringify(x));
  for(const a of V?.alarm || []) console.log("A", JSON.stringify(a));
  console.log("SJ", JSON.stringify((B?.sicrama?.L || []).map(x => [x.b, x.pj, x.m4, new Date(x.t).toISOString().slice(11, 16)])));
  console.log("ALTIN", JSON.stringify((B?.L || []).map(x => [x.b, x.p, x.m4])));
  console.log("PJTOP", JSON.stringify(Object.entries(B?.pj || {}).sort((a, b) => b[1] - a[1]).slice(0, 15)));
  console.log("KIR", JSON.stringify(d?.bulut?.kirilim?.L || []));
  const kur = await (await fetch("https://data-api.binance.vision/api/v3/ticker/price?symbol=USDTTRY")).json(); console.log("KUR", kur.price); })();
