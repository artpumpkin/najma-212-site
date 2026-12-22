(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const conserve = navigator.connection?.saveData;
  const mast = $('.mast');
  const menu = $('.menu');
  function setMenu(on) {
    mast.classList.toggle('open', on);
    menu.setAttribute('aria-expanded', String(on));
  }
  menu.onclick = () => {
    const open = !mast.classList.contains('open');
    setMenu(open);
    if (open) $('#nav a').focus({preventScroll:true});
  };
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mast.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) setMenu(false);
  });
  mast.addEventListener('focusout', e => {
    if (e.relatedTarget && !mast.contains(e.relatedTarget)) setMenu(false);
  });

  // A studio turntable rendered from the film’s Cycles scenes.
  const catalogue = [
    {key:'ball', label:'Match ball', description:'Red, green and ivory match ball with Moroccan stars and Najma lettering'},
    {key:'shirt', label:'Home jersey', description:'Morocco’s red number 30 shirt with Latin and Tifinagh lettering'},
    {key:'ticket', label:'Match tickets', description:'A fan of three match tickets for Casablanca, Rabat and Tangier'}
  ];
  const products = $('.products'), turn = $('#turn'), model = $('#model');
  const reset = $('#reset-view'), tip = $('.rotate-tip');
  let initialBall = model.currentSrc || model.src;
  model.addEventListener('load',()=>{if(model.hasAttribute('srcset')) initialBall=model.currentSrc;},{once:true});
  let index = 0, view = 0, drag = null, pending = 0, motion, ordinal = 0;
  const wrap = (n, size) => (n % size + size) % size;
  const normalized = n => index ? Math.max(-14, Math.min(14, n)) : wrap(n+36, 72)-36;
  const frames = new Map();
  // Keep cached previews and full-size ticket renders on the same revision.
  const asset = (key,path) => key==='ticket' ? path+'?fan=2' : path;
  function frameUrl(n, product=index) {
    const item = catalogue[product].key;
    if (!n) return product ? asset(item,'media/'+item+'.webp') : initialBall;
    const i = index ? n : wrap(n,72);
    return asset(item,'media/turn/'+item+'_'+(i<0?'-'+String(-i).padStart(2,'0'):String(i).padStart(3,'0'))+'.webp');
  }
  function frame(n, product=index) {
    const path = frameUrl(n,product);
    if (!frames.has(path)) {
      const img = new Image();
      img.src = path;
      frames.set(path,img);
      // Keep a short working set on mobile. Earlier frames remain in the HTTP cache.
      if (frames.size > 13) frames.delete(frames.keys().next().value);
    }
    return frames.get(path);
  }
  // A small contact sheet follows a finger without waiting for the network.
  // Fetch one detailed render at rest. Never queue an entire drag as separate downloads.
  const preview = document.createElement('canvas');
  preview.hidden = true;
  preview.setAttribute('aria-hidden','true');
  turn.appendChild(preview);
  const surface = preview.getContext('2d');
  const sheets = new Map();
  let settling, busy = false;
  function sheet() {
    const key = catalogue[index].key;
    if (sheets.has(key)) return;
    const image = new Image();
    sheets.set(key,image);
    image.onload = () => {
      if (catalogue[index].key===key && view && drag?.moved) showPreview();
    };
    image.onerror=()=>sheets.delete(key);
    image.fetchPriority='low';
    image.src=asset(key,'media/turn/'+key+(innerWidth<=540?'-mini':'-sheet')+'.webp');
  }
  function prime() {
    if (conserve || document.hidden || scrollY>innerHeight || location.hash && location.hash!=='#collection') return;
    sheet();
    for (const i of [1,2]) frame(0,i).decode().catch(()=>{});
  }
  if (innerWidth<=540) prime();
  else window.addEventListener('load',prime,{once:true});
  function showPreview() {
    const image=sheets.get(catalogue[index].key);
    if (!image?.naturalWidth || !image.complete) return false;
    motion?.cancel();
    const side=image.naturalWidth/6;
    const n=index ? view+14 : wrap(Math.round(view/2),36);
    if (preview.width!==side) preview.width=preview.height=side;
    surface.clearRect(0,0,side,side);
    surface.drawImage(image,n%6*side,Math.floor(n/6)*side,side,side,0,0,side,side);
    preview.dataset.frame=n;
    preview.hidden=false;
    model.style.opacity=0;
    return true;
  }
  function detailed() {
    if (busy) return;
    const request=ordinal;
    const url=frameUrl(view);
    const img=frame(view);
    function ready() {
      busy=false;
      if (request!==ordinal) {
        if (!drag?.moved) detailed();
        return;
      }
      model.removeAttribute('srcset');
      model.src=img.src;
      model.alt=catalogue[index].description;
      model.style.opacity='';
      preview.hidden=true;
    }
    if (img.complete && img.naturalWidth) ready();
    else {
      busy=true;
      img.onload=ready;
      img.onerror=()=>{
        busy=false;
        frames.delete(url);
        if (request!==ordinal) { detailed();return; }
        if (view) rotateTo(0);
        else {
          model.removeAttribute('srcset');
          model.style.opacity='';
          preview.hidden=true;
          model.alt=catalogue[index].description;
          model.src=asset(catalogue[index].key,'media/'+catalogue[index].key+'.webp');
        }
      };
    }
  }
  function paint() {
    pending=0;
    clearTimeout(settling);
    tip.hidden=!!view;
    reset.hidden=!view;
    const coarse = view && showPreview();
    if (drag?.moved && coarse) settling=setTimeout(detailed,130);
    else detailed();
  }
  function rotateTo(n) {
    ordinal++;
    view = normalized(n);
    turn.setAttribute('aria-valuenow',view);
    turn.setAttribute('aria-valuetext',view ? Math.abs(Math.round(view*(index===2 ? .038*180/Math.PI : index ? 2.64 : 5)))+' degrees '+(view>0?'right':'left') : 'Starting view');
    if (!pending) pending = requestAnimationFrame(paint);
  }
  // Keep the displayed product and its rotation controls together until the next is ready.
  let target=0, selection=0;
  async function select(next) {
    const request=++selection;
    target=wrap(next,catalogue.length);
    const img=frame(0,target);
    try { await img.decode(); }
    catch {
      if (request===selection) { frames.delete(frameUrl(0,target)); target=index; }
      return;
    }
    if (request!==selection) return;
    drag = null;
    preview.hidden = true;
    index = target;
    model.removeAttribute('srcset');
    model.src=img.src;
    model.style.opacity='';
    model.alt=catalogue[index].description;
    const item = catalogue[index];
    $('#idx').textContent = '0'+(index+1);
    $('#thing').textContent = item.label;
    turn.setAttribute('aria-label','Rotate '+item.label.toLowerCase());
    turn.setAttribute('aria-valuemin',index ? -14 : -36);
    turn.setAttribute('aria-valuemax',index ? 14 : 35);
    tip.hidden = true;
    reset.hidden = true;
    products.dataset.kind = item.key;
    if (!conserve) sheet();
    rotateTo(0);
    motion?.cancel();
    if (!reduced.matches) {
      motion = model.animate([{opacity:0,transform:'scale(.92) translateY(-2%)'},{opacity:1,transform:'none'}],
        {duration:360,easing:'cubic-bezier(.22,.78,.26,1)'});
    }
  }
  $('.back').onclick = () => select(target-1);
  $('.next').onclick = () => select(target+1);
  $('.pager').addEventListener('keydown',e=>{
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      select(target + (e.key==='ArrowLeft' ? -1 : 1));
    }
  });
  reset.onclick = () => {
    rotateTo(0);
    turn.focus({preventScroll:true});
  };
  turn.addEventListener('keydown',e => {
    const step = e.shiftKey ? 5 : 1;
    const keys = {ArrowLeft:view-step,ArrowDown:view-step,ArrowRight:view+step,ArrowUp:view+step,PageUp:view+6,PageDown:view-6,Home:0,End:index?14:-36,Escape:0};
    if (Object.hasOwn(keys,e.key)) {
      e.preventDefault();
      rotateTo(keys[e.key]);
    }
  });
  turn.addEventListener('pointerdown',e => {
    if (!e.isPrimary || e.button!==0) return;
    turn.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY,view,moved:false};
    sheet();
  });
  turn.addEventListener('pointermove',e => {
    if (drag?.id!==e.pointerId) return;
    const delta = e.clientX - drag.x;
    if (!drag.moved && Math.abs(delta)<4) return;
    drag.moved = true;
    const n = normalized(drag.view+Math.round(delta/turn.clientWidth*(index ? 34 : 55)));
    if (n!==view) rotateTo(n);
  });
  turn.addEventListener('pointerup',e => {
    if (drag?.id!==e.pointerId) return;
    if (!drag.moved && Math.abs(e.clientY-drag.y)<7) {
      const rect = turn.getBoundingClientRect();
      const step = e.clientX<rect.left+rect.width/2?-4:4;
      rotateTo(view+step);
    }
    drag=null;
    rotateTo(view);
  });
  turn.addEventListener('lostpointercapture',() => {if (drag) {drag=null;rotateTo(view);}});
  turn.addEventListener('dblclick',() => rotateTo(0));

  // A muted inline screening and an explicit opt-in to the full film with sound.
  const reel = $('.strip video'), dialog = $('#cinema'), film = $('#cinema video');
  let inlineVisible = false, pausedByVisitor = false, activePause = false;
  let userPlayed = false;
  function screenFilm() {
    if (!inlineVisible || document.hidden || dialog.open) {
      if (!reel.paused) {
        activePause = true;
        reel.pause();
      }
    } else if (!pausedByVisitor && (userPlayed || (!reduced.matches && !conserve))) {
      reel.play().catch(()=>{});
    }
  }
  reel.addEventListener('pause',()=>{
    if (!activePause) pausedByVisitor = true;
    activePause = false;
  });
  reel.addEventListener('play',()=>{
    pausedByVisitor = false;
    if (!reel.muted) userPlayed = true;
  });
  new IntersectionObserver(([entry])=>{
    inlineVisible = entry.intersectionRatio >= .38;
    screenFilm();
  },{threshold:[0,.38]}).observe(reel);
  const fallback=$('#film-failure'), again=$('#retry-film');
  const inlineError=$('#reel-failure');
  let opener;
  // A browser may fire an error on a skipped mobile source on desktop.
  // Only report a failure on the video itself or its final fallback source.
  const unavailable=()=>{inlineError.hidden=false;};
  reel.addEventListener('error',unavailable);
  reel.querySelector('source:last-of-type').addEventListener('error',unavailable);
  reel.onloadeddata=reel.onplaying=()=>{inlineError.hidden=true;};
  film.addEventListener('error',()=>{fallback.hidden=false;});
  function loadFilm() {
    fallback.hidden=true;
    const src = reel.currentSrc || new URL(innerWidth<=820?'media/matchday-mobile.mp4':'media/matchday.mp4',location.href).href;
    if (film.src!==src) film.src=src;
    else if (film.error || film.networkState===3) film.load();
    film.currentTime=0;
    film.play().catch(e=>{if(e.name==='NotSupportedError') fallback.hidden=false;});
  }
  function openFilm(e) {
    opener=e.currentTarget;
    dialog.showModal();
    screenFilm();
    loadFilm();
  }
  again.onclick=()=>{loadFilm();$('.close').focus();};
  document.querySelectorAll('[data-play]').forEach(button=>{
    button.onclick=openFilm;
    button.disabled=false;
  });
  $('.close').onclick = () => dialog.close();
  dialog.addEventListener('click',e=>{ if (e.target===dialog) dialog.close(); });
  dialog.addEventListener('close',()=>{
    film.pause();
    if (!film.error && film.readyState>=2 && !inlineError.hidden) {
      inlineError.hidden=true;
      reel.src=film.src;
      reel.load();
    }
    opener?.focus({preventScroll:true});
    screenFilm();
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) film.pause();
    screenFilm();
  });

  // The same five corners define both the font outline and the stadium roof.
  const trace = $('#trace'), night = $('#night'), outline = $('#letter');
  let traced = false, tween = 0;
  function reveal(pct) {
    const v = Math.max(0,Math.min(1,pct/100));
    trace.value = Math.round(v*100);
    trace.setAttribute('aria-valuetext',v===0?'Letter O':v===1?'Stadium':trace.value+'% stadium');
    trace.style.setProperty('--v',trace.value+'%');
    outline.style.opacity = 1-v;
    night.style.opacity = v;
  }
  function moveTo(to,ms) {
    cancelAnimationFrame(tween);
    if (reduced.matches) {reveal(to);return;}
    const start = performance.now(), from = Number(trace.value);
    function draw(now) {
      const v = Math.min(1,(now-start)/ms);
      reveal(from+(to-from)*v*v*(3-2*v));
      if (v<1) tween = requestAnimationFrame(draw);
    }
    tween=requestAnimationFrame(draw);
  }
  function stop() {
    traced=true;
    cancelAnimationFrame(tween);
  }
  const retryRoof = $('#retry-roof');
  const roofMessage = $('#roof-failure');
  function roofMissing() {
    stop();
    reveal(0);
    roofMessage.hidden=false;
    trace.disabled=true;
  }
  function retryImage() {
    if (night.complete && !night.naturalWidth) {
      night.src='media/arena.webp';
      retryRoof.textContent='Loading…';
    }
  }
  night.addEventListener('load',()=>{
    if (!trace.disabled) return;
    const focused = document.activeElement===retryRoof;
    trace.disabled=false;
    roofMessage.hidden=true;
    if (focused) trace.focus({preventScroll:true});
    moveTo(100,650);
  });
  night.addEventListener('error',()=>{
    retryRoof.textContent='Retry';
    roofMissing();
  });
  if (night.complete && !night.naturalWidth) roofMissing();
  retryRoof.onclick=retryImage;
  trace.addEventListener('input',()=>{stop();reveal(Number(trace.value));});
  trace.addEventListener('pointerdown',stop);
  document.querySelectorAll('[data-position]').forEach(el=>el.onclick=()=>{
    stop();
    if (trace.disabled) {if (el.dataset.position==='100') retryImage();return;}
    moveTo(Number(el.dataset.position),680);
  });
  if (!reduced.matches && !trace.disabled) reveal(0);
  new IntersectionObserver(([entry],observer)=>{
    if (!entry.isIntersecting || traced || reduced.matches) return;
    observer.disconnect();
    night.decode().then(()=>{
      if (traced || reduced.matches) return;
      traced=true;
      reveal(0);
      moveTo(100,2700);
    }).catch(()=>{});
  },{threshold:.34}).observe($('#stadium'));
  reduced.addEventListener('change',()=>{
    if (reduced.matches) {
      stop();
      if (!userPlayed) reel.pause();
    }
  });
})();
