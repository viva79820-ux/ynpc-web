
const $=s=>document.querySelector(s),dlg=$('dialog'),menu=$('.menu')
function closeSubs(except){document.querySelectorAll('.has-sub').forEach(g=>{if(g===except)return;g.classList.remove('open');g.querySelector('.sub-toggle')?.setAttribute('aria-expanded','false')})}
function toggle(on){const nav=$('nav');if(!nav||!menu)return;nav.classList.toggle('open',on);menu.setAttribute('aria-expanded',on);menu.setAttribute('aria-label',on?'메뉴 닫기':'메뉴 열기');if(!on)closeSubs()}
function setSub(group,on){group.classList.toggle('open',on);group.querySelector('.sub-toggle').setAttribute('aria-expanded',String(on))}
if(menu&&$('nav')){
const nav=$('nav');let hideTimer
menu.onclick=()=>toggle(!nav.classList.contains('open'))
nav.onclick=e=>{
const btn=e.target.closest('.sub-toggle')
if(btn){const group=btn.closest('.has-sub'),open=!group.classList.contains('open');closeSubs(group);setSub(group,open);return}
if(e.target.closest('a'))toggle(false)
}
nav.querySelectorAll('.has-sub').forEach(group=>{
group.addEventListener('pointerenter',()=>{
if(!matchMedia('(min-width:851px) and (hover: hover) and (pointer: fine)').matches)return
clearTimeout(hideTimer);closeSubs(group);setSub(group,true)
})
group.addEventListener('pointerleave',()=>{
if(!matchMedia('(min-width:851px) and (hover: hover) and (pointer: fine)').matches)return
clearTimeout(hideTimer);hideTimer=setTimeout(()=>setSub(group,false),180)
})
})
nav.addEventListener('keydown',e=>{
if(e.key!=='Escape')return
const group=e.target.closest('.has-sub')
if(group?.classList.contains('open')){setSub(group,false);group.querySelector('.sub-toggle').focus();e.preventDefault();return}
if(nav.classList.contains('open')){toggle(false);menu.focus()}
})
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.has-sub'))closeSubs()})
}
const names=['컴퓨터·노트북','프린터·복합기','조립·중고 PC','CCTV·네트워크','디지털 사이니지','기업 전산 유지보수','방송·영상·음향','기타 문의']
const desc=['전원이 들어오지 않거나 부팅이 멈추는 증상을 점검합니다. 윈도우 설치, SSD·메모리 교체와 자료 복구 가능 여부도 상담합니다.','잉크젯·레이저 프린터와 복합기의 용지 걸림, 인쇄 품질, 연결 문제를 점검합니다. 모델명과 오류 코드를 알려주시면 상담에 도움이 됩니다.','사용 목적과 예산에 맞춰 조립 PC를 제안합니다. 중고 매입과 수거는 사양, 수량, 작동 상태를 확인한 뒤 안내합니다.']
if($('#cards'))$('#cards').innerHTML=['부팅 불량·윈도우 설치<br>부품 교체·업그레이드','인쇄 불량·용지 걸림<br>잉크·토너 교체','맞춤 조립·중고 매입<br>컴퓨터 판매·수거'].map((t,i)=>'<button class="card" onclick="detail('+i+')"><strong>'+names[i]+'</strong><small>'+t+'</small><b>자세히 보기 <svg><use href="#arrow"/></svg></b></button>').join('')
function detail(i){$('#title').textContent=names[i];$('#info').innerHTML='<p>'+desc[i]+'</p><a class="btn" href="tel:01047882336">전화 상담</a>';dlg.showModal()}
const phone=$('#consult'),copy=$('#phone-copy'),num=$('#phone-num')
let opener
if(phone&&copy&&num){
document.addEventListener('click',e=>{
const a=e.target.closest('a[href^="tel:"]')
if(!a||!matchMedia('(hover: hover) and (pointer: fine)').matches)return
e.preventDefault();opener=a;copy.textContent='번호 복사';phone.showModal()
})
phone.querySelector('[aria-label="닫기"]').onclick=()=>phone.close()
phone.addEventListener('click',e=>{if(e.target===phone)phone.close()})
phone.addEventListener('close',()=>{copy.textContent='번호 복사';opener&&opener.focus()})
copy.onclick=async()=>{
try{await navigator.clipboard.writeText(num.textContent);copy.textContent='복사됨'}
catch{const r=document.createRange();r.selectNodeContents(num);const s=getSelection();s.removeAllRanges();s.addRange(r)}
}
}
