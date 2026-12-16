/* =====================================================================
   Study Group Finder - Firebase version
   Accounts: Firebase Authentication (email + password, Google).
   Data: Cloud Firestore, shared between students, teachers and the Super Admin.
   Real protection comes from firestore.rules, not from this file.
   ===================================================================== */
if(!window.studyGroupFirebase){document.getElementById('view').innerHTML='<div class="empty">Firebase failed to load. Check your internet connection and refresh the page.</div>';throw new Error('Firebase is missing')}

// ===== Settings =====
const ALLOWED_DOMAIN='stu.najah.edu';      // student accounts must end with @stu.najah.edu ('' = any email). Applies to the student portal only.
// Pictures / video on the sign-in screens. Put your files in a folder named "assets" next to index.html, then write the path here.
const HERO_IMAGE='';          // example: 'assets/hero.jpg'   (also used as the video's cover picture)
const HERO_VIDEO='';          // example: 'assets/intro.mp4'  (plays silently on a loop; if the file is missing, the image is used)
const IDLE_MINUTES=30, KEEP_DAYS=7, RESEND_SECONDS=30; // idle limit, 'keep me logged in' limit, wait before a new verification e-mail

// ===== Firebase handles =====
const {auth,db}=window.studyGroupFirebase;
const FV=firebase.firestore.FieldValue, TS=()=>FV.serverTimestamp();
const PERSIST=firebase.auth.Auth.Persistence;

// ===== Which portal is this page? =====
const PORTAL=document.body.dataset.portal;                        // 'student' | 'teacher' | 'admin'
const PROLE={student:'student',teacher:'teacher',admin:'super'}[PORTAL];
const PNAME={student:'student',teacher:'teacher',admin:'Super Admin'}[PORTAL];
const KEEPKEY='sgf.keep.'+PORTAL;

// ===== State (filled by the live Firestore listeners) =====
let users=[],courses=[],groups=[],reqs=[],logs=[],names={};
let enr=[];const enrSrc=new Map();               // course enrolment requests
let me=null,meUser=null,meDoc=null,fbUser=null;     // me = uid of the signed-in person, once the account is fully checked
let tab='dash',fc='',ft='',fq='',expired=false,editing=null,lastTab=null; // lastTab: page-open animations play only when the page really changes
let amode='login',aerr='',ainfo='',apend='',afill={email:'',name:''},busy=false;
let booting=true,authRun=0,justVerified=false,lastVerifySent=0,wrongMsg='';

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const user=()=>meUser;
const NAME=id=>names[id]||(users.find(u=>u.id===id)||{}).name||'Unknown';
const myName=()=>meUser?meUser.name:'Unknown';
const role=()=>meUser.role;                       // 'super', 'teacher' or 'student'
const mySel=()=>enr.filter(x=>x.studentId===me&&x.status==='Approved').map(x=>x.courseId); // only courses a teacher approved
const myEnr=cid=>enr.find(x=>x.studentId===me&&x.courseId===cid);
const pendingEnr=()=>enr.filter(x=>x.status==='Pending'&&canAdmin(x.courseId));
const C=id=>courses.find(c=>c.id==id), G=id=>groups.find(g=>g.id==id);
const full=g=>g.members.length>=g.cap;
const st=g=>g.state==='Cancelled'?'Cancelled':g.state==='Closed'?'Closed':full(g)?'Full':'Open'; // label shown for a group
const myCourses=()=>courses.filter(c=>c.admins.includes(me)).map(c=>c.id);
const isSuper=()=>!!me&&!!meUser&&meUser.role==='super';
const canAdmin=cid=>myCourses().includes(cid);
const roleLabel=()=>({super:'Super Admin',teacher:'Teacher',student:'Student'}[role()]);
// ===== Activity log (Super Admin sees it in the "Activity log" tab) =====
const log=(a,d)=>db.collection('activityLogs').add({t:Date.now(),uid:me,by:myName(),a,d:d||''}).catch(e=>console.warn('log failed',e));
const when=t=>new Date(t).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
function toast(m,err){const t=$('#toast');t.textContent=m;t.className='on'+(err?' err':'');clearTimeout(toast.h);toast.h=setTimeout(()=>t.className='',2800)}
const fail=err=>{console.error(err);toast(err&&err.code==='permission-denied'?'Not allowed: the database refused this action.':'Something went wrong. Please try again.',1)};

// ===== Live data from Firestore =====
const ts=t=>t&&t.toMillis?t.toMillis():Date.now();
const byCreated=(a,b)=>a.created-b.created;
const mapCourse=d=>{const x=d.data();return{id:d.id,name:x.name,active:!!x.active,projects:!!x.projects,admins:x.admins||[],created:ts(x.createdAt)}};
const mapGroup=d=>{const x=d.data();return Object.assign({},x,{id:d.id,members:x.members||[],created:ts(x.createdAt)})};
const mapReq=d=>{const x=d.data();return{id:d.id,g:x.groupId,s:x.studentId,c:x.courseId,status:x.status,by:x.by,at:x.at,created:ts(x.createdAt)}};
const reqSrc=new Map();
const mapEnr=d=>Object.assign({id:d.id},d.data());
function rebuildEnr(){enr=[...enrSrc.values()].flat()}
function rebuildReqs(){const ok=new Set(groups.map(g=>g.id));reqs=[...reqSrc.values()].flat().filter(q=>ok.has(q.g)).sort((a,b)=>b.created-a.created)}
let subs=[],reqUnsubs=new Map(),loaded=new Set(),need=[];
const ready=()=>need.every(k=>loaded.has(k));
let rq=0;
function scheduleRender(){if(rq||!me)return;rq=setTimeout(()=>{rq=0;if(!me)return;
 const a=document.activeElement; // do not wipe a form the person is typing in
 if(a&&a.matches&&a.matches('#view form input,#view form textarea,#view form select'))return;
 render()},60)}
function listen(name,query,fn){subs.push(query.onSnapshot(s=>{try{fn(s)}catch(e){console.error(e)}loaded.add(name);scheduleRender()},
 err=>{console.error(name,err);loaded.add(name);toast('Could not load '+name+' ('+(err.code||'error')+').',1);scheduleRender()}))}
function syncReqListeners(){ // a teacher listens to the requests of each course they administer
 if(PORTAL!=='teacher'||!me)return;
 const want=new Set(courses.filter(c=>c.admins.includes(me)).map(c=>c.id));
 for(const [id,un] of reqUnsubs){if(!want.has(id)){un();reqUnsubs.delete(id);reqSrc.delete('c:'+id);enrSrc.delete('c:'+id)}}
 for(const id of want){if(reqUnsubs.has(id))continue;
  const unEnr=db.collection('enrollments').where('courseId','==',id).onSnapshot(s=>{enrSrc.set('c:'+id,s.docs.map(mapEnr));rebuildEnr();scheduleRender()},err=>{console.error('enrollments',err);toast('Could not load course requests ('+(err.code||'error')+').',1)});
  const unReq=db.collection('requests').where('courseId','==',id).onSnapshot(s=>{reqSrc.set('c:'+id,s.docs.map(mapReq));rebuildReqs();scheduleRender()},err=>{console.error('requests',err);toast('Could not load join requests ('+(err.code||'error')+').',1)});
  reqUnsubs.set(id,()=>{unEnr();unReq()})}
 rebuildReqs();rebuildEnr()}
function stopData(){subs.forEach(u=>u());subs=[];reqUnsubs.forEach(u=>u());reqUnsubs.clear();reqSrc.clear();enrSrc.clear();enr=[];loaded=new Set();need=[];
 users=[];courses=[];groups=[];reqs=[];logs=[];names={}}
function startData(){
 stopData();need=['courses','groups','profiles'];
 listen('courses',db.collection('courses'),s=>{courses=s.docs.map(mapCourse).sort(byCreated);syncReqListeners()});
 listen('groups',db.collection('groups'),s=>{groups=s.docs.map(mapGroup).sort(byCreated);rebuildReqs()});
 listen('profiles',db.collection('profiles'),s=>{names={};s.docs.forEach(d=>names[d.id]=(d.data()||{}).name)});
 if(PORTAL!=='admin'){
  need.push('me');
  listen('me',db.collection('users').doc(me),s=>{if(!s.exists)return;meDoc=s.data();meUser=Object.assign({id:me},meDoc);
   if(PORTAL==='teacher'&&meDoc.status!=='approved'){aerr='Your account is no longer approved.';auth.signOut()}});
  if(PORTAL==='student'){need.push('enrol');listen('enrol',db.collection('enrollments').where('studentId','==',me),s=>{enrSrc.set('me',s.docs.map(mapEnr));rebuildEnr()})}
  if(PORTAL==='student')subs.push(db.collection('requests').where('studentId','==',me).onSnapshot(s=>{reqSrc.set('me',s.docs.map(mapReq));rebuildReqs();scheduleRender()},err=>console.error('requests',err)));
 }else{
  need.push('users','logs');
  listen('users',db.collection('users'),s=>{users=s.docs.map(d=>Object.assign({id:d.id},d.data()))});
  listen('logs',db.collection('activityLogs').orderBy('t','desc').limit(300),s=>{logs=s.docs.map(d=>d.data())});
  subs.push(db.collection('requests').onSnapshot(s=>{reqSrc.set('all',s.docs.map(mapReq));rebuildReqs();scheduleRender()},err=>console.error('requests',err)));
 }}


