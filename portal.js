// 家長頁：登入前只有這個外殼。隊費、月報、課表與差勤都在登入後由後端回傳，不可寫進這個公開 repo。
function stackTable(table) {
 const labels = [...table.tHead?.rows[0]?.cells || []].map(cell => cell.textContent);
 for (const row of table.tBodies[0]?.rows || []) [...row.cells].forEach((cell, i) => { if (labels[i]) cell.dataset.label = labels[i]; });
 table.classList.add('stack');
 return table;
}

(()=>{
 const $=id=>document.getElementById(id);
 const flowKey='xisong-parent-signin',sessionKey='xisong-parent-session-v1',noticeKey='xisong-parent-notice';
 const endpoint='https://script.google.com/macros/s/AKfycbyo3sYe-g2pTz5I7TBYchMLA0dsAxuM2bKeaOIAkhQ30AOLEjHQFkcFavihKR9RF6cBug/exec';
 const sessionLife=1800000;
 const loginButton=$('parentLoginButton'),loginStatus=$('parentLoginStatus');
 let session,account='';
 const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const taipeiToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());

 // 登出或逾時：清掉登入資料並重新載入，畫面上的內容一併移除。
 function lock(message){
  session=undefined;
  try{sessionStorage.removeItem(sessionKey);sessionStorage.setItem(noticeKey,message);}catch{}
  $('portal').replaceChildren();$('parentAccount').hidden=true;$('parentLogin').hidden=false;
  loginStatus.textContent=message;
  location.reload();
 }
 async function request(action,fields={}){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),35000);
  try{
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},credentials:'omit',cache:'no-store',signal:controller.signal,body:JSON.stringify({action,session,...fields})});
   if(!r.ok)throw Error('連線失敗，請重新整理重試。');
   let data;try{data=await r.json();}catch{throw Error('查詢服務未回傳資料，請稍後重試。');}
   if(!data||typeof data!=='object')throw Error('查詢回應不完整，請稍後重試。');
   if(data.error){
    const messages={parent_unmapped:'這個帳號尚未登記為家長，請確認選用已提供給教練的 Google 帳號。',forbidden:'Google 帳號驗證未通過，請重新登入。',sign_in_required:'登入已失效，請重新登入。',portal_not_configured:'家長頁內容尚未設定完成，請通知教練。',request_failed:'資料讀取失敗，請重新整理；若仍失敗請將此訊息告訴教練。',invalid_request:'登入資料不完整，請重新登入。'};
    const error=Error(messages[data.error]||'查詢暫時無法使用，請稍後重試。');
    error.signedOut=['sign_in_required','parent_unmapped'].includes(data.error);
    throw error;
   }
   return data;
  }catch(error){
   if(error.name==='AbortError')throw Error('讀取超過 35 秒，請重新整理重試。');
   if(error instanceof TypeError)throw Error('無法連上查詢服務，請使用 Safari 或 Chrome 重新開啟。');
   throw error;
  }finally{clearTimeout(timeout);}
 }

 function examTime(value){
  if(value===null||value===undefined||value==='')return '—';
  const cents=Number(value);
  if(!Number.isFinite(cents))return '—';
  return Math.floor(cents/6000)+':'+((cents%6000)/100).toFixed(2).padStart(5,'0');
 }
 function renderAttendance(data){
  if(!Array.isArray(data.children)||!data.children.length)throw Error('此帳號未取得孩子的資料，請重新登入並核對家長 Email。');
  for(const child of data.children)if(!child||!Array.isArray(child.rows))throw Error('孩子資料回應不完整，請重新整理。');
  const content=$('parentAttendanceRows');
  content.replaceChildren();
  $('parentAttendanceStatus').textContent=data.weekStart+' 至 '+data.weekEnd+'｜當週專長差勤扣分';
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
 }
 function renderTraining(rows){
  const schedule=$('trainingRows'),home=document.querySelector('#home-training .home-body');
  schedule.replaceChildren();home.replaceChildren();
  if(!rows.length)schedule.textContent='目前尚無當週課表。';
  for(const group of new Set(rows.map(row=>row[0]))){
   schedule.append(element('h3',group));
   const wrapper=element('div','');wrapper.className='tablewrap';
   const table=element('table',''),header=table.createTHead().insertRow();
   for(const label of ['日期','晨操','專項訓練'])header.append(element('th',label));
   const body=table.createTBody();
   for(const row of rows.filter(row=>row[0]===group)){
    const tr=body.insertRow();
    for(const value of row.slice(1)){const cell=tr.insertCell();cell.textContent=value;cell.style.whiteSpace='pre-line';}
   }
   wrapper.append(stackTable(table));schedule.append(wrapper);
  }
  const today=taipeiToday(),list=element('ul','');
  for(const [group,day,morning,main] of rows)if(day===today){
   const item=element('li','');item.append(element('b',group+'：'),[morning,main].map(text=>text.replaceAll('\n','／')).join('／'));list.append(item);
  }
  home.append(list.children.length?list:element('p','今天沒有列出共同課表。'));
 }
 async function refreshAttendance(){
  const button=$('parentAttendanceRefresh'),status=$('parentAttendanceStatus');
  button.disabled=true;status.textContent='正在讀取孩子的差勤與術科成績，請稍候…';
  try{const data=await request('parent.attendance');renderTraining(data.training||[]);renderAttendance(data);}
  catch(error){
   if(error.signedOut){lock(error.message);return;}
   $('parentAttendanceRows').replaceChildren();status.textContent=error.message;
   if(!$('trainingRows').querySelector('table'))$('trainingRows').textContent='課表暫時無法載入，請到差勤區按「重新整理」。';
   const home=document.querySelector('#home-training .home-body');
   if(!home.querySelector('li'))home.textContent='課表暫時無法載入。';
  }finally{button.disabled=false;}
 }
 // 每日一讀是公開的新知內容，不放在後端的 ParentPortal.html，由這裡加進選單與首頁。
 function addDailyRead(){
  const link=element('a','每日一讀');link.href='#daily-read';document.querySelector('.parent-nav').append(link);
  const panel=element('section','');panel.id='daily-read';panel.className='card parent-panel';panel.hidden=true;$('portal').append(panel);
  const card=element('section',''),body=element('div','載入中…'),more=element('a','閱讀全文');
  card.className='card';body.className='home-body';more.className='more';more.href='#daily-read';
  card.append(element('h2','每日一讀'),body,more);document.querySelector('.home-grid').prepend(card);
  window.dailyRead.index().then(([latest])=>{
   if(!latest){body.textContent='目前還沒有文章。';return;}
   body.replaceChildren(element('p',window.dailyRead.day(latest.date)+'｜'+latest.category),element('p',latest.title));
   body.lastChild.style.fontWeight='700';
  }).catch(()=>{body.textContent='暫時無法載入。';});
  let mounted=false;
  const show=()=>{if(location.hash==='#daily-read'&&!mounted){mounted=true;void window.dailyRead.mount(panel);}};
  window.addEventListener('hashchange',show);show();
 }
 async function open(expires){
  loginButton.hidden=true;loginStatus.textContent='登入完成，正在載入家長頁…';
  let portal;
  try{portal=await request('parent.portal');}
  catch(error){
   if(error.signedOut){try{sessionStorage.removeItem(sessionKey);}catch{}session=undefined;}
   loginButton.hidden=false;loginStatus.textContent=error.message;return;
  }
  $('portal').innerHTML=portal.html;
  addDailyRead();
  $('parentLogin').hidden=true;$('parentAccount').hidden=false;
  $('parentAccountName').textContent='已登入：'+account;
  $('parentAttendanceRefresh').onclick=()=>void refreshAttendance();
  setTimeout(()=>lock('登入已超過 30 分鐘，請重新登入。'),Math.max(0,expires-Date.now()));
  // 手機休眠會讓計時器延後，回到頁面時再核對一次。
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&Date.now()>=expires)lock('登入已超過 30 分鐘，請重新登入。');});
  initPortal(portal);
  void refreshAttendance();
 }

 const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 async function startLogin(){
  loginStatus.textContent='正在前往 Google 驗證帳號…';loginButton.disabled=true;
  try{
   const verifier=encode(crypto.getRandomValues(new Uint8Array(32))),state=encode(crypto.getRandomValues(new Uint8Array(32)));
   const challenge=encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
   sessionStorage.setItem(flowKey,JSON.stringify({state,verifier,created:Date.now(),hash:location.hash}));
   const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
   url.search=new URLSearchParams({client_id:'724575578653-0h3khvta20slmhrcp3dj5mn8g973k543.apps.googleusercontent.com',redirect_uri:'https://ahi0128.github.io/xisong-cycling-workstation/',response_type:'code',scope:'openid email',state,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'});
   location.assign(url.href);
  }catch{loginStatus.textContent='無法啟動 Google 登入。請以 Safari 或 Chrome 開啟，並允許此網站使用工作階段儲存。';loginButton.disabled=false;}
 }
 async function restore(){
  if(window.xisongLineBrowser){loginButton.disabled=true;loginStatus.textContent='請改用 Safari 或 Chrome 開啟。';return;}
  const params=new URLSearchParams(location.search);
  if(params.has('code')||params.has('error')){
   let flow=null;try{flow=JSON.parse(sessionStorage.getItem(flowKey)||'null');sessionStorage.removeItem(flowKey);}catch{}
   const code=params.get('code'),state=params.get('state'),error=params.get('error');
   for(const key of ['code','state','error','error_description','scope','authuser','prompt','iss'])params.delete(key);
   const hash=typeof flow?.hash==='string'&&/^#[a-z-]+$/.test(flow.hash)?flow.hash:'';
   history.replaceState(null,'',location.pathname+(params.toString()?'?'+params:'')+hash);
   if(!flow||flow.state!==state||typeof flow.verifier!=='string'||!Number.isFinite(flow.created)||Date.now()-flow.created<0||Date.now()-flow.created>600000){loginStatus.textContent='登入驗證已失效，請重新登入。';return;}
   if(error||!code){loginStatus.textContent='Google 登入未完成，請重新登入。';return;}
   loginButton.hidden=true;loginStatus.textContent='Google 驗證完成，正在核對帳號…';
   try{
    const data=await request('parent.login',{code,verifier:flow.verifier});
    if(typeof data.session!=='string'||!/^[a-f0-9-]{72}$/.test(data.session))throw Error('登入回應不完整，請重新登入。');
    session=data.session;account=typeof data.email==='string'?data.email:'';
    const expires=Date.now()+sessionLife;
    try{sessionStorage.setItem(sessionKey,JSON.stringify({session,email:account,expires}));}catch{}
    await open(expires);
   }catch(failure){loginButton.hidden=false;loginStatus.textContent=failure.message;}
   return;
  }
  let saved=null;
  try{
   saved=JSON.parse(sessionStorage.getItem(sessionKey)||'null');
   loginStatus.textContent=sessionStorage.getItem(noticeKey)||'';sessionStorage.removeItem(noticeKey);
  }catch{}
  if(saved&&/^[a-f0-9-]{72}$/.test(saved.session)&&Number.isFinite(saved.expires)&&saved.expires>Date.now()&&saved.expires<=Date.now()+sessionLife){
   session=saved.session;account=typeof saved.email==='string'?saved.email:'';await open(saved.expires);
  }else try{sessionStorage.removeItem(sessionKey);}catch{}
 }
 loginButton.onclick=()=>void startLogin();
 $('parentLogout').onclick=async()=>{
  $('parentLogout').disabled=true;
  await Promise.race([request('parent.logout').catch(()=>{}),new Promise(done=>setTimeout(done,3000))]);
  lock('已登出。');
 };
 void restore();
})();

