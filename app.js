
const $=s=>document.querySelector(s),dlg=$('dialog'),form=$('form'),pick=$('select'),menu=$('.menu')
function toggle(on){$('nav').classList.toggle('open',on);menu.setAttribute('aria-expanded',on);menu.setAttribute('aria-label',on?'메뉴 닫기':'메뉴 열기')}
menu.onclick=()=>toggle(!$('nav').classList.contains('open'));$('nav').onclick=()=>toggle(false)
const names=['컴퓨터·노트북','프린터·복합기','조립·중고 PC','CCTV·네트워크','디지털 사이니지','기업 전산 유지보수','방송·영상·음향','기타 문의']
names.forEach(n=>pick.add(new Option(n,n)))
const desc=['전원이 들어오지 않거나 부팅이 멈추는 증상을 점검합니다. 윈도우 설치, SSD·메모리 교체와 자료 복구 가능 여부도 상담합니다.','잉크젯·레이저 프린터와 복합기의 용지 걸림, 인쇄 품질, 연결 문제를 점검합니다. 모델명과 오류 코드를 알려주시면 상담에 도움이 됩니다.','사용 목적과 예산에 맞춰 조립 PC를 제안합니다. 중고 매입과 수거는 사양, 수량, 작동 상태를 확인한 뒤 안내합니다.']
$('#cards').innerHTML=['부팅 불량·윈도우 설치<br>부품 교체·업그레이드','인쇄 불량·용지 걸림<br>잉크·토너 교체','맞춤 조립·중고 매입<br>컴퓨터 판매·수거'].map((t,i)=>'<button class="card" onclick="detail('+i+')"><strong>'+names[i]+'</strong><small>'+t+'</small><b>자세히 보기 <svg><use href="#arrow"/></svg></b></button>').join('')
function detail(i){$('#title').textContent=names[i];form.hidden=true;$('#info').innerHTML='<p>'+desc[i]+'</p><button class="btn" onclick="quote('+i+')">수리·견적 문의</button>';dlg.showModal()}
function quote(i=0){toggle(false);$('#title').textContent='수리·견적 문의';$('#info').replaceChildren();form.hidden=false;pick.selectedIndex=i;$('#copy').textContent='문의 내용 복사';if(!dlg.open)dlg.showModal();pick.focus()}
const msg=()=>[pick.value,$('input').value,$('textarea').value].join('\n')
form.oninput=()=>{$("#copy").textContent="문의 내용 복사"};form.onsubmit=e=>{e.preventDefault();location.href='mailto:mzm79820@gmail.com?subject='+encodeURIComponent('[영남컴퓨터] '+pick.value+' 문의')+'&body='+encodeURIComponent(msg())}
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(msg());$('#copy').textContent='복사했습니다'}catch{prompt('내용을 복사해 주세요.',msg())}}
