/* Kaliga 1405 • controlled public fixture publication.
   Loads only in the existing authenticated admin screen.
   No user data, prediction records or service-role credentials are exported. */
(() => {
  'use strict';
  const section=document.getElementById('tab-matches');
  if(!section)return;
  const $=id=>document.getElementById(id);
  const box=document.createElement('div');box.className='panel';
  box.innerHTML=`
    <h2>📤 انتشار عمومی برنامه و نتایج</h2>
    <p class="intro">بازی‌ها را مثل قبل در همین پنل و Supabase ویرایش کن. با انتشار، یک فایل بسیار سبک فقط شامل اطلاعات قابل نمایش تیم‌ها و مسابقات ساخته می‌شود. ورود، پیش‌بینی و امتیازدهی همچنان در Supabase هستند.</p>
    <div class="actions">
      <button id="kaliga-publish-auto" type="button" class="btn" disabled>انتشار خودکار (موقتاً غیرفعال)</button>
      <button id="kaliga-publish-download" type="button" class="btn ghost">دانلود فایل برای انتشار دستی</button>
      <a class="btn ghost" href="../data/matches-public.json" target="_blank" rel="noopener noreferrer">نمایش نسخه منتشرشده</a>
    </div>
    <div id="kaliga-publish-status" class="message" role="status" aria-live="polite">انتشار خودکار PHP در میزبانی جدید فعال نیست. فایل عمومی را دانلود و در مسیر 1405/data/matches-public.json نسخه سایت جایگزین کن.</div>
  `;
  section.prepend(box);
  const button=$('kaliga-publish-auto'),download=$('kaliga-publish-download'),status=$('kaliga-publish-status');
  const db=window.KaligaGol?.client;
  let busy=false,lastSnapshot=null;
  function state(message,good=true){status.textContent=message;status.className='message '+(good?'success':'error');}
  const fields='id,week_number,match_number,match_date,kickoff_time,kickoff_at,home_team_id,away_team_id,round_label,venue,status,home_score,away_score,published,predictions_locked';
  async function collect(){
    const session=await window.KaligaGol?.currentSession?.();
    if(!session?.access_token)throw new Error('برای انتشار باید به حساب مدیر وارد شده باشید.');
    // The admin page separately checks membership in gol_admins; the PHP endpoint
    // independently validates user + admin membership for every write.
    const [m,t]=await Promise.all([
      db.from('season_1405_matches').select(fields).eq('published',true).order('week_number',{ascending:true}).order('match_number',{ascending:true}).limit(500),
      db.from('season_1405_teams').select('id,name,logo_path').order('name',{ascending:true}).limit(100)
    ]);
    if(m.error)throw m.error;if(t.error)throw t.error;
    const matches=m.data||[],teams=t.data||[];
    if(matches.length===0||teams.length<2)throw new Error('بازی یا تیمی برای انتشار پیدا نشد.');
    const map=new Map(teams.map(x=>[x.id,x]));
    const problems=matches.filter(x=>!map.has(x.home_team_id)||!map.has(x.away_team_id));
    if(problems.length)throw new Error('تیم‌های برخی بازی‌ها با اطلاعات تیم‌ها تطبیق ندارند. فایل ناقص منتشر نمی‌شود.');
    const keys=new Set(),ids=new Set();
    for(const m of matches){
      if(!m.id||!Number.isInteger(Number(m.week_number))||!Number.isInteger(Number(m.match_number)))throw new Error('شناسه، هفته یا شماره بازی نامعتبر است.');
      const key=m.week_number+':'+m.match_number;
      if(keys.has(key)||ids.has(m.id))throw new Error('مسابقه تکراری در داده‌ها وجود دارد.');
      keys.add(key);ids.add(m.id);
    }
    // The file contains *only* whitelisted public fields, not member or admin information.
    const output={schema:1,ready:true,generated_at:new Date().toISOString(),
      teams:teams.map(x=>({id:x.id,name:x.name==='اومن'?'چالدشت':x.name,logo_path:x.logo_path||null,logo_url:x.logo_path?db.storage.from('kaliga-1405-media').getPublicUrl(x.logo_path).data.publicUrl:null})),
      matches:matches.map(x=>({id:x.id,week_number:Number(x.week_number),match_number:Number(x.match_number),
        match_date:x.match_date,kickoff_time:x.kickoff_time||null,kickoff_at:x.kickoff_at||null,
        home_team_id:x.home_team_id,away_team_id:x.away_team_id,round_label:x.round_label||'',venue:x.venue||'',
        status:x.status,home_score:x.home_score===null?null:Number(x.home_score),
        away_score:x.away_score===null?null:Number(x.away_score),published:true,predictions_locked:!!x.predictions_locked}))};
    return {output,accessToken:session.access_token};
  }
  function saveFile(snapshot){
    const blob=new Blob([JSON.stringify(snapshot,null,2)],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='matches-public.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  async function publish({automatic=false}={}){
    if(automatic){state("انتشار خودکار در میزبانی استاتیک فعال نیست؛ فایل را دانلود و جایگزین کن.",false);return {ok:false};}
    if(busy)return {ok:false};
    busy=true;button.disabled=download.disabled=true;
    try{
      state('در حال دریافت و تطبیق بازی‌ها از Supabase...');
      const {output,accessToken}=await collect();lastSnapshot=output;
      if(!automatic){saveFile(output);state(`نسخه عمومی ${output.matches.length} بازی دانلود شد. فایل را در مسیر 1405/data/matches-public.json نسخه سایت جایگزین و منتشر کن.`);return {ok:true,manual:true};}
    }catch(error){
      state('⚠️ '+(error.message||'خطا در انتشار')+'؛ اطلاعات داخل Supabase محفوظ‌اند. اتصال Supabase را بررسی کن و دوباره فایل خروجی را بگیر.',false);
      return {ok:false,error};
    }finally{busy=false;button.disabled=true;download.disabled=false;}
  }
  button.disabled=true;
  download.onclick=()=>publish({automatic:false});
  window.KALIGA_PUBLISH_MATCHES=publish;
})();
