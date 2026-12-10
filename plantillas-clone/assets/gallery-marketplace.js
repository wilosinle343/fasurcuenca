'use strict';
// Actual storefront only on request. The cards show complete campaign photographs,
// not fabricated screenshots. One isolated preview frame prevents 108 hidden page loads.
(()=>{
 const dialog=document.getElementById('market-preview'),frame=document.getElementById('market-live-frame'),stage=document.querySelector('.market-preview-stage'),title=document.getElementById('market-preview-title'),openLink=document.getElementById('market-preview-open'),loading=document.querySelector('.market-preview-loading');
 if(!dialog||!frame||!stage)return;
 const options=Array.from(dialog.querySelectorAll('[data-preview-device]'));
 const sizes={desktop:[1440,900],tablet:[768,1024],mobile:[390,844]};
 let device='desktop',opener=null,waitTimer=null,expected=null;
 function fit(){const [w,h]=sizes[device],scale=Math.min(stage.clientWidth/w,stage.clientHeight/h);if(!Number.isFinite(scale)||scale<=0)return;frame.style.width=w+'px';frame.style.height=h+'px';frame.style.transform='scale('+scale+')';frame.style.left=Math.max(0,(stage.clientWidth-w*scale)/2)+'px';frame.style.top=Math.max(0,(stage.clientHeight-h*scale)/2)+'px';}
 function select(value){if(!sizes[value])return;device=value;options.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.previewDevice===value)));fit();}
 function ready(){if(!dialog.open||!expected)return;stage.classList.add('ready');clearTimeout(waitTimer);fit();}
 frame.addEventListener('load',ready);
 window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='ecn-preview-ready')ready();});
 function show(button){const target=new URL(button.dataset.previewUrl,location.origin);if(!(target.pathname.indexOf('/modelos/')!==-1||target.searchParams.has('modelo')))return;opener=button;title.textContent=button.dataset.previewTitle||'Previsualización';openLink.href=target.href;target.searchParams.set('preview','1');expected=target.href;stage.classList.remove('ready');loading.textContent='Cargando el diseño real…';dialog.showModal();document.body.classList.add('market-preview-open');select(matchMedia('(max-width:600px)').matches?'mobile':'desktop');frame.src=expected;clearTimeout(waitTimer);waitTimer=setTimeout(()=>{if(!stage.classList.contains('ready'))loading.textContent='Si el sitio tarda en cargar, usa «Abrir sitio completo».'},8500);}
 document.querySelectorAll('[data-preview-url]').forEach(b=>b.addEventListener('click',()=>show(b)));
 options.forEach(b=>b.addEventListener('click',()=>select(b.dataset.previewDevice)));
 dialog.querySelector('[data-close-preview]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{clearTimeout(waitTimer);expected=null;frame.src='about:blank';stage.classList.remove('ready');document.body.classList.remove('market-preview-open');opener?.focus({preventScroll:true});opener=null;});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 if('ResizeObserver' in window)new ResizeObserver(fit).observe(stage);window.addEventListener('resize',fit);
 document.querySelectorAll('.market-mobile-nav a').forEach(a=>a.addEventListener('click',()=>{document.querySelectorAll('.market-mobile-nav a').forEach(b=>b.classList.toggle('active',b===a));}));
})();