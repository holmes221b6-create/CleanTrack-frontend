(function(){
"use strict";
const API=window.CleanTrackApi;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const initials=n=>String(n||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();
const date=v=>v?new Date(v).toLocaleDateString():"—";
const time=v=>v?new Date(v).toLocaleString():"";
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
async function render(root){
 root.innerHTML='<section class="mp-shell"><aside class="mp-rail"><header class="mp-rail-head"><div><h1 class="mp-personnel-heading">Personnel</h1><p>People and conversations</p></div><div class="mp-rail-actions"><button class="mp-my-profile" type="button">My Profile</button><button class="mp-onboarding" type="button">Onboarding</button><button class="mp-invite" type="button" aria-label="Invite staff">＋</button></div></header><label class="mp-search"><span>⌕</span><input type="search" placeholder="Search contacts" aria-label="Search contacts"></label><div class="mp-filter"><button class="active" data-filter="all">All</button><button data-filter="recent">Recent chats</button></div><div class="mp-contact-list" aria-live="polite"></div></aside><section class="mp-main"><div class="mp-empty"><div class="mp-empty-mark">M</div><h2>Your team, connected.</h2><p>Select a contact to view their details, or open their name to start a conversation.</p></div></section></section>';
 const rail=root.querySelector(".mp-rail"),list=root.querySelector(".mp-contact-list"),main=root.querySelector(".mp-main"),search=root.querySelector(".mp-search input");
 let members=[],selected=null,mode="empty",filter="all",profileTab="overview",profileRefreshTimer=null,teamLeaderState=null;
 const personnelUserId=String(window.CleanTrackAuth?.getCurrentUser?.()?.id||"unknown");
 const chatCachePrefix="mechnar:personnel-chat:"+personnelUserId+":";
 const chatCache=new Map();
 function cachedMessages(id){const key=String(id);if(chatCache.has(key))return chatCache.get(key);try{const v=JSON.parse(localStorage.getItem(chatCachePrefix+key)||"null");if(Array.isArray(v)){chatCache.set(key,v);return v;}}catch(_){}return null;}
 function saveCachedMessages(id,messages){const key=String(id),v=(Array.isArray(messages)?messages:[]).slice(-100);chatCache.set(key,v);try{localStorage.setItem(chatCachePrefix+key,JSON.stringify(v));}catch(_){}}

 const notice=(msg,bad=false)=>{let n=root.querySelector(".mp-toast");if(!n){n=el("div","mp-toast");root.append(n)}n.textContent=msg;n.classList.toggle("bad",bad);n.hidden=false;setTimeout(()=>n.hidden=true,3500)};
 async function openOwnProfile(){
  let user={...(window.CleanTrackAuth?.getCurrentUser?.()||{})};
  try{user={...user,...((await API.get("auth/me")).user||{})};}catch(e){notice(e.message||"Could not load your profile.",true);return;}
  const overlay=el("div","mp-own-profile-overlay"),panel=el("section","mp-own-profile-panel");
  const top=el("header","mp-own-profile-head"),heading=el("div","");
  heading.append(el("span","mp-kicker","PERSONAL DETAILS"),el("h2","","My Personnel Profile"),el("p","mp-muted","This profile is visible to your team. Your top-right account avatar remains separate."));
  const close=el("button","mp-own-profile-close","×");close.type="button";close.setAttribute("aria-label","Close profile editor");top.append(heading,close);
  const form=el("form","mp-own-profile-form"),photoArea=el("div","mp-own-profile-photo-area"),photo=el("button","mp-own-profile-photo",user.personnel_avatar_url?"":"＋"),file=el("input","");file.type="file";file.accept="image/png,image/jpeg,image/webp";file.hidden=true;
  const photoCopy=el("div","");photoCopy.append(el("strong","","Profile picture"),el("small","mp-muted","JPG, PNG or WEBP · maximum 2 MB before compression"));
  photo.type="button";photo.setAttribute("aria-label","Change Personnel profile picture");
  let photoValue=user.personnel_avatar_url||"";
  function paintPhoto(){photo.textContent=photoValue?"":(String(user.full_name||user.name||"U").trim().charAt(0).toUpperCase()||"U");photo.style.backgroundImage=photoValue?"url('"+photoValue.replace(/['()\\]/g,"")+"')":"";photo.style.backgroundSize="cover";photo.style.backgroundPosition="center";photo.style.color=photoValue?"transparent":"";}
  paintPhoto();photo.onclick=()=>file.click();photoArea.append(photo,photoCopy,file);
  const name=el("input","mp-own-profile-input");name.name="full_name";name.value=user.full_name||user.name||"";name.required=true;name.minLength=2;name.maxLength=120;
  const email=el("input","mp-own-profile-input");email.value=user.email||"";email.readOnly=true;
  const phone=el("input","mp-own-profile-input");phone.name="phone";phone.value=user.phone||"";phone.maxLength=30;
  const skills=el("textarea","mp-own-profile-input");skills.name="skills";skills.rows=4;skills.maxLength=2500;skills.value=Array.isArray(user.skills)?user.skills.join("\n"):"";skills.placeholder="Add one skill per line";
  function field(label,input,hint){const wrap=el("label","mp-own-profile-field");wrap.append(el("span","",label),input);if(hint)wrap.append(el("small","mp-muted",hint));return wrap;}
  const grid=el("div","mp-own-profile-grid");grid.append(field("Full name",name),field("Email address",email,"Email changes are managed separately."),field("Phone number",phone),field("Skills",skills,"These appear in your Personnel profile."));
  const qualificationSection=el("section","mp-own-profile-qualifications"),qualificationHead=el("div","mp-own-profile-qualification-head");
  qualificationHead.append(el("strong","","Qualifications & certifications"),el("small","mp-muted","Add supporting documents to the profile your Supervisor sees."));
  const qualificationList=el("div","mp-own-profile-qualification-list"),qualificationForm=el("div","mp-own-profile-qualification-form");
  const qTitle=el("input","mp-own-profile-input");qTitle.placeholder="Qualification or certification title";qTitle.maxLength=180;
  const qIssuer=el("input","mp-own-profile-input");qIssuer.placeholder="Issuing organisation (optional)";qIssuer.maxLength=180;
  const qDate=el("input","mp-own-profile-input");qDate.type="date";
  const qFile=el("input","mp-own-profile-input");qFile.type="file";qFile.accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp";
  const qAdd=el("button","mp-secondary","Add qualification");qAdd.type="button";
  qualificationForm.append(qTitle,qIssuer,qDate,qFile,qAdd);qualificationSection.append(qualificationHead,qualificationList,qualificationForm);
  async function loadQualifications(){
   qualificationList.replaceChildren(el("small","mp-muted","Loading qualifications…"));
   try{
    const result=await API.get("auth/me/qualifications");qualificationList.replaceChildren();
    const rows=result.qualifications||[];
    if(!rows.length)qualificationList.append(el("small","mp-muted","No qualifications or certifications added yet."));
    rows.forEach(item=>{
     const row=el("div","mp-own-profile-qualification-row"),copy=el("div","");
     copy.append(el("strong","",item.title),el("small","mp-muted",[item.issuer,item.issue_date,item.file_name].filter(Boolean).join(" · ")));
     const remove=el("button","mp-own-profile-qualification-remove","Remove");remove.type="button";
     remove.onclick=async()=>{remove.disabled=true;try{await API.delete("auth/me/qualifications/"+item.id);await loadQualifications();}catch(err){notice(err.message||"Could not remove qualification.",true);remove.disabled=false;}};
     row.append(copy,remove);qualificationList.append(row);
    });
   }catch(err){qualificationList.replaceChildren(el("small","mp-error",err.message||"Could not load qualifications."));}
  }
  qAdd.onclick=async()=>{
   const title=qTitle.value.trim(),file=qFile.files?.[0];
   if(title.length<2){notice("Enter the qualification title.",true);return;}
   if(!file){notice("Choose the supporting document.",true);return;}
   if(file.size>5*1024*1024){notice("Choose a document smaller than 5 MB.",true);return;}
   const data=new FormData();data.append("title",title);data.append("issuer",qIssuer.value.trim());data.append("issue_date",qDate.value);data.append("file",file);
   qAdd.disabled=true;qAdd.textContent="Uploading…";
   try{await API.post("auth/me/qualifications",data);qTitle.value="";qIssuer.value="";qDate.value="";qFile.value="";await loadQualifications();notice("Qualification added.");}
   catch(err){notice(err.message||"Qualification could not be added.",true);}
   finally{qAdd.disabled=false;qAdd.textContent="Add qualification";}
  };
  form.append(qualificationSection);loadQualifications();
  const actions=el("footer","mp-own-profile-actions"),status=el("p","mp-own-profile-status"),save=el("button","mp-primary","Save profile"),cancel=el("button","mp-secondary","Cancel");save.type="submit";cancel.type="button";
  actions.append(status,cancel,save);form.append(photoArea,grid,actions);panel.append(top,form);overlay.append(panel);root.append(overlay);
  const dismiss=()=>overlay.remove();close.onclick=cancel.onclick=dismiss;overlay.addEventListener("click",e=>{if(e.target===overlay)dismiss()});
  file.addEventListener("change",()=>{
   const chosen=file.files?.[0];if(!chosen)return;
   if(!/^image\/(png|jpeg|webp)$/.test(chosen.type||"")){notice("Choose a JPG, PNG or WEBP image.",true);file.value="";return;}
   if(chosen.size>2*1024*1024){notice("Choose an image smaller than 2 MB.",true);file.value="";return;}
   const reader=new FileReader();reader.onload=()=>{
    const image=new Image();image.onload=()=>{
     const canvas=document.createElement("canvas"),max=280,scale=Math.min(1,max/Math.max(image.width,image.height));canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
     const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0,canvas.width,canvas.height);
     photoValue=canvas.toDataURL("image/jpeg",0.78);
     if(photoValue.length>190000)photoValue=canvas.toDataURL("image/jpeg",0.58);
     if(photoValue.length>200000){notice("This image is too detailed to store. Choose a smaller image.",true);photoValue=user.personnel_avatar_url||"";return;}
     paintPhoto();
    };image.onerror=()=>notice("This image could not be opened.",true);image.src=String(reader.result||"");
   };reader.onerror=()=>notice("Unable to read this image.",true);reader.readAsDataURL(chosen);
  });
  form.addEventListener("submit",async e=>{
   e.preventDefault();if(!name.value.trim()||name.value.trim().length<2){notice("Enter a name with at least 2 characters.",true);return;}
   save.disabled=true;save.textContent="Saving…";status.textContent="";
   try{
    const cleanSkills=skills.value.split(/[\n,]/).map(x=>x.trim()).filter(Boolean).slice(0,40);
    const result=await API.patch("auth/me",{full_name:name.value.trim(),phone:phone.value.trim(),skills:cleanSkills,personnel_avatar_url:photoValue});
    const updated=result.user||{},current=window.CleanTrackAuth?.getCurrentUser?.();
    if(current)Object.assign(current,{name:updated.full_name||name.value.trim(),full_name:updated.full_name||name.value.trim(),phone:updated.phone||phone.value.trim(),skills:updated.skills||cleanSkills,personnel_avatar_url:updated.personnel_avatar_url??photoValue});
    user={...user,...updated};members.forEach(m=>{if(String(m.id)===String(user.id)){m.name=user.full_name||user.name;m.phone=user.phone;m.avatar_url=user.personnel_avatar_url;}});
    paintList();document.dispatchEvent(new CustomEvent("cleantrack:personnel-profile-updated",{detail:{userId:user.id,avatarUrl:user.personnel_avatar_url||"",name:user.full_name||user.name||""}}));
    notice("Personnel profile updated.");dismiss();
   }catch(err){notice(err.message||"Profile could not be saved.",true);save.disabled=false;save.textContent="Save profile";}
  });
 }
 const avatar=(m,large=false)=>{const a=el("span","mp-avatar"+(large?" large":""));if(m.avatar_url){const img=document.createElement("img");img.src=m.avatar_url;img.alt="";a.append(img)}else a.textContent=initials(m.name);return a};
 async function load(){try{teamLeaderState=await API.get("quality/team-leader");}catch(_){teamLeaderState=null;}list.innerHTML='<p class="mp-loading">Loading your team…</p>';try{const data=await API.get("supervisor/personnel");members=data.members||[];members.forEach(m=>{m.designation=String(m.id)===String(teamLeaderState?.team_leader?.id)?"Team Leader":"Staff";});paintList();const pending=window.__mechnarPendingPersonnelProfileId;if(pending){const target=members.find(m=>String(m.id)===String(pending));if(target){window.__mechnarPendingPersonnelProfileId=null;openProfile(target);}}warmChats();}catch(e){list.innerHTML='<p class="mp-error">'+esc(e.message)+'</p>';}}
 async function warmChats(){const queue=members.slice();const workers=Array.from({length:Math.min(3,queue.length)},async()=>{while(queue.length){const m=queue.shift();if(!m)break;if(cachedMessages(m.id)!==null)continue;try{const data=await API.get("supervisor/personnel/"+m.id+"/messages");saveCachedMessages(m.id,data.messages||[]);}catch(_){}}});await Promise.all(workers);}
 function paintList(){
  const q=search.value.trim().toLowerCase();let rows=members.filter(m=>[m.name,m.email,m.phone].join(" ").toLowerCase().includes(q));
  if(filter==="recent")rows=rows.filter(m=>m.last_message_at);
  list.replaceChildren();
  if(!rows.length){list.append(el("p","mp-muted",members.length?"No contacts match your search.":"No active Staff members are assigned to your team yet."));return;}
  rows.forEach(m=>{const row=el("div","mp-contact"+(String(selected?.id)===String(m.id)?" selected":""));
    const av=avatar(m);av.title="View profile";av.tabIndex=0;av.setAttribute("role","button");av.addEventListener("click",()=>openProfile(m));av.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openProfile(m)}});
    const copy=el("div","mp-contact-copy"),name=el("button","mp-contact-name",(m.name||"Staff member")+(m.designation==="Team Leader"?" · Team Leader":""));name.type="button";name.addEventListener("click",()=>openChat(m));
    const preview=el("p","mp-contact-preview",m.last_message||m.email||"No messages yet");const meta=el("span","mp-contact-time",m.last_message_at?new Date(m.last_message_at).toLocaleDateString():"");
    copy.append(name,preview);row.append(av,copy,meta);row.addEventListener("click",e=>{if(!e.target.closest("button"))openProfile(m)});list.append(row);
  });
 }
 function setActive(m,which){selected=m;mode=which;paintList();}
 function openProfile(m){if(profileRefreshTimer)clearInterval(profileRefreshTimer);profileRefreshTimer=null;setActive(m,"profile");profileTab="overview";drawProfile();profileRefreshTimer=setInterval(async()=>{if(mode!=="profile"||!selected||String(selected.id)!==String(m.id))return;try{const fresh=await API.get("supervisor/personnel/"+m.id+"/profile");m.profile=fresh.profile||{};if(profileTab!=="overview"&&main.querySelector(".mp-profile-detail-panel"))openProfileDetail(profileTab);}catch(_){/* retain last successfully loaded profile data */}},30000);}
 async function drawProfile(){
  const m=selected;main.innerHTML='<section class="mp-contact-info-panel"><header class="mp-info-topbar"><button class="mp-info-back" type="button" aria-label="Back">‹</button><strong>Contact info</strong><button class="mp-options" type="button" aria-label="More options">⋮</button></header><div class="mp-info-scroll"><div class="mp-contact-hero"><button class="mp-photo-trigger" type="button" aria-label="View profile photo">'+(m.avatar_url?'<img src="'+esc(m.avatar_url)+'" alt="">':esc(initials(m.name)))+'</button><h2>'+esc(m.name)+'</h2><p>'+esc(m.designation||"Staff")+(m.designation==="Team Leader"?" · Staff":"")+' · '+esc(m.email||"")+'</p></div><div class="mp-contact-actions"><button data-action="message"><span>▣</span><small>Message</small></button><button data-action="skills"><span>✧</span><small>Skills</small></button><button data-action="workload"><span>◷</span><small>Workload</small></button><button data-action="performance"><span>↗</span><small>Performance</small></button></div><section class="mp-info-section"><h3>Contact details</h3><div class="mp-contact-detail"><span>Email</span><strong>'+esc(m.email||"Not provided")+'</strong></div><div class="mp-contact-detail"><span>Phone</span><strong>'+esc(m.phone||"Not provided")+'</strong></div><div class="mp-contact-detail"><span>Joined</span><strong>'+esc(date(m.joined_at))+'</strong></div><div class="mp-contact-detail"><span>Account status</span><strong>'+esc(m.account_status||"—")+'</strong></div></section><section class="mp-info-section mp-team-leader-controls"><h3>Team designation</h3><div class="mp-team-leader-slot"><p class="mp-muted">Loading team designation…</p></div></section><section class="mp-info-section mp-info-options"><h3>Personnel information</h3><button data-open="skills"><span>Skills & qualifications</span><b>›</b></button><button data-open="workload"><span>Workload & availability</span><b>›</b></button><button data-open="performance"><span>Performance records</span><b>›</b></button></section></div></section>';
  main.querySelector(".mp-info-back").onclick=()=>{selected=null;mode="empty";paintList();main.innerHTML='<div class="mp-empty"><div class="mp-empty-mark">M</div><h2>Your team, connected.</h2><p>Select a contact to view their details, or open their name to start a conversation.</p></div>'};
  main.querySelector(".mp-photo-trigger").onclick=()=>openPhoto(m);
  main.querySelector(".mp-options").onclick=()=>showProfileOptions();
  main.querySelector('[data-action="message"]').onclick=()=>openChat(m);
  ["skills","workload","performance"].forEach(key=>main.querySelector('[data-action="'+key+'"]').onclick=()=>openProfileDetail(key));
  main.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>openProfileDetail(b.dataset.open));
  try{const data=await API.get("supervisor/personnel/"+m.id+"/profile");m.profile=data.profile||{};}catch(e){m.profile={error:e.message};}
  const slot=main.querySelector(".mp-team-leader-slot");
  if(slot){
   const current=teamLeaderState?.team_leader;
   const isCurrent=String(current?.id)===String(m.id);
   const status=el("p","mp-muted",isCurrent?"Current Team Leader":current?"Current Team Leader: "+current.name:"No Team Leader assigned");
   const action=el("button","mp-primary",isCurrent?"Remove Team Leader designation":current?"Promote and replace Team Leader":"Promote to Team Leader");
   action.type="button";action.disabled=m.role!=="Staff"||m.account_status!=="active";
   action.onclick=async()=>{
    const promptText=isCurrent?"Remove this person's Team Leader designation?":(current?"Promote "+m.name+" and replace "+current.name+" as Team Leader?":"Promote "+m.name+" to Team Leader?");
    if(!confirm(promptText+" Their Staff role and existing data will remain unchanged."))return;
    action.disabled=true;
    try{teamLeaderState=await API.request("quality/team-leader/"+teamLeaderState.team_id,{method:"PUT",body:{staff_id:isCurrent?null:m.id}});
     notice(isCurrent?"Team Leader designation removed.":m.name+" is now the Team Leader.");
     await load();drawProfile();
    }catch(err){notice(err.message||"Could not update designation.",true);action.disabled=false;}
   };
   slot.replaceChildren(status,action);
  }
 }
 function openPhoto(m){
  const overlay=el("div","mp-photo-viewer");const close=el("button","mp-photo-close","×");close.type="button";close.setAttribute("aria-label","Close photo");
  const img=m.avatar_url?document.createElement("img"):el("div","mp-photo-fallback",initials(m.name));
  if(m.avatar_url){img.src=m.avatar_url;img.alt=m.name+" profile photo";}
  overlay.append(close,img);main.append(overlay);
  const dismiss=()=>{overlay.remove();document.removeEventListener("keydown",onKey)};const onKey=e=>{if(e.key==="Escape")dismiss()};close.onclick=dismiss;overlay.addEventListener("click",e=>{if(e.target===overlay)dismiss()});document.addEventListener("keydown",onKey);
 }
 function openProfileDetail(key){
  profileTab=key;const m=selected;const p=m.profile||{};
  const labels={skills:"Skills & qualifications",workload:"Workload & availability",performance:"Performance records"};
  const panel=el("section","mp-profile-detail-panel");
  const top=el("header","mp-info-topbar");const back=el("button","mp-info-back","‹");back.type="button";const title=el("strong","",labels[key]);top.append(back,title);panel.append(top);
  const body=el("div","mp-info-scroll");panel.append(body);
  if(key==="skills"){
   [["Skills",p.skills],["Qualifications",p.qualifications],["Certifications",p.certifications]].forEach(([label,items])=>{const sec=el("section","mp-info-section");sec.append(el("h3","",label));if(!items||!items.length)sec.append(el("p","mp-muted","No "+label.toLowerCase()+" have been recorded."));else items.forEach(item=>sec.append(el("span","mp-chip",typeof item==="string"?item:item.name||item.title||"Recorded item")));body.append(sec)});
  }else if(key==="workload"){
   const w=p.workload||{};
   const sec=el("section","mp-info-section");sec.append(el("h3","","Current workload"));
   [["Active operations",w.active_operations??m.workload??0],["Overdue operations",w.overdue_operations??m.overdue_operations??0],["Completed operations",w.completed_operations??m.completed_operations??0],["Awaiting verification",w.awaiting_verification??0],["Availability",p.availability==="not_recorded"?"Not recorded":p.availability]].forEach(([label,value])=>{const row=el("div","mp-contact-detail");row.append(el("span","",label),el("strong","",String(value)));sec.append(row)});
   sec.append(el("p","mp-muted",p.availability_note||"Availability is shown only when attendance or shift records exist."));body.append(sec);
  }else{
   const perf=p.performance||{};
   const sec=el("section","mp-info-section");sec.append(el("h3","","Performance summary"));
   [["Completed operations",perf.completed_operations??m.completed_operations??0],["On-time completions",perf.on_time_completions??0],["On-time completion rate",perf.on_time_rate==null?"Not enough records":perf.on_time_rate+"%"],["Verified operations",perf.verified_operations??0],["Verification rate",perf.verification_rate==null?"Not enough records":perf.verification_rate+"%"]].forEach(([label,value])=>{const row=el("div","mp-contact-detail");row.append(el("span","",label),el("strong","",String(value)));sec.append(row)});
   sec.append(el("p","mp-muted","Calculated from recorded operations assigned to this person in this team. No subjective rating is generated."));body.append(sec);
  }
  main.append(panel);back.onclick=()=>{panel.remove();drawProfile()};
 }
 function showProfileOptions(){
  const old=main.querySelector(".mp-options-menu");if(old){old.remove();return}
  const menu=el("div","mp-options-menu");
  [["Message","chat"],["Contact details","overview"],["Skills & qualifications","skills"],["Workload & availability","workload"],["Performance","performance"]].forEach(([label,key])=>{const b=el("button","",label);b.onclick=()=>{menu.remove();if(key==="chat")openChat(selected);else if(key==="overview")drawProfile();else openProfileDetail(key)};menu.append(b)});
  main.querySelector(".mp-info-topbar").append(menu);
 }
 async function openChat(m){
  setActive(m,"chat");main.innerHTML='<section class="mp-chat"><header class="mp-chat-head"><button class="mp-mobile-back" type="button" aria-label="Back to Personnel">‹</button><button class="mp-chat-person" type="button"><span class="mp-chat-avatar">'+esc(initials(m.name))+'</span><span><strong>'+esc(m.name)+'</strong><small>Staff · '+esc(m.email||"")+'</small></span></button><button class="mp-chat-menu" type="button">⋮</button><div class="mp-chat-menu-pop" hidden><button data-media-visibility type="button">Media visibility</button><button data-chat-theme type="button">Theme</button><button data-clear type="button">Clear chat</button><button data-delete type="button">Delete chat</button><button data-profile type="button">View profile</button></div></header><div class="mp-messages"><p class="mp-loading">Loading conversation…</p></div><form class="mp-composer"><div class="mp-attach-tools"><button type="button" data-attach="file" title="Files & documents">▤ <span>Files & Documents</span></button><button type="button" data-attach="media" title="Photos & videos">▧ <span>Photos & Videos</span></button><button type="button" class="mp-voice-button" data-voice title="Record voice message">🎙 <span>Voice Message</span></button><input class="mp-file-input" type="file" hidden><span class="mp-attach-hint">Up to 20 MB</span></div><textarea name="body" rows="1" maxlength="5000" placeholder="Message…"></textarea><button type="submit" aria-label="Send message">➤</button></form></section>';
  main.querySelector(".mp-mobile-back").onclick=()=>{if(profileRefreshTimer)clearInterval(profileRefreshTimer);profileRefreshTimer=null;selected=null;mode="empty";paintList();main.innerHTML='<div class="mp-empty"><div class="mp-empty-mark">M</div><h2>Your team, connected.</h2><p>Select a contact to view their details, or open their name to start a conversation.</p></div>';};main.querySelector(".mp-chat-person").onclick=()=>openProfile(m);
  const pop=main.querySelector(".mp-chat-menu-pop");main.querySelector(".mp-chat-menu").onclick=()=>pop.hidden=!pop.hidden;
  main.querySelector("[data-profile]").onclick=()=>openProfile(m);
  main.querySelector("[data-media-visibility]").onclick=()=>{pop.hidden=true;openMediaVisibility(m);};
  main.querySelector("[data-chat-theme]").onclick=()=>{pop.hidden=true;openChatTheme(m);};
  main.querySelector("[data-clear]").onclick=async()=>{if(!confirm("Clear this chat from your view? The messages remain retained in the system record."))return;try{await API.post("supervisor/personnel/"+m.id+"/clear",{});notice("Chat cleared.");await loadMessages(m)}catch(e){notice(e.message,true)}pop.hidden=true};
  main.querySelector("[data-delete]").onclick=async()=>{if(!confirm("Remove this conversation from your chat list? The other participant's history is not affected."))return;try{await API.delete("supervisor/personnel/"+m.id+"/chat");notice("Chat removed from your list.");await load();openProfile(m)}catch(e){notice(e.message,true)}};
  const form=main.querySelector(".mp-composer");form.addEventListener("submit",async e=>{e.preventDefault();const input=form.elements.body;const body=input.value.trim();if(!body)return;const btn=form.querySelector('button[type="submit"]');btn.disabled=true;try{await API.post("supervisor/personnel/"+m.id+"/messages",{body});input.value="";await loadMessages(m);await load()}catch(err){notice(err.message,true)}finally{btn.disabled=false;input.focus()}});
  const fileInput=form.querySelector(".mp-file-input");
  form.querySelectorAll("[data-attach]").forEach(button=>button.addEventListener("click",()=>{fileInput.dataset.kind=button.dataset.attach;fileInput.accept=button.dataset.attach==="media"?"image/*,video/mp4,video/quicktime,video/webm":".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.rtf,.zip,.7z,.json,.xml,.md,.log";fileInput.click()}));
  async function sendAttachment(file,kind){if(file.size>20*1024*1024){notice("Choose a file smaller than 20 MB.",true);return;}const data=new FormData();data.append("file",file);data.append("kind",kind);data.append("caption",form.elements.body.value.trim());const buttons=form.querySelectorAll("[data-attach],[data-voice]");buttons.forEach(b=>b.disabled=true);try{await API.post("supervisor/personnel/"+m.id+"/attachments",data);form.elements.body.value="";fileInput.value="";await loadMessages(m);await load();notice(kind==="voice"?"Voice message sent.":"Attachment sent.");}catch(err){notice(err.message,true);}finally{buttons.forEach(b=>b.disabled=false);}}
  fileInput.addEventListener("change",async()=>{const file=fileInput.files&&fileInput.files[0];if(!file)return;await sendAttachment(file,fileInput.dataset.kind||"file");});
  const voiceButton=form.querySelector("[data-voice]");let recorder=null,voiceStream=null,voiceChunks=[];
  voiceButton.addEventListener("click",async()=>{if(recorder&&recorder.state==="recording"){recorder.stop();voiceButton.disabled=true;voiceButton.innerHTML="◌ <span>Sending voice…</span>";return;}if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){notice("Voice recording is not supported by this browser.",true);return;}try{voiceStream=await navigator.mediaDevices.getUserMedia({audio:true});const mimeType=["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4"].find(type=>MediaRecorder.isTypeSupported(type));recorder=mimeType?new MediaRecorder(voiceStream,{mimeType}):new MediaRecorder(voiceStream);voiceChunks=[];recorder.ondataavailable=e=>{if(e.data&&e.data.size)voiceChunks.push(e.data)};recorder.onerror=()=>{voiceStream?.getTracks().forEach(track=>track.stop());voiceButton.disabled=false;voiceButton.innerHTML='🎙 <span>Voice Message</span>';notice("Voice recording failed.",true)};recorder.onstop=async()=>{const blob=new Blob(voiceChunks,{type:recorder.mimeType||"audio/webm"});const extension=blob.type.includes("ogg")?".ogg":blob.type.includes("mp4")?".m4a":".webm";const file=new File([blob],"voice-message"+extension,{type:blob.type});voiceStream?.getTracks().forEach(track=>track.stop());voiceStream=null;voiceButton.disabled=false;voiceButton.classList.remove("recording");voiceButton.innerHTML='🎙 <span>Voice Message</span>';if(blob.size)await sendAttachment(file,"voice");};recorder.start();voiceButton.classList.add("recording");voiceButton.innerHTML='■ <span>Stop & Send</span>';notice("Recording. Select Stop & Send when finished.");}catch(err){voiceStream?.getTracks().forEach(track=>track.stop());voiceStream=null;notice(err.name==="NotAllowedError"?"Microphone permission was denied.":"Could not start voice recording.",true);}});
  applyChatWallpaper(m);
  loadMessages(m,{silent:true});
 }

 const CHAT_WALLPAPERS=[
  {id:"anime-gojo",name:"Anime · Crimson Eyes",category:"Anime characters",url:"https://image.baidu.com/search/down?url=https%3A%2F%2Ftvax1.sinaimg.cn%2Flarge%2Fea98bce0gy1hsoei2gt33j22yo1o0no2.jpg"},
  {id:"anime-kaneki",name:"Anime · Shadow Mask",category:"Anime characters",url:"https://images.wallpapersden.com/image/download/ken-tokyo-ghoul-creepy-aesthetic_bmdnbmqUmZqaraWkpJRmaGtlrWxrbQ.jpg"},
  {id:"fantasy-raven",name:"Dark Fantasy · Raven Castle",category:"Dark fantasy",url:"https://kruczawieza.com.pl/assets/auth-login-backdrop-C6pzv_uP.webp"},
  {id:"fantasy-castle",name:"Dark Fantasy · Storm Keep",category:"Dark fantasy",url:"https://images.ctfassets.net/j95d1p8hsuun/6EqlZy3e7oHf4WH0c30WO/c31b699e6ecc024d63d1ac5be91faf62/NWA_S10-Announce-Screen-Castle_Final_1920x1080_Web_CT-000021565.jpg"},
  {id:"nature-pines",name:"Nature · Misty Pines",category:"Nature",url:"https://trendwalls.com.ua/image/cache/webp/catalog/products/tuman_lis/5432-1920x1280.webp"},
  {id:"nature-forest",name:"Nature · Woodland Fog",category:"Nature",url:"https://haowallpaper.com/link/common/file/previewFileImg/18312397386796416"}
 ];
 function applyChatWallpaper(m){
  const host=main.querySelector(".mp-messages");if(!host)return;
  let choice="none";try{choice=localStorage.getItem("mechnar-personnel-wallpaper:"+String(m.id))||"none";}catch(_){}
  const wallpaper=CHAT_WALLPAPERS.find(item=>item.id===choice);
  if(wallpaper){host.style.backgroundImage='linear-gradient(rgba(10,9,14,.60),rgba(10,9,14,.60)),url("'+wallpaper.url+'")';host.style.backgroundSize="cover";host.style.backgroundPosition="center";host.style.backgroundAttachment="local";}
  else{host.style.backgroundImage="";host.style.backgroundSize="";host.style.backgroundPosition="";host.style.backgroundAttachment="";}
 }
 function openChatTheme(m){
  const old=main.querySelector(".mp-wallpaper-picker");if(old)old.remove();
  const overlay=el("section","mp-wallpaper-picker");
  const panel=el("div","mp-wallpaper-panel");
  const head=el("header","mp-wallpaper-head");head.append(el("div","",""));head.firstChild.append(el("strong","","Chat wallpaper"),el("small","","Only changes this conversation"));
  const close=el("button","mp-wallpaper-close","×");close.type="button";close.setAttribute("aria-label","Close wallpaper picker");head.append(close);
  const grid=el("div","mp-wallpaper-grid");
  const none=el("button","mp-wallpaper-choice","");none.type="button";none.classList.add("no-wallpaper");none.append(el("span","","No wallpaper"),el("small","","Default"));
  none.onclick=()=>{try{localStorage.removeItem("mechnar-personnel-wallpaper:"+String(m.id));}catch(_){}applyChatWallpaper(m);overlay.remove();};
  grid.append(none);
  CHAT_WALLPAPERS.forEach(item=>{
   const card=el("button","mp-wallpaper-choice");card.type="button";card.style.backgroundImage='linear-gradient(180deg,rgba(0,0,0,.02) 35%,rgba(0,0,0,.78)),url("'+item.url+'")';
   card.append(el("span","",item.name),el("small","",item.category));
   card.onclick=()=>{try{localStorage.setItem("mechnar-personnel-wallpaper:"+String(m.id),item.id);}catch(_){}applyChatWallpaper(m);overlay.remove();};
   grid.append(card);
  });
  panel.append(head,grid);overlay.append(panel);main.append(overlay);
  close.onclick=()=>overlay.remove();overlay.addEventListener("click",e=>{if(e.target===overlay)overlay.remove();});
 }
 async function openMediaVisibility(m){
  const existing=main.querySelector(".mp-media-visibility");if(existing)existing.remove();
  const panel=el("section","mp-media-visibility");
  const head=el("header","mp-media-visibility-head");
  const title=el("strong","","Media visibility");
  const close=el("button","mp-media-visibility-close","×");close.type="button";close.setAttribute("aria-label","Close shared media");
  head.append(title,close);
  const tabs=el("nav","mp-media-visibility-tabs");
  const content=el("div","mp-media-visibility-content");
  panel.append(head,tabs,content);main.append(panel);close.onclick=()=>panel.remove();
  let active="all",items=[];
  const categories=[["all","All"],["photo","Photos"],["video","Videos"],["voice","Voice"],["file","Files"]];
  categories.forEach(([key,label])=>{const b=el("button",key==="all"?"active":"",label);b.type="button";b.onclick=()=>{active=key;tabs.querySelectorAll("button").forEach(x=>x.classList.toggle("active",x===b));paint();};tabs.append(b)});
  content.append(el("p","mp-loading","Loading shared media…"));
  try{const data=await API.get("supervisor/personnel/"+m.id+"/attachments");items=data.attachments||[];paint();}
  catch(err){content.replaceChildren(el("p","mp-error",err.message));}
  function paint(){
   content.replaceChildren();
   const shown=items.filter(msg=>active==="all"||(active==="photo"&&msg.attachment.kind==="photo")||(active==="video"&&msg.attachment.kind==="video")||(active==="voice"&&msg.attachment.kind==="voice")||(active==="file"&&["file","document"].includes(msg.attachment.kind)));
   if(!shown.length){content.append(el("p","mp-muted",active==="all"?"No media or files have been shared in this conversation.":"No "+active+" items have been shared."));return;}
   shown.forEach(msg=>{
    const a=msg.attachment,card=el("article","mp-media-item");
    const meta=el("div","mp-media-item-meta");meta.append(el("strong","",""+a.filename),el("small","",new Date(msg.created_at).toLocaleString()+" · "+Math.max(1,Math.round((a.size||0)/1024))+" KB"));card.append(meta);
    if(["photo","video","voice"].includes(a.kind)){
     const preview=el(a.kind==="photo"?"img":a.kind==="video"?"video":"audio","mp-media-visibility-preview");
     preview.alt=a.filename;if(a.kind!=="photo"){preview.controls=true;preview.preload="metadata";}card.append(preview);
     API.download(a.url).then(url=>{if(!panel.isConnected){URL.revokeObjectURL(url);return;}preview.src=url;}).catch(()=>preview.replaceWith(el("small","mp-muted","Preview unavailable")));
    }
    const download=el("button","mp-media-download","Download");download.type="button";download.onclick=async()=>{try{const url=await API.download(a.url);const link=document.createElement("a");link.href=url;link.download=a.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(err){notice(err.message,true)}};
    card.append(download);content.append(card);
   });
  }
 }
 function paintMessages(host,messages){const data={messages};host.replaceChildren();if(!(messages||[]).length){host.append(el("p","mp-chat-empty","This is the beginning of your conversation."));return;}data.messages.forEach(msg=>{const bubble=el("article","mp-bubble"+(msg.mine?" mine":""));if(msg.body)bubble.append(el("p","",msg.body));if(msg.attachment){const card=el("div","mp-attachment-card");const icon=el("span","mp-attachment-icon",({photo:"▧",video:"▷",document:"▤",file:"↧"})[msg.attachment.kind]||"↧");const details=el("div","mp-attachment-details");details.append(el("strong","",msg.attachment.filename),el("small","",Math.max(1,Math.round(msg.attachment.size/1024))+" KB · "+msg.attachment.kind));const download=el("button","mp-attachment-download","Download");download.type="button";download.onclick=async()=>{try{const url=await API.download(msg.attachment.url);const link=document.createElement("a");link.href=url;link.download=msg.attachment.filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(err){notice(err.message,true)}};card.append(icon,details,download);bubble.append(card);if(["photo","video","voice"].includes(msg.attachment.kind)){const preview=el(msg.attachment.kind==="photo"?"img":msg.attachment.kind==="video"?"video":"audio","mp-media-preview");preview.alt=msg.attachment.filename;if(msg.attachment.kind!=="photo"){preview.controls=true;preview.preload="metadata";}preview.classList.add("mp-media-loading");bubble.append(preview);API.download(msg.attachment.url).then(url=>{preview.src=url;preview.classList.remove("mp-media-loading");}).catch(err=>{preview.replaceWith(el("small","mp-error","Preview unavailable: "+err.message));});}}bubble.append(el("time","",time(msg.created_at)));host.append(bubble)});host.scrollTop=host.scrollHeight;}
 async function loadMessages(m,options){const host=main.querySelector(".mp-messages");if(!host)return;const cached=cachedMessages(m.id);if(cached!==null)paintMessages(host,cached);else if(!options?.silent)host.replaceChildren(el("p","mp-loading","Loading conversation…"));try{const data=await API.get("supervisor/personnel/"+m.id+"/messages");const messages=data.messages||[];saveCachedMessages(m.id,messages);if(host.isConnected&&String(selected?.id)===String(m.id)&&mode==="chat")paintMessages(host,messages);}catch(e){if(cached===null&&host.isConnected)host.replaceChildren(el("p","mp-error",e.message));}}
 async function invite(){
  const email=prompt("Enter the staff member's email address:");if(!email)return;
  try{const result=await API.post("supervisor/personnel/invites",{email});const url=result.invite_url||"";if(url&&navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);notice("Invitation created. Link copied; Admin approval is required before the person can join.");}else{window.prompt("Share this invitation link. Admin approval is required:",url);}}catch(e){notice(e.message,true)}
 }
 async function openOnboarding(){selected=null;mode="onboarding";main.innerHTML='<section class="mp-onboarding-panel"><header class="mp-info-topbar"><button class="mp-info-back" type="button">‹</button><strong>Staff onboarding</strong><span class="mp-onboarding-subtitle">Joining and orientation progress</span></header><div class="mp-onboarding-body"><p class="mp-loading">Loading onboarding records…</p></div></section>';main.querySelector(".mp-info-back").onclick=()=>{mode="empty";main.innerHTML='<div class="mp-empty"><div class="mp-empty-mark">M</div><h2>Your team, connected.</h2><p>Select a contact to view their details, or open their name to start a conversation.</p></div>'};const body=main.querySelector(".mp-onboarding-body");try{const data=await API.get("supervisor/personnel/onboarding");body.replaceChildren();(data.onboarding||[]).forEach(record=>{const card=el("article","mp-onboard-card");const head=el("div","mp-onboard-head");head.append(el("strong","",record.name),el("span","",record.status==="completed"?"Completed":record.status==="in_progress"?"In progress":"Not started"));card.append(head);const progress=el("div","mp-progress");const fill=el("span");fill.style.width=(record.progress||0)+"%";progress.append(fill);card.append(progress,el("small","mp-muted",record.completed_steps+" of "+record.total_steps+" steps completed"));const action=el("button","mp-primary",record.status==="not_started"?"Start onboarding":"Open checklist");action.type="button";action.onclick=async()=>{try{if(record.status==="not_started")await API.post("supervisor/personnel/"+record.staff_id+"/onboarding",{});const current=await API.get("supervisor/personnel/onboarding");const fresh=(current.onboarding||[]).find(x=>x.staff_id===record.staff_id);if(!fresh)return;drawChecklist(fresh);}catch(err){notice(err.message,true)}};card.append(action);body.append(card)});if(!(data.onboarding||[]).length)body.append(el("p","mp-muted","No active staff members are assigned to your team."));}catch(err){body.replaceChildren(el("p","mp-error",err.message))}}
 function drawChecklist(record){const body=main.querySelector(".mp-onboarding-body");body.replaceChildren();body.append(el("h2","",record.name+" · Onboarding checklist"),el("p","mp-muted","Tick each step only after it has been completed and verified."));const checks=el("div","mp-onboard-checks");record.steps.forEach(step=>{const label=el("label","mp-onboard-step");const box=document.createElement("input");box.type="checkbox";box.checked=Boolean(step.done);box.dataset.step=step.id;label.append(box,el("span","",step.label));checks.append(label)});body.append(checks);const notes=el("textarea","mp-onboard-notes");notes.maxLength=4000;notes.placeholder="Supervisor notes (optional)";notes.value=record.notes||"";body.append(notes);const save=el("button","mp-primary","Save onboarding progress");save.type="button";save.onclick=async()=>{save.disabled=true;try{const steps=Array.from(checks.querySelectorAll("input")).map(box=>({id:box.dataset.step,done:box.checked,completed_at:box.checked?new Date().toISOString():null}));await API.patch("supervisor/personnel/"+record.staff_id+"/onboarding",{steps,notes:notes.value});notice("Onboarding progress saved.");openOnboarding();}catch(err){notice(err.message,true)}finally{save.disabled=false}};body.append(save)}
 root.querySelector(".mp-my-profile").onclick=openOwnProfile;root.querySelector(".mp-invite").onclick=invite;root.querySelector(".mp-onboarding").onclick=openOnboarding;search.addEventListener("input",paintList);
 root.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{filter=b.dataset.filter;root.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));paintList()});
 await load();
}
window.MechnarPersonnel={render};
})();