// ===== Validation =====
const emailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const domErr=e=>PORTAL==='student'&&ALLOWED_DOMAIN&&!String(e||'').toLowerCase().endsWith('@'+ALLOWED_DOMAIN)?'This is not an An-Najah student account. Please sign in with a student account (…@'+ALLOWED_DOMAIN+').':'';
const EMAIL_PH=PORTAL==='student'&&ALLOWED_DOMAIN?'example@'+ALLOWED_DOMAIN:'';
const COMMON=['password','password1','password12','password123','password1234','passw0rd','p@ssw0rd','qwerty123','qwertyuiop','qwerty12345','12345678','123456789','1234567890','11111111','iloveyou1','iloveyou123','welcome1','welcome123','letmein123','admin123','admin1234','abc12345','abcd1234','test1234','demo1234','student123','study123','football1','monkey123','dragon123'];
function passErr(p,name,email){p=p||'';
 if(p.length<8)return'Password must be at least 8 characters.';
 if(!/[A-Za-z]/.test(p)||!/\d/.test(p))return'Password must contain both letters and numbers.';
 const lp=p.toLowerCase();
 if(COMMON.includes(lp)||/^(.)\1+$/.test(lp))return'This password is too common. Choose something harder to guess.';
 const bits=[...String(name||'').toLowerCase().split(/\s+/),String(email||'').toLowerCase().split('@')[0]].filter(x=>x.length>=3);
 if(bits.some(b=>lp.includes(b)))return'Your password must not contain your name or email.';
 return''}

// ===== App tabs =====
const TABS={student:[['dash','Dashboard'],['browse','Find a group'],['courses','My courses'],['propose','Propose a group'],['mine','My requests']],
teacher:[['dash','Dashboard'],['tc','My courses'],['enrol','Course requests'],['review','Group proposals'],['joins','Join requests'],['manage','Manage groups']],
admin:[['dash','Dashboard'],['tr','Teacher requests'],['sc','Courses'],['sa','Course admins'],['log','Activity log']]};
const tabsFor=()=>TABS[PORTAL];
function badge(k){ // small number on a menu button: how many things are waiting
 if(!me)return 0;
 if(PORTAL==='student'&&k==='mine')return groups.filter(g=>g.owner===me&&g.status==='Pending').length+reqs.filter(q=>q.s===me&&q.status==='Pending').length;
 if(PORTAL==='teacher'&&k==='enrol')return pendingEnr().length;
 if(PORTAL==='teacher'&&k==='review')return groups.filter(g=>(g.status==='Pending'||g.edit)&&canAdmin(g.c)).length;
 if(PORTAL==='teacher'&&k==='joins')return reqs.filter(q=>q.status==='Pending'&&G(q.g)&&canAdmin(G(q.g).c)).length;
 if(PORTAL==='admin'&&k==='tr')return users.filter(u=>u.role==='teacher'&&u.verified&&u.status==='pending').length;
 return 0}
