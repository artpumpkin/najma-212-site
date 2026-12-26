const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const press=(el,b)=>el.setAttribute('aria-pressed',b);
function buttons(container,list,action){
 container.replaceChildren();
 return list.map((item,i)=>{
  const b=document.createElement('button');
  b.textContent=item;b.onclick=()=>action(i);container.append(b);return b
 })
}
const nav=$('nav'),menu=$('#menu');
function toggle(open){menu.setAttribute('aria-expanded',open);nav.classList.toggle('open',open)}
menu.onclick=()=>{toggle(!nav.classList.contains('open'));if(nav.classList.contains('open'))nav.firstElementChild.focus()};
document.addEventListener('click',e=>{if(e.target!==menu)toggle(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){toggle(false);menu.focus()}});
const dialog=$('dialog'),video=$('video');
const failure=$('#film-failure');
function playFilm(){failure.hidden=true;if(video.error)video.load();video.play().catch(()=>{})}
video.addEventListener('error',()=>{failure.hidden=!dialog.open});
$('.film').onclick=()=>{dialog.showModal();playFilm()};
$('#retry-film').onclick=()=>{playFilm();$('#close').focus()};
$('.film').disabled=false;
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
dialog.onclose=()=>{video.pause();video.currentTime=0};
const letters=[...'MAROC'],tabs=buttons($('#switches'),letters,show);
let model=$('#model'),pos=0,visible=0,selection=0,x;
const sculptures=[model];
function sculpture(i){
 if(!sculptures[i]){
  const img=new Image();
  img.alt='Layered red sculpture of '+letters[i];
  const file='assets/'+letters[i];
  img.width=img.height=1440;
  img.sizes=$('#model').sizes;
  img.srcset=file+'-720.webp?v=111 720w, '+file+'.webp?v=111 1440w';
  img.src=file+'.webp?v=111';
  sculptures[i]=img;
 }
 return sculptures[i];
}
// The other letters wait until the page itself has loaded.
if(!navigator.connection?.saveData) window.addEventListener('load',()=>letters.slice(1).forEach((_,k)=>{
 sculpture(k+1).decode().catch(()=>{});
}),{once:true});
async function show(i){
 const request=++selection;
 pos=(i+letters.length)%letters.length;
 if(pos===visible) return;
 const img=sculpture(pos),c=letters[pos];
 try { await img.decode(); }
 catch {
  if(request===selection){ sculptures[pos]=null;pos=visible; }
  return;
 }
 if(request!==selection) return;
 model.getAnimations().forEach(a=>a.cancel());
 model.replaceWith(img);
 model=img;
 model.id='model';
 visible=pos;
 tabs.forEach((b,k)=>press(b,k===pos));
 $('#fig').textContent='Fig. 0'+(pos+1)+' · '+c;
 $('#fig').dataset.counter='0'+(pos+1)+' / 0'+letters.length;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
 model.animate([{opacity:.4,transform:'translateY(-1%) scale(.96)'},{opacity:1,transform:'translateY(-3%)'}],{duration:260,easing:'ease-out'})
}
$('#fig').dataset.counter='01 / 0'+letters.length;
press(tabs[0],true);tabs.slice(1).forEach(b=>press(b,false));
all('.arrows button').forEach((b,i)=>b.onclick=()=>show(pos+2*i-1));
$('figure').onkeydown=e=>{if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();show(pos+(e.key==='ArrowRight'?1:-1))}};
$('.art').onpointerdown=e=>{x=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)};
$('.art').onpointerup=e=>{if(Math.abs(e.clientX-x)>42)show(pos+Math.sign(x-e.clientX))};
const box=$('textarea'),ranges=all('input'),colors=all('#palette button'),proof=$('.proof');
function color(i){
 colors.forEach((b,k)=>press(b,k===i));
 proof.style.background=['var(--paper)','var(--red)','var(--ink)'][i];
 proof.style.color=i===0?'var(--ink)':'var(--paper)'
}
colors.forEach((b,i)=>b.onclick=()=>color(i));
function update(){
 ranges[1].max=Math.min(300,Math.floor(proof.clientWidth*.72));
 const [w,s,t]=ranges.map((r,i)=>{r.previousElementSibling.value=r.value+['',' px','%'][i];return +r.value});
 Object.assign(box.style,{fontSize:s+'px',fontWeight:w,letterSpacing:t/100+'em',height:'auto'});
 box.style.height=box.scrollHeight+2+'px';
 if(typeof coverage==='undefined'){ $('#warning').textContent='Character checking unavailable. Reload to retry.';return }
 const missing=[...new Set([...box.value.normalize()].filter(c=>!coverage.has(c)&&c.trim()))];
 $('#warning').textContent=missing.length?'Fallback font used for '+missing.join(' '):'';
}
function sample(str){
 box.value=str;box.scrollTop=0;
 ranges[1].value=Math.min(260,Math.round(proof.clientWidth/(str.replace(/[\u064B-\u065F\u0670]/g,'').length*.82+1)));
 update()
}
function reset(){ranges[0].value=400;ranges[2].value=0;color(2);sample('Atlas')}
$('#reset').onclick=reset;
ranges.forEach(r=>r.oninput=update);box.oninput=update;
box.addEventListener('focus',()=>{if(all('.samples button').some(b=>b.textContent===box.value))requestAnimationFrame(()=>box.select())});
all('.samples button').forEach(b=>b.onclick=()=>sample(b.textContent));
reset();document.fonts.ready.then(update);window.addEventListener('resize',update);
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ',groups=[[...alphabet],[...alphabet.toLowerCase()],[...'ẢẠẤẦẨẪẬẮẰẲẴẶẺẸẼẾỀỂỄỆỈỊĨỎỌỐỒỔỖỘƠỚỜỞỠỢỦỤŨƯỨỪỬỮỰỶỴỲỸĐảạấầẩẫậắằẳẵặẻẹẽếềểễệỉịĩỏọốồổỗộơớờởỡợủụũưứừửữựỷỵỳỹđ'],'Ɓ ɓ Ɗ ɗ Ƙ ƙ Ƴ ƴ Ɲ ɲ Ɔ ɔ Ɛ ɛ Ŋ ŋ Ẹ ẹ Ọ ọ Ṣ ṣ Ǹ ǹ ʼ Ẹ̀ ẹ̀ Ẹ́ ẹ́ Ọ̀ ọ̀ Ọ́ ọ́ Ɛ̀ ɛ̀ Ɔ́ ɔ́'.split(' '),[...'ابتثجحخدذرزسشصضطظعغفقكلمنهوي'],[...'ًٌٍَُِّْٰٕٖٓٔٗ'].map(m=>'◌'+m),[...'ٹڈڑںھہۂۃےۓپچژکگی۰۱۲۳۴۵۶۷۸۹۔'],[...'ڠݢڤۏڽچٴ'],'ⴰ ⴱ ⴳ ⴳⵯ ⴷ ⴹ ⴻ ⴼ ⴽ ⴽⵯ ⵀ ⵃ ⵄ ⵅ ⵇ ⵉ ⵊ ⵍ ⵎ ⵏ ⵓ ⵔ ⵕ ⵖ ⵙ ⵚ ⵛ ⵜ ⵟ ⵡ ⵢ ⵣ ⵥ'.split(' '),[...'0123456789'],[...'.,:;!?&@#%*+−×÷=√∞∑∏∫∂∆Ωπ№€$£¥₿₹₺₽₦₵₫←↑→↓↔↕★☆✦۞✓✕♥■□▲▼▶◀◊']];
const sets=all('#sets button'),big=$('#big'),copy=$('#copy');
function group(i){
 sets.forEach((b,j)=>press(b,i===j));
 const grid=buttons($('#grid'),groups[i],select);
 function select(j){
  grid.forEach((b,k)=>press(b,j===k));
  big.textContent=groups[i][j];copy.textContent='Copy glyph';
  $('#code').textContent=[...big.textContent.replace('◌','')].map(c=>'U+'+c.codePointAt(0).toString(16).padStart(4,'0').toUpperCase()).join(' ')
 }
 select(i===0?12:0)
}
sets.forEach((b,i)=>b.onclick=()=>group(i));group(0);
copy.onclick=async()=>{
 try{await navigator.clipboard.writeText(big.textContent.replace('◌',''));copy.textContent='Copied ✓'}
 catch{window.getSelection().selectAllChildren(big);copy.textContent='Selected'}
 setTimeout(()=>copy.textContent='Copy glyph',1700)
};
