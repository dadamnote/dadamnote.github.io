// 다담노트 웹판: 허용된 구글 메일로 로그인한 사람만 웹판 사용, 그 외는 다운로드 페이지로 이동
// 목록은 메일 주소 대신 해시값 (주소를 공개 저장소에 그대로 두지 않기 위함). 추가: 브라우저 콘솔에서 DADAM_H('ooo@gmail.com') 값을 아래 목록에 넣는다
window.DADAM_OPEN=false;
window.DADAM_H=s=>{let h1=0xdeadbeef^7,h2=0x41c6ce57^7;s='dadam|'+s;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return (h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0')};
window.DADAM_ALLOW_LIST=['9c89e77b963822e9','aeaab6a251ad6c50','a661996055da65ab','cc4cd46527ed2c46'];
window.DADAM_GOOGLE_ID='';
