import {sections,loading,failure} from './modules/utils.js';
const root=document.querySelector('#view');
const nav=document.querySelector('#section-nav');
const switches=[...document.querySelectorAll('[data-season]')];
const titles={'1405':'فصل ۱۴۰۵','1404':'فصل ۱۴۰۴','gol':'گل‌کوچک'};
const modules={'1405':()=>import('./modules/season1405.js'),'1404':()=>import('./modules/archive1404.js'),'gol':()=>import('./modules/gol.js')};
const instances=new Map(),containers=new Map();
let active={season:'1405',tab:'home'},serial=0;
function parse(){const q=new URLSearchParams(location.search);let season=q.get('season')||'1405';if(!sections[season])season='1405';let tab=q.get('tab')||'home';if(location.hash==='#profile'&&season==='1405')tab='profile';if(!sections[season].some(x=>x.id===tab))tab='home';return {season,tab};}
function routeUrl(s,t){const u=new URL(location.href);u.searchParams.set('season',s);if(t==='home')u.searchParams.delete('tab');else u.searchParams.set('tab',t);u.hash='';return u.pathname+u.search;}
function setNav(s,t){document.body.dataset.season=s;switches.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.season===s)));nav.replaceChildren();sections[s].forEach(entry=>{const link=document.createElement('a');link.href=routeUrl(s,entry.id);link.textContent=entry.label;link.dataset.link=entry.id;link.setAttribute('aria-current',String(t===entry.id?'page':'false'));nav.append(link)});}
async function navigate(season,tab,push=true){if(!sections[season]?.some(x=>x.id===tab))return;const token=++serial;active={season,tab};setNav(season,tab);document.title=`${titles[season]} · ${sections[season].find(x=>x.id===tab)?.label} | کالیگا`;
 if(push)history.pushState({season,tab},'',routeUrl(season,tab));
 for(const wrap of containers.values())wrap.hidden=true;
 const key=season+'/'+tab;let host=containers.get(key);if(!host){host=document.createElement('section');host.className='v2-route';host.dataset.view=key;host.innerHTML=loading();root.append(host);containers.set(key,host);}host.hidden=false;
 try{let inst=instances.get(season);if(!inst){const m=await modules[season]();inst=await m.create({navigate,current:()=>active});instances.set(season,inst)}if(token!==serial)return;await inst.render(tab,host,{refresh:false});}catch(error){if(token!==serial)return;console.warn('Kaliga V2 navigation:',error);host.innerHTML=failure(error.message);host.querySelector('[data-retry]')?.addEventListener('click',()=>{containers.delete(key);host.remove();navigate(season,tab,false)})}
 if(token===serial){document.querySelector('#content').focus({preventScroll:true});scrollTo({top:0,behavior:'instant'});}
}
switches.forEach(b=>b.addEventListener('click',()=>navigate(b.dataset.season,'home')));
nav.addEventListener('click',e=>{const a=e.target.closest('a[data-link]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();navigate(active.season,a.dataset.link)});
root.addEventListener('click',e=>{const a=e.target.closest('[data-go]');if(!a)return;e.preventDefault();const [season,tab]=a.dataset.go.split(':');navigate(season||active.season,tab||'home')});
window.addEventListener('popstate',()=>{const p=parse();navigate(p.season,p.tab,false)});
window.addEventListener('hashchange',()=>{if(location.hash==='#profile'&&active.season==='1405')navigate('1405','profile',false)});
const boot=parse();navigate(boot.season,boot.tab,false);
window.KaligaV2={navigate,version:'2.0-preview'};
