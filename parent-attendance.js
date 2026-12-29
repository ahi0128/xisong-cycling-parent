(()=>{
 const root=document.getElementById('parentAttendance'),status=document.getElementById('parentAttendanceStatus'),content=document.getElementById('parentAttendanceRows');
 let session,version=0;
 const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
 async function request(action,fields={}){
  const r=await fetch("https://script.google.com/macros/s/AKfycbyo3sYe-g2pTz5I7TBYchMLA0dsAxuM2bKeaOIAkhQ30AOLEjHQFkcFavihKR9RF6cBug/exec",{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',body:JSON.stringify({action,session,...fields})});
  if(!r.ok)throw Error('暫時無法連線，請稍後重試。');
  const data=await r.json();
  if(data.error){
   if(data.error==='sign_in_required'){session=undefined;content.replaceChildren();document.getElementById('parentAttendanceRefresh').hidden=true;document.getElementById('parentAttendanceLogout').hidden=true;}
   throw Error(({parent_unmapped:'此帳號尚未登記家長與學生對應，請聯繫教練。',forbidden:'帳號驗證未通過，請重新登入。',sign_in_required:'請登入 Google 帳號。'})[data.error]||'家長查詢服務尚未完成部署或暫時無法使用。');
  }
  return data;
 }
 function examTime(value){
  if(value===null||value===undefined||value==='')return '—';
  const cents=Number(value);
  if(!Number.isFinite(cents))return '—';
  return Math.floor(cents/6000)+':'+((cents%6000)/100).toFixed(2).padStart(5,'0');
 }
 async function refresh(){
  const current=++version;status.textContent='正在讀取差勤與術科成績…';content.replaceChildren();
  try{
   const data=await request('parent.attendance');
   if(current!==version)return;
   status.textContent=data.weekStart+' 至 '+data.weekEnd+'｜當週專長差勤扣分';
   for(const child of data.children){
    const section=element('section','');section.append(element('h3',child.name),element('p','當週扣分合計 '+child.deduction+' 分'));
    if(!child.rows.length)section.append(element('p','本週尚無差勤登錄。'));
    else{
     const wrap=element('div','');wrap.className='table-wrap';
     const table=element('table',''),head=element('thead',''),tr=element('tr','');
     for(const label of ['日期','時段','差勤','請假事由','扣分'])tr.append(element('th',label));
     head.append(tr);table.append(head);
     const body=element('tbody','');
     for(const row of child.rows){const line=element('tr','');for(const value of [row.date,row.period,row.status,row.reason||'—',row.deduction])line.append(element('td',String(value)));body.append(line);}
     table.append(body);wrap.append(table);section.append(wrap);
    }
    section.append(element('h4','已確認術科成績'));
    if(child.examError)section.append(element('p','術科成績暫時無法載入，請稍後重新整理。'));
    else if(!Array.isArray(child.exams))section.append(element('p','術科查詢功能等待服務更新。'));
    else if(!child.exams.length)section.append(element('p','目前尚無已確認的術科成績。'));
    else{
     const wrap=element('div','');wrap.className='table-wrap';
     const table=element('table',''),head=element('thead',''),labels=element('tr','');
     for(const title of ['測驗日期','項目','狀態','原始時間','術科分數','差勤扣分','扣分後成績','差勤評分期間'])labels.append(element('th',title));
     head.append(labels);table.append(head);
     const body=element('tbody','');
     for(const exam of child.exams){
      const row=element('tr','');
      for(const value of [exam.date,exam.event==='sprint'?'300 公尺上坡衝刺':'中央社區爬坡',exam.status,examTime(exam.time),exam.score??'—',exam.deduction,exam.total??'—',exam.start+' 至 '+exam.end])row.append(element('td',String(value)));
      body.append(row);
     }
     table.append(body);wrap.append(table);section.append(wrap);
    }
    content.append(section);
   }
  }catch(e){if(current===version)status.textContent=e.message;}
 }
 async function login(response){
  content.replaceChildren();status.textContent='正在驗證家長帳號…';
  try{const data=await request('parent.login',{credential:response.credential});session=data.session;document.getElementById('parentAttendanceRefresh').hidden=false;document.getElementById('parentAttendanceLogout').hidden=false;await refresh();}catch(e){status.textContent=e.message;}
 }
 document.getElementById('parentAttendanceRefresh').onclick=refresh;
 document.getElementById('parentAttendanceLogout').onclick=()=>{
  const previous=session;session=undefined;++version;content.replaceChildren();status.textContent='已登出。';
  document.getElementById('parentAttendanceRefresh').hidden=true;document.getElementById('parentAttendanceLogout').hidden=true;
  request('parent.logout',{session:previous}).catch(()=>{});
 };
 function init(){
  if(!window.google?.accounts?.id){status.textContent='Google 登入服務無法載入，請重新整理。';return;}
  google.accounts.id.initialize({client_id:"724575578653-0h3khvta20slmhrcp3dj5mn8g973k543.apps.googleusercontent.com",callback:login});
  google.accounts.id.renderButton(document.getElementById('parentGoogleLogin'),{theme:'outline',size:'large',text:'signin_with'});
 }
 if(window.google?.accounts?.id)init();else window.addEventListener('load',init,{once:true});
})();