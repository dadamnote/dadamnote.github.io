/* 방문자 수: 한 브라우저를 하루 한 번만 센다 (한국 시간). 숫자만 올리고 내용은 보내지 않음. 카운터: abacus.jasoncameron.dev */
(()=>{const H=location.hostname;if(!/^(jipsayong|agatalk|dadamnote)\.github\.io$/.test(H))return;
 const day=new Date(Date.now()+324e5).toISOString().slice(0,10).replace(/-/g,''),K='visit_day';let seen='';try{seen=localStorage.getItem(K)||''}catch{}
 const n=(m,k)=>fetch(`https://abacus.jasoncameron.dev/${m}/${H}/${k}`,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.status===404?0:r.ok?r.json().then(j=>+j.value):Promise.reject(r.status));
 const m=seen===day?'get':'hit';
 Promise.all([n(m,'d'+day),n(m,'total')]).then(([t,a])=>{if(m==='hit')try{localStorage.setItem(K,day)}catch{}
  const put=()=>{let e=document.getElementById('visitCorner');if(!e){e=document.createElement('div');e.id='visitCorner';document.body.appendChild(e);
   const st=document.createElement('style');st.textContent='#visitCorner{position:fixed;right:6px;bottom:4px;font:9px/1.25 system-ui,sans-serif;color:#9a8f88;text-align:right;pointer-events:none;z-index:5;opacity:.85}body.locked #visitCorner{display:none}footer .visit{display:none!important}@media print{#visitCorner{display:none}}';document.head.appendChild(st)}
   const fit=()=>{const d=document.getElementById('sideDock'),r=d&&d.getBoundingClientRect();e.style.bottom=(r&&r.height&&r.bottom>innerHeight-40&&r.right>innerWidth-120)?(innerHeight-r.top+2)+'px':''};
   if(!e.dataset.f){e.dataset.f=1;addEventListener('resize',fit);setInterval(fit,1500)}fit();
   e.innerHTML='';e.append('Today: '+t.toLocaleString(),document.createElement('br'),'Total: '+a.toLocaleString())};
  put();addEventListener('load',put)}).catch(()=>{})})();
