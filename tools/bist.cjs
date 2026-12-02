const SB = process.env.SB_URL, K = process.env.SB_SERVICE_KEY, U = process.env.BOT_USER_ID;
(async () => { const r = await fetch(`${SB}/rest/v1/piyasa_bot?user_id=eq.${U}&select=durum`, { headers:{ apikey:K, Authorization:"Bearer " + K } }), d = (await r.json())[0]?.durum, A = d?.bistAksam;
  console.log("BA anahtar", Object.keys(A || {}).join(","));
  for(const k of Object.keys(A || {})){ const v = A[k]; if(Array.isArray(v)) console.log("BA", k, v.length, JSON.stringify(v.slice(-3)).slice(0, 900)); else if(v && typeof v === "object") console.log("BA", k, JSON.stringify(v).slice(0, 700)); else console.log("BA", k, v); }
  console.log("MIDAS", JSON.stringify((d?.midas?.L || []).slice(0, 5)).slice(0, 900)); console.log("BIL", JSON.stringify((d?.bildirim?.gecmis || []).slice(-8)).slice(0, 1500)); })();
