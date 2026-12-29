(()=>{
 const root=document.getElementById('parentAttendance'),status=document.getElementById('parentAttendanceStatus'),content=document.getElementById('parentAttendanceRows');
 const refreshButton=document.getElementById('parentAttendanceRefresh'),logoutButton=document.getElementById('parentAttendanceLogout');
 const flowKey='xisong-parent-signin',sessionKey='xisong-parent-session-v1';
 const endpoint='https://script.google.com/macros/s/AKfycbyo3sYe-g2pTz5I7TBYchMLA0dsAxuM2bKeaOIAkhQ30AOLEjHQFkcFavihKR9RF6cBug/exec';
 const lineBlocked=Boolean(window.xisongLineBrowser);
 let session,account='',version=0;
 const activeRequests=new Set();
 const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const loginButton=element('button','使用 Google 帳號登入');
 loginButton.type='button';
 document.getElementById('parentGoogleLogin').replaceChildren(loginButton);
 const notice=element('p','若從 LINE 開啟後無法登入，請選擇「以預設瀏覽器開啟」，再使用 Safari 或 Chrome。');
 root.insertBefore(notice,status);
 function cancelRequests(){for(const controller of activeRequests)controller.abort();activeRequests.clear();}
 function clearSession(){
  session=undefined;account='';content.replaceChildren();
  try{sessionStorage.removeItem(sessionKey);}catch{}
  logoutButton.hidden=true;
 }
 function reveal(){
  if(location.hash!=='#attendance-info')location.hash='attendance-info';
  root.scrollIntoView({block:'start'});
 }
 function saveSession(data){
  if(typeof data.session!=='string'||!/^[a-f0-9-]{72}$/.test(data.session))throw Error('登入回應不完整，請重新登入。');
  session=data.session;account=typeof data.email==='string'?data.email:'';
  try{sessionStorage.setItem(sessionKey,JSON.stringify({session,email:account,expires:Date.now()+1800000}));}catch{}
  logoutButton.hidden=false;
 }
 async function request(action,fields={}){
  const requestSession=Object.prototype.hasOwnProperty.call(fields,'session')?fields.session:session;
  const controller=new AbortController();activeRequests.add(controller);
  const timeout=setTimeout(()=>controller.abort(),35000);
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',cache:'no-store',signal:controller.signal,body:JSON.stringify({action,session:requestSession,...fields})});
   if(!r.ok)throw Error('家長查詢連線失敗，請按重新整理重試。');
   let data;try{data=await r.json();}catch{throw Error('查詢服務未回傳資料，請稍後重試。');}
   if(!data||typeof data!=='object')throw Error('查詢回應不完整，請稍後重試。');
   if(data.error){
    if(data.error==='sign_in_required'&&requestSession===session)clearSession();
    const messages={parent_unmapped:'登入帳號未登記親子對應，請確認選用已提供給教練的家長 Email。',forbidden:'Google 帳號驗證未通過，請重新登入。',sign_in_required:'登入已失效，請重新登入 Google 帳號。',request_failed:'家長資料讀取失敗，請按重新整理；若仍失敗請將此訊息告訴教練。',invalid_request:'登入資料不完整，請重新登入。'};
    throw Error(messages[data.error]||'家長查詢暫時無法使用，請稍後重試。');
   }
   return data;
  }catch(error){
   if(error.name==='AbortError')throw Error('讀取超過 35 秒，請按重新整理重試。若從 LINE 開啟，請改用 Safari 或 Chrome。');
   if(error instanceof TypeError)throw Error('網路或瀏覽器未能連上查詢服務，請使用 Safari 或 Chrome 重新開啟。');
   throw error;
  }finally{clearTimeout(timeout);activeRequests.delete(controller);}
 }
 function examTime(value){
  if(value===null||value===undefined||value==='')return '—';
  const cents=Number(value);
  if(!Number.isFinite(cents))return '—';
  return Math.floor(cents/6000)+':'+((cents%6000)/100).toFixed(2).padStart(5,'0');
 }
 function render(data){
  if(!Array.isArray(data.children)||!data.children.length)throw Error('此帳號未取得孩子的資料，請重新登入並核對家長 Email。');
  for(const child of data.children)if(!child||!Array.isArray(child.rows))throw Error('孩子資料回應不完整，請重新整理。');
   status.textContent=(account?'已登入：'+account+'｜':'')+data.weekStart+' 至 '+data.weekEnd+'｜當週專長差勤扣分';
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
   const heading=element('h3','本週訓練課表');
   content.prepend(heading);
   const schedule=element('div','');heading.after(schedule);
   const rows=data.training||[];
   if(!rows.length)schedule.textContent='目前尚無可查閱的當週課表。';
   for(const group of new Set(rows.map(row=>row[0]))){
    schedule.append(element('h4',group));
    const wrapper=element('div','');wrapper.className='table-wrap';
    const table=element('table',''), header=table.createTHead().insertRow();
    for(const label of ['日期','晨操','專項訓練'])header.append(element('th',label));
    const body=table.createTBody();
    for(const row of rows.filter(row=>row[0]===group)){
     const tr=body.insertRow();
     for(const value of row.slice(1)){const cell=tr.insertCell();cell.textContent=value;cell.style.whiteSpace='pre-line';}
    }
    wrapper.append(table);schedule.append(wrapper);
   }
 }
 async function refresh(){
  const current=++version;cancelRequests();content.replaceChildren();reveal();
  if(!session){status.textContent='請先使用已登記的家長 Google 帳號登入。';return;}
  status.textContent='已登入，正在讀取孩子的差勤與術科成績，請稍候…';refreshButton.disabled=true;
  try{const data=await request('parent.attendance');if(current!==version)return;render(data);}
  catch(error){if(current===version){content.replaceChildren();status.textContent=error.message;}}
  finally{if(current===version)refreshButton.disabled=false;}
 }
 const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 async function startLogin(){
  if(lineBlocked){status.textContent='請複製上方網址，改用 Safari 或 Chrome 登入。';return;}
  ++version;cancelRequests();clearSession();reveal();status.textContent='正在前往 Google 驗證帳號…';loginButton.disabled=true;
  try{
   const verifier=encode(crypto.getRandomValues(new Uint8Array(32))),state=encode(crypto.getRandomValues(new Uint8Array(32)));
   const challenge=encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
   sessionStorage.setItem(flowKey,JSON.stringify({state,verifier,created:Date.now()}));
   const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
   url.search=new URLSearchParams({client_id:'724575578653-0h3khvta20slmhrcp3dj5mn8g973k543.apps.googleusercontent.com',redirect_uri:'https://ahi0128.github.io/xisong-cycling-workstation/',response_type:'code',scope:'openid email',state,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'});
   location.assign(url.href);
  }catch{status.textContent='無法啟動 Google 登入。請以 Safari 或 Chrome 開啟，並允許此網站使用工作階段儲存。';loginButton.disabled=false;}
 }
 async function restore(){
  if(lineBlocked){clearSession();loginButton.disabled=true;refreshButton.hidden=true;status.textContent='請改用 Safari 或 Chrome 查詢孩子資料。';return;}
  refreshButton.hidden=false;logoutButton.hidden=true;
  const params=new URLSearchParams(location.search);
  if(params.has('code')||params.has('error')){
   const current=++version;cancelRequests();clearSession();reveal();
   let flow=null;try{flow=JSON.parse(sessionStorage.getItem(flowKey)||'null');sessionStorage.removeItem(flowKey);}catch{}
   const code=params.get('code'),state=params.get('state'),error=params.get('error');
   for(const key of ['code','state','error','error_description','scope','authuser','prompt','iss'])params.delete(key);
   history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+'#attendance-info');
   if(!flow||flow.state!==state||typeof flow.verifier!=='string'||!Number.isFinite(flow.created)||Date.now()-flow.created<0||Date.now()-flow.created>600000){status.textContent='登入驗證已失效，請重新按 Google 登入。';return;}
   if(error||!code){status.textContent='Google 登入未完成，請重新登入。';return;}
   status.textContent='Google 驗證完成，正在核對親子帳號…';
   try{const data=await request('parent.login',{code,verifier:flow.verifier});if(current!==version)return;saveSession(data);await refresh();}
   catch(err){if(current===version)status.textContent=err.message;}
   return;
  }
  try{
   const saved=JSON.parse(sessionStorage.getItem(sessionKey)||'null');
   if(saved&&/^[a-f0-9-]{72}$/.test(saved.session)&&Number.isFinite(saved.expires)&&saved.expires>Date.now()&&saved.expires<=Date.now()+1800000){session=saved.session;account=typeof saved.email==='string'?saved.email:'';logoutButton.hidden=false;await refresh();}
   else clearSession();
  }catch{clearSession();status.textContent='請使用已登記的家長 Google 帳號登入。';}
 }
 loginButton.onclick=()=>void startLogin();
 refreshButton.onclick=()=>void refresh();
 logoutButton.onclick=()=>{
  const previous=session;++version;cancelRequests();clearSession();refreshButton.disabled=false;
  status.textContent='已登出，畫面上的孩子資料已清除。';
  if(previous)request('parent.logout',{session:previous}).catch(()=>{});
 };
 void restore();
})();