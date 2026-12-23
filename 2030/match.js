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
  let index = 0, view = 0, drag = null, pending = 0, motion, displayed = 0, direction = 1;
  const wrap = (n, size) => (n % size + size) % size;
  const normalized = n => index ? Math.max(-14, Math.min(14, n)) : wrap(n+36, 72)-36;
  const frames = new Map();
  // Keep enough pixels for the CSS scale on the jersey and ticket fan.
  const turnDirectory = () => turn.clientWidth * 1.1 * devicePixelRatio <= 840
    ? 'media/turn/840/' : 'media/turn/';
  let directory; // measured on first use, so start-up does not wait for layout
  window.addEventListener('resize',()=>{
    const next=turnDirectory();
    if (!directory || next===directory) return;
    directory=next;
    if (view) rotateTo(view);
  });
  function frameUrl(n, product=index) {
    const item = catalogue[product].key;
    if (!n) return product ? 'media/'+item+'.webp?v=111' : initialBall;
    const i = product ? n : wrap(n,72);
    directory ??= turnDirectory();
    return directory+item+'_'+(i<0?'-'+String(-i).padStart(2,'0'):String(i).padStart(3,'0'))+'.webp?v=111';
  }
  // Bound decoded memory independently of the length of a drag.
  function frame(n, product=index, priority='high') {
    const path = frameUrl(n,product);
    let entry = frames.get(path);
    if (entry) {
      frames.delete(path);
      if (priority==='high') entry.img.fetchPriority=priority;
    } else {
      const img = new Image();
      img.fetchPriority=priority;
      img.src=path;
      entry={img,ready:false};
      entry.loaded=img.decode().then(()=>{ entry.ready=true; },error=>{
        if (frames.get(path)===entry) frames.delete(path);
        throw error;
      });
    }
    frames.set(path,entry);
    if (frames.size > (innerWidth<=540 ? 7 : 12)) frames.delete(frames.keys().next().value);
    return entry;
  }
  // Rebuild the short lookahead on each move. Leave a slot for a new target.
  const inflight = new Map();
  let wanted=[], slow=false;
  // Drop angles the drag has already passed, so the one it stopped on gets the connection.
  function settle() {
    for (const [path,entry] of inflight) {
      if (path===frameUrl(view) || entry.ready) continue;
      if (frames.get(path)===entry) frames.delete(path);
      inflight.delete(path);
      entry.dropped=true;
      entry.img.src='';
    }
  }
  function pump() {
    while (wanted.length && inflight.size < (slow ? 1 : wanted[0].path===frameUrl(view) ? 4 : 3)) {
      const {n,path,product}=wanted.shift();
      if (inflight.has(path)) continue;
      const entry=frame(n,product,path===frameUrl(view)?'high':'low');
      if (entry.ready) continue;
      inflight.set(path,entry);
      const started=performance.now();
      entry.loaded.then(()=>{
        slow=performance.now()-started>700;
        if (product!==index || path!==frameUrl(n)) return;
        // While dragging, allow an intermediate angle only if it advances toward the finger.
        const delta=a=>index ? a-displayed : normalized(a-displayed);
        const progress=delta(n)/delta(view);
        if (n===view || (drag?.moved && progress>0 && progress<1)) show(n,entry);
      },()=>{
        // If an angle cannot load, stay on the one already shown.
        if (!entry.dropped && product===index && path===frameUrl(view) && n===view && n!==displayed) rotateTo(displayed);
      }).finally(()=>{
        if (inflight.get(path)===entry) inflight.delete(path);
        if (!drag && !wanted.length && product===index && path===frameUrl(view) && entry.ready) prepare(1);
        pump();
      });
    }
  }
  function show(n,entry) {
    if (displayed===n && model.src===entry.img.src) return;
    motion?.cancel();
    model.removeAttribute('srcset');
    model.removeAttribute('sizes');
    model.src=entry.img.src;
    displayed=n;
  }
  function prepare(depth) {
    wanted=[];
    const offsets=[0];
    // Once released, the chosen angle loads alone and its neighbours follow.
    const alone=!drag && view!==displayed && !frames.get(frameUrl(view))?.ready;
    if (!conserve && !slow && !alone) {
      for (let i=1;i<=depth;i++) offsets.push(i*direction,-i*direction);
    }
    for (const offset of offsets) {
      const n=normalized(view+offset);
      if (offset && (n===view || n===displayed)) continue;
      if (n===displayed && (!n || model.src===new URL(frameUrl(n),document.baseURI).href)) continue;
      const path=frameUrl(n);
      const entry=frames.get(path);
      if (entry?.ready) {
        if (!offset) show(n,entry);
      } else if (inflight.has(path)) {
        if (!offset && entry) entry.img.fetchPriority='high';
      } else wanted.push({n,path,product:index});
    }
    pump();
  }
  function prime() {
    if (conserve || document.hidden || scrollY>innerHeight || location.hash && location.hash!=='#collection') return;
    for (const i of [1,2]) frame(0,i,'low').loaded.catch(()=>{});
  }
  window.addEventListener('load',prime,{once:true});
  turn.addEventListener('pointerenter',()=>prepare(1));
  function paint() {
    pending=0;
    tip.hidden=!!view;
    reset.hidden=!view;
    if (slow) settle();
    prepare(drag ? 2 : 1);
  }
  function rotateTo(n) {
    wanted=[];
    const next=normalized(n);
    if (next!==view) direction=Math.sign(index ? next-view : normalized(next-view));
    view=next;
    turn.setAttribute('aria-valuenow',view);
    turn.setAttribute('aria-valuetext',view ? Math.abs(Math.round(view*(index===2 ? .038*180/Math.PI : index ? 2.64 : 5)))+' degrees '+(view>0?'right':'left') : 'Starting view');
    if (!pending) pending = requestAnimationFrame(paint);
  }
  // Keep the displayed product and its rotation controls together until the next is ready.
  let target=0, selection=0;
  async function select(next) {
    const request=++selection;
    target=wrap(next,catalogue.length);
    const {img,loaded}=frame(0,target);
    try { await loaded; }
    catch {
      if (request===selection) { target=index; }
      return;
    }
    if (request!==selection) return;
    drag = null;
    displayed=0;
    index = target;
    model.removeAttribute('srcset');
    model.removeAttribute('sizes');
    model.src=img.src;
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
    prepare(2);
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
    settle();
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
    const src = reel.currentSrc || new URL(innerWidth<=820?'media/matchday-mobile.mp4?v=111':'media/matchday.mp4?v=111',location.href).href;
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
      night.src='media/arena.webp?v=111';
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
