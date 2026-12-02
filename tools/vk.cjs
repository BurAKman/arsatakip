const SB = process.env.SB_URL, K = process.env.SB_SERVICE_KEY, U = process.env.BOT_USER_ID;
(async () => { const r = await fetch(`${SB}/rest/v1/piyasa_bot?user_id=eq.${U}&select=durum`, { headers:{ apikey:K, Authorization:"Bearer " + K } }), V = (await r.json())[0]?.durum?.bulut?.vurgun;
  for(const a of V?.alarm || []) console.log("VA", new Date(a.t + 3*36e5).toISOString().slice(11, 16), a.b, (a.kay || []).join("+"), "r24", a.r24, "rsi", a.rsi, "| simdi", a.simdi, "tepe", a.mx, "dip", a.mn, a.son ? "SON " + a.son.neden + " " + a.son.net : ""); })();
