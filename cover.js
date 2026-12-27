/* 웹·설치 앱 첫 화면: 줄 노트 + 큰 녹음 버튼 + 기능 아이콘. 웹에서는 10초 동안 조작이 없으면 웹페이지 메인으로 이동 (PC 설치판에는 나오지 않음) */
(()=>{if(typeof isApp!=='undefined'&&isApp)return;
 const alone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,fit=()=>innerWidth<=640||alone(),busy=()=>rec&&rec.state!=='inactive';
 const O='stroke="#5a3a32" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"',face=(x,y)=>`<circle cx="${x-6}" cy="${y}" r="1.8" fill="#5a3a32"/><circle cx="${x+6}" cy="${y}" r="1.8" fill="#5a3a32"/><path d="M${x-3} ${y+3}q3 3.5 6 0" fill="none" ${O.replace('3"','2"')}/>`;
 const TV=`<svg viewBox="0 0 64 64"><path d="M22 6l10 11L43 6" fill="none" ${O}/><rect x="7" y="17" width="50" height="37" rx="8" fill="#f7cfc0" ${O}/><rect x="13" y="23" width="30" height="25" rx="5" fill="#d8eef7" ${O}/>${face(28,34)}<circle cx="50" cy="29" r="2.6" fill="#5a3a32"/><circle cx="50" cy="38" r="2.6" fill="#5a3a32"/><path d="M18 54v5M46 54v5" ${O}/></svg>`;
 const RD=`<svg viewBox="0 0 64 64"><path d="M16 21L46 6" ${O}/><rect x="6" y="21" width="52" height="35" rx="9" fill="#fbe3b4" ${O}/><circle cx="43" cy="39" r="9.5" fill="#f7cfc0" ${O}/><circle cx="43" cy="39" r="2.4" fill="#5a3a32"/>${face(21,34)}<path d="M13 48h16" ${O}/></svg>`;
 const im=n=>`<img src="./img/emo/n${n}.webp" alt="" draggable="false">`;
 const L=[['tv','TV',TV],['radio','라디오',RD],['youtube','유튜브',im('08')],['webinar','웹세미나',im('09')],['review','스크립트 검토',im('04')],['log','회의 기록',im('02')]];
 const c=document.createElement('section');c.id='cover';c.hidden=true;c.setAttribute('aria-label','다담노트 첫 화면');
 c.innerHTML=`<div class="cvtop"><h1>다담노트</h1><p>오늘은 무엇을 적을까요?</p><img src="./img/emo/n20.webp" alt="" draggable="false"></div>
 <div class="cvmid"><button type="button" class="cvrec"><span><img src="./img/cover_mic.webp" alt="" draggable="false"></span><b>눌러서 녹음 시작</b></button><div class="cvbtns"><button type="button" class="cvdl">📲 앱 다운로드</button><button type="button" class="cvweb">🌐 웹페이지로 이동</button></div><p class="cvsec" hidden></p><p class="cvmsg" role="status" hidden></p></div>
 <div class="cvgrid">${L.map(([k,t,i])=>`<button type="button" data-cv="${k}">${i}<span>${t}</span></button>`).join('')}</div>
 <div class="cvfoot"><p class="cvcnt">Open Dec 20, 2026</p></div>`;
 document.body.append(c);
 let end=0,tick=0,hold=false;const sec=c.querySelector('.cvsec'),again=()=>{end=Date.now()+10000};
 const open=()=>{if(busy()||document.body.classList.contains('locked'))return false;c.hidden=false;document.documentElement.classList.add('cvon');c.scrollTop=0;hold=alone();again();clearInterval(tick);const run=()=>{if(document.hidden)again();const n=Math.ceil((end-Date.now())/1000);sec.hidden=hold;if(hold)return;if(n<=0)return web();sec.textContent=n+'초 뒤 웹페이지로 이동해요'};run();tick=setInterval(run,250);return true};
 const close=()=>{c.hidden=true;clearInterval(tick);document.documentElement.classList.remove('cvon')};
 const web=()=>{close();show('home');scrollTo(0,0)};c.querySelector('.cvweb').onclick=web;
 for(const t of ['pointerdown','pointermove','keydown','wheel','touchmove'])c.addEventListener(t,again,{passive:true});addEventListener('keydown',again);
 c.querySelector('.cvrec').onclick=()=>{close();show('home');scrollTo(0,0);$('start').click()};
 c.querySelector('.cvgrid').onclick=e=>{const k=e.target.closest('button')?.dataset.cv;if(!k)return;close();if(k==='log'){show('home');$('history').closest('.card').scrollIntoView({block:'start'})}else{$('nav-'+k).click();scrollTo(0,0)}};
 const dl=c.querySelector('.cvdl'),msg=c.querySelector('.cvmsg');dl.hidden=alone();addEventListener('appinstalled',()=>dl.hidden=true);
 dl.onclick=()=>{hold=true;if(/KAKAOTALK/i.test(navigator.userAgent)){location.href='kakaotalk://web/openExternal?url='+encodeURIComponent(location.origin+'/');return}$('dlApp').click()};
 new MutationObserver(()=>{const t=$('dlAppMsg').textContent;msg.textContent=t;msg.hidden=!t}).observe($('dlAppMsg'),{childList:true,characterData:true,subtree:true});
 const cnt=setInterval(()=>{const b=document.querySelectorAll('#visitCorner b');if(b.length<2)return;clearInterval(cnt);const p=c.querySelector('.cvcnt');p.textContent='Open Dec 20, 2026 · Today '+b[0].textContent+' · Total '+b[1].textContent},400);
 addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.closest('.sidedock')&&b.textContent.trim()==='🏠'&&fit()&&open()){e.preventDefault();e.stopImmediatePropagation()}},true);
 if(!/[?&]install=1/.test(location.search)&&!open()){const o=new MutationObserver(()=>{if(!document.body.classList.contains('locked')){o.disconnect();open()}});if(document.body.classList.contains('locked'))o.observe(document.body,{attributes:true,attributeFilter:['class']})}
})();
