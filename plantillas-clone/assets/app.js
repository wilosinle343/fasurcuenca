'use strict';
// Same-origin preview handshake ensures showroom tiles display the actual storefront.
if(document.body.dataset.studioPreview==='1'&&window.parent!==window){
  window.parent.postMessage({type:'ecn-preview-ready'},location.origin);
}
document.querySelectorAll('.delete-form').forEach(form => form.addEventListener('submit', ev => { if (!window.confirm('¿Eliminar este producto de la tienda?')) ev.preventDefault(); }));
const dataNode = document.getElementById('store-data');
if (dataNode) {
  const data = JSON.parse(dataNode.textContent), products = new Map(data.products.map(p => [p.id,p]));
  const $ = id => document.getElementById(id);
  const preview = document.body.dataset.studioPreview === '1';
  const cartKey = 'ecn-ventas-cart-v1'+(document.body.dataset.storeKey&&document.body.dataset.storeKey!=='default'?'-'+document.body.dataset.storeKey:'');
  let cart = Object.create(null), category = '', toastTimer;
  try { const saved = preview ? {} : JSON.parse(localStorage.getItem(cartKey) || '{}'); for (const [id, qty] of Object.entries(saved)) if (products.has(id) && Number.isInteger(qty) && qty > 0 && products.get(id).stock > 0) cart[id] = data.employmentMode?1:Math.min(qty, products.get(id).stock); } catch (_) {}
  const currency = n => (data.currency || 'S/') + ' ' + Number(n).toFixed(2);
  const jobSalary = n => currency(n)+' / mes';
  const count = () => Object.values(cart).reduce((a,b)=>a+b,0);
  function save(){ try { if(!preview) localStorage.setItem(cartKey,JSON.stringify(cart)); } catch (_) {} $('cartCount').textContent=count();if($('mobileCartCount'))$('mobileCartCount').textContent=count();renderCart(); }
  function toast(message){ $('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2200); }
  function el(tag, cls, value){ const node=document.createElement(tag); if(cls)node.className=cls;if(value!==undefined)node.textContent=value;return node; }
  function renderCart(){
    const list=$('cartItems'); list.replaceChildren(); let total=0; 
    if(!count())list.append(el('p','empty',data.employmentMode?'Todavía no has seleccionado vacantes.':data.requestMode?'Todavía no tienes solicitudes. Selecciona una opción del catálogo.':'Tu bolsa está vacía. Agrega un producto para comenzar.'));
    for(const [id,qty] of Object.entries(cart)){
      const p=products.get(id);if(!p)continue;total+=p.price*qty;
      const row=el('div','cart-line'),img=el('img');if(p.fallback)img.dataset.imgFallback=p.fallback;img.referrerPolicy='no-referrer';img.src=p.image;img.alt=p.name;row.append(img);
      const info=el('div');info.append(el('b','',p.name),el('small','',data.employmentMode?jobSalary(p.price):currency(p.price*qty)));
      const quantity=el('div','quantity');const minus=el('button','','−'),plus=el('button','','+');minus.type=plus.type='button';minus.setAttribute('aria-label','Quitar una unidad');plus.setAttribute('aria-label','Agregar una unidad');plus.disabled=qty>=p.stock;
      minus.onclick=()=>{if(--cart[id]<=0)delete cart[id];save();};plus.onclick=()=>{if(cart[id]<p.stock)cart[id]++;save();};quantity.append(minus,el('span','',qty),plus);if(!data.employmentMode)info.append(quantity);
      const remove=el('button','remove','Quitar');remove.onclick=()=>{delete cart[id];save();};row.append(info,remove);list.append(row);
    }
    $('total').textContent=data.employmentMode?String(count()):currency(total);$('checkout').disabled=!count();$('orderMessage').hidden=true;
  }
  function showCart(open){$('cart').hidden=!open;$('shade').hidden=!open;$('openCart').setAttribute('aria-expanded',String(open));document.querySelector('[data-mobile-cart]')?.setAttribute('aria-expanded',String(open));if(document.body.classList.contains('template-store'))document.body.classList.toggle('template-cart-open',open);if(open)$('closeCart').focus();else (window.matchMedia('(max-width:740px)').matches?document.querySelector('[data-mobile-cart]'):$('openCart'))?.focus();}
  $('openCart').onclick=()=>showCart(true);document.querySelector('[data-footer-cart]')?.addEventListener('click',()=>showCart(true));document.querySelector('[data-mobile-cart]')?.addEventListener('click',()=>showCart(true));$('closeCart').onclick=()=>showCart(false);$('shade').onclick=()=>showCart(false);document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('cart').hidden)showCart(false);});
  function addProduct(id){const p=products.get(id);if(!p||!p.stock)return;if(data.employmentMode){cart[p.id]=1;save();toast('✓ Vacante seleccionada');return;}const qty=cart[p.id]||0;if(qty>=p.stock){toast('No hay más unidades disponibles.');return;}cart[p.id]=qty+1;save();toast('✓ ' + p.name + (data.requestMode?' agregado a tus consultas':' agregado al carrito'));}
  document.querySelectorAll('[data-add]').forEach(btn=>btn.onclick=()=>addProduct(btn.dataset.add));
  let detailId=null;
  function pintarGaleria(p){const media=$('detailImage')?.parentElement;if(!media)return;let box=media.querySelector('.detail-thumbs');if(!box){box=document.createElement('div');box.className='detail-thumbs';media.appendChild(box);}const fotos=[...new Set([p.image,...(Array.isArray(p.images)?p.images:[])].filter(Boolean))];if(fotos.length<2){box.innerHTML='';box.hidden=true;return;}box.hidden=false;box.innerHTML='';fotos.forEach((src,i)=>{const b=document.createElement('button');b.type='button';b.className='detail-thumb'+(i===0?' is-active':'');b.setAttribute('aria-label','Ver foto '+(i+1));const im=document.createElement('img');im.src=src;im.alt='';im.loading='lazy';b.appendChild(im);b.addEventListener('click',()=>{$('detailImage').src=src;box.querySelectorAll('.detail-thumb').forEach(x=>x.classList.toggle('is-active',x===b));});box.appendChild(b);});}
  document.querySelectorAll('[data-detail]').forEach(btn=>btn.onclick=()=>{const p=products.get(btn.dataset.detail);if(!p)return;detailId=p.id;$('detailName').textContent=p.name;if(p.fallback)$('detailImage').dataset.imgFallback=p.fallback;else delete $('detailImage').dataset.imgFallback;$('detailImage').referrerPolicy='no-referrer';$('detailImage').src=p.image;$('detailImage').alt=p.name;$('detailCat').textContent=p.category;$('detailDesc').textContent=p.description;$('detailPrice').textContent=currency(p.price);$('detailOld').textContent=p.old>p.price?currency(p.old):'';$('detailStock').textContent=data.employmentMode?(p.stock>0?p.stock+' '+(p.stock===1?'plaza disponible':'plazas disponibles'):'Convocatoria cerrada'):(p.stock>0?p.stock+' unidades disponibles':'Sin stock');$('detailAdd').disabled=!p.stock;if(data.employmentMode)$('detail').classList.toggle('ec-job-no-photo',!p.hasPhoto);pintarGaleria(p);if(!$('detail').open)$('detail').showModal();});
  $('closeDetail').onclick=()=>$('detail').close();$('detailAdd').onclick=()=>{addProduct(detailId);$('detail').close();showCart(true);};
  $('checkout').onclick=()=>{
    if(!count())return;let total=0;const lines=['Hola, '+data.name+(data.employmentMode?'. Me gustaría postular a las siguientes vacantes:':data.requestMode?'. Me gustaría recibir información sobre:':'. Me gustaría solicitar este pedido:'),''];
    for(const [id,qty] of Object.entries(cart)){const p=products.get(id);total+=p.price*qty;lines.push(data.employmentMode?'• '+p.name:qty+' × '+p.name+' — '+currency(p.price*qty));}
    if(data.employmentMode)lines.push('','¿Podrían confirmarme los requisitos, disponibilidad y pasos para postular? Muchas gracias.');else lines.push('',(data.requestMode?'Valor referencial: ':'Total estimado: ')+currency(total),data.requestMode?'¿Me confirman disponibilidad y detalles?':'¿Me confirman disponibilidad y opciones de entrega?');if(data.requestMode&&!data.employmentMode){const details=$('requestDetails')?.value.trim().slice(0,300);if(details)lines.push('','Detalles: '+details);}const message=lines.join('\n');
    if(!preview && /^\d{8,15}$/.test(data.whatsapp)){window.open('https://wa.me/'+data.whatsapp+'?text='+encodeURIComponent(message),'_blank','noopener,noreferrer');}else{$('orderMessage').textContent='Modo demostración: este es el mensaje que recibiría el negocio. Configura WhatsApp desde el panel para habilitar el contacto.\n\n'+message;$('orderMessage').hidden=false;}
  };
  const cards=[...document.querySelectorAll('.product')];
  if(data.employmentMode){const quick=$('jobQuickSearch'),submit=$('jobQuickSubmit');const searchJob=()=>{if(!quick)return;$('search').value=quick.value;chooseCategory('');quick.blur();$('catalogo').scrollIntoView({behavior:'instant',block:'start'});};submit?.addEventListener('click',searchJob);quick?.addEventListener('keydown',e=>{if(e.key==='Enter')searchJob();});document.querySelector('[data-employer-demo]')?.addEventListener('click',()=>{const note=document.querySelector('.ec-employer-note');if(note)note.hidden=false;});}
  const normalize=txt=>txt.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function filter(){const q=normalize($('search').value.trim());const sorted=[...cards];const sort=$('sort').value;if(sort)sorted.sort((a,b)=>(Number(a.dataset.price)-Number(b.dataset.price))*(sort==='asc'?1:-1));let found=0;const outletCat=document.body.dataset.outletCategory||'';for(const card of sorted){const outlet=outletCat&&card.dataset.category===outletCat;const visible=(!outlet||category===outletCat)&&(!category||(category==='__offers'?card.dataset.offer==='1':card.dataset.category===category))&&normalize(card.dataset.name+' '+card.dataset.category).includes(q);card.hidden=!visible;if(visible)found++;$('grid').append(card);} $('empty').hidden=found!==0;
    const result=$('templateResultCount'), reset=$('templateReset');
    if(result)result.textContent=found+' '+(found===1?'resultado':'resultados')+(category&&category!=='__offers'?' · '+category:category==='__offers'?' · Ofertas':'');
    if(reset)reset.hidden=!q&&!category&& !sort;
  }
  function chooseCategory(value){category=value;document.querySelectorAll('.filter').forEach(x=>{const selected=x.dataset.category===value;x.classList.toggle('active',selected);x.setAttribute('aria-pressed',String(selected));});
    if(document.body.classList.contains('template-store')){
      document.querySelectorAll('.template-cat-links [data-market-category], .nav-row [data-market-category]').forEach(x=>x.classList.toggle('template-active-cat',!!value&&x.dataset.marketCategory===value));
      document.querySelectorAll('.nav-row [data-market-offers]').forEach(x=>x.classList.toggle('template-active-cat',value==='__offers'));
    }filter();}
  $('categories').addEventListener('click',ev=>{const btn=ev.target.closest('[data-category]');if(!btn)return;chooseCategory(btn.dataset.category);});
  document.querySelectorAll('[data-market-category]').forEach(a=>a.addEventListener('click',()=>{const v=a.dataset.marketCategory;chooseCategory(cards.some(c=>c.dataset.category===v)?v:'');}));
  document.querySelectorAll('[data-market-offers]').forEach(a=>a.addEventListener('click',()=>chooseCategory('__offers')));
  $('templateReset')?.addEventListener('click',()=>{$('search').value='';if($('jobQuickSearch'))$('jobQuickSearch').value='';$('sort').value='';chooseCategory('');});$('search').addEventListener('input',filter);$('sort').addEventListener('change',filter);$('focusSearch').onclick=()=>{$('catalogo').scrollIntoView();};$('search').addEventListener('keydown',ev=>{if(ev.key==='Enter')$('catalogo').scrollIntoView();});save();chooseCategory('');
}

