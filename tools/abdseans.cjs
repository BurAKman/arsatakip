// ABD SEANS (14 Ara 2026): coinin ABD penceresinde (TR 16:30 -> 23:00) gecmis davranisi. C="BARD", GUN=60.
// Her gun 16:30 acilisa gore pencere ici en yuksek / en dusuk / kapanis; son 14 gun tek tek, tum gunler dagilim.
const L=(process.env.C||"BARD").split(","),B="https://data-api.binance.vision/api/v3",N=+(process.env.GUN||60);
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return r.json()}catch(e){}await new Promise(r=>setTimeout(r,400))}return null};
const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(p*(s.length-1))]};
(async()=>{for(const c of L){let rows=[],t=Date.now()-(N+1)*864e5;while(t<Date.now()){const k=await J(`${B}/klines?symbol=${c}USDT&interval=30m&startTime=${t}&limit=1000`);if(!k||!k.length)break;rows.push(...k);t=+k.at(-1)[0]+18e5;if(k.length<1000)break}
 const m=rows.map(x=>({t:+x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[7]}));const R=[];
 for(let i=0;i<m.length;i++){const d=new Date(m[i].t);if(!(d.getUTCHours()===13&&d.getUTCMinutes()===30))continue;const w=m.slice(i,i+13);if(w.length<13)continue;const o=w[0].o;
  const hi=Math.max(...w.map(x=>x.h)),lo=Math.min(...w.map(x=>x.l));const hiAt=w.findIndex(x=>x.h===hi);
  const pre=m.slice(Math.max(0,i-12),i),pv=pre.reduce((s,x)=>s+x.v,0)/Math.max(1,pre.length),wv=w.reduce((s,x)=>s+x.v,0)/w.length;
  R.push({d:d.toISOString().slice(5,10),u:hi/o-1,dn:lo/o-1,c:w.at(-1).c/o-1,saat:(16.5+hiAt*0.5),vx:wv/pv})}
 const p=x=>(x>=0?"+":"")+(x*100).toFixed(1)+"%";const U=R.map(x=>x.u),D=R.map(x=>x.dn),C=R.map(x=>x.c);
 console.log(`${c} · ABD penceresi TR 16:30-23:00 · ${R.length} gun`);
 console.log(`en yuksek: medyan ${p(q(U,.5))} %75 ${p(q(U,.75))} %90 ${p(q(U,.9))} · en dusuk: medyan ${p(q(D,.5))} %25 ${p(q(D,.25))} · 23:00 kapanis medyan ${p(q(C,.5))} · pozitif kapanan gun ${(C.filter(x=>x>0).length/C.length*100).toFixed(0)}%`);
 for(const th of [.03,.05,.08,.10])console.log(`   +${th*100}% gorme ${(U.filter(x=>x>=th).length/U.length*100).toFixed(0)}% · -${th*100}% gorme ${(D.filter(x=>x<=-th).length/D.length*100).toFixed(0)}%`);
 console.log("son 14 gun (tarih: tepe / dip / kapanis · tepe saati · hacim x onceki 6 saat):");
 R.slice(-14).forEach(x=>console.log(`  ${x.d}: ${p(x.u)} / ${p(x.dn)} / ${p(x.c)} · tepe ~${Math.floor(x.saat)}:${x.saat%1?"30":"00"} · hacim ${x.vx.toFixed(1)}x`))}})();
