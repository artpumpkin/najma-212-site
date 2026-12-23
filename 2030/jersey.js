(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const form = $('#custom'), player = $('#player'), number = $('#number');
  const download = $('#download'), share = $('#share'), status = $('#result'), error = $('#form-error');
  const keys = $('#keys'), keyboard = $('#keys-open');
  const shirt = $('#shirt');
  const size = shirt.width;
  const display = shirt.getContext('2d');
  const surface = (w,h) => Object.assign(document.createElement('canvas'),{width:w,height:h});
  const original = surface(size,size), ctx = original.getContext('2d');
  const print = surface(size,size), ink = print.getContext('2d');
  const poster = surface(1080,1920), art = poster.getContext('2d');
  const sources = {
    home:'shirt-print.webp',away:'shirt-print-away.webp',keeper:'shirt-print-keeper.webp',
    light:'shirt-print-white.webp', stadium:'pitch.webp', morocco:'morocco.svg?v=111', year:'year.svg?v=111', star:'star.svg'
  };
  const images = {};
  let ready = false, loading = false, requested = false;
  let choice, sequence = 0, timer, png, lastURL, valid = false;
  const cream = '#fff5df';
  const nativeShare = (() => {
    try {return navigator.canShare?.({files:[new File([''],'najma.png',{type:'image/png'})]});}
    catch {return false;}
  })();
  share.hidden = !nativeShare;
  function getImage(file) {
    return new Promise((resolve,reject)=>{
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(file));
      image.src = 'media/'+file;
    });
  }
  let font;
  async function typography() {
    // A fresh face is necessary after a failed FontFace load, even if connectivity returns.
    if (!font || font.status==='error') {
      font = new FontFace('Najma','url(../assets/najma.woff2?v=111)',{weight:'300 700'});
    }
    document.fonts.add(await font.load());
    if (typeof coverage==='undefined') {
      await new Promise((resolve,reject)=>{
        const resource=document.createElement('script');
        resource.src='../chars.js?v=111';
        resource.onload=resolve;
        resource.onerror=reject;
        document.head.appendChild(resource);
      });
    }
    if (typeof coverage==='undefined') throw new Error('Could not check letter coverage.');
  }
  async function prepare() {
    if (ready || loading) return;
    loading = true;
    share.disabled = true;
    try {
      await Promise.all([typography(),...Object.entries(sources).map(async ([k,file])=>{
        if (!images[k]) images[k]=await getImage(file);
      })]);
      if (!keys.childElementCount) buildKeys();
      keyboard.disabled=false;
      ready = true;
      refresh();
      shirt.hidden = false;
      $('.placeholder').hidden = true;
    } catch {
      ready=false;
      error.textContent='The jersey artwork could not load. ';
      const retry = document.createElement('button');
      retry.className = 'link';
      retry.type='button';
      retry.textContent='Retry';
      retry.onclick=()=>{ error.textContent='Loading…'; prepare(); };
      error.appendChild(retry);
    } finally { loading = false; }
  }
  const lazy = new IntersectionObserver(([entry])=>{
    if (entry.isIntersecting) {
      lazy.disconnect();
      prepare();
    }
  },{rootMargin:'600px'});
  lazy.observe(form);
  form.addEventListener('focusin',e=>{ if(!error.contains(e.target)) prepare(); });
  // Use the typeface's measured ink bounds. A compact name and a tall numeral get
  // independent print envelopes, regardless of the side bearings or descenders.
  function letters(text, digits, away) {
    const em = 320;
    ink.save();
    ink.font = (digits?'510':'430')+' '+em+'px Najma';
    ink.textAlign = 'left';
    ink.textBaseline='alphabetic';
    const box = ink.measureText(text);
    const w = box.actualBoundingBoxRight+box.actualBoundingBoxLeft;
    const h = box.actualBoundingBoxAscent+box.actualBoundingBoxDescent;
    const cap = ink.measureText('H').actualBoundingBoxAscent;
    if (!h || !w) { ink.restore();return; }
    const scaleY = digits ? 522/h : Math.min(111/cap,158/h,1.9*715/w);
    const scaleX = digits ? Math.min(620/w,320/cap) : Math.min(715/w,scaleY*1.08);
    ink.translate(750,digits?755:372);
    ink.scale(scaleX,scaleY);
    const tx = box.actualBoundingBoxLeft-w/2, ty = box.actualBoundingBoxAscent-h/2;
    ink.lineJoin='round';
    ink.miterLimit=2.5;
    function stroke(color,px) {
      ink.strokeStyle=color;
      ink.lineWidth=px/scaleX;
      ink.strokeText(text,tx,ty);
    }
    if (digits) {
      stroke(away?'#fff3c6':'#5d0a16',21);
      stroke('#f4c364',16);
      stroke(away?'#fff8e3':'#00452d',11);
      stroke(away?'#8b0c20':'#fff6dc',5);
    } else {
      stroke(away?'#f8efda':'#530013',4);
    }
    ink.fillStyle = away ? (digits?'#bb0a1e':'#004c39') : (digits?'#ffdfa7':cream);
    ink.fillText(text,tx,ty);
    ink.restore();
  }

  function paint({name,num,kit}) {
    ctx.clearRect(0,0,size,size);
    ink.clearRect(0,0,size,size);
    if (name==='MOROCCO' && kit!=='away') ink.drawImage(images.morocco,390,321,720,102);
    else if (name) letters(name,false,kit==='away');
    if (num) letters(num,true,kit==='away');
    // The second Cycles pass is white flock under the same folds and lights.
    // Multiply the transfer by that pass only inside its printed silhouette.
    ctx.save();
    ctx.drawImage(print,0,0);
    ctx.globalCompositeOperation='multiply';
    ctx.drawImage(images.light,0,0,size,size);
    ctx.globalCompositeOperation='destination-in';
    ctx.drawImage(print,0,0);
    ctx.globalCompositeOperation='destination-over';
    ctx.drawImage(images[kit],0,0,size,size);
    ctx.restore();
    showPreview();
    shirt.setAttribute('aria-label',kit+' jersey, '+(name||'blank name')+', '+(num?'number '+num:'blank number'));
  }

  function showPreview() {
    const width=Math.min(size,Math.round(shirt.clientWidth*(window.devicePixelRatio||1)));
    if (!width) return;
    if (shirt.width!==width) shirt.width=shirt.height=width;
    display.clearRect(0,0,width,width);
    display.imageSmoothingQuality='high';
    display.drawImage(original,0,0,width,width);
  }
  new ResizeObserver(showPreview).observe(shirt);

  function drawStory() {
    art.save();
    art.fillStyle='#290709';
    art.fillRect(0,0,1080,1920);
    const st=images.stadium;
    const width=st.naturalWidth*1920/st.naturalHeight;
    art.drawImage(st,(1080-width)*.77,0,width,1920);
    const wash=art.createLinearGradient(0,0,0,1920);
    wash.addColorStop(0,'#280003');
    wash.addColorStop(.25,'#510004b3');
    wash.addColorStop(.54,'#25000020');
    wash.addColorStop(.85,'#1d000099');
    wash.addColorStop(1,'#180003');
    art.fillStyle=wash;
    art.fillRect(0,0,1080,1920);
    art.fillStyle=cream;
    art.textAlign='center';
    art.textBaseline='middle';
    art.drawImage(images.morocco,94,246,892,126.5);
    art.drawImage(images.year,94,416,892,254);
    art.save();
    art.shadowColor='#210000be';
    art.shadowOffsetY=42;
    art.shadowBlur=48;
    art.drawImage(original,6,555,1068,1068);
    art.restore();
    art.drawImage(images.star,214,1642,45,45);
    art.font='700 36px Instrument, sans-serif';
    art.textAlign='left';
    art.fillText('Najma 212',276,1667);
    art.font='29px DM, monospace';
    art.textAlign='right';
    art.fillText('najma.lachkar.me/2030',863,1667);
    art.restore();
  }
  function saveState() {
    const version=sequence;
    function complete(blob) {
      if (version!==sequence || !valid) return;
      download.removeAttribute('aria-busy');
      if (!blob) {
        requested=false;
        status.textContent='Could not create the PNG. Press Download jersey to retry.';
        return;
      }
      png = new File([blob],'Najma-212-'+choice.kit+'-'+choice.num+'.png',{type:'image/png'});
      share.disabled=false;
      if (requested) savePng();
    }
    try {
      drawStory();
      poster.toBlob(complete,'image/png');
    } catch { complete(null); }
  }
  function read() {
    const name=player.value.normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
    const num=number.value.trim();
    const kit=form.elements.kit.value;
    const allowed=[...name].every(c=>coverage.has(c) && !/\p{Script=Arabic}/u.test(c) && /[\p{L} .’'’-]/u.test(c));
    const nameError= !name ? 'Enter a name.' : !allowed || !/\p{L}/u.test(name) ? 'Use Latin or Tifinagh letters supported by Najma 212.' :
      [...name].length>14 ? 'Please use at most 14 letters.' : '';
    const numError=/^[0-9]{1,2}$/.test(num) ? '' : 'Choose a one or two digit number, from 0 to 99.';
    player.setAttribute('aria-invalid',Boolean(nameError));
    number.setAttribute('aria-invalid',Boolean(numError));
    error.textContent=nameError || numError;
    valid=!nameError && !numError;
    return {name:nameError?'':name,num:numError?'':num,kit};
  }
  function refresh() {
    if (!ready) return;
    status.replaceChildren();
    const next=read();
    choice=next;
    sequence++;
    clearTimeout(timer);
    png=null;
    requested=false;
    // Keep the button in the tab order while preparing the current artwork.
    download.disabled=!valid;
    if (valid) download.setAttribute('aria-busy','true');
    else download.removeAttribute('aria-busy');
    share.disabled=true;
    paint(next);
    if (valid) timer=setTimeout(saveState,130);
  }
  form.addEventListener('input',e=>{
    if (e.target===number) {
      number.value=number.value.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)&15));
    }
    refresh();
  });
  for (const input of [number,player]) {
    input.addEventListener('focus',()=>{if(input.value===input.defaultValue) input.select();});
  }
  form.addEventListener('reset',()=>{
    keys.hidden=true;
    keyboard.setAttribute('aria-expanded','false');
    requestAnimationFrame(refresh);
  });
  function link() {
    if (lastURL) URL.revokeObjectURL(lastURL);
    lastURL=URL.createObjectURL(png);
    const a=document.createElement('a');
    a.href=lastURL;
    a.download=png.name;
    return a;
  }
  function savePng() {
    requested=false;
    const anchor=link();
    anchor.textContent='Open your story PNG';
    status.replaceChildren(anchor);
    anchor.click();
    anchor.removeAttribute('download');
    anchor.target='_blank';
    anchor.rel='noopener';
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if (!valid) return;
    if (png) { savePng(); return; }
    requested=true;
    status.textContent='Preparing PNG…';
    if (!download.hasAttribute('aria-busy')) {
      download.setAttribute('aria-busy','true');
      saveState();
    }
  });
  share.onclick=async()=>{
    if (!valid || !png) return;
    try {
      await navigator.share({files:[png],title:'My Morocco 2030 jersey'});
    } catch(e) {
      if (e.name!=='AbortError') status.textContent='Sharing is unavailable. Download the PNG instead.';
    }
  };
  // Source the Amazigh keys from actual coverage, avoiding unavailable code points.
  function addKey(label,insert,wide=false) {
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    if (wide) b.className='wide';
    b.onclick=()=>{
      const a=player.selectionStart, z=player.selectionEnd;
      if (insert===null) player.setRangeText('',a===z?Math.max(0,a-1):a,z,'end');
      else if (player.value.length-(z-a)<14) player.setRangeText(insert,a,z,'end');
      refresh();
    };
    keys.appendChild(b);
  }
  keyboard.disabled=true;
  function buildKeys() {
    [...coverage].filter(c=>/^[\u2D30-\u2D67]$/u.test(c)).forEach(c=>addKey(c,c));
    addKey('Space',' ',true);
    addKey('Delete',null,true);
  }
  keyboard.onclick=()=>{
    keys.hidden=!keys.hidden;
    keyboard.setAttribute('aria-expanded',!keys.hidden);
    if (!keys.hidden && player.value===player.defaultValue) player.setSelectionRange(0,player.value.length);
  };
})();