// Mobile navigation and product form. Desktop routes and forms are unchanged.
document.querySelectorAll('[data-mobile-nav]').forEach(link=>link.addEventListener('click',ev=>{
  document.querySelectorAll('[data-mobile-nav]').forEach(a=>a.classList.toggle('current',a===link));
  const target=document.querySelector(link.getAttribute('href'));
  if(link.dataset.mobileNav==='home'){ev.preventDefault();window.scrollTo({top:0,behavior:'smooth'});}
  else if(link.dataset.mobileNav==='contact'&&(!target||target.hidden)){ev.preventDefault();document.querySelector('footer:not([hidden])')?.scrollIntoView({behavior:'smooth'});}
}));
const mobileEditor=document.getElementById('editor');
if(mobileEditor){
  document.querySelector('[data-mobile-editor-open]')?.addEventListener('click',ev=>{
    if(!matchMedia('(max-width:740px)').matches)return;
    if(mobileEditor.querySelector('input[name=id]')?.value)return;
    ev.preventDefault();mobileEditor.dataset.editorOpen='1';mobileEditor.scrollIntoView({behavior:'smooth',block:'start'});
  });
  document.querySelector('[data-mobile-editor-close]')?.addEventListener('click',()=>{
    if(mobileEditor.querySelector('input[name=id]')?.value){location.href=document.body.dataset.adminUrl||location.pathname;return;}
    mobileEditor.dataset.editorOpen='0';
    document.querySelector('[data-mobile-editor-open]')?.focus();
  });
  if(location.hash==='#editor')mobileEditor.dataset.editorOpen='1';
}

