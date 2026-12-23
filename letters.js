// Each letter starts as it was traced in the star, then settles into its version 1.1 shape.
// Hover, tap or press one to see where it started.
(()=>{
 const still=matchMedia('(prefers-reduced-motion:reduce)');
 const letters=[...document.querySelectorAll('.star-letter[aria-pressed]')].map(el=>{
  const ink=el.querySelector('.ink'),from=ink.getAttribute('d').match(/-?[\d.]+/g).map(Number),to=ink.dataset.new.split(' ').map(Number);
  let at=0,frame,pointer='';
  const draw=()=>{
   const t=at*at*(3-2*at);
   ink.setAttribute('d','M'+from.map((n,i)=>(n+(to[i]-n)*t).toFixed(2)+(i%2?'L':' ')).join('').slice(0,-1)+'Z');
  };
  const set=on=>{
   el.setAttribute('aria-pressed',on);
   cancelAnimationFrame(frame);
   if(still.matches){at=+on;draw();return}
   let last=performance.now();
   frame=requestAnimationFrame(function step(now){
    const move=Math.max(0,now-last)/650;
    last=now;
    at=on?Math.min(1,at+move):Math.max(0,at-move);
    draw();
    if(at!==+on) frame=requestAnimationFrame(step);
   });
  };
  const letter={set,used:false};
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){letter.used=true;set(false)}});
  el.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')set(true)});
  el.addEventListener('pointerdown',e=>{pointer=e.pointerType});
  el.addEventListener('click',e=>{
   // A mouse already shows the origin on hover; taps and keys switch it.
   if(e.detail&&pointer==='mouse') return;
   letter.used=true;
   set(el.getAttribute('aria-pressed')!=='true');
  });
  return letter;
 });
 if(!letters.length) return;
 const row=document.querySelector('.star-letter').parentElement;
 new IntersectionObserver(([entry],observer)=>{
  if(!entry.isIntersecting) return;
  observer.disconnect();
  setTimeout(()=>row.classList.add('settled'),still.matches?0:1300);
  letters.forEach((letter,i)=>setTimeout(()=>{if(!letter.used)letter.set(true)},still.matches?0:1100+i*200));
 },{threshold:.6}).observe(row);
})();
