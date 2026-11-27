import {config,sdk} from './modules/utils.js';
const btn=document.getElementById('publish'),download=document.getElementById('download'),status=document.getElementById('status');
let prepared=null;
async function context(){
  const cfg=await config(),lib=await sdk();const db=lib.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);
  const {data,error}=await db.auth.getSession();if(error||!data?.session?.access_token)throw Error('ابتدا با حساب مدیر وارد پنل شوید.');
  return {db,token:data.session.access_token};
}
btn.disabled=true;
status.textContent='انتشار خودکار در میزبانی استاتیک فعال نیست؛ از دانلود فایل خروجی استفاده کنید.';

download.addEventListener('click',async()=>{download.disabled=true;status.textContent='در حال ساخت فایل عمومی امن...';try{
  const {db}=await context();const u=await db.auth.getUser();const uid=u.data?.user?.id;if(!uid)throw Error('نشست ورود مدیر معتبر نیست.');
  const adm=await db.from('gol_admins').select('user_id').eq('user_id',uid).maybeSingle();
  if(adm.error||adm.data?.user_id!==uid)throw Error('انتشار فقط با حساب مدیر مجاز است.');
  const read=async(table,columns)=>{const r=await db.from(table).select(columns).limit(1000);if(r.error)throw r.error;return r.data||[]};
  const [teams,matches,announcements,posts,media]=await Promise.all([
    read('season_1405_teams','id,name,short_name,city,coach,bio,logo_path,display_order'),
    read('season_1405_matches','id,home_team_id,away_team_id,week_number,match_number,match_date,kickoff_time,kickoff_at,venue,status,home_score,away_score,published,round_label,predictions_locked'),
    read('season_1405_announcements','id,title,body,pinned,created_at,published'),
    read('season_1405_posts','id,title,caption,pinned,created_at,published'),
    read('season_1405_post_media','post_id,file_path,media_type,display_order,alt_text')
  ]);
  if(!teams.length||!matches.length)throw Error('فهرست تیم‌ها یا مسابقات خالی است؛ خروجی ساخته نشد.');
  const visible=posts.filter(p=>p.published===true);const ids=new Set(visible.map(p=>p.id));
  const payload={schema:1,published_at:new Date().toISOString(),teams,matches:matches.filter(m=>m.published===true),announcements:announcements.filter(n=>n.published===true),posts:visible,media:media.filter(m=>ids.has(m.post_id))};
  const bytes=JSON.stringify(payload);if(bytes.length>3e6)throw Error('حجم خروجی غیرعادی است.');
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/json;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='public-1405.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
  status.textContent='✅ خروجی عمومی دانلود شد. این فایل را در unified-v2/data جایگزین public-1405.json کن.';
 }catch(e){status.textContent='❌ '+e.message;}finally{download.disabled=false;}});