// Live gallery: resize the actual storefront iframe, never a screenshot or a second design.
if(document.body.classList.contains('gallery-body')){
  const switches=[...document.querySelectorAll('[data-gallery-device-option]')];
  const stages=[...document.querySelectorAll('.gallery-frame')];
  window.addEventListener('message',event=>{if(event.origin!==location.origin||event.data?.type!=='ecn-preview-ready')return;const stage=stages.find(item=>item.querySelector('iframe')?.contentWindow===event.source);if(stage)stage.classList.add('preview-ready');});
  const galleryPhone=matchMedia('(max-width:620px)');
  let device=document.querySelector('.device-combo')?'dual':(galleryPhone.matches?'phone':'desktop'),picked=false;
  const fit=stage=>{
    const frame=stage.querySelector('iframe');if(!frame)return;
    const phone=stage.dataset.previewSize?stage.dataset.previewSize==='phone':device==='phone',width=phone?390:1280,height=phone?844:820;
    const scale=phone?Math.max(.05,Math.min(stage.clientWidth/width,stage.clientHeight/height)):stage.clientWidth/width;
    frame.style.width=width+'px';frame.style.height=height+'px';
    frame.style.transform='scale('+scale+')';
    frame.style.left=(phone?Math.max(0,(stage.clientWidth-width*scale)/2):0)+'px';
    frame.style.top=(phone?Math.max(0,(stage.clientHeight-height*scale)/2):0)+'px';
  };
  function selectDevice(value){
    device=value;document.body.dataset.galleryDevice=device;
    switches.forEach(b=>{const active=b.dataset.galleryDeviceOption===device;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
    stages.forEach(fit);
  }
  switches.forEach(b=>b.addEventListener('click',()=>{picked=true;selectDevice(b.dataset.galleryDeviceOption);}));
  if(galleryPhone.addEventListener)galleryPhone.addEventListener('change',()=>{if(!picked&&device!=='dual')selectDevice(galleryPhone.matches?'phone':'desktop');else stages.forEach(fit);});
  stages.forEach(stage=>{
    const frame=stage.querySelector('iframe');
    if(!frame)return;
    const ready=()=>{try{if(frame.contentDocument?.body?.dataset.studioPreview==='1'&&frame.contentDocument.querySelector('.main-promo, .sg-hero, .un-hero, .ph-hero, .pr-hero, .el-hero')){stage.classList.add('preview-ready');}}catch(e){}};
    frame.addEventListener('load',ready);
    if(frame.contentDocument?.readyState==='complete')ready();
    if(frame.dataset.previewSrc){
      const activate=()=>{if(frame.dataset.previewSrc){frame.src=frame.dataset.previewSrc;delete frame.dataset.previewSrc;}};
      if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();activate();}},{rootMargin:'320px'});observer.observe(stage);}
      else activate();
    }
  });
  stages.forEach(stage=>{if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>fit(stage)).observe(stage);});
  window.addEventListener('resize',()=>stages.forEach(fit));
  selectDevice(device);
}

