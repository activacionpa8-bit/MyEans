// MyEan - servidor intermedio (Cloudflare Worker)
// Pide la página a MediaMarkt, le quita los scripts y las cabeceras que impiden
// mostrarla dentro de otra página, y deja solo la tarjeta del producto (como la APK).
//
// Uso:  https://TU-WORKER.workers.dev/?q=EAN
//       https://TU-WORKER.workers.dev/?q=EAN&debug=1   (diagnóstico)

const MM = 'https://www.mediamarkt.es';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const CARD = '[data-test="mms-cofr-product-card"]';
const CORS = { 'Access-Control-Allow-Origin': '*' };

const CSS_SEARCH = `<style data-myean>
html,body{margin:0!important;padding:0!important;background:#fff!important}
html.my body *:not(${CARD}):not(${CARD} *):not(:has(${CARD})):not([data-myean]):not([data-myean] *){display:none!important}
html.my ${CARD}{display:block!important;visibility:visible!important;width:100%!important;box-sizing:border-box!important}
</style>`;

const CSS_PRODUCT = `<style data-myean>
header,nav,footer,aside,iframe,[data-test*="header"],[data-test*="footer"],[data-test*="breadcrumb"],[data-test*="cross-sell"],[data-test*="recommendation"],[data-test*="buy-box"],[data-test*="add-to-cart"],[data-test*="pdp-sticky"]{display:none!important}
html,body{margin:0!important;padding:0!important;background:#fff!important;overflow-x:hidden!important}
main,[role="main"]{padding:12px!important;max-width:100vw!important;box-sizing:border-box!important}
</style>`;

function scriptSearch(code) {
  return `<script data-myean>(function(){
var code=${JSON.stringify(code)},SEL='[data-test="mms-cofr-product-card"]',W=location.origin;
var lab=code.length<8?'Art.':'EAN';
function P(o){o.myean=1;try{parent.postMessage(o,'*')}catch(e){}}
function toast(t){var d=document.createElement('div');d.setAttribute('data-myean','');d.textContent=t;d.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#333;color:#fff;padding:10px 16px;border-radius:20px;font:14px sans-serif;z-index:99999';document.body.appendChild(d);setTimeout(function(){d.remove()},1600)}
function fb(t){var a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy')}catch(e){}a.remove()}
function copy(t){var ok=function(){toast(lab+' copiado: '+t)};if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,function(){fb(t);ok()})}else{fb(t);ok()}}
document.addEventListener('click',function(e){
  var a=e.target.closest('[data-myean-act]');
  if(a){
    if(a.id==='my-cp')copy(code);
    if(a.id==='my-sp'){var l=document.querySelector(SEL+' a[href*="/es/product/"]');if(l){location.href=W+'/?p='+encodeURIComponent(new URL(l.href,'${MM}').pathname)}}
  }
  e.preventDefault();e.stopPropagation();
},true);
function mk(id,txt,css){var d=document.createElement('div');d.id=id;d.setAttribute('data-myean','');d.setAttribute('data-myean-act','');d.textContent=txt;d.style.cssText=css;return d}
function run(){
  var card=document.querySelector(SEL);
  if(!card){
    if(/no hemos encontrado/i.test(document.body.innerText||'')){P({t:'noresults',code:code});return true}
    return false;
  }
  document.documentElement.classList.add('my');
  var te=card.querySelector('[data-test="product-title"],h2,h3,a[href*="/product/"]');
  var title=te?(te.innerText||'').trim():'';
  var txt=(card.querySelector('[data-test*="price"]')||card).innerText||'';
  var m=txt.match(/\\d[\\d.,]*\\s*(?:,-)?\\s*€/g)||[],cl=[];
  m.forEach(function(x){x=x.replace(/\\s*€/,'€').replace(/\\s+/g,' ').trim();if(cl.indexOf(x)<0)cl.push(x)});
  var fin=cl.length?cl[cl.length-1]:'',old=cl.length>1?cl[0]:'';
  var num=function(s){return parseFloat(s.replace(/[^\\d,.-]/g,'').replace(/\\./g,'').replace(',','.'))};
  var offer=old&&!isNaN(num(fin))&&!isNaN(num(old))&&num(fin)<num(old);
  var price=offer?fin+' (antes '+old+')':fin;
  card.appendChild(mk('my-cp',lab+': '+code+'  ⧉','margin-top:12px;padding:10px 0 4px;border-top:1px solid #e5e5e5;text-align:center;font:700 16px sans-serif;color:#111;cursor:pointer'));
  if(card.querySelector('a[href*="/es/product/"]')){
    card.appendChild(mk('my-sp','Ver descripción y especificaciones  ›','display:block;width:100%;margin-top:10px;padding:11px 0;background:#F4F4F4;border-radius:6px;text-align:center;font:700 14px sans-serif;color:#E30613;cursor:pointer'));
  }
  if(title)P({t:'product',code:code,title:title,price:price});
  return true;
}
function go(){
  if(!run()){
    var d=document.createElement('div');d.setAttribute('data-myean','');
    d.style.cssText='font:16px sans-serif;text-align:center;padding:40px 24px;color:#555';
    d.innerHTML='<b style="color:#222;font-size:18px">No se pudo leer el producto</b><br><br>La página llegó sin la ficha. Prueba con otro código.';
    document.body.appendChild(d);
    document.documentElement.classList.add('my');
    P({t:'nocard',code:code});
  }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();</script>`;
}

