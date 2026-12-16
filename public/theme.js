/* Theme menu: pick a mode (Auto / Light / Dark) and an accent colour.
   Saved in this browser (localStorage). Loaded in <head> so the colours apply before the page paints. */
(function(){
 var KEY='sgf.theme';
 var MODES=[['auto','Auto'],['light','Light'],['dark','Dark']];
 var ACCENTS=[['blue','Blue','#2b48b5'],['green','Green','#1d6b43'],['purple','Purple','#6a3db8'],
              ['orange','Orange','#b04a00'],['pink','Pink','#b02a6b'],['teal','Teal','#0b6b73']];
 var st={mode:'auto',accent:'blue'};
 try{var s=JSON.parse(localStorage.getItem(KEY)||'null');
  if(s){if(MODES.some(function(m){return m[0]===s.mode}))st.mode=s.mode;
        if(ACCENTS.some(function(a){return a[0]===s.accent}))st.accent=s.accent}}catch(e){}
 var mq=window.matchMedia?window.matchMedia('(prefers-color-scheme: dark)'):null;
 function apply(){
  var dark=st.mode==='dark'||(st.mode==='auto'&&!!mq&&mq.matches);
  var r=document.documentElement;
  r.setAttribute('data-theme',dark?'dark':'light');
  r.setAttribute('data-accent',st.accent);
  r.setAttribute('data-mode',st.mode)}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}}
 apply();
 // side menu: open or closed (remembered on this device)
 var MK='sgf.menu',menu='open';
 try{if(localStorage.getItem(MK)==='closed')menu='closed'}catch(e){}
 function applyMenu(){document.documentElement.setAttribute('data-menu',menu)}
 applyMenu();
 if(mq){var f=function(){if(st.mode==='auto')apply()};
  if(mq.addEventListener)mq.addEventListener('change',f);else if(mq.addListener)mq.addListener(f)}

 function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e}
 function build(){
  var header=document.querySelector('header');
  if(header){
   var mb=el('button',null,'☰');mb.type='button';mb.id='menubtn';mb.title='Show or hide the menu';
   mb.setAttribute('aria-label','Show or hide the menu');mb.setAttribute('aria-controls','tabs');
   var sync=function(){mb.setAttribute('aria-expanded',String(menu==='open'))};
   mb.addEventListener('click',function(){menu=menu==='open'?'closed':'open';try{localStorage.setItem(MK,menu)}catch(e){}applyMenu();sync()});
   sync();header.insertBefore(mb,header.firstChild)}
  var box=el('div');box.id='themebox';
  var btn=el('button',null,'🎨');btn.type='button';btn.id='themebtn';btn.setAttribute('aria-label','Theme');btn.title='Theme';
  btn.setAttribute('aria-haspopup','true');btn.setAttribute('aria-expanded','false');btn.setAttribute('aria-controls','themepanel');
  var panel=el('div','themepanel');panel.id='themepanel';panel.hidden=true;panel.setAttribute('role','group');panel.setAttribute('aria-label','Theme settings');
  var h1=el('h4',null,'Mode'),seg=el('div','seg');
  var h2=el('h4',null,'Color'),sw=el('div','swatches');
  panel.appendChild(h1);panel.appendChild(seg);panel.appendChild(h2);panel.appendChild(sw);
  var modeBtns={},accBtns={};
  MODES.forEach(function(m){var b=el('button',null,m[1]);b.type='button';b.addEventListener('click',function(){st.mode=m[0];save();apply();mark()});modeBtns[m[0]]=b;seg.appendChild(b)});
  ACCENTS.forEach(function(a){var b=el('button');b.type='button';var dot=el('i');dot.style.background=a[2];b.appendChild(dot);b.appendChild(document.createTextNode(a[1]));
   b.addEventListener('click',function(){st.accent=a[0];save();apply();mark()});accBtns[a[0]]=b;sw.appendChild(b)});
  function mark(){
   MODES.forEach(function(m){modeBtns[m[0]].setAttribute('aria-pressed',String(st.mode===m[0]))});
   ACCENTS.forEach(function(a){accBtns[a[0]].setAttribute('aria-pressed',String(st.accent===a[0]))})}
  function open(o){panel.hidden=!o;btn.setAttribute('aria-expanded',String(o))}
  btn.addEventListener('click',function(){open(panel.hidden)});
  box.addEventListener('click',function(e){e.stopPropagation()}); // keep the app's own click handler out of this menu
  document.addEventListener('click',function(){if(!panel.hidden)open(false)});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!panel.hidden){open(false);btn.focus()}});
  box.appendChild(btn);box.appendChild(panel);document.body.appendChild(box);mark()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();

 // ===== Polish pack: clickable title, menu icons, skeleton while loading =====
 function polish(){
  // clicking the title goes to the dashboard (first tab that looks like a dashboard, otherwise the first tab)
  var h1=document.querySelector('header h1');
  if(h1){
   h1.setAttribute('data-home','');h1.setAttribute('role','link');h1.tabIndex=0;h1.title='Dashboard';
   var go=function(){
    var bs=document.querySelectorAll('#tabs button');if(!bs.length)return;
    var t=bs[0];for(var i=0;i<bs.length;i++){if(/dashboard|home|overview/i.test(bs[i].textContent)){t=bs[i];break}}
    t.click();window.scrollTo(0,0)};
   h1.addEventListener('click',go);
   h1.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})}
  // icons on the menu buttons, picked by the words in each label
  var ICONS=[[/dashboard|home|overview/i,'🏠'],[/teacher|staff/i,'🎓'],[/join|request/i,'🙋'],[/propos/i,'📝'],[/decision|approv/i,'✅'],
   [/manage/i,'🛠️'],[/course|subject|class/i,'📚'],[/member|people|user|student/i,'👥'],[/report|stat|chart/i,'📊'],
   [/session|meeting|schedule|calendar/i,'📅'],[/message|chat/i,'💬'],[/notif|alert/i,'🔔'],[/setting|account|profile/i,'⚙️'],
   [/log|audit|histor/i,'🗂️'],[/group|study|find|browse|search/i,'🔎']];
  var tabs=document.getElementById('tabs'),view=document.getElementById('view');
  function icons(){
   if(!tabs)return;
   var bs=tabs.querySelectorAll('button');
   for(var i=0;i<bs.length;i++){var b=bs[i];if(b.querySelector('.ic'))continue;
    var label=b.textContent,ic='📌';
    for(var k=0;k<ICONS.length;k++){if(ICONS[k][0].test(label)){ic=ICONS[k][1];break}}
    var sp=el('span','ic',ic);sp.setAttribute('aria-hidden','true');b.insertBefore(sp,b.firstChild)}}
  function loading(){
   if(!view)return;
   var t=view.textContent.replace(/\s+/g,' ').trim();
   if(/^loading/i.test(t)&&t.length<30)view.setAttribute('data-loading','1');else view.removeAttribute('data-loading')}
  if(window.MutationObserver){
   if(tabs)new MutationObserver(icons).observe(tabs,{childList:true});
   if(view)new MutationObserver(loading).observe(view,{childList:true,subtree:true,characterData:true})}
  icons();loading()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',polish);else polish();
})();