// Local, one-time visual backup if the stock-image CDN is temporarily unreachable.
function recoverDemoImage(img){if(!(img instanceof HTMLImageElement)||!img.dataset.imgFallback||!img.src.startsWith('https://images.pexels.com/'))return;const fallback=img.dataset.imgFallback;delete img.dataset.imgFallback;img.removeAttribute('srcset');img.removeAttribute('sizes');img.src=fallback;}
document.addEventListener('error',ev=>recoverDemoImage(ev.target),true);
document.querySelectorAll('img[data-img-fallback]').forEach(img=>{if(img.complete&&img.naturalWidth===0)recoverDemoImage(img);});

// Share a storefront without posting automatically. Social cards are server rendered.
(()=>{
  const modal=document.getElementById('ec-share-modal');
  const trigger=document.querySelector('.ec-share-button');
  if(!modal||!trigger)return;
  const native=modal.querySelector('.ec-share-native'), photo=modal.querySelector('.ec-share-photo'), copy=modal.querySelector('.ec-share-copy');
  let imageFile=null, imageLoading=false;
  const shareData={title:modal.dataset.title,text:modal.dataset.description,url:modal.dataset.url};
  const close=()=>{modal.close();trigger.focus();};
  trigger.addEventListener('click',()=>{
    if(!modal.open)modal.showModal();
    if(photo&&navigator.canShare&&!imageFile&&!imageLoading&&modal.dataset.image){
      imageLoading=true;
      fetch(modal.dataset.image).then(r=>{if(!r.ok)throw new Error('image');return r.blob();}).then(blob=>{
        const ext=blob.type==='image/png'?'png':blob.type==='image/webp'?'webp':'jpg';
        imageFile=new File([blob],'portada-tienda.'+ext,{type:blob.type});
        if(navigator.canShare({files:[imageFile]}))photo.hidden=false;
      }).catch(()=>{}).finally(()=>{imageLoading=false;});
    }
  });
  photo?.addEventListener('click',async()=>{if(!imageFile||!navigator.canShare?.({files:[imageFile]}))return;try{await navigator.share({files:[imageFile],title:shareData.title,text:shareData.url});}catch(e){if(e.name!=='AbortError')photo.textContent='Descarga la portada para compartirla';}});
  modal.querySelector('.ec-share-close').addEventListener('click',close);
  modal.addEventListener('click',event=>{if(event.target===modal){const r=modal.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)close();}});
  if(typeof navigator.share==='function'){
    native.hidden=false;
    native.addEventListener('click',async()=>{try{await navigator.share(shareData);}catch(e){if(e.name!=='AbortError'){native.textContent='Usa WhatsApp, Facebook o copia el enlace';}}});
  }
  copy.addEventListener('click',async()=>{
    try{if(!navigator.clipboard)throw new Error('clipboard');await navigator.clipboard.writeText(shareData.url);copy.textContent='✓ Enlace copiado';setTimeout(()=>copy.textContent='Copiar enlace',2500);}
    catch(e){const field=document.createElement('input');field.value=shareData.url;field.readOnly=true;field.setAttribute('aria-label','Enlace de la tienda');copy.replaceWith(field);field.focus();field.select();}
  });
})();
