import {api,config,sdk,loadScript,esc,fa,num,dateFa,logo,storage,intro,loading,failure} from './utils.js';
const tables=new Map();let snapshotPromise;
const validPublic = v=>v&&v.schema===1&&Array.isArray(v.teams)&&Array.isArray(v.matches);
async function snapshot(){if(!snapshotPromise)snapshotPromise=fetch('./data/public-1405.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).then(v=>validPublic(v)?v:null).catch(()=>null);return snapshotPromise;}
async function fetchTable(table,columns,options={}){if(tables.has(table))return tables.get(table);const promise=(async()=>{const pub=await snapshot();if(pub&&Array.isArray(pub[table]))return pub[table];return api('season_1405_'+table,columns,options)})();tables.set(table,promise);promise.catch(()=>tables.delete(table));return promise;}
const teams=()=>fetchTable('teams','id,name,short_name,city,coach,bio,logo_path,display_order',{'order':'display_order.asc'});
const matches=()=>fetchTable('matches','id,home_team_id,away_team_id,week_number,match_number,match_date,kickoff_time,kickoff_at,venue,status,home_score,away_score,published,round_label,predictions_locked',{'published':'eq.true','order':'week_number.asc'});
const notices=()=>fetchTable('announcements','id,title,body,pinned,created_at,published',{'published':'eq.true','order':'created_at.desc'});
const posts=()=>fetchTable('posts','id,title,caption,pinned,created_at,published',{'published':'eq.true','order':'created_at.desc'});
const media=()=>{if(tables.has('media'))return tables.get('media');const promise=(async()=>{const pub=await snapshot();if(pub&&Array.isArray(pub.media))return pub.media;return api('season_1405_post_media','post_id,file_path,media_type,display_order,alt_text',{'order':'display_order.asc'})})();tables.set('media',promise);promise.catch(()=>tables.delete('media'));return promise;};
const mapTeam=(ts)=>new Map(ts.map(t=>[String(t.id),t]));
const icon=t=>logo(t?.name,t?.logo_path?storage(t.logo_path):null);
const weekName=['','اول','دوم','سوم','چهارم','پنجم','ششم','هفتم','هشتم','نهم','دهم','یازدهم'];
const scoreOf=m=>m.status==='finished'||m.status==='live'?`${fa(m.home_score??'–')} : ${fa(m.away_score??'–')}`:'VS';
const displayClock=m=>m.kickoff_time?fa(String(m.kickoff_time).slice(0,5)):m.kickoff_at?new Intl.DateTimeFormat('fa-IR',{timeZone:'Asia/Tehran',hour:'2-digit',minute:'2-digit'}).format(new Date(m.kickoff_at)):'ساعت اعلام نشده';
function standingsRows(ts,ms){const rows=new Map(ts.map(t=>[String(t.id),{t,p:0,w:0,d:0,l:0,gf:0,ga:0,pt:0}]));for(const m of ms){if(m.status!=='finished'||m.home_score==null||m.away_score==null)continue;const h=rows.get(String(m.home_team_id)),a=rows.get(String(m.away_team_id));if(!h||!a)continue;const hs=Number(m.home_score),as=Number(m.away_score);if(!Number.isFinite(hs)||!Number.isFinite(as))continue;h.p++;a.p++;h.gf+=hs;h.ga+=as;a.gf+=as;a.ga+=hs;if(hs>as){h.w++;a.l++;h.pt+=3}else if(hs<as){a.w++;h.l++;a.pt+=3}else{h.d++;a.d++;h.pt++;a.pt++;}}
return [...rows.values()].sort((a,b)=>b.pt-a.pt||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||b.w-a.w||a.t.name.localeCompare(b.t.name,'fa'));}
function table(ts,ms){const rows=standingsRows(ts,ms);return `<div class="panel table-scroll"><table class="tbl"><thead><tr>${['رتبه','تیم','بازی','برد','مساوی','باخت','تفاضل','امتیاز'].map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${rows.map((r,i)=>`<tr><td>${num(i+1)}</td><td>${esc(r.t.name)}</td><td>${num(r.p)}</td><td>${num(r.w)}</td><td>${num(r.d)}</td><td>${num(r.l)}</td><td>${num(r.gf-r.ga)}</td><td><b>${num(r.pt)}</b></td></tr>`).join('')}</tbody></table></div>`}
function renderFixture(m,byId){const h=byId.get(String(m.home_team_id)),a=byId.get(String(m.away_team_id));return `<article class="fixture"><div class="fixture-top"><span>بازی ${fa(m.match_number??'—')}</span><span>${esc(displayClock(m))}</span></div><div class="fixture-teams"><div class="fixture-team">${icon(h)}<span>${esc(h?.name||'تیم نامشخص')}</span></div><div class="fixture-score">${scoreOf(m)}</div><div class="fixture-team">${icon(a)}<span>${esc(a?.name||'تیم نامشخص')}</span></div></div><div class="fixture-bottom"><span>${esc(m.status==='finished'?'نتیجه نهایی':m.status==='live'?'در حال برگزاری':'برنامه مسابقه')}</span><span>${esc(m.venue||'')}${m.match_date?' · '+dateFa(m.match_date):''}</span></div></article>`}
let interactiveLoaded=false, interactivePromise;
async function showInteractive(host){if(interactiveLoaded){host.querySelector('#match-list')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
  host.innerHTML=`<div class="section-title"><h2>بازی‌ها و پیش‌بینی‌های کاربران</h2><span>اطلاعات زنده</span></div><div class="panel muted">پیش‌بینی‌ها مستقیماً در Supabase ثبت می‌شوند و مهلت آن‌ها در سرور کنترل می‌شود.</div><div id="match-list" class="match-list">${loading()}</div>`;
  try{interactivePromise ||= (async()=>{await config();await sdk();await ensureMember();await loadScript('../1405/schedule-1405.js?v=7');interactiveLoaded=true})();await interactivePromise;}catch(error){interactivePromise=null;host.querySelector('#match-list').innerHTML=failure(error.message);host.querySelector('[data-retry]')?.addEventListener('click',()=>showInteractive(host));}
}
let memberPromise;
async function ensureMember(){const root=document.getElementById('kaliga-member-panel')||document.createElement('div');if(!root.id){root.id='kaliga-member-panel';root.hidden=true;document.querySelector('#view').append(root);}if(!memberPromise){memberPromise=loadScript('../1405/account-1405.js?v=7').catch(e=>{memberPromise=null;throw e})}return memberPromise;}
function statsTiles(ts,ms,ps){return `<div class="stats"><span class="metric"><strong>${num(ts.length)}</strong> تیم</span><span class="metric"><strong>${num(ms.length)}</strong> مسابقه</span>${ps?`<span class="metric"><strong>${num(ps.length)}</strong> پست رسانه‌ای</span>`:''}</div>`;}
export async function create({navigate}){
 let selectedWeek=1;
 return {async render(tab,host){
   if(host.dataset.ready==='yes')return;
   host.innerHTML=loading();
   try{
     if(tab==='home'){
       host.innerHTML=intro('فصل دوم لیگ فوتسال چاشم','کالیگا <em>۱۴۰۵</em>','مسابقات، جدول، تیم‌ها، تصاویر و پیش‌بینی؛ همه در یک محیط سریع و یکپارچه.')+`<div id="season-stats" class="stats"><span class="metric">در حال دریافت آمار فصل…</span></div><div class="section-title"><h2>بخش‌های لیگ</h2><span>یک بخش را انتخاب کنید</span></div><div class="quick-grid">${[['matches','⚽','بازی‌ها و پیش‌بینی‌ها','برنامه هفتگی، نتیجه و پیش‌بینی'],['standings','🏆','جدول رده‌بندی','جایگاه و امتیازات تیم‌ها'],['teams','👕','تیم‌های لیگ','معرفی ۱۲ تیم فصل'],['news','📣','اطلاعیه‌ها','اخبار رسمی مسابقات'],['media','▣','رسانه کالیگا','تصاویر و ویدئوها'],['profile','◉','حساب من','پروفایل و پیام خصوصی']].map(([id,ic,title,desc])=>`<a class="quick-card" href="?season=1405&tab=${id}" data-go="1405:${id}"><span class="q-icon">${ic}</span><div><strong>${title}</strong><small>${desc}</small></div></a>`).join('')}</div>`;
       Promise.all([teams(),matches()]).then(([ts,ms])=>{if(host.isConnected){const node=host.querySelector('#season-stats');if(node)node.innerHTML=statsTiles(ts,ms);}}).catch(()=>{if(host.isConnected)host.querySelector('#season-stats').textContent='آمار لحظه‌ای در دسترس نیست؛ بخش‌ها همچنان قابل استفاده‌اند.'});
     }
     if(tab==='matches'){
       const [ts,ms]=await Promise.all([teams(),matches()]);const byId=mapTeam(ts);const has=ms.some(m=>!m.week_number||Number(m.week_number)>11);const weeks=[...Array(11)].map((_,i)=>i+1);if(has)weeks.push(0);
       host.innerHTML=`<div class="section-title"><h2>مسابقات فصل ۱۴۰۵</h2><span>${num(ms.length)} بازی</span></div><div class="panel"><p class="muted">برنامه عمومی به‌صورت سبک نمایش داده می‌شود. برای ثبت پیش‌بینی، حالت تعاملی را باز کن.</p><button class="btn" type="button" id="enable-predictions">✍️ ورود به پیش‌بینی‌ها و نمودار آرای کاربران</button></div><div id="fixture-schedule"></div>`;
       const renderWeek=()=>{const selected=ms.filter(m=>selectedWeek===0?!m.week_number||Number(m.week_number)>11:Number(m.week_number)===selectedWeek).sort((a,b)=>Number(a.match_number??999)-Number(b.match_number??999));const d=selected[0]?.match_date;const root=host.querySelector('#fixture-schedule');root.innerHTML=`<div class="week-pills" role="tablist" aria-label="انتخاب هفته">${weeks.map(w=>`<button role="tab" aria-selected="${w===selectedWeek}" data-week="${w}" type="button">${w===0?'سایر بازی‌ها':'هفته '+weekName[w]}</button>`).join('')}</div><p class="muted">هفته ${weekName[selectedWeek]||'سایر'} · ${dateFa(d)} · ${num(selected.length)} بازی</p><div class="match-grid">${selected.length?selected.map(m=>renderFixture(m,byId)).join(''):'<div class="panel empty">برای این هفته مسابقه‌ای ثبت نشده.</div>'}</div>`;root.querySelectorAll('[data-week]').forEach(b=>b.addEventListener('click',()=>{selectedWeek=Number(b.dataset.week);renderWeek()}));};
       const upcoming=ms.filter(m=>m.status==='scheduled'&&m.match_date>=new Date().toISOString().slice(0,10)).sort((a,b)=>a.match_date.localeCompare(b.match_date))[0];if(upcoming&&Number(upcoming.week_number)>=1&&Number(upcoming.week_number)<=11)selectedWeek=Number(upcoming.week_number);
       renderWeek();host.querySelector('#enable-predictions').addEventListener('click',()=>showInteractive(host));
     }
     if(tab==='standings'){const [ts,ms]=await Promise.all([teams(),matches()]);host.innerHTML=`<div class="section-title"><h2>جدول رده‌بندی فصل ۱۴۰۵</h2><span>۳ امتیاز برد · ۱ مساوی</span></div>${table(ts,ms)}`;}
     if(tab==='teams'){const ts=await teams();await config();host.innerHTML=`<div class="section-title"><h2>تیم‌های لیگ</h2><span>${num(ts.length)} تیم</span></div><div class="team-grid">${ts.map(t=>`<article class="panel team-card"><div class="header">${icon(t)}<h3>${esc(t.name)}</h3></div>${t.city?`<p>📍 ${esc(t.city)}</p>`:''}${t.coach?`<p>مربی: ${esc(t.coach)}</p>`:''}${t.bio?`<p>${esc(t.bio)}</p>`:''}</article>`).join('')}</div>`;}
     if(tab==='news'){const ns=await notices();host.innerHTML=`<div class="section-title"><h2>اطلاعیه‌های رسمی</h2><span>${num(ns.length)} اطلاعیه</span></div>${ns.length?ns.map(n=>`<article class="panel announcement"><h3>${n.pinned?'📌 ':''}${esc(n.title)}</h3><small class="muted">${dateFa(n.created_at)}</small><p>${esc(n.body)}</p></article>`).join(''):'<div class="panel empty">هنوز اطلاعیه منتشر نشده.</div>'}`;}
     if(tab==='media'){
       const [ps,imgs]=await Promise.all([posts(),media()]);await config();const byPost=new Map();
       for(const f of imgs){const key=String(f.post_id);if(!byPost.has(key))byPost.set(key,[]);byPost.get(key).push(f);}
       const item=f=>f.media_type==='video'
         ?`<video controls preload="none" playsinline src="${esc(storage(f.file_path))}" aria-label="${esc(f.alt_text||'فیلم رسانه')}"></video>`
         :`<img src="${esc(storage(f.file_path))}" loading="lazy" decoding="async" alt="${esc(f.alt_text||'رسانه کالیگا')}">`;
       host.innerHTML=`<div class="section-title"><h2>رسانه کالیگا</h2><span>${num(ps.length)} پست</span></div><div class="media-grid">${ps.map(p=>{
         const files=(byPost.get(String(p.id))||[]).sort((a,b)=>(a.display_order||0)-(b.display_order||0));
         return `<article class="panel post" id="post-${esc(p.id)}">${files.length?`<div class="gallery" data-gallery><div class="gallery-media" data-image>${item(files[0])}</div>${files.length>1?`<div class="gallery-actions"><button data-move="-1" type="button" aria-label="رسانه قبلی">›</button><span data-counter>۱ / ${num(files.length)}</span><button data-move="1" type="button" aria-label="رسانه بعدی">‹</button></div>`:''}</div>`:''}<div class="caption"><h3>${p.pinned?'📌 ':''}${esc(p.title)}</h3><p>${esc(p.caption)}</p><div class="post-bottom"><small class="muted">${dateFa(p.created_at)}</small><button class="btn outline" data-share="${esc(p.id)}" type="button">اشتراک‌گذاری ↗</button></div></div></article>`}).join('')}</div>${!ps.length?'<div class="panel empty">پستی منتشر نشده.</div>':''}`;
       host.querySelectorAll('.post').forEach(post=>{
         const id=post.id.slice(5),files=(byPost.get(id)||[]).sort((a,b)=>(a.display_order||0)-(b.display_order||0));let at=0;
         post.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>{
           post.querySelector('.gallery-media video')?.pause();at=(at+files.length+Number(b.dataset.move))%files.length;
           post.querySelector('[data-image]').innerHTML=item(files[at]);post.querySelector('[data-counter]').textContent=num(at+1)+' / '+num(files.length);
         }));
         post.querySelector('[data-share]')?.addEventListener('click',async()=>{
           const url=new URL(location.href);url.hash='post-'+id;
           try{if(navigator.share)await navigator.share({title:post.querySelector('h3').textContent,url:String(url)});else if(navigator.clipboard)await navigator.clipboard.writeText(String(url));}catch(e){if(e?.name!=='AbortError')console.warn(e)}
         });
       });
     }
     if(tab==='profile'){await config();await sdk();host.innerHTML=`<div class="section-title"><h2>حساب و پیام‌های من</h2></div>`;const r=document.getElementById('kaliga-member-panel');if(r){r.hidden=false;host.append(r)}else{const n=document.createElement('div');n.id='kaliga-member-panel';host.append(n)}await ensureMember();}
     host.dataset.ready='yes';
   }catch(e){host.innerHTML=failure(e.message);host.querySelector('[data-retry]')?.addEventListener('click',()=>{host.dataset.ready='';this.render(tab,host)});}
 }};
}
