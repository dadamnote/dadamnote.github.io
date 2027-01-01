/* 내 PC AI (Ollama): 회의록 정리와 질문을 이 PC 안의 AI로 처리한다. 스크립트는 http://localhost:11434 로만 보낸다.
   클라우드 모델(회의 내용이 밖으로 나감)은 목록에서 빼고, 이름을 직접 넣어도 쓰지 않는다. */
(()=>{
 const URL0='http://localhost:11434',SITE='https://dadamnote.github.io',CTX=12288,PART=6500;
 const phone=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<820;
 const isCloud=m=>/cloud/i.test(m?.name||m?.model||String(m||''))||!!m?.remote_host||!!m?.remote_model;
 const model=()=>lsGet('dadamPcModel','');
 const on=()=>!phone&&lsGet('dadamPcAi','0')==='1'&&!!model()&&!isCloud(model());
 async function models(){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),20000);
  try{const r=await fetch(URL0+'/api/tags',{signal:ac.signal});if(!r.ok)throw new Error('응답 '+r.status);return ((await r.json()).models||[]).filter(m=>!isCloud(m)&&!/embed|bge|minilm/i.test(m.name)).map(m=>({name:m.name,gb:(m.size||0)/1e9}))}finally{clearTimeout(t)}}
 async function chat(prompt,max,tick){
  const body={model:model(),stream:true,think:false,keep_alive:'5m',messages:[{role:'user',content:prompt}],options:{temperature:0.1,num_ctx:CTX,num_predict:max}};
  const ac=new AbortController();let tm;const arm=ms=>{clearTimeout(tm);tm=setTimeout(()=>ac.abort(),ms)};arm(600000); // 첫 글자까지 최대 10분(모델 준비), 그 뒤로는 2분 멈추면 중단
  try{
   const send=()=>fetch(URL0+'/api/chat',{method:'POST',signal:ac.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   let r=await send();if(r.status===400){delete body.think;r=await send()}
   if(r.status===404)throw new Error('모델 「'+model()+'」이 이 PC에 없습니다');if(!r.ok)throw new Error('Ollama 응답 오류 '+r.status);
   const rd=r.body.getReader(),de=new TextDecoder();let buf='',out='',fin='';
   for(;;){const {done,value}=await rd.read();if(done)break;arm(120000);buf+=de.decode(value,{stream:true});let i;
    while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);if(!l)continue;const d=JSON.parse(l);if(d.error)throw new Error(d.error);out+=d.message?.content||'';if(d.done)fin=d.done_reason||'stop';tick&&tick(out.length)}}
   out=out.replace(/<think>[\s\S]*?<\/think>/g,'').trim();if(!fin)throw new Error('답이 중간에 끊겼습니다');if(!out)throw new Error('답이 비어 있습니다');
   return fin==='length'?out+'\n(길이 제한으로 뒷부분이 잘렸습니다)':out;
  }catch(e){if(e.name==='AbortError')throw new Error('응답 시간 초과');throw e}finally{clearTimeout(tm)}
 }
 const why=e=>/Failed to fetch|NetworkError|Load failed/i.test(e.message)?'Ollama에 연결하지 못했습니다 (관리 → 내 PC AI → 안내)':e.message;
 // 긴 회의는 발언 경계에서 나눈다
 function parts(text){const o=[];let b='';for(let l of text.split(/\n\n+/)){while(l.length>PART){if(b){o.push(b);b=''}o.push(l.slice(0,PART));l=l.slice(PART)}if(b.length+l.length+2>PART){o.push(b);b=''}b+=(b?'\n\n':'')+l}if(b)o.push(b);return o}
 const NUM=/\d[\d,]*(?:\.\d+)?/g,norm=n=>n.replace(/,/g,'').replace(/^0+(?=\d)/,'');
 // 정리 결과의 숫자·시각이 스크립트에 실제로 있는지 대조한다
 function check(res,src){
  const T=s=>new Set((s.match(/\d{1,2}:\d{2}(?::\d{2})?/g)||[]).map(x=>x.replace(/^0(?=\d:)/,''))),st=T(src),bad=[...T(res)].filter(x=>!st.has(x));
  const plain=s=>s.replace(/\d{1,2}:\d{2}(?::\d{2})?/g,' ').replace(/^\s*(?:■\s*)?\d+[.)]\s/gm,' ');
  const sn=new Set((plain(src).match(NUM)||[]).map(norm)),nums=[...new Set((plain(res).replace(/5줄 이내|세 줄|\d+줄/g,' ').match(NUM)||[]).filter(n=>!sn.has(norm(n))))];
  return [nums.length?'- 스크립트에 없는 숫자: '+nums.join(', '):'',bad.length?'- 스크립트에 없는 시각: '+bad.join(', '):''].filter(Boolean)}
 // prompt(text)=템플릿 지시문+스크립트, src=스크립트, digits=원음과 대조할 숫자 줄
 async function summary(mk,src,digits,say){
  const ps=parts(src);let text=src;
  if(ps.length>1){const notes=[];
   for(const [i,t] of ps.entries()){say('내 PC AI가 읽는 중… '+(i+1)+' / '+ps.length);
    notes.push(await chat('다음은 한국어 회의 스크립트의 일부('+(i+1)+'/'+ps.length+')입니다. 업무 내용만 짧은 글머리표로 빠짐없이 뽑으세요. 결정된 것은 [결정], 할 일은 [할 일](담당·기한이 분명하지 않으면 "확인 필요"), 나머지는 [논의]로 시작하세요. 금액·숫자·날짜는 적힌 그대로 쓰고, 문장 끝에 근거 발언 시각을 [mm:ss]로 붙이세요. 없는 내용은 쓰지 마세요.\n\n'+t,900))}
   text=notes.join('\n');
   for(let g=0;text.length>PART&&g<2;g++){const q=parts(text.replace(/\n/g,'\n\n')),o=[];for(const [i,t] of q.entries()){say('내 PC AI가 모으는 중… '+(i+1)+' / '+q.length);o.push(await chat('아래 회의 메모에서 겹치는 것만 합쳐 절반 길이로 줄이세요. [결정]·[할 일]·금액·날짜·시각은 빠뜨리지 말고 그대로 두세요.\n\n'+t,900))}text=o.join('\n')}
  }
  say('내 PC AI가 정리하는 중…');
  let r=await chat(mk(text),2200,n=>say('내 PC AI가 정리하는 중… '+n+'자'));
  r=r.replace(/\n*■\s*원음과 대조할 숫자[\s\S]*$/,'').trim();
  const bad=check(r,src);
  return '[내 PC AI 정리 · '+model()+' · 외부로 보내지 않음 · 원음과 대조해 주세요]\n\n'+r+(bad.length?'\n\n■ AI가 잘못 적었을 수 있는 곳\n'+bad.join('\n'):'')+(digits?'\n\n■ 원음과 대조할 숫자\n'+digits:'')}
 // 질문: 긴 회의는 관련 발언 주변만 골라 보낸다
 async function answer(q,src,near){const t=src.length<=PART?src:near.slice(0,PART);
  return chat('아래 회의 스크립트만 근거로 질문에 한국어로 짧게 답하세요. 스크립트에 없으면 "스크립트에 없음"이라고만 하세요. 근거가 된 발언의 시각을 문장마다 [mm:ss]로 붙이세요. 금액·숫자는 적힌 그대로 쓰세요.\n질문: '+q+'\n\n'+t,500)}
 window.dadamPcAI={on,model,models,summary,answer,check,why};

 /* 설정 칸 (관리 화면) */
 const pv=$('provider')?.closest('.setcell');if(!pv||phone)return;
 const cell=make('div',undefined,'setcell'),ctl=make('div',undefined,'setctl'),sel=document.createElement('select'),btn=make('button','연결','outline compact'),help=make('button','안내','outline compact'),lb=make('span','내 PC AI','sl');
 cell.id='pcAiCell';sel.id='pcAiModel';sel.setAttribute('aria-label','내 PC AI 모델');btn.type=help.type='button';sel.title='Ollama에 받아 둔 모델로 AI 요약·질문을 이 PC 안에서 처리합니다';
 const fill=list=>{const cur=on()?model():'';sel.replaceChildren();const a=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;sel.append(o)};a('','사용 안 함');for(const m of list)a(m.name,m.name+(m.gb?' ('+m.gb.toFixed(1)+'GB)':''));if(cur&&!list.some(m=>m.name===cur))a(cur,cur);sel.value=cur};
 fill([]);
 sel.onchange=()=>{lsSet('dadamPcAi',sel.value?'1':'0');if(sel.value)lsSet('dadamPcModel',sel.value)};
 btn.onclick=async()=>{btn.disabled=true;btn.textContent='…';
  try{const l=await models();fill(l);if(!l.length)return guide('Ollama는 켜져 있지만 쓸 수 있는 모델이 없습니다. 아래 ②를 해 주세요.');
   if(!sel.value){sel.value=(l.find(m=>/qwen3\.5:4b/.test(m.name))||l.find(m=>/gemma4:12b/.test(m.name))||l[0]).name;sel.onchange()}btn.textContent='연결됨'}
  catch(e){guide('아직 연결되지 않았습니다.')}
  finally{btn.disabled=false;if(btn.textContent==='…')btn.textContent='연결'}};
 function guide(msg){const d=document.createElement('dialog');d.className='ask pcdlg';const cmd=(t,c)=>{const r=make('div',undefined,'pccmd'),b=make('button','복사','outline compact');b.type='button';b.onclick=async()=>{try{await navigator.clipboard.writeText(c);b.textContent='복사됨'}catch(e){}};r.append(make('code',c),b);return [make('p',t),r]};
  const no=make('button','닫기','primary compact'),row=make('div',undefined,'askrow');row.append(no);no.type='button';no.onclick=()=>{d.close();d.remove()};
  const a=make('a','ollama.com/download');a.href='https://ollama.com/download';a.target='_blank';a.rel='noopener';const p1=make('p','① Ollama 설치: ');p1.append(a);
  d.append(...(msg?[make('p',msg,'pcmsg')]:[]),p1,...cmd('② 명령 프롬프트에서 모델 받기 (약 3.3GB)','ollama pull qwen3.5:4b'));
  if(location.origin===SITE)d.append(...cmd('③ 다담노트만 연결 허용 → Ollama 종료 후 다시 실행','setx OLLAMA_ORIGINS "'+SITE+'"'),make('p','④ 「연결」을 누르고, 브라우저가 로컬 네트워크 접근을 물으면 허용'));
  else d.append(make('p','③ 「연결」을 누르기'));
  d.append(make('p','회의 내용은 이 PC 밖으로 나가지 않습니다. 회사 PC는 설치 전에 사내 규정을 확인하세요.','mnotice'),row);document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal()}
 help.onclick=()=>guide();
 ctl.append(sel,btn,help);cell.append(lb,ctl);pv.after(cell);
})();