function initPortal(portal){
const taipeiToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
function appendOfficialSchedule(cell, details) {
 if (!Array.isArray(details?.entries) || !details.entries.length) return;
 const intro = document.createElement('small');
 intro.style.display = 'block';
 intro.textContent = '官方自由車分項（非車隊出賽名單）';
 const schedule = document.createElement('ul');
 schedule.style.cssText = 'margin: .25em 0 .5em; padding-inline-start: 1.25em';
 for (const entry of details.entries) {
  if (typeof entry !== 'string' || !entry) continue;
  const item = document.createElement('li');
  item.textContent = entry;
  schedule.append(item);
 }
 cell.append(intro,schedule);
 try {
  const url = new URL(details.source);
  if (url.protocol !== 'https:') return;
  const source = document.createElement('a');
  source.href = url.href;
  source.textContent = '官方自由車技術手冊';
  cell.append(source);
 } catch { /* No verified source link. */ }
}
(()=>{
 const list=document.getElementById('team-events');
 let pending=false;
 async function readTeamEvents(){
  const urls=[
   'https://raw.githubusercontent.com/ahi0128/xisong-cycling-parent/main/team-races.json?v='+Date.now(),
   './team-races.json'
  ];
  for(const url of urls){
   try{
    const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!response.ok)continue;
    const {events}=await response.json();
    if(Array.isArray(events))return events;
   }catch{}
  }
  throw new Error('Team race feed unavailable');
 }
 async function refreshTeamEvents(){
 if(location.hash!=='#team-calendar'||document.hidden||pending)return;
 pending=true;
 try{
  const events=await readTeamEvents();
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
  const upcoming=events.filter(event=>(event.end||event.start)>=today).sort((a,b)=>a.start.localeCompare(b.start));
  list.textContent=upcoming.length?'':'目前尚無已公告的車隊參賽行程。';
  if(!upcoming.length)return;
  const table=document.createElement('table');
  table.style.width='100%';
  const head=table.createTHead().insertRow();
  for(const label of ['日期','賽事','地點']){
   const cell=document.createElement('th');cell.scope='col';cell.textContent=label;head.append(cell);
  }
  const body=table.createTBody();
  for(const event of upcoming){
   const row=body.insertRow();
   row.insertCell().textContent=event.end&&event.end!==event.start?event.start+' 至 '+event.end:event.start;
   const name=row.insertCell();
   name.textContent=event.title;
   appendOfficialSchedule(name,event.scheduleDetails);
   row.insertCell().textContent=event.venue||'待公告';
  }
  list.append(stackTable(table));
 }catch{list.textContent='暫時無法載入車隊賽程，請連線後重新整理。'}
 finally{pending=false}
 }
 window.addEventListener('hashchange',refreshTeamEvents);
 document.addEventListener('visibilitychange',refreshTeamEvents);
 refreshTeamEvents();
})();

