import {intro,loading,esc,failure,loadScript} from './utils.js';
import {mountLegacyArchive} from './archive-legacy.js';
let archivePromise, legacy;
const data=()=>archivePromise ||= fetch('./data/archive-1404.json').then(r=>{if(!r.ok)throw Error('فایل آرشیو دریافت نشد');return r.json()}).catch(e=>{archivePromise=null;throw e});
let interactiveLoaded=false;
export async function create(){return {async render(tab,host){
  host.innerHTML=loading();
  try{
    const D=await data();window.KALIGA_1404=D;
    let app=document.getElementById('v2-archive-app');
    if(!app){
      app=document.createElement('div');app.id='v2-archive-app';app.className='legacy-archive';
      const details=document.createElement('dialog');details.id='v2-details-dialog';details.className='dialog';details.innerHTML='<button class="dialog-close" aria-label="بستن" type="button">×</button><div id="v2-details-content"></div>';
      const image=document.createElement('dialog');image.id='v2-image-dialog';image.className='image-dialog';image.innerHTML='<button class="dialog-close" aria-label="بستن" type="button">×</button><img id="v2-dialog-image" alt="تصویر تیم">';
      document.body.append(details,image);
    }
    host.replaceChildren(app);
    if(!legacy)legacy=mountLegacyArchive();
    if(tab==='home'){
      const main=document.createElement('section');main.innerHTML=intro('فصل اول؛ آرشیو کامل','کالیگا <em>۱۴۰۴</em>','نتایج، جدول نهایی، آمار بازیکنان و خاطرات فصل اول.')+`<div class="stats"><span class="metric">${D.summary.matches} مسابقه</span><span class="metric">${D.summary.goals} گل ثبت‌شده</span></div><div class="section-title"><h2>آرشیو فصل اول</h2></div><div class="quick-grid">${[['matches','⚽','مسابقات و جزئیات'],['standings','🏆','جدول نهایی'],['teams','👕','تیم‌ها و عکس‌ها'],['stats','📈','گلزنان و کارت‌ها'],['media','📷','رسانه و ویدئو']].map(([id,ic,label])=>`<a class="quick-card" href="?season=1404&tab=${id}" data-go="1404:${id}"><span class="q-icon">${ic}</span><strong>${label}</strong></a>`).join('')}</div>`;
      host.replaceChildren(main);
      // Keep legacy output in a detached alive container for later tab visits.
      if(!document.getElementById('v2-archive-parking')){const park=document.createElement('div');park.id='v2-archive-parking';park.hidden=true;document.body.append(park)}
      document.getElementById('v2-archive-parking').append(app);
    }else{
      legacy.show(tab);
      if(tab==='teams'&&!interactiveLoaded){
        interactiveLoaded=true;
        const link=document.createElement('link');link.rel='stylesheet';link.href='../1404/numberone-interactive.css?v=1';document.head.append(link);
        await loadScript('../1404/numberone-interactive.js?v=1');
      }
    }
    host.dataset.ready='';
  }catch(e){host.innerHTML=failure(e.message);host.querySelector('[data-retry]')?.addEventListener('click',()=>this.render(tab,host))}
}};}