const reqTag=q=>{const g=G(q.g);return q.status==='Approved'&&g&&!g.members.includes(q.s)?['Left','Left the group']:[q.status,q.status]}; // [css class, text]
const decided=x=>x.by?`<div class="m">${x.status} by ${esc(x.by)} · ${esc(when(x.at))}</div>`:'';
const dec=status=>({status,by:myName(),at:Date.now()}); // who decided, and when
const FIELDS=[['name','Group name'],['desc','Description'],['sched','Schedule'],['type','Type'],['cap','Maximum members']];
const editBtn=g=>`<button class="b o" type="button" data-edit="${g.id}">${editing===g.id?'Close form':'Edit'}</button>`;
function editForm(g){if(editing!==g.id)return'';const v=Object.assign({},g,g.edit),inp=(k,l,x='')=>`<div><label for="e_${k}">${l}</label><input id="e_${k}" name="${k}" value="${esc(v[k])}" ${x}></div>`;
 return `<form class="f" id="ef" data-g="${g.id}" style="flex-basis:100%">${inp('name','Group name','maxlength="60" required')}${inp('sched','Schedule','required')}
 <div class="w"><label for="e_desc">Description</label><textarea id="e_desc" name="desc" maxlength="300" required>${esc(v.desc)}</textarea></div>
 <div><label for="e_type">Type</label><select id="e_type" name="type">${['Study','Project'].map(t=>`<option ${v.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
 ${inp('cap','Maximum members','type="number" min="2" max="12" required')}<div class="w"><button class="b" type="submit">Save changes</button></div></form>`}
function ownerLeave(g){const o=g.members.filter(m=>m!==me);
 return o.length?`<select data-heir="${g.id}" aria-label="New owner" style="width:auto">${o.map(m=>`<option value="${m}">${esc(NAME(m))}</option>`).join('')}</select> <button class="b d" data-leave="${g.id}">Transfer ownership and leave</button>`:'<span class="m">You are the owner and only member. A course admin must cancel the group.</span>'}
const ini=n=>{const w=String(n||'?').trim().split(/\s+/);return((w[0]||'?')[0]+(w.length>1?w[w.length-1][0]:'')).toUpperCase()};
const AVC=['yellow','green','pink','blue'];
function seats(g){const n=g.members.length;
 return '<div class="seats" aria-label="'+n+' of '+g.cap+' seats taken">'+Array.from({length:g.cap},(_,i)=>{
  if(i>=n)return '<i></i>';
  const m=g.members[i],nm=NAME(m),c=AVC[[...String(m)].reduce((a,ch)=>a+ch.charCodeAt(0),0)%4];
  return '<i class="f av" title="'+esc(nm)+'" style="background:var(--mk-'+c+')">'+esc(ini(nm))+'</i>'}).join('')+'</div>'}
function render(){
 $('#userbox').innerHTML=me&&meUser?`<span class="who">${esc(meUser.name)} <span class="tag">${roleLabel()}</span></span><button class="b o" data-logout="1">Log out</button>`:'';
 if(!me){
  if(expired){expired=false;amode='login';aerr='You were logged out after a period of inactivity. Please log in again.'}
  $('#tabs').innerHTML='';lastTab=null;
  if(booting){$('#view').innerHTML='<div class="empty">Loading…</div>';return}
  $('#view').innerHTML=A[amode]();
  const f=[...document.querySelectorAll('#view input')].find(i=>!i.value&&i.type!=='checkbox');if(f)f.focus();
  mountHero();return}
 if(!ready()){$('#tabs').innerHTML='';$('#view').innerHTML='<div class="empty">Loading your data…</div>';return}
 const T=tabsFor();if(!T.some(t=>t[0]===tab))tab=T[0][0];
 $('#tabs').innerHTML=T.map(t=>{const n=badge(t[0]);return `<button role="tab" aria-selected="${t[0]===tab}" data-t="${t[0]}">${t[1]}${n?`<span class="cnt" aria-label="${n} waiting">${n}</span>`:''}</button>`}).join('');
 $('#view').innerHTML=V[tab]();
 const changed=tab!==lastTab;lastTab=tab;$('#view').classList.toggle('enter',changed);$('#tabs').classList.toggle('enter',changed);
}

const empty=m=>`<div class="empty">${m}</div>`;
const V={
dash(){return DASH[PORTAL]()},
browse(){
 const opts=courses.filter(c=>c.active&&mySel().includes(c.id)).map(c=>`<option value="${c.id}" ${fc==c.id?'selected':''}>${esc(c.name)}</option>`).join('');
 const list=groups.filter(g=>g.status==='Approved'&&g.state!=='Cancelled'&&(mySel().includes(g.c)||g.members.includes(me))&&(!fc||g.c==fc)&&(!ft||g.type===ft)&&(!fq||(g.name+g.desc).toLowerCase().includes(fq.toLowerCase())));
 return `<h2>Find a group</h2><p class="sub">Only approved groups are listed.</p>
 <div class="filters"><input data-f="q" value="${esc(fq)}" placeholder="Search groups" aria-label="Search groups"><select data-f="c" aria-label="Filter by course"><option value="">All courses</option>${opts}</select>
 <select data-f="t" aria-label="Filter by type"><option value="">All types</option><option ${ft==='Study'?'selected':''}>Study</option><option ${ft==='Project'?'selected':''}>Project</option></select></div>`+
 (list.map(g=>{const mem=g.members.includes(me),rq=reqs.find(q=>q.g===g.id&&q.s===me&&q.status==='Pending'),off=!C(g.c).active,f=off||full(g)||g.state==='Closed';
 const btn=mem?'<span class="tag Active">Member</span> '+(g.owner===me?ownerLeave(g):'<button class="b d" data-leave="'+g.id+'">Leave group</button>'):rq?'<span class="tag Pending">Request pending</span>':`<button class="b" data-join="${g.id}" ${f?'disabled':''}>${f?(off?'Course inactive':g.state==='Closed'?'Closed':'Group full'):'Request to join'}</button>`;
 return `<div class="row"><div><div class="t">${esc(g.name)}</div><div class="m"><span class="tag">${esc(C(g.c).name)}</span><span class="tag">${g.type}</span>${esc(g.sched)}</div><div>${esc(g.desc)}</div>${seats(g)}<div class="m">${g.cap-g.members.length} of ${g.cap} seats open</div></div><div>${btn}</div></div>`}).join('')||empty(mySel().length?'No approved groups match these filters.':'Join a course in My courses. Its groups appear after the teacher approves you.'));
},
courses(){
 return `<h2>My courses</h2><p class="sub">Ask to join a course. Its teacher must approve you before you can see, join or propose groups.</p>`+
 (courses.map(c=>{const e=myEnr(c.id),k=e&&e.status,off=c.active?'':'disabled';
 const btn=k==='Approved'?`<button class="b o" data-endel="${c.id}">Leave course</button>`:k==='Pending'?`<button class="b d" data-endel="${c.id}">Cancel request</button>`:`<button class="b" data-enreq="${c.id}" ${off}>${k?'Ask again':'Request to join'}</button>`;
 return `<div class="row ${c.active?'':'x'}"><div><div class="t">${esc(c.name)}</div><div class="m"><span class="tag ${c.active?'Active':'Inactive'}">${c.active?'Active':'Inactive'}</span>${c.projects?'Project groups enabled':'Study groups only'}</div></div>
 <div class="btns">${k?`<span class="tag ${k}">${k==='Pending'?'Waiting for teacher':k}</span>`:''}${btn}</div></div>`}).join('')||empty('No courses yet. The Super Admin needs to add courses first.'));
},
enrol(){
 const row=(x,btns)=>`<div class="row ${x.status==='Pending'?'p':''}"><div><div class="t">${esc(NAME(x.studentId))}</div><div class="m"><span class="tag">${esc((C(x.courseId)||{}).name||'')}</span>${esc(x.email)}</div></div><div class="btns">${btns}</div></div>`;
 return `<h2>Course requests</h2><p class="sub">Students asking to join your courses.</p>`+(pendingEnr().map(x=>row(x,`<button class="b" data-enok="${x.id}">Approve</button><button class="b d" data-enno="${x.id}">Reject</button>`)).join('')||empty('No students are waiting.'))+
 `<h3>Students in your courses</h3>`+(enr.filter(x=>x.status==='Approved'&&canAdmin(x.courseId)).map(x=>row(x,`<button class="b d" data-enno="${x.id}">Remove from course</button>`)).join('')||empty('No approved students yet.'));
},
propose(){
 const mc=courses.filter(c=>c.active&&mySel().includes(c.id));
 if(!mc.length)return `<h2>Propose a group</h2>`+empty('A teacher needs to approve you in an active course first. Send a request from My courses.');
 return `<h2>Propose a group</h2><p class="sub">A course admin reviews your proposal before it appears in the list.</p>
 <form class="f" id="pf"><div><label for="pc">Course</label><select id="pc" name="c">${mc.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div>
 <div><label for="pt">Type</label><select id="pt" name="t"><option>Study</option><option>Project</option></select></div>
 <div class="w"><label for="pn">Group name</label><input id="pn" name="n" maxlength="60" required></div>
 <div class="w"><label for="pd">Description</label><textarea id="pd" name="d" rows="3" maxlength="300" required></textarea></div>
 <div><label for="ps">Schedule</label><input id="ps" name="s" placeholder="Sun 4 PM, Library" required></div>
 <div><label for="pk">Maximum members</label><input id="pk" name="k" type="number" min="2" max="12" value="4" required></div>
 <div class="w"><button class="b" type="submit">Send proposal</button></div></form>`;
},
mine(){
 const myg=groups.filter(g=>g.owner===me),myr=reqs.filter(q=>q.s===me);
 return `<h2>My requests</h2><p class="sub">Proposals you sent and groups you asked to join.</p>
 <h3>Proposals</h3>`+(myg.map(g=>`<div class="row ${g.status==='Pending'?'p':''}"><div><div class="t">${esc(g.name)}</div><div class="m">${esc(C(g.c).name)} · ${g.type}</div>${decided(g)}${g.editResult?`<div class="m">Last edit ${esc(g.editResult)}</div>`:''}</div><div class="btns"><span class="tag ${g.status}">${g.status}</span>${g.edit?'<span class="tag Pending">Edit waiting for approval</span>':''}${g.status!=='Rejected'&&g.state!=='Cancelled'?editBtn(g):''}${g.status==='Pending'?`<button class="b d" data-wd="${g.id}">Withdraw</button>`:''}</div>${editForm(g)}</div>`).join('')||empty('You have not proposed a group yet.'))+
 `<h3>Join requests</h3>`+(myr.map(q=>{const g=G(q.g),[tc,tt]=reqTag(q);return `<div class="row ${q.status==='Pending'?'p':''}"><div><div class="t">${esc(g.name)}</div><div class="m">${esc(C(g.c).name)} · sent ${esc(when(q.created))}</div>${decided(q)}</div><div class="btns"><span class="tag ${tc}">${tt}</span>${q.status==='Pending'?`<button class="b d" data-cancel="${q.id}">Cancel request</button>`:''}</div></div>`}).join('')||empty('No join requests yet.'));
},
review(){
 const l=groups.filter(g=>g.status==='Pending'&&canAdmin(g.c));
 return `<h2>Group proposals</h2><p class="sub">Pending proposals for your assigned courses.</p>`+(l.map(g=>`<div class="row p"><div><div class="t">${esc(g.name)}</div><div class="m"><span class="tag">${esc(C(g.c).name)}</span><span class="tag">${g.type}</span>by ${esc(NAME(g.owner))} · ${g.cap} seats · ${esc(g.sched)}</div><div>${esc(g.desc)}</div></div>
 <div class="btns"><button class="b" data-gok="${g.id}">Approve</button><button class="b d" data-gno="${g.id}">Reject</button></div></div>`).join('')||empty('No pending proposals.'))+
 `<h3>Edits to approved groups</h3>`+(groups.filter(g=>g.edit&&canAdmin(g.c)).map(g=>`<div class="row p"><div><div class="t">${esc(g.name)}</div><div class="m">by ${esc(NAME(g.owner))}</div>${FIELDS.filter(([k])=>String(g[k])!==String(g.edit[k])).map(([k,l])=>`<div>${l}: <s>${esc(g[k])}</s> → ${esc(g.edit[k])}</div>`).join('')}</div>
 <div class="btns"><button class="b" data-eok="${g.id}">Approve</button><button class="b d" data-eno="${g.id}">Reject</button></div></div>`).join('')||empty('No edits waiting.'));
},
joins(){
 const l=reqs.filter(q=>q.status==='Pending'&&canAdmin(G(q.g).c));
 return `<h2>Join requests</h2><p class="sub">Approval is blocked when a group is full or closed.</p>`+(l.map(q=>{const g=G(q.g);return `<div class="row p"><div><div class="t">${esc(NAME(q.s))} → ${esc(g.name)}</div><div class="m">${esc(C(g.c).name)} · ${g.members.length}/${g.cap} seats taken</div></div>
 <div class="btns"><button class="b" data-rok="${q.id}">Approve</button><button class="b d" data-rno="${q.id}">Reject</button></div></div>`}).join('')||empty('No pending join requests.'));
},
manage(){
 const l=groups.filter(g=>g.status==='Approved'&&canAdmin(g.c));
 return `<h2>Manage groups</h2><p class="sub">Close or cancel groups in your courses.</p>`+(l.map(g=>`<div class="row ${g.state==='Open'?'':'x'}"><div><div class="t">${esc(g.name)}</div><div class="m"><span class="tag">${esc(C(g.c).name)}</span><span class="tag ${st(g)}">${st(g)}</span></div>${decided(g)}<div class="btns">${g.members.map(m=>`<button class="b o" type="button" data-kick="${g.id}:${m}" aria-label="Remove ${esc(NAME(m))}">${esc(NAME(m))} ✕</button>`).join('')}</div></div>
 <div class="btns">${g.state==='Open'?`<button class="b o" data-gst="${g.id}:Closed">Close</button>`:g.state==='Closed'?`<button class="b o" data-gst="${g.id}:Open">Reopen</button>`:''}${g.state!=='Cancelled'?`<button class="b d" data-gst="${g.id}:Cancelled">Cancel group</button>`:''}${g.state!=='Cancelled'?editBtn(g):''}</div>${editForm(g)}</div>`).join('')||empty('No approved groups in your courses.'));
},
sc(){
 return `<h2>Courses</h2><p class="sub">Create courses, switch them on or off, and set whether project groups are allowed.</p>
 <form class="f" id="cf"><div class="w"><label for="cn">New course name</label><input id="cn" required maxlength="60"></div><div class="w"><button class="b" type="submit">Add course</button></div></form><br>`+
 (courses.map(c=>`<div class="row ${c.active?'':'x'}"><div><div class="t">${esc(c.name)}</div><div class="m"><span class="tag ${c.active?'Active':'Inactive'}">${c.active?'Active':'Inactive'}</span>${c.projects?'Project groups allowed':'Study groups only'}</div></div>
 <div class="btns"><input data-cname="${c.id}" value="${esc(c.name)}" maxlength="60" aria-label="Course name" style="width:200px"><button class="b o" data-crename="${c.id}">Rename</button><button class="b o" data-cact="${c.id}">${c.active?'Deactivate':'Activate'}</button><button class="b o" data-cproj="${c.id}">${c.projects?'Disable projects':'Allow projects'}</button></div></div>`).join('')||empty('No courses yet. Add the first one above.'));
},
tc(){const l=courses.filter(c=>c.admins.includes(me));
 return `<h2>My courses</h2><p class="sub">Courses where you review groups and join requests.</p>`+(l.map(c=>`<div class="row"><div><div class="t">${esc(c.name)}</div><div class="m"><span class="tag ${c.active?'Active':'Inactive'}">${c.active?'Active':'Inactive'}</span>${groups.filter(g=>g.c===c.id&&g.status==='Pending').length} pending proposals</div></div></div>`).join('')||empty('No courses assigned yet. The Super Admin will assign you to a course.'));
},
tr(){const T=users.filter(u=>u.role==='teacher'&&u.verified),P=T.filter(u=>u.status==='pending'),R=T.filter(u=>u.status!=='pending');
 return `<h2>Teacher requests</h2><p class="sub">Review the details before approving. Only you can see this information.</p>`+
 (P.map(u=>`<div class="row p"><div><div class="t">${esc(u.name)}</div><div class="m">${esc(u.email)}</div><dl class="info">${INFO.map(([k,l])=>`<dt>${l}</dt><dd>${esc(u.info[k])}</dd>`).join('')}</dl></div>
 <div class="btns"><button class="b" data-tok="${u.id}">Approve</button><button class="b d" data-tno="${u.id}">Reject</button></div></div>`).join('')||empty('No pending teacher requests.'))+
 `<h3>Reviewed teachers</h3>`+(R.map(u=>`<div class="row"><div><div class="t">${esc(u.name)}</div><div class="m">${esc(u.email)}</div></div><div class="btns"><span class="tag ${u.status==='approved'?'Approved':'Rejected'}">${u.status==='approved'?'Approved':'Rejected'}</span>${u.status==='rejected'?`<button class="b o" data-tok="${u.id}">Approve</button>`:''}</div></div>`).join('')||empty('No reviewed teachers yet.'));
},
log(){
 return `<h2>Activity log</h2><p class="sub">Admin decisions and sign-ins, newest first. The last 300 entries are kept.</p>`+
 (logs.map(l=>`<div class="row"><div><div class="t">${esc(l.a)}</div><div class="m">${esc(l.d)}</div></div><div class="m">${esc(l.by)} · ${esc(when(l.t))}</div></div>`).join('')||empty('Nothing has been recorded yet.'));
},
sa(){
 const pool=users.filter(u=>u.role==='teacher'&&u.status==='approved');
 return `<h2>Course admins</h2><p class="sub">Each course can have one to three admins, chosen from approved teachers.</p>`+
 (courses.map(c=>{const free=pool.filter(u=>!c.admins.includes(u.id));
 return `<div class="row"><div><div class="t">${esc(c.name)}</div><div class="m">${c.admins.length}/3 admins</div>
 <div class="btns" style="margin-top:8px">${c.admins.map(a=>`<button class="b o" data-arem="${c.id}:${a}" aria-label="Remove ${esc(NAME(a))} as admin">${esc(NAME(a))} ✕</button>`).join('')||'<span class="m">No admins assigned yet</span>'}</div></div>
 <div class="btns"><select data-asel="${c.id}" aria-label="Teacher to assign" style="width:auto;max-width:260px">${free.map(u=>`<option value="${u.id}">${esc(u.name)} (${esc(u.email)})</option>`).join('')||'<option value="">No approved teachers available</option>'}</select>
 <button class="b" data-aadd="${c.id}" ${free.length&&c.admins.length<3?'':'disabled'}>Assign</button></div></div>`}).join('')||empty('Add a course first.'));
}};

// ===== Dashboards (one per role; each shows only that user's own data) =====
const stat=(n,l,t,warn)=>t?`<button class="stat ${warn&&n?'warn':''}" type="button" data-t="${t}"><b>${n}</b><span>${l}</span></button>`:`<div class="stat"><b>${n}</b><span>${l}</span></div>`;
const hello=()=>`<h2>Dashboard</h2><p class="sub">Welcome back, ${esc(user().name)}.</p>`;
const live=g=>g.status==='Approved'&&g.state!=='Cancelled';
// ===== Charts (plain SVG and CSS, no library) =====
const chart=(title,body)=>`<figure class="chart"><figcaption>${title}</figcaption>${body}</figure>`;
function donut(title,parts){ // parts: [label, count, colour name]
 const sum=parts.reduce((a,p)=>a+p[1],0);let at=0;
 if(!sum)return chart(title,empty('Nothing to chart yet.'));
 const arcs=parts.filter(p=>p[1]).map(p=>{const v=p[1]/sum*100,o=-at;at+=v;return `<circle cx="21" cy="21" r="15.9" pathLength="100" stroke="var(--mk-${p[2]})" stroke-dasharray="${v} ${100-v}" stroke-dashoffset="${o}"/>`}).join('');
 return chart(title,`<div class="donut"><svg viewBox="0 0 42 42" aria-hidden="true"><g transform="rotate(-90 21 21)" fill="none" stroke-width="7">${arcs}</g><circle class="edge" cx="21" cy="21" r="19.4"/><circle class="edge" cx="21" cy="21" r="12.4"/><text x="21" y="24">${sum}</text></svg><ul>${parts.map(p=>`<li><i style="background:var(--mk-${p[2]})"></i>${p[0]}: <b>${p[1]}</b></li>`).join('')}</ul></div>`);
}
function bars(title,rows){ // rows: [label, value, maximum, text]
 return chart(title,rows.length?rows.map(r=>`<div class="bar"><span>${esc(r[0])}</span><span>${r[3]}</span><div><i style="width:${r[2]?Math.min(100,r[1]/r[2]*100):0}%"></i></div></div>`).join(''):empty('Nothing to chart yet.'));
}
const byStatus=l=>[['Approved','green'],['Pending','yellow'],['Rejected','pink']].map(([k,c])=>[k,l.filter(x=>x.status===k).length,c]);
const byState=l=>[['Open','green'],['Full','yellow'],['Closed','grey']].map(([k,c])=>[k,l.filter(g=>st(g)===k).length,c]);
const seatBars=l=>l.map(g=>[g.name,g.members.length,g.cap,g.members.length+'/'+g.cap]);
const DASH={
student(){
 const mc=mySel().map(C).filter(Boolean),
 mg=groups.filter(g=>live(g)&&g.members.includes(me)),
 pp=groups.filter(g=>g.owner===me&&g.status==='Pending'),
 pr=reqs.filter(q=>q.s===me&&q.status==='Pending'),
 sug=groups.filter(g=>live(g)&&g.state==='Open'&&!full(g)&&C(g.c).active&&mc.some(c=>c.id===g.c)&&!g.members.includes(me)&&!reqs.some(q=>q.g===g.id&&q.s===me&&q.status==='Pending')).slice(0,4),
 res=[...groups.filter(g=>g.owner===me&&g.status!=='Pending').map(g=>({k:'Proposal',n:g.name,s:g.status,c:g.status,t:g.at||g.created})),...reqs.filter(q=>q.s===me&&q.status!=='Pending'&&G(q.g)).map(q=>{const[c,t]=reqTag(q);return{k:'Join request',n:G(q.g).name,s:t,c,t:q.at||q.created}})].sort((a,b)=>b.t-a.t).slice(0,5);
 return hello()+`<div class="stats">${stat(mc.length,'My courses','courses')}${stat(mg.length,'My groups','browse')}${stat(pp.length+pr.length,'Waiting for a decision','mine')}</div>`+
 `<div class="charts">${donut('My requests',byStatus([...groups.filter(g=>g.owner===me),...reqs.filter(q=>q.s===me)]))}${bars('Seats taken in my groups',seatBars(mg))}</div>`+
 (mc.length?'':`<div class="row p"><div><div class="t">Join your courses</div><div class="m">Groups appear after a teacher approves your request.</div></div><div class="btns"><button class="b" data-t="courses">Open my courses</button></div></div>`)+
 `<h3>My groups</h3>`+(mg.map(g=>`<div class="row"><div><div class="t">${esc(g.name)}</div><div class="m"><span class="tag">${esc(C(g.c).name)}</span><span class="tag">${g.type}</span>${esc(g.sched)}</div>${seats(g)}</div><div class="btns"><span class="tag ${st(g)}">${st(g)}</span></div></div>`).join('')||empty('You are not in a group yet.'))+
 `<h3>Groups you might like</h3>`+(sug.map(g=>`<div class="row"><div><div class="t">${esc(g.name)}</div><div class="m"><span class="tag">${esc(C(g.c).name)}</span><span class="tag">${g.type}</span>${esc(g.sched)} · ${g.cap-g.members.length} seat${g.cap-g.members.length===1?'':'s'} left</div>${seats(g)}</div><div class="btns"><button class="b" data-join="${g.id}">Request to join</button></div></div>`).join('')||empty(mc.length?'No open groups in your courses right now. You can propose one.':'Suggestions appear once a teacher approves you in a course.'))+
 `<h3>Latest decisions</h3>`+(res.map(r=>`<div class="row"><div><div class="t">${esc(r.n)}</div><div class="m">${r.k}</div></div><div class="btns"><span class="tag ${r.c}">${r.s}</span></div></div>`).join('')||empty('No decisions yet.'));
},
teacher(){
 const cs=courses.filter(c=>c.admins.includes(me)),ids=cs.map(c=>c.id);
 if(!cs.length)return hello()+empty('No courses assigned yet. The Super Admin will assign you to a course.');
 const pg=groups.filter(g=>(g.status==='Pending'||g.edit)&&ids.includes(g.c)),
 pj=reqs.filter(q=>q.status==='Pending'&&G(q.g)&&ids.includes(G(q.g).c)),
 ag=groups.filter(g=>live(g)&&ids.includes(g.c)),
 mem=ag.reduce((a,g)=>a+g.members.length,0),
 near=ag.filter(g=>g.state==='Open'&&g.cap-g.members.length<=1);
 return hello()+`<div class="stats">${stat(pendingEnr().length,'Students waiting to join','enrol',1)}${stat(pg.length,'Proposals to review','review',1)}${stat(pj.length,'Join requests to review','joins',1)}${stat(ag.length,'Active groups','manage')}${stat(mem,'Members in your groups','manage')}</div>`+
 `<div class="charts">${donut('Group status',byState(ag))}${bars('Seats taken per group',seatBars(ag))}</div>`+
 `<h3>My courses</h3>`+cs.map(c=>{const gs=ag.filter(g=>g.c===c.id);return `<div class="row ${c.active?'':'x'}"><div><div class="t">${esc(c.name)}</div><div class="m"><span class="tag ${c.active?'Active':'Inactive'}">${c.active?'Active':'Inactive'}</span>${gs.length} group${gs.length===1?'':'s'} · ${gs.reduce((a,g)=>a+g.members.length,0)} member${gs.reduce((a,g)=>a+g.members.length,0)===1?'':'s'} · ${pg.filter(g=>g.c===c.id).length} proposals · ${pj.filter(q=>G(q.g).c===c.id).length} requests waiting</div></div></div>`}).join('')+
 `<h3>Groups almost full</h3>`+(near.map(g=>`<div class="row"><div><div class="t">${esc(g.name)}</div><div class="m">${esc(C(g.c).name)} · ${g.members.length}/${g.cap} seats</div>${seats(g)}</div><div class="btns"><span class="tag ${st(g)}">${st(g)==='Full'?'Full':'1 seat left'}</span></div></div>`).join('')||empty('No group is close to full.'));
},
admin(){
 const stu=users.filter(u=>u.role==='student'&&u.verified).length,tp=users.filter(u=>u.role==='teacher'&&u.verified),
 pend=tp.filter(u=>u.status==='pending').length,ap=tp.filter(u=>u.status==='approved').length,
 ac=courses.filter(c=>c.active).length,noadm=courses.filter(c=>!c.admins.length),
 ag=groups.filter(live).length,pp=groups.filter(g=>g.status==='Pending').length;
 const alerts=[];
 if(pend)alerts.push(`<div class="row p"><div><div class="t">${pend} teacher request${pend===1?'':'s'} waiting</div><div class="m">Review their details and approve or reject.</div></div><div class="btns"><button class="b" data-t="tr">Review</button></div></div>`);
 if(noadm.length)alerts.push(`<div class="row p"><div><div class="t">${noadm.length} course${noadm.length===1?'':'s'} without an admin</div><div class="m">${esc(noadm.map(c=>c.name).join(', '))}</div></div><div class="btns"><button class="b" data-t="sa">Assign</button></div></div>`);
 return hello()+`<div class="stats">${stat(stu,'Students',null)}${stat(ap,'Approved teachers','tr')}${stat(pend,'Teacher requests','tr',1)}${stat(ac+'/'+courses.length,'Active courses','sc')}${stat(ag,'Active groups',null)}${stat(pp,'Proposals waiting',null)}</div>`+
 `<div class="charts">${donut('Teacher requests by status',[['Approved',ap,'green'],['Pending',pend,'yellow'],['Rejected',tp.length-ap-pend,'pink']])}${bars('Active groups per course',courses.map(c=>{const n=groups.filter(g=>live(g)&&g.c===c.id).length;return [c.name,n,Math.max(1,...courses.map(x=>groups.filter(g=>live(g)&&g.c===x.id).length)),n]}))}</div>`+
 `<h3>Needs your attention</h3>`+(alerts.join('')||empty('Nothing needs your attention.'))+
 `<h3>Recent activity</h3>`+(logs.slice(0,5).map(l=>`<div class="row"><div><div class="t">${esc(l.a)}</div><div class="m">${esc(l.d)}</div></div><div class="m">${esc(l.by)} · ${esc(when(l.t))}</div></div>`).join('')||empty('Nothing has been recorded yet.'))+
 (logs.length>5?`<p><button class="link" type="button" data-t="log">See full activity log</button></p>`:'');
}};

// ===== Login / register / reset screens =====
const GOOGLE_SVG='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const hero=()=>HERO_IMAGE||HERO_VIDEO?'<figure class="hero"><div id="heroslot"></div><figcaption>Find your people. Study together.</figcaption></figure>':'';
function mountHero(){const s=$('#heroslot');if(!s)return;
 const img=()=>{if(!HERO_IMAGE)return s.parentNode.remove();const i=new Image();i.alt='';i.src=HERO_IMAGE;i.onerror=()=>s.parentNode&&s.parentNode.remove();s.replaceChildren(i)};
 if(!HERO_VIDEO)return img();
 const v=document.createElement('video');v.src=HERO_VIDEO;v.muted=true;v.loop=true;v.playsInline=true;if(HERO_IMAGE)v.poster=HERO_IMAGE;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)v.controls=true;else v.autoplay=true;
 v.onerror=img;s.replaceChildren(v)}
const errBox=()=>aerr?`<div class="msg" role="alert">${esc(aerr)}</div>`:'';
const gbtn=t=>PORTAL!=='student'?'':`<div class="or"><span>or</span></div><button class="b g" type="button" data-google="1">${GOOGLE_SVG}<span>${t}</span></button>`;
const infoBox=()=>ainfo?`<div class="msg info" role="status">${esc(ainfo)}</div>`:'';
const pwf=(id,name,auto,label,hint)=>`<div><label for="${id}">${label}</label><div class="pw"><input id="${id}" name="${name}" type="password" autocomplete="${auto}"><button class="link" type="button" data-pw="${id}">Show</button></div>${hint?'<div class="m">At least 8 characters, with letters and numbers. Do not use common passwords or your name or email.</div>':''}</div>`;
const INFO=[['age','Age','number'],['title','Academic title (e.g. Dr., Prof.)','text'],['sid','Staff / employee ID','text']];
const tfields=()=>INFO.map(([k,l,t])=>`<div><label for="t_${k}">${l}</label><input id="t_${k}" name="${k}" type="${t}" ${t==='number'?'min="0"':''} value="${esc(afill[k]||'')}"></div>`).join('');
const A={
pending(){return `<div class="auth"><h2>Request sent</h2><p class="sub">Your email is verified and your details were sent to the Super Admin for review. You can log in once your account is approved.</p><p class="sub"><button class="link" type="button" data-auth="login">Back to log in</button></p></div>`},
login(){return `<div class="auth">${hero()}<h2>${PORTAL==='admin'?'Super Admin login':'Log in'}</h2><p class="sub">${{student:'Welcome back. Log in to find your study group.',teacher:'Welcome back. Log in to review groups in your courses.',admin:'Administrator access only.'}[PORTAL]}</p>
 <form class="f" id="lf" novalidate>${errBox()}${infoBox()}
 <div><label for="le">Email</label><input id="le" name="e" type="email" autocomplete="username" placeholder="${EMAIL_PH}" value="${esc(afill.email)}"></div>
 ${pwf('lp','p','current-password','Password')}
 <label class="chk"><input type="checkbox" name="r" checked> Keep me logged in on this device</label>
 <button class="b" type="submit">Log in</button>
 ${PORTAL==='admin'?'':'<button class="link" type="button" data-auth="forgot">Forgot your password?</button>'}</form>
 ${gbtn('Continue with Google')}
 ${PORTAL==='admin'?'':'<p class="sub">New here? <button class="link" type="button" data-auth="register">Create an account</button></p>'}</div>`},
register(){return `<div class="auth">${hero()}<h2>Create account</h2><p class="sub">${PORTAL==='teacher'?'Your details are visible only to the Super Admin, who must approve your account before you can log in.':(EMAIL_PH?'Register with your student email (…@'+ALLOWED_DOMAIN+'), then verify it with the link we send you.':'Register with your email, then verify it with a code.')}</p>
 <form class="f" id="rf" novalidate>${errBox()}
 <div><label for="rn">Full name</label><input id="rn" name="n" autocomplete="name" maxlength="60" value="${esc(afill.name)}"></div>
 <div><label for="re">Email</label><input id="re" name="e" type="email" autocomplete="email" placeholder="${EMAIL_PH}" value="${esc(afill.email)}"></div>
 ${pwf('rp','p','new-password','Password',1)}${pwf('rc','c','new-password','Confirm password')}
 ${PORTAL==='teacher'?tfields():''}
 <button class="b" type="submit">Create account</button></form>
 ${gbtn('Sign up with Google')}
 <p class="sub">Already have an account? <button class="link" type="button" data-auth="login">Log in</button></p></div>`},
verify(){return `<div class="auth"><h2>Verify your email</h2><p class="sub">We sent a verification link to <b>${esc(apend)}</b>. Open it, then come back here and press the button. Check your spam folder too. Your account stays locked until you verify.</p>
 <form class="f" id="vf" novalidate>${errBox()}${infoBox()}
 <button class="b" type="button" data-vcheck="1">I have verified my email</button>
 <button class="link" type="button" data-vresend="1">Send the link again</button></form>
 <p class="sub"><button class="link" type="button" data-logout="1">Use a different account</button></p></div>`},
wrong(){return `<div class="auth"><h2>Wrong portal</h2><p class="sub">${esc(wrongMsg||('You are logged in as '+(fbUser&&fbUser.email||'this account')+', which is not a '+PNAME+' account.'))}</p><p><button class="b" type="button" data-logout="1">Log out</button></p></div>`},
forgot(){return `<div class="auth"><h2>Reset your password</h2><p class="sub">Enter your email and we will send you a reset code.</p>
 <form class="f" id="ff" novalidate>${errBox()}<div><label for="fe">Email</label><input id="fe" name="e" type="email" autocomplete="username" value="${esc(afill.email)}"></div>
 <button class="b" type="submit">Send reset code</button></form>
 <p class="sub"><button class="link" type="button" data-auth="login">Back to log in</button></p></div>`}
};

// ===== Auth logic (Firebase Authentication) =====
const setKeep=k=>{try{localStorage.setItem(KEEPKEY,k?String(Date.now()):'0')}catch(e){}};
function authMsg(e){const c=(e&&e.code)||'';
 if(['auth/invalid-credential','auth/wrong-password','auth/user-not-found','auth/invalid-login-credentials'].includes(c))return'Incorrect email or password.';
 if(c==='auth/invalid-email')return'Enter a valid email address.';
 if(c==='auth/email-already-in-use')return'This email is already registered. Try logging in.';
 if(c==='auth/weak-password')return'Choose a stronger password.';
 if(c==='auth/too-many-requests')return'Too many attempts. Please wait a few minutes and try again.';
 if(c==='auth/network-request-failed')return'Network problem. Check your connection and try again.';
 if(c==='auth/user-disabled')return'This account has been disabled.';
 if(c==='auth/account-exists-with-different-credential')return'This email is already registered with a password. Log in with your password.';
 if(c==='auth/popup-blocked')return'Your browser blocked the Google window. Allow pop-ups and try again.';
 if(c==='auth/unauthorized-domain')return'This website address is not authorised in Firebase yet (Authentication → Settings → Authorized domains).';
 if(c==='auth/operation-not-allowed')return'This sign-in method is not enabled in Firebase.';
 if(c==='permission-denied')return'The database refused this action (permission denied).';
 return'Something went wrong. Please try again.'}
function wrong(msg){me=null;meUser=meDoc=null;stopData();amode='wrong';wrongMsg=msg||'';booting=false;render()}
function begin(u){me=u.uid;fbUser=u;tab=tabsFor()[0][0];fc=ft=fq='';aerr='';ainfo='';afill={email:'',name:''};lastAct=Date.now();
 startData();booting=false;toast('Welcome, '+meUser.name+'.');if(PORTAL==='admin')log('Signed in');render()}
// Checks who this account is and whether it belongs in this portal, then opens the app.
async function enter(u,run){
 booting=true;render();
 try{
  if(PORTAL==='admin'){ // the Super Admin is recognised by the database rules: only that account can read config/admin
   let ok=false;try{await db.doc('config/admin').get();ok=true}catch(e){}
   if(run!==authRun)return;
   if(!ok)return wrong('This account is not the Super Admin.');
   meDoc=null;meUser={id:u.uid,name:'Super Admin',email:u.email,role:'super'};
   db.collection('profiles').doc(u.uid).set({name:'Super Admin'}).catch(()=>{});
   return begin(u)}
  if(PORTAL==='student'){const dm=domErr((u.email||'').toLowerCase());if(dm){aerr=dm;await auth.signOut();return}}
  const ref=db.collection('users').doc(u.uid);
  let snap=await ref.get();if(run!==authRun)return;
  if(!snap.exists){
   if(PORTAL!=='student')return wrong('There is no '+PNAME+' account for this login. Please register first.');
   const dm=domErr((u.email||'').toLowerCase());if(dm){aerr=dm;await auth.signOut();return}
   const nm=u.displayName||(u.email||'Student').split('@')[0];
   await ref.set({uid:u.uid,name:nm,email:(u.email||'').toLowerCase(),role:'student',verified:!!u.emailVerified,createdAt:TS(),selectedCourses:[]});
   await db.collection('profiles').doc(u.uid).set({name:nm});
   snap=await ref.get();if(run!==authRun)return}
  const doc=snap.data();
  if(doc.role!==PROLE)return wrong('You are logged in as '+u.email+', which is not a '+PNAME+' account.');
  if(u.emailVerified&&!doc.verified){try{await ref.update({verified:true});doc.verified=true}catch(e){console.warn(e)}}
  if(doc.role==='teacher'&&doc.status!=='approved'){
   if(justVerified){justVerified=false;amode='pending'}
   else aerr=doc.status==='rejected'?'Your account request was rejected. Please contact the administration.':'Your account is waiting for approval by the Super Admin.';
   await auth.signOut();return}
  meDoc=doc;meUser=Object.assign({id:u.uid},doc);
  begin(u)
 }catch(err){console.error(err);if(run===authRun){aerr=authMsg(err);booting=false;render()}}
 finally{if(run===authRun&&!me){booting=false;render()}}
}
auth.onAuthStateChanged(async u=>{
 const run=++authRun;fbUser=u;
 if(!u){me=null;meUser=meDoc=null;stopData();booting=false;if(amode==='verify'||amode==='wrong')amode='login';render();return}
 if(me===u.uid)return;
 const pwOnly=u.providerData.length>0&&u.providerData.every(p=>p.providerId==='password');
 if(PORTAL!=='admin'&&pwOnly&&!u.emailVerified){me=null;stopData();apend=u.email;amode='verify';booting=false;render();return}
 enter(u,run)});
async function authSubmit(f){
 const v=Object.fromEntries(new FormData(f)),em=(v.e||'').trim().toLowerCase();aerr='';ainfo='';
 if(f.id==='lf'){afill.email=em;
  if(!emailOk(em)||!v.p){aerr='Enter your email and password.';return}
  const dm0=domErr(em);if(dm0){aerr=dm0;return}
  const keep=!!v.r;
  await auth.setPersistence(keep?PERSIST.LOCAL:PERSIST.SESSION);setKeep(keep);
  booting=true;render();
  await auth.signInWithEmailAndPassword(em,v.p)}
 else if(f.id==='rf'){afill=Object.assign({},v,{email:em,name:(v.n||'').trim()});delete afill.p;delete afill.c;
  let info=null,err=afill.name.length<2?'Please enter your name.':!emailOk(em)?'Enter a valid email address.':domErr(em);
  if(!err&&PORTAL==='teacher'){info={};INFO.forEach(([k])=>info[k]=(v[k]||'').trim());
   if(INFO.some(([k])=>!info[k]))err='Please fill in all the details.';
   else if(!(+info.age>=21&&+info.age<=80))err='Enter a valid age.';}
  err=err||passErr(v.p,afill.name,em)||(v.p!==v.c?'Passwords do not match.':'');
  if(err){aerr=err;return}
  await auth.setPersistence(PERSIST.SESSION);setKeep(false);
  const cred=await auth.createUserWithEmailAndPassword(em,v.p),u=cred.user;
  try{
   const doc={uid:u.uid,name:afill.name,email:em,role:PROLE,verified:false,createdAt:TS(),selectedCourses:[]};
   if(PORTAL==='teacher'){doc.status='pending';doc.info=info}
   await db.collection('users').doc(u.uid).set(doc);
   await db.collection('profiles').doc(u.uid).set({name:afill.name});
   try{await u.updateProfile({displayName:afill.name})}catch(e){}
   await u.sendEmailVerification();lastVerifySent=Date.now()
  }catch(err2){try{await u.delete()}catch(e){}throw err2}
  apend=em;amode='verify';toast('Account created. Check your email for the verification link.')}
 else if(f.id==='ff'){afill.email=em;if(!emailOk(em)){aerr='Enter a valid email address.';return}
  try{await auth.sendPasswordResetEmail(em)}catch(e){if(e.code!=='auth/user-not-found')throw e}
  amode='login';ainfo='If an account exists for '+em+', we sent a link to reset the password. Check your inbox and spam folder.'}}
async function googleSignIn(){
 const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters(PORTAL==='student'&&ALLOWED_DOMAIN?{prompt:'select_account',hd:ALLOWED_DOMAIN}:{prompt:'select_account'});
 try{await auth.signInWithPopup(p);setKeep(true)}
 catch(err){if(!['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(err.code))aerr=authMsg(err)}}


// ===== Confirmation dialog for sensitive actions =====
function ask(title,text,okLabel){return new Promise(res=>{
 const prev=document.activeElement,o=document.createElement('div');o.className='modal';
 o.innerHTML='<div class="box" role="dialog" aria-modal="true" aria-labelledby="mt"><h3 id="mt"></h3><p class="sub"></p><div class="btns"><button class="b o" data-x="0" type="button">Cancel</button><button class="b" data-x="1" type="button"></button></div></div>';
 o.querySelector('h3').textContent=title;o.querySelector('p').textContent=text;o.querySelector('[data-x="1"]').textContent=okLabel||'Confirm';
 const end=v=>{document.removeEventListener('keydown',key,true);o.remove();if(prev&&prev.focus)prev.focus();res(v)};
 const key=e=>{if(e.key==='Escape'){e.stopPropagation();end(false)}else if(e.key==='Tab'){const b=[...o.querySelectorAll('button')],i=b.indexOf(document.activeElement);e.preventDefault();b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus()}};
 o.addEventListener('click',e=>{const x=e.target.closest('[data-x]');if(x)end(x.dataset.x==='1');else if(e.target===o)end(false)});
 document.addEventListener('keydown',key,true);document.body.appendChild(o);o.querySelector('[data-x="0"]').focus()})}

// ===== App logic =====
async function approveJoin(q){
 const g=G(q.g);
 if(!g||!canAdmin(g.c))return toast('You are not an admin of this course.',1);
 if(q.s===me)return toast('You cannot approve your own request.',1);
 if(!enr.some(x=>x.studentId===q.s&&x.courseId===g.c&&x.status==='Approved'))return toast('Approve this student in Course requests first.',1);
 try{ // a transaction, so two approvals at the same moment can never overfill the group
  await db.runTransaction(async t=>{
   const gr=db.collection('groups').doc(q.g),rr=db.collection('requests').doc(q.id);
   const [gs,rs]=await Promise.all([t.get(gr),t.get(rr)]);
   if(!gs.exists||!rs.exists)throw new Error('handled');
   const gd=gs.data(),rd=rs.data(),mem=gd.members||[];
   if(rd.status!=='Pending')throw new Error('handled');
   if(gd.status!=='Approved'||gd.state!=='Open'||mem.length>=gd.cap)throw new Error('full');
   t.update(gr,{members:FV.arrayUnion(rd.studentId)});
   t.update(rr,dec('Approved'))})
 }catch(err){const m={handled:'This request was already handled.',full:'Cannot approve: the group is full or closed.'}[err.message];if(m)return toast(m,1);throw err}
 log('Join request approved',NAME(q.s)+' → '+g.name);toast('Request approved.')}
async function approveGroup(g){
 await db.runTransaction(async t=>{const ref=db.collection('groups').doc(g.id),s=await t.get(ref);
  if(!s.exists||s.data().status!=='Pending')throw new Error('handled');
  t.update(ref,Object.assign(dec('Approved'),{members:[s.data().owner]}))})}
async function act(b,d){
 if(d.tok||d.tno||d.arem){if(!isSuper())return;
  const tu=users.find(x=>x.id===(d.tok||d.tno)),ac=d.arem?d.arem.split(':'):null,nm=d.arem?NAME(ac[1]):(tu?tu.name:'this teacher');
  const okc=await ask(d.tok?'Approve teacher?':d.tno?'Reject teacher?':'Remove course admin?',
   d.tok?nm+' will be able to log in and can then be assigned to courses.':d.tno?nm+' will not be able to log in.':nm+' will no longer manage this course.',
   d.tok?'Approve':d.tno?'Reject':'Remove');
  if(!okc||!isSuper())return}
 if(d.pw){const i=$('#'+d.pw),show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'Hide':'Show';return}
 if(d.auth){amode=d.auth;aerr='';ainfo=''}
 else if(d.google){aerr='';ainfo='';await googleSignIn()}
 else if(d.logout){if(isSuper())await log('Signed out');aerr='';ainfo='';afill={email:'',name:''};amode='login';await auth.signOut();toast('You have been logged out.')}
 else if(d.vcheck){if(!fbUser)return;
  await fbUser.reload();await fbUser.getIdToken(true);
  if(!fbUser.emailVerified){aerr='Your email is not verified yet. Open the link we sent you, then try again.';ainfo=''}
  else{aerr='';ainfo='';justVerified=true;const run=++authRun;await enter(fbUser,run);return}}
 else if(d.vresend){if(!fbUser)return;
  const w=Math.ceil((lastVerifySent+RESEND_SECONDS*1000-Date.now())/1000);
  if(w>0)return toast('Please wait '+w+' seconds before asking for a new link.',1);
  await fbUser.sendEmailVerification();lastVerifySent=Date.now();aerr='';ainfo='A new verification link was sent to '+fbUser.email+'.'}
 else if(!me)return;
 else if(d.t)tab=d.t;
 else if(d.join){const g=G(d.join);if(!g||g.status!=='Approved'||g.state!=='Open'||full(g)||!C(g.c)||!C(g.c).active||!mySel().includes(g.c))return toast('This group cannot accept requests.',1);
  if(g.members.includes(me)||reqs.some(q=>q.g===g.id&&q.s===me&&q.status==='Pending'))return toast('You already have a pending request or membership.',1);
  await db.collection('requests').add({groupId:g.id,courseId:g.c,studentId:me,status:'Pending',createdAt:TS()});toast('Request sent.')}
 else if(d.enreq){const c=C(d.enreq);if(!c||!c.active)return;
  const ref=db.collection('enrollments').doc(c.id+'_'+me),old=myEnr(c.id);
  if(old&&old.status!=='Rejected')return;if(old)await ref.delete();
  await ref.set({courseId:c.id,studentId:me,email:(fbUser.email||'').toLowerCase(),status:'Pending',createdAt:TS()});toast('Request sent to the teacher.')}
 else if(d.endel){const e=myEnr(d.endel);if(!e)return;
  await db.collection('enrollments').doc(e.id).delete();toast(e.status==='Approved'?'You left the course.':'Request cancelled.')}
 else if(d.enok||d.enno){const x=enr.find(y=>y.id===(d.enok||d.enno));if(!x||!canAdmin(x.courseId))return;
  if(d.enno&&x.status==='Approved'&&!await ask('Remove student?',NAME(x.studentId)+' will lose access to this course. Their group memberships stay until you remove them in Manage groups.','Remove'))return;
  const status=d.enok?'Approved':'Rejected';
  await db.collection('enrollments').doc(x.id).update(dec(status));
  log('Course request '+status.toLowerCase(),NAME(x.studentId)+' → '+((C(x.courseId)||{}).name||''));toast('Student '+status.toLowerCase()+'.')}
 else if(d.leave){const g=G(d.leave);if(!g)return;const upd={members:FV.arrayRemove(me)};
  if(g.owner===me){const h=($('[data-heir="'+g.id+'"]')||{}).value;if(!h||!g.members.includes(h))return toast('Choose a new owner first.',1);upd.owner=h;upd.edit=FV.delete()}
  await db.collection('groups').doc(g.id).update(upd);toast('You left the group.')}
 else if(d.wd){const g=G(d.wd);if(!g||g.owner!==me||g.status!=='Pending')return;await db.collection('groups').doc(g.id).delete();toast('Proposal withdrawn.')}
 else if(d.cancel){const q=reqs.find(q=>q.id==d.cancel);if(!q||q.s!==me)return;await db.collection('requests').doc(q.id).update({status:'Cancelled'});toast('Request cancelled.')}
 else if(d.gok){const g=G(d.gok);if(!g||!canAdmin(g.c))return toast('You are not an admin of this course.',1);if(g.owner===me)return toast('You cannot approve your own proposal.',1);
  try{await approveGroup(g)}catch(err){if(err.message==='handled')return toast('This proposal was already handled.',1);throw err}
  log('Group approved',g.name);toast('Group approved. The proposer is the first member.')}
 else if(d.gno){const g=G(d.gno);if(!g||!canAdmin(g.c))return toast('You are not an admin of this course.',1);
  await db.collection('groups').doc(g.id).update(dec('Rejected'));log('Group rejected',g.name);toast('Proposal rejected.')}
 else if(d.rok){const q=reqs.find(q=>q.id==d.rok);if(!q)return;await approveJoin(q)}
 else if(d.rno){const q=reqs.find(q=>q.id==d.rno);if(!q)return;const g=G(q.g);if(!g||!canAdmin(g.c))return toast('You are not an admin of this course.',1);
  await db.collection('requests').doc(q.id).update(dec('Rejected'));log('Join request rejected',NAME(q.s)+' → '+g.name);toast('Request rejected.')}
 else if(d.gst){const[i,s]=d.gst.split(':'),g=G(i);if(!g||!canAdmin(g.c))return toast('You are not an admin of this course.',1);
  const upd={state:s};if(s==='Cancelled')upd.edit=FV.delete();
  await db.collection('groups').doc(g.id).update(upd);log('Group '+s.toLowerCase(),g.name);toast('Group '+s.toLowerCase()+'.')}
 else if(d.edit){const g=G(d.edit);if(!g||(g.owner!==me&&!canAdmin(g.c)))return;editing=editing===g.id?null:g.id}
 else if(d.eok||d.eno){const g=G(d.eok||d.eno);if(!g||!canAdmin(g.c)||!g.edit)return;
  if(d.eok&&g.edit.cap<g.members.length)return toast('Capacity is below the current member count.',1);
  const r=d.eok?'approved':'rejected',upd={edit:FV.delete(),editResult:r+' by '+myName()+' · '+when(Date.now())};
  if(d.eok)Object.assign(upd,{name:g.edit.name,desc:g.edit.desc,sched:g.edit.sched,type:g.edit.type,cap:g.edit.cap});
  await db.collection('groups').doc(g.id).update(upd);log('Group edit '+r,g.name);toast('Edit '+r+'.')}
 else if(d.kick){const[i,m]=d.kick.split(':'),g=G(i);if(!g||!canAdmin(g.c))return;
  if(g.owner===m&&g.members.length===1)return toast('This is the only member. Cancel the group instead.',1);
  if(!await ask('Remove member?',NAME(m)+' will be removed from '+g.name+'.','Remove'))return;
  await db.runTransaction(async t=>{const ref=db.collection('groups').doc(g.id),s=await t.get(ref);if(!s.exists)return;
   const x=s.data(),mem=(x.members||[]).filter(y=>y!==m),u={members:mem};
   if(x.owner===m){if(!mem.length)throw new Error('last');u.owner=mem[0];u.edit=FV.delete()}
   t.update(ref,u)});
  log('Member removed',NAME(m)+' ✕ '+g.name);toast('Member removed.')}
 else if(d.crename){if(!isSuper())return;const c=C(d.crename),n=$('[data-cname="'+c.id+'"]').value.trim();if(!n)return toast('Enter a course name.',1);
  if(courses.some(x=>x.id!==c.id&&x.name.toLowerCase()===n.toLowerCase()))return toast('A course with this name already exists.',1);
  await db.collection('courses').doc(c.id).update({name:n});log('Course renamed',c.name+' → '+n);toast('Course renamed.')}
 else if(d.cact){if(!isSuper())return;const c=C(d.cact),on=!c.active;await db.collection('courses').doc(c.id).update({active:on});log(on?'Course activated':'Course deactivated',c.name);toast(on?'Course activated.':'Course deactivated. Existing groups stay visible.')}
 else if(d.cproj){if(!isSuper())return;const c=C(d.cproj),on=!c.projects;await db.collection('courses').doc(c.id).update({projects:on});log('Project setting changed',c.name+': '+(on?'project groups allowed':'study groups only'));toast('Project setting updated. Existing groups are unchanged.')}
 else if(d.tok||d.tno){if(!isSuper())return;const u=users.find(x=>x.id===(d.tok||d.tno)&&x.role==='teacher');if(!u)return;
  await db.collection('users').doc(u.id).update({status:d.tok?'approved':'rejected'});log(d.tok?'Teacher approved':'Teacher rejected',u.name+' ('+u.email+')');toast(d.tok?'Teacher approved.':'Teacher rejected.')}
 else if(d.aadd){if(!isSuper())return;const c=C(d.aadd),id=($('[data-asel="'+d.aadd+'"]')||{}).value;if(!id)return;
  if(c.admins.length>=3)return toast('A course can have at most three admins.',1);
  if(!c.admins.includes(id)){await db.collection('courses').doc(c.id).update({admins:FV.arrayUnion(id)});log('Course admin assigned',NAME(id)+' → '+c.name)}toast('Admin assigned.')}
 else if(d.arem){if(!isSuper())return;const[i,a]=d.arem.split(':'),c=C(i);
  if(c.admins.length===1)return toast('A course needs at least one admin.',1);
  await db.collection('courses').doc(c.id).update({admins:FV.arrayRemove(a)});log('Course admin removed',NAME(a)+' ✕ '+c.name);toast('Admin removed.')}
 else return;
 return true}
document.addEventListener('click',async e=>{
 if(e.target.closest('.modal'))return;
 const b=e.target.closest('button');if(!b)return;
 touch();
 let again=false;
 try{again=await act(b,b.dataset)}catch(err){console.error(err);if(!me){aerr=authMsg(err);booting=false;again=true}else fail(err)}
 if(again)render();
});
document.addEventListener('change',e=>{const f=e.target.dataset.f;if(f&&f!=='q'){f==='c'?fc=e.target.value:ft=e.target.value;render()}});
document.addEventListener('input',e=>{if(e.target.dataset.f==='q'){fq=e.target.value;const p=e.target.selectionStart;render();const i=document.querySelector('[data-f=q]');i.focus();i.setSelectionRange(p,p)}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target;
 if(['lf','rf','ff'].includes(f.id)){
  if(busy)return;busy=true;
  try{await authSubmit(f)}catch(err){console.error(err);aerr=authMsg(err);booting=false}
  busy=false;return render()}
 if(!me)return;touch();
 try{
  if(f.id==='pf'){const v=Object.fromEntries(new FormData(f)),c=C(v.c);
   if(!c||!c.active||!mySel().includes(c.id))return toast('The teacher has not approved you in this course.',1);
   if(v.t==='Project'&&!c.projects)return toast('Project groups are not enabled for this course.',1);
   await db.collection('groups').add({c:c.id,owner:me,name:v.n.trim(),desc:v.d.trim(),sched:v.s.trim(),type:v.t,cap:Math.max(2,Math.min(12,Math.round(+v.k)||4)),status:'Pending',state:'Open',members:[],createdAt:TS()});
   tab='mine';toast('Proposal sent for review.')}
  if(f.id==='ef'){const g=G(f.dataset.g),admin=g&&canAdmin(g.c);if(!g||(!admin&&g.owner!==me)||g.status==='Rejected'||g.state==='Cancelled')return;
   const v=Object.fromEntries(new FormData(f)),n={name:v.name.trim(),desc:v.desc.trim(),sched:v.sched.trim(),type:v.type,cap:Math.max(2,Math.min(12,Math.round(+v.cap)||g.cap))};
   if(!n.name||!n.desc||!n.sched)return toast('Please fill in all the details.',1);
   if(n.type==='Project'&&g.type!=='Project'&&!C(g.c).projects)return toast('Project groups are not enabled for this course.',1);
   if(n.cap<g.members.length)return toast('Capacity cannot be below the current member count.',1);
   const ref=db.collection('groups').doc(g.id);
   if(admin||g.status==='Pending'){await ref.update(Object.assign({},n,{edit:FV.delete()}));if(admin)log('Group edited',g.name);toast('Group updated.')}
   else{await ref.update({edit:n,editResult:FV.delete()});toast('Edit sent for approval.')}editing=null}
  if(f.id==='cf'){if(!isSuper())return;const n=f.cn.value.trim();if(!n)return;
   if(courses.some(c=>c.name.toLowerCase()===n.toLowerCase()))return toast('A course with this name already exists.',1);
   await db.collection('courses').add({name:n,active:true,projects:false,admins:[],createdAt:TS()});log('Course created',n);toast('Course added.')}
 }catch(err){fail(err)}
 render();});
let lastAct=Date.now();
function touch(){lastAct=Date.now()}
['keydown','pointerdown','touchstart'].forEach(ev=>addEventListener(ev,touch,{passive:true,capture:true}));
setInterval(()=>{if(!me)return;let k=0;try{k=+localStorage.getItem(KEEPKEY)||0}catch(e){}
 const out=k?Date.now()-k>KEEP_DAYS*864e5:Date.now()-lastAct>IDLE_MINUTES*6e4;
 if(out){expired=true;auth.signOut()}},20000); // sign out automatically when the session runs out
render();