const parentGroups=[
 {home:'#home',panels:['home']},
 {home:'#team-dues',panels:['team-dues','monthly-reports'],tabs:{'team-dues':'隊費說明','monthly-reports':'收支月報'}},
 {home:'#training',panels:['training','attendance-info'],together:true},
 {home:'#daily-read',panels:['daily-read']},
 {home:'#team-calendar',panels:['team-calendar','race-calendar','international-calendar'],tabs:{'team-calendar':'車隊參賽','race-calendar':'國內賽事','international-calendar':'國際賽事'}}
];
function showParentPanel(){
 const fragment=location.hash.slice(1);
 const group=parentGroups.find(item=>item.panels.includes(fragment))||parentGroups[0];
 const selected=group.panels.includes(fragment)?fragment:group.panels[0];
 for(const item of parentGroups)for(const id of item.panels){
  document.getElementById(id).hidden=item!==group||(!group.together&&id!==selected);
 }
 for(const link of document.querySelectorAll('.parent-nav a')){
  if(link.hash===group.home)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
 const sub=document.getElementById('sub-nav');
 sub.replaceChildren();
 sub.hidden=!group.tabs;
 for(const [id,label] of Object.entries(group.tabs||{})){
  const link=document.createElement('a');
  link.href='#'+id;link.textContent=label;
  if(id===selected)link.setAttribute('aria-current','page');
  sub.append(link);
 }
 if(group.together&&selected!==group.panels[0])document.getElementById(selected).scrollIntoView();
 else window.scrollTo(0,0);
}
window.addEventListener('hashchange',showParentPanel);
showParentPanel();
(()=>{
 const panel=document.getElementById('international-calendar');
 const list=document.getElementById('international-events');
 let loading=false;
 async function refresh(){
  if(panel.hidden||document.hidden||loading)return;
  loading=true;
  try{
   const response=await fetch('https://ahi0128.github.io/xisong-cycling-workstation/international-races.json',{cache:'no-store'});
   if(!response.ok)throw new Error();
   const {events}=await response.json();
   const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
   const upcoming=events.filter(event=>(event.end||event.start)>=today).sort((a,b)=>a.start.localeCompare(b.start));
   if(!upcoming.length){list.textContent='目前沒有已公告的即將舉行賽事。';return}
   const table=document.createElement('table');
   const header=table.createTHead().insertRow();
   for(const label of ['比賽日期','賽事','地點','直播','官方資訊']){
    const cell=document.createElement('th');
    cell.scope='col';cell.textContent=label;header.append(cell);
   }
   const body=table.createTBody();
   for(const event of upcoming){
    const row=body.insertRow();
    row.insertCell().textContent=event.end&&event.end!==event.start?event.start+' 至 '+event.end:event.start;
    row.insertCell().textContent=[event.title,event.discipline,event.status].filter(Boolean).join(' · ');
    row.insertCell().textContent=event.venue||'待公告';
    for(const [url,label,missing] of [[event.liveUrl,'觀看直播','待公告'],[event.source,'官方賽程','—']]){
     const cell=row.insertCell();
     if(typeof url!=='string'||!/^https:\/\//i.test(url)){cell.textContent=missing;continue}
     const link=document.createElement('a');
     link.href=url;link.textContent=label;link.target='_blank';link.rel='noopener noreferrer';
     cell.append(link);
    }
   }
   list.replaceChildren(stackTable(table));
  }catch{list.textContent='暫時無法載入國際賽程，請重新整理。'}
  finally{loading=false}
 }
 window.addEventListener('hashchange',refresh);
 document.addEventListener('visibilitychange',refresh);
 refresh();
})();

(async () => {
 const list = document.getElementById('race-events');
 try {
  const response = await fetch('./races.json', {cache:'no-store'});
  if (!response.ok) throw new Error('無法載入賽程');
  const {events} = await response.json();
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
  const upcoming = events.filter(event => (event.end || event.start) >= today)
   .sort((a,b) => a.start.localeCompare(b.start));
  list.textContent = upcoming.length ? '' : '目前沒有已核實的近期賽程。';
  if (!upcoming.length) return;
  const table = document.createElement('table');
  const heading = table.createTHead().insertRow();
  for (const label of ['比賽日期','賽事／類型','地點','報名截止／狀態','報名與公告']) {
   const th = document.createElement('th');
   th.scope = 'col';
   th.textContent = label;
   heading.append(th);
  }
  const body = table.createTBody();
  function link(cell, value, label) {
   if (!value) return;
   try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return;
    const anchor = document.createElement('a');
    anchor.href = url.href;
    anchor.textContent = label;
    cell.append(anchor);
   } catch { /* Skip invalid links. */ }
  }
  function note(cell, text) {
   if (!text) return;
   const small = document.createElement('small');
   small.textContent = text;
   cell.append(small);
  }
  for (const event of upcoming) {
   const row = body.insertRow();
   row.insertCell().textContent = event.displayDate || (event.end && event.end !== event.start ? event.start + ' 至 ' + event.end : event.start);
   const name = row.insertCell();
   const title = document.createElement('strong');
   title.textContent = event.title;
   name.append(title);
   note(name,[event.discipline,event.status].filter(Boolean).join(' · '));
   appendOfficialSchedule(name,event.scheduleDetails);
   row.insertCell().textContent = event.venue || '待公告';
   const registration = row.insertCell();
   const deadline = event.registrationDeadline;
   registration.textContent = deadline || (event.registrationNote ? '' : '待公告');
   if (deadline) {
    note(registration,deadline < today ? '已截止' : deadline === today ? '今天截止，請查公告時間' : '請留意期限');
    if (deadline < today) registration.classList.add('closed');
   }
   note(registration,event.registrationNote);
   const links = row.insertCell();
   if (event.registrationUrl !== event.source) link(links,event.registrationUrl,'報名頁面');
   link(links,event.source,event.registrationUrl === event.source ? '規程／註冊資訊' : '賽事公告');
  }
  list.append(stackTable(table));
 } catch { list.textContent = '目前無法載入賽程，請連線後重新整理。'; }
})();

const expenseGroups=[
 ['交通',/加油|油資|停車|過路|ETC|高鐵|車資|計程/],
 ['補給',/補給|香蕉|營養|舒跑|寶礦力|飲|水果|麵包|銅鑼燒|餐/],
 ['器材與耗材',/耗材|器材|輪胎|內胎|鏈|鍊|維修|零件|工具|掛鉤|標籤|鑰匙|冰箱/],
 ['文具與行政',/文具|影印|郵|印刷/]
];
function expenseGroup(category){return (expenseGroups.find(([,pattern])=>pattern.test(category))||['其他'])[0]}
const moneyFormat=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
const yuan=value=>moneyFormat.format(value)+' 元';
function tag(name,text,className){const node=document.createElement(name);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node}
function renderReport(month,open){
 const card=tag('details',undefined,'report-month');
 card.open=open;
 const summary=tag('summary');
 summary.append(tag('strong',month.month),tag('span','收入 '+yuan(month.income)),tag('span','支出 '+yuan(month.expense)),tag('span','期末 '+yuan(month.closing),month.closing<0?'neg':''));
 card.append(summary);
 const figures=tag('div',undefined,'report-figures');
 for(const [label,key] of [['期初餘額','opening'],['收入','income'],['支出','expense'],['期末餘額','closing']]){
  const box=tag('div');box.append(tag('span',label),tag('b',yuan(month[key]),month[key]<0?'neg':''));figures.append(box);
 }
 card.append(figures);
 const details=Array.isArray(month.details)?month.details:[];
 if(!details.length){card.append(tag('p','本月已發布收支總額，逐筆用途尚未發布。'));return card}
 const incomes=new Map();
 for(const item of details.filter(item=>item.kind==='income')){
  const entry=incomes.get(item.category)||{count:0,total:0};
  entry.count+=1;entry.total+=item.amount;incomes.set(item.category,entry);
 }
 if(incomes.size){
  card.append(tag('h3','收入'));
  const list=tag('ul');
  for(const [category,{count,total}] of incomes)list.append(tag('li',category+(count>1?'：'+count+' 筆，共 ':'：')+yuan(total)));
  card.append(list);
 }
 const groups=new Map();
 for(const item of details.filter(item=>item.kind==='expense'))groups.set(expenseGroup(item.category),(groups.get(expenseGroup(item.category))||0)+item.amount);
 if(groups.size){
  card.append(tag('h3','支出依類別'));
  const bars=tag('div',undefined,'bars');
  const top=Math.max(...groups.values());
  for(const [label,total] of [...groups].sort((a,b)=>b[1]-a[1])){
   const row=tag('div',undefined,'bar-row');
   const track=tag('div',undefined,'bar-track'),fill=tag('div',undefined,'bar-fill');
   fill.style.width=(total/top*100).toFixed(1)+'%';track.append(fill);
   track.setAttribute('role','img');track.setAttribute('aria-label',label+' '+yuan(total));
   row.append(tag('span',label),track,tag('b',yuan(total)));bars.append(row);
  }
  card.append(bars);
 }
 const more=tag('details');
 more.append(tag('summary','逐筆明細（'+details.length+' 筆）'));
 const table=tag('table');
 const head=table.createTHead().insertRow();
 for(const label of ['日期','類型','用途','金額','備註']){const cell=tag('th',label);cell.scope='col';head.append(cell)}
 const body=table.createTBody();
 for(const item of details){
  const row=body.insertRow();
  for(const value of [item.date,item.kind==='income'?'收入':'支出',item.category,yuan(item.amount),item.note||''])row.insertCell().textContent=value;
  const style=item.kind==='income'?'ledger-income':'ledger-expense';
  row.cells[1].classList.add(style);row.cells[3].classList.add(style);
 }
 const wrap=tag('div',undefined,'tablewrap');wrap.append(stackTable(table));
 more.append(wrap);card.append(more);
 return card;
}
const ledgerSummary=Array.isArray(portal.reports)?Promise.resolve({reports:portal.reports}):Promise.reject(new Error('Reports unavailable'));
ledgerSummary.catch(()=>{});
(async()=>{
 const panel=document.getElementById('excel-reports');
 try{
  const {reports}=await ledgerSummary;
  panel.textContent=reports.length?'':'目前尚無已發布的月份。';
  [...reports].reverse().forEach((month,index)=>panel.append(renderReport(month,index===0)));
 }catch{panel.textContent='暫時無法載入月報，請連線後重新整理。'}
})();
// 首頁摘要
(async()=>{
 const body=id=>document.querySelector('#'+id+' .home-body');
 const today=taipeiToday();
 // Next team race.
 const race=body('home-race');
 try{
  let events;
  for(const url of ['https://raw.githubusercontent.com/ahi0128/xisong-cycling-parent/main/team-races.json?v='+Date.now(),'./team-races.json']){
   try{const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(5000)});if(response.ok){const data=await response.json();if(Array.isArray(data.events)){events=data.events;break}}}catch{}
  }
  if(!events)throw new Error('Race list unavailable');
  const next=events.filter(event=>/^\d{4}-\d{2}-\d{2}$/.test(event?.start)&&(event.end||event.start)>=today).sort((a,b)=>a.start.localeCompare(b.start))[0];
  race.replaceChildren();
  if(!next)race.append(tag('p','目前尚無已公告的車隊參賽行程。'));
  else{
   const days=Math.round((Date.parse(next.start)-Date.parse(today))/86400000);
   race.append(tag('p',days>0?'還有 '+days+' 天':days===0?'今天有賽事':'賽程期間','home-big'),tag('p',next.title),tag('p',(next.end&&next.end!==next.start?next.start+' 至 '+next.end:next.start)+'｜'+(next.venue||'地點待公告')));
  }
 }catch{race.textContent='暫時無法載入賽程。'}
 // Latest ledger month.
 const ledger=body('home-ledger');
 try{
  const {reports}=await ledgerSummary;
  const latest=reports.at(-1);
  ledger.replaceChildren();
  if(!latest)ledger.append(tag('p','目前尚無已發布的月份。'));
  else{
   ledger.append(tag('p',latest.month+(latest.month===today.slice(0,7)?'（本月累計）':'')),
    tag('p','收入 '+yuan(latest.income)+'｜支出 '+yuan(latest.expense)),
    tag('p','期末餘額 '+yuan(latest.closing),'home-big'+(latest.closing<0?' neg':'')));
  }
 }catch{ledger.textContent='暫時無法載入月報。'}
})();
}
