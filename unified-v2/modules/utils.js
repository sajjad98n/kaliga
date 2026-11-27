export const esc = value => String(value??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fa = n => String(n??'—').replace(/[0-9]/g, x=>'۰۱۲۳۴۵۶۷۸۹'[Number(x)]);
export const num = n => new Intl.NumberFormat('fa-IR').format(Number(n)||0);
export const el = (tag,cls,text) => {const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=String(text);return node;};
export const dateFa = d => {if(!d)return 'تاریخ اعلام نشده';const dt=new Date(String(d).length===10?d+'T12:00:00+03:30':d);if(Number.isNaN(dt.valueOf()))return 'تاریخ اعلام نشده';return new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'long',day:'numeric'}).format(dt);};
export const sections={
 '1405':[{id:'home',label:'خانه'},{id:'matches',label:'مسابقات'},{id:'standings',label:'جدول لیگ'},{id:'teams',label:'تیم‌ها'},{id:'news',label:'اطلاعیه‌ها'},{id:'media',label:'رسانه'},{id:'profile',label:'حساب من'}],
 '1404':[{id:'home',label:'خانه'},{id:'matches',label:'بازی‌ها'},{id:'standings',label:'جدول نهایی'},{id:'teams',label:'تیم‌ها'},{id:'stats',label:'آمار'},{id:'media',label:'رسانه'}],
 'gol':[{id:'home',label:'خانه'},{id:'tournament',label:'مسابقات'},{id:'registration',label:'ثبت‌نام'},{id:'teams',label:'حساب تیم‌ها'}]
};
export function intro(label,title,description){return `<section class="intro"><span class="eyebrow">✦ ${esc(label)}</span><h1>${title}</h1><p>${esc(description)}</p></section>`;}
export const loading=()=>'<div class="panel spin" role="status">در حال دریافت اطلاعات…</div>';
export const failure=(message='دریافت اطلاعات انجام نشد.')=>`<div class="panel error"><strong>اتصال برقرار نشد</strong><p>${esc(message)}</p><button type="button" class="btn outline" data-retry>تلاش دوباره</button></div>`;
export function logo(name,src){if(!src)return '<span class="team-logo">⚽</span>';return `<span class="team-logo"><img loading="lazy" decoding="async" alt="لوگوی ${esc(name)}" src="${esc(src)}" onerror="this.hidden=true;this.parentNode.textContent='⚽'"></span>`;}
const scripts = new Map();
export function loadScript(src){if(scripts.has(src))return scripts.get(src);const p=new Promise((resolve,reject)=>{const n=document.createElement('script');n.src=src;n.async=true;n.onload=resolve;n.onerror=()=>reject(new Error('بارگذاری '+src+' ناموفق بود'));document.head.append(n);});scripts.set(src,p);p.catch(()=>scripts.delete(src));return p;}
let cfgPromise, sdkPromise;
export function config(){if(window.KALIGA_GOL_CONFIG?.supabaseUrl)return Promise.resolve(window.KALIGA_GOL_CONFIG);return cfgPromise ||=loadScript('../gol-koochik/config.js?v=8').then(()=>{if(!window.KALIGA_GOL_CONFIG?.supabaseAnonKey)throw Error('تنظیمات اتصال نامعتبر است');return window.KALIGA_GOL_CONFIG}).catch(e=>{cfgPromise=null;throw e;});}
export function sdk(){if(window.supabase?.createClient)return Promise.resolve(window.supabase);return sdkPromise ||=loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2').then(()=>window.supabase).catch(e=>{sdkPromise=null;throw e;});}
export function api(table,columns='*',opts={}){return config().then(async cfg=>{const u=new URL(cfg.supabaseUrl.replace(/\/$/,'')+'/rest/v1/'+table);u.searchParams.set('select',columns);for(const [key,val] of Object.entries(opts)){u.searchParams.set(key,val);}const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),10000);try{const res=await fetch(u,{headers:{apikey:cfg.supabaseAnonKey,Authorization:'Bearer '+cfg.supabaseAnonKey},signal:ctrl.signal});if(!res.ok)throw Error(`${table}: ${res.status}`);return await res.json();}finally{clearTimeout(timer)}})}
export function storage(path){const base=window.KALIGA_GOL_CONFIG?.supabaseUrl||'https://lznrwbrxzgnczfqgamxp.supabase.co';if(!path)return '';return base+'/storage/v1/object/public/kaliga-1405-media/'+path.split('/').map(encodeURIComponent).join('/');}