function scriptProduct(showBack) {
  return `<script data-myean>(function(){
function go(){
  ${showBack ? `var b=document.createElement('div');b.id='my-back';b.setAttribute('data-myean','');b.textContent='← Volver al resultado';b.style.cssText='position:sticky;top:0;z-index:9999;background:#F5F5F5;color:#111;padding:12px 16px;font:700 15px sans-serif;border-bottom:1px solid #DDD;cursor:pointer';document.body.insertBefore(b,document.body.firstChild);` : ''}
  document.addEventListener('click',function(e){
    if(e.target.closest('#my-back')){history.back();e.preventDefault();return}
    if(e.target.closest('summary,details,button'))return;
    e.preventDefault();e.stopPropagation();
  },true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();</script>`;
}

function errPage(status) {
  const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<body style="font:16px sans-serif;text-align:center;padding:40px 24px;color:#555"><h2 style="color:#222">No se pudo cargar MediaMarkt</h2>' +
    '<p>El servidor intermedio recibió el código ' + status + ' de MediaMarkt.</p>' +
    '<script>parent.postMessage({myean:1,t:"error",status:' + Number(status) + '},"*")</script>';
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html;charset=utf-8', ...CORS } });
}

export default {
  async fetch(req) {
    const u = new URL(req.url);
    const q = (u.searchParams.get('q') || '').replace(/[^0-9A-Za-z-]/g, '').slice(0, 30);
    const p = u.searchParams.get('p') || '';

    let target;
    if (p) {
      if (!/^\/es\/product\/[A-Za-z0-9_\-\/.%]+$/.test(p)) return new Response('Ruta no valida', { status: 400, headers: CORS });
      target = MM + p;
    } else if (q) {
      target = MM + '/es/search.html?query=' + encodeURIComponent(q);
    } else {
      return new Response('MyEan proxy OK', { headers: CORS });
    }

    let r;
    try {
      r = await fetch(target, {
        headers: {
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'es-ES,es;q=0.9',
        },
        redirect: 'follow',
      });
    } catch (e) {
      return errPage(0);
    }

    if (u.searchParams.get('debug')) {
      const t = await r.text();
      return new Response(JSON.stringify({
        status: r.status,
        finalUrl: r.url,
        length: t.length,
        hasCard: t.includes('mms-cofr-product-card'),
        noResults: /no hemos encontrado/i.test(t),
        head: t.slice(0, 300),
      }, null, 2), { headers: { 'Content-Type': 'application/json', ...CORS } });
    }

    if (!r.ok) return errPage(r.status);

    const isProduct = !!p || (r.url || '').includes('/es/product/');
    const css = isProduct ? CSS_PRODUCT : CSS_SEARCH;
    const js = isProduct ? scriptProduct(!!p) : scriptSearch(q);

    const out = new Response(r.body, {
      status: 200,
      headers: { 'Content-Type': 'text/html;charset=utf-8', 'Cache-Control': 'no-store', ...CORS },
    });

    return new HTMLRewriter()
      .on('script', { element(e) { e.remove(); } })
      .on('meta[http-equiv="Content-Security-Policy"]', { element(e) { e.remove(); } })
      .on('meta[http-equiv="refresh"]', { element(e) { e.remove(); } })
      .on('head', { element(e) { e.prepend('<base href="' + MM + '/">', { html: true }); e.append(css, { html: true }); } })
      .on('body', { element(e) { e.onEndTag(end => end.before(js, { html: true })); } })
      .transform(out);
  },
};
