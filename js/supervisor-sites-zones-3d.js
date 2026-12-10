(function(){
"use strict";
let THREE_PROMISE=null;
function three(){
 if(!THREE_PROMISE)THREE_PROMISE=import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js")
  .catch(()=>import("https://unpkg.com/three@0.170.0/build/three.module.js"));
 return THREE_PROMISE;
}
const PALETTE={overdue:0xff6478,attention:0xffa45f,"in-progress":0x55c9ed,pending:0xf0c56e,completed:0x5bd7b0,"no-data":0x6d9eb7};
const DONE=new Set(["completed","complete","approved","verified","done","closed"]);
const CANCELLED=new Set(["cancelled","canceled"]);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function norm(o){return String(o?.status||"pending").trim().toLowerCase().replace(/[_-]+/g," ");}
function isLate(o){const due=Date.parse(o?.due_at||o?.due_date||"");return !DONE.has(norm(o))&&!CANCELLED.has(norm(o))&&(o?.overdue===true||(Number.isFinite(due)&&due<Date.now()));}
function statsFor(list){const a=Array.isArray(list)?list:[],done=a.filter(o=>DONE.has(norm(o))).length,late=a.filter(isLate).length,open=a.filter(o=>!DONE.has(norm(o))&&!CANCELLED.has(norm(o))).length;return{total:a.length,done,late,open};}
function statusFor(list){const s=statsFor(list);if(s.late)return"overdue";if((list||[]).some(o=>norm(o)==="rejected"))return"attention";if((list||[]).some(o=>["in progress","started"].includes(norm(o))))return"in-progress";if(s.open)return"pending";return list?.length?"completed":"no-data";}
function mount(container,initialSite,initialZones,initialOps,options){
 return three().then(T=>create(T,container,initialSite,initialZones,initialOps,options));
}
function create(T,root,initialSite,initialZones,initialOps,options){
 root.replaceChildren();
 const shell=document.createElement("div");shell.className="msz3d-shell";
 const stage=document.createElement("section");stage.className="msz3d-stage";stage.setAttribute("aria-label","Interactive 3D site digital twin");
 const canvas=document.createElement("canvas");canvas.setAttribute("aria-label","Procedurally generated 3D facility model. Drag to orbit and select zones.");
 const hud=document.createElement("div");hud.className="msz3d-hud";
 const title=document.createElement("div");title.className="msz3d-title";
 const caption=document.createElement("div");caption.className="msz3d-caption";
 const live=document.createElement("div");live.className="msz3d-live";live.innerHTML="<span></span> LIVE SITE MODEL";
 const mode=document.createElement("div");mode.className="msz3d-mode";
 const opsBtn=document.createElement("button"),teamBtn=document.createElement("button");[opsBtn,teamBtn].forEach(b=>b.type="button");opsBtn.textContent="Operational status";teamBtn.textContent="Team coverage";opsBtn.className="is-active";mode.append(opsBtn,teamBtn);
 const hint=document.createElement("div");hint.className="msz3d-hint";hint.textContent="DRAG TO ORBIT  ·  SCROLL TO ZOOM  ·  SELECT A ZONE";
 const legend=document.createElement("div");legend.className="msz3d-legend";legend.innerHTML='<span><i class="late"></i>Overdue</span><span><i class="active"></i>Active</span><span><i class="clear"></i>No linked operations</span>';
 stage.append(canvas,hud,title,caption,live,mode,hint,legend);
 const side=document.createElement("aside");side.className="msz3d-side";
 const sideHead=document.createElement("div");sideHead.className="msz3d-side-head";sideHead.innerHTML='<div><span>LOCATION INTELLIGENCE</span><strong></strong><small></small></div><b class="msz3d-side-count"></b>';
 const metrics=document.createElement("div");metrics.className="msz3d-metrics";
 const network=document.createElement("div");network.className="msz3d-network";network.innerHTML='<div class="msz3d-side-label">CONNECTED ZONE NETWORK</div><div class="msz3d-network-visual"><span></span><span></span><span></span><span></span><span></span></div>';
 const zoneList=document.createElement("div");zoneList.className="msz3d-zone-list";
 const note=document.createElement("p");note.className="msz3d-note";note.textContent="Generated spatial schematic · exact architectural geometry requires a verified floor plan or 3D source.";
 side.append(sideHead,metrics,network,zoneList,note);shell.append(stage,side);root.append(shell);
 let renderer,scene,camera,world,raycaster,pointer,raf=0,observer=null,disposed=false,dragging=false,dragMoved=false,lastX=0,lastY=0,theta=Math.PI/4,phi=1.04,radius=34,viewMode="operations",site=initialSite,zones=initialZones||[],ops=initialOps||[],interactive=[],pulsePaths=[];
 const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches||false;
 const mat=(color,roughness=.58,metalness=.25,emissive=0,intensity=0,transparent=false,opacity=1)=>new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:intensity,transparent,opacity,depthWrite:!transparent});
 try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance",preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));renderer.setClearColor(0x061321,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;
  scene=new T.Scene();scene.fog=new T.FogExp2(0x061321,.010);
  camera=new T.PerspectiveCamera(34,1,.1,260);raycaster=new T.Raycaster();pointer=new T.Vector2();
  scene.add(new T.HemisphereLight(0xb9e8ff,0x07101d,2.15));
  const key=new T.DirectionalLight(0xd9f7ff,3.1);key.position.set(13,24,12);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);
  const cyan=new T.PointLight(0x19d9ef,42,90);cyan.position.set(-13,10,-10);scene.add(cyan);
  const blue=new T.PointLight(0x2487c5,24,85);blue.position.set(15,9,14);scene.add(blue);
  world=new T.Group();scene.add(world);
 }catch(e){const fail=document.createElement("div");fail.className="msz3d-failure";fail.textContent="3D rendering is unavailable in this browser or graphics environment.";root.replaceChildren(fail);throw e;}
 const shared={base:mat(0x10283a,.62,.42),floor:mat(0x18364a,.48,.35),glass:mat(0x48cce0,.24,.55,0x087f9b,.5,true,.24),wall:mat(0x8bd9e5,.38,.22,0x12475b,.28,true,.48),edge:mat(0x40d9ed,.28,.55,0x14a8c4,.95),dark:mat(0x0a1b2b,.8,.22),furniture:mat(0x31566b,.62,.25),white:mat(0xb9dce4,.48,.2),rack:mat(0x32647a,.45,.5)};
 function box(parent,w,h,d,x,y,z,material,opts={}){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=opts.shadow!==false;m.receiveShadow=true;parent.add(m);return m;}
 function line(parent,points,color=0x23d7e9,opacity=.7){const g=new T.BufferGeometry().setFromPoints(points);const m=new T.Line(g,new T.LineBasicMaterial({color,transparent:true,opacity}));parent.add(m);return m;}
 function labelSprite(text){const c=document.createElement("canvas");c.width=512;c.height=128;const x=c.getContext("2d");x.fillStyle="rgba(3,18,31,.88)";x.strokeStyle="rgba(58,220,237,.72)";x.lineWidth=3;x.beginPath();x.roundRect(8,8,496,112,16);x.fill();x.stroke();x.fillStyle="#dcfbff";x.font="600 34px Arial";x.textAlign="center";x.textBaseline="middle";let t=String(text||"Zone");while(x.measureText(t).width>450&&t.length>8)t=t.slice(0,-2)+"…";x.fillText(t,256,64);const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));sprite.scale.set(5.1,1.25,1);return sprite;}
 function zoneOperations(z){return ops.filter(o=>String(o.zone_id)===String(z.id)||(!o.zone_id&&String(o.location_id)===String(site?.id)));}
 function zoneColor(z){if(viewMode==="team"){const team=z.effective_team_id||z.team_id||site?.team_id;return team?0x35c9df:0xe0a56b;}return PALETTE[statusFor(zoneOperations(z))];}
 function clearWorld(){while(world.children.length){const o=world.children[0];world.remove(o);o.traverse?.(n=>{n.geometry?.dispose?.();if(n.material){(Array.isArray(n.material)?n.material:[n.material]).forEach(m=>{m.map?.dispose?.();m.dispose?.();});}});}interactive=[];pulsePaths=[];}
 function furniture(group,z,w,d){
  const name=String(z.name||"").toLowerCase(),floor=String(z.floor_label||"").toLowerCase();
  if(/bath|toilet|wash|restroom/.test(name)){
   for(let i=0;i<2;i++){const x=(i-.5)*1.55;box(group,.72,.08,.62,x,.28,-.75,shared.white);box(group,.52,.72,.48,x,.67,-.75,shared.furniture);box(group,.48,.08,.45,x,.31,.95,shared.white);}
   box(group,2.8,.12,.12,0,1.65,-1.6,shared.edge);
  }else if(/warehouse|store|stock|inventory|storage/.test(name)){
   for(let i=0;i<3;i++){const x=(i-1)*1.05;box(group,.12,1.8,.12,x,.95,-1.25,shared.edge);box(group,.12,1.8,.12,x,.95,1.25,shared.edge);for(let y=.55;y<=1.65;y+=.55)box(group,.95,.08,2.5,x,y,0,shared.rack);}
  }else if(/factory|production|machine|plant|workshop/.test(name)){
   for(let i=0;i<2;i++){const x=(i-.5)*1.8;box(group,1.25,.8,1.05,x,.58,0,shared.furniture);box(group,1.32,.08,1.12,x,1.03,0,shared.edge);box(group,.18,1.1,.18,x,.6,-.48,shared.white);}
  }else{
   for(let i=0;i<2;i++){const x=(i-.5)*1.9;box(group,1.35,.16,.72,x,.45,-.65,shared.furniture);box(group,.12,.72,.12,x-.48,.12,-.65,shared.edge);box(group,.12,.72,.12,x+.48,.12,-.65,shared.edge);box(group,.32,.42,.32,x,.65,.78,shared.white);}
  }
  // Small ceiling/service rails are visual structure, not simulated sensor devices.
  box(group,w-.8,.055,.055,0,2.18,-d/2+.45,shared.edge,{shadow:false});
 }
 function drawSide(){
  const zs=zones.filter(z=>String(z.location_id)===String(site?.id));
  const siteOps=ops.filter(o=>String(o.location_id)===String(site?.id)||zs.some(z=>String(z.id)===String(o.zone_id)));
  const s=statsFor(siteOps);sideHead.querySelector("strong").textContent=site?.name||"Selected site";sideHead.querySelector("small").textContent=[site?.address,site?.team_name?"Team · "+site.team_name:null].filter(Boolean).join("  /  ")||"Site details not recorded";sideHead.querySelector(".msz3d-side-count").textContent=zs.length+" ZONES";
  metrics.replaceChildren();[[s.total,"OPERATIONS"],[s.open,"OPEN"],[s.late,"OVERDUE"]].forEach(([v,l])=>{const d=document.createElement("div");d.className="msz3d-metric";d.innerHTML="<strong>"+v+"</strong><span>"+l+"</span>";metrics.append(d);});
  zoneList.replaceChildren();
  if(!zs.length){const p=document.createElement("p");p.className="msz3d-empty";p.textContent="No zones are recorded for this site. The 3D view shows the site shell only; no zone records are invented.";zoneList.append(p);}
  zs.forEach(z=>{const os=zoneOperations(z),st=statusFor(os),b=document.createElement("button");b.type="button";b.className="msz3d-zone-row";b.style.setProperty("--zone-color","#"+zoneColor(z).toString(16).padStart(6,"0"));b.innerHTML='<i class="msz3d-dot"></i><span class="msz3d-zone-copy"><strong>'+esc(z.name||"Unnamed zone")+'</strong><small>'+esc(z.floor_label||"Area not specified")+' · '+os.length+' operations</small></span><small class="msz3d-zone-state">'+esc(st.replace("-"," "))+'</small>';b.addEventListener("click",()=>options?.onZoneSelect?.(z.id));zoneList.append(b);});
 }
 function build(){
  clearWorld();const zs=zones.filter(z=>String(z.location_id)===String(site?.id)),n=zs.length,cols=Math.max(1,Math.ceil(Math.sqrt(Math.max(1,n)))),rows=Math.max(1,Math.ceil(Math.max(1,n)/cols)),cw=6.7,cd=5.6,gap=.24,w=cols*cw+(cols-1)*gap+2.2,d=rows*cd+(rows-1)*gap+2.2;
  box(world,w,.72,d,0,-.52,0,shared.base);box(world,w+.45,.12,d+.45,0,-.94,0,shared.edge);
  box(world,w-.55,.08,d-.55,0,-.11,0,shared.floor);
  const grid=new T.GridHelper(Math.max(w,d),Math.max(16,Math.ceil(Math.max(w,d)/1.3)),0x1c7f98,0x16465d);grid.position.y=-.055;world.add(grid);
  // Glass perimeter shell gives the generated site the open-roof digital-twin silhouette.
  const wallH=2.45,th=.12;box(world,w,wallH,th,0,wallH/2-.08,-d/2,shared.glass);box(world,w,wallH,th,0,wallH/2-.08,d/2,shared.glass);box(world,th,wallH,d, -w/2,wallH/2-.08,0,shared.glass);box(world,th,wallH,d,w/2,wallH/2-.08,0,shared.glass);
  // Luminous structural perimeter and corner pylons.
  line(world,[new T.Vector3(-w/2,.05,-d/2),new T.Vector3(w/2,.05,-d/2),new T.Vector3(w/2,.05,d/2),new T.Vector3(-w/2,.05,d/2),new T.Vector3(-w/2,.05,-d/2)],0x25d8ed,.9);
  for(const [x,z] of [[-w/2,-d/2],[w/2,-d/2],[-w/2,d/2],[w/2,d/2]]){box(world,.16,wallH+.15,.16,x,wallH/2-.02,z,shared.edge);}
  const hub=new T.Group();hub.position.set(0,.12,0);world.add(hub);box(hub,2.5,.42,2.1,0,.3,0,mat(0x15536a,.3,.55,0x13a9c7,1));box(hub,1.85,1.25,1.5,0,1.08,0,mat(0x1b5368,.28,.48,0x0c8ca8,.9));const core=new T.Mesh(new T.TorusGeometry(1.25,.045,10,72),new T.MeshBasicMaterial({color:0x48f1f5,transparent:true,opacity:.9}));core.rotation.x=Math.PI/2;core.position.y=.56;hub.add(core);
  const pulseMeshes=[];
  if(!n){const pad=box(world,5,.16,4,0,.12,0,shared.furniture);box(world,3.3,2.2,2.5,0,1.25,0,shared.glass);}
  zs.forEach((z,i)=>{
   const col=i%cols,row=Math.floor(i/cols),x=(col-(cols-1)/2)*(cw+gap),zpos=(row-(rows-1)/2)*(cd+gap),g=new T.Group();g.position.set(x,0,zpos);g.userData.zoneId=z.id;world.add(g);
   const color=zoneColor(z),accent=mat(color,.32,.48,color,.65),floorMat=mat(0x1a394c,.52,.32,0x0a5c72,.25);
   box(g,cw-.12,.12,cd-.12,0,.02,0,floorMat);
   // Room partitions are built from the saved zone grid; roof is omitted for an open architectural cutaway.
   const wall=mat(0x64c7d5,.38,.28,0x0b7186,.32,true,.52);
   box(g,cw-.22,2.15,.09,0,1.08,-cd/2+.08,wall);box(g,.09,2.15,cd-.22,-cw/2+.08,1.08,0,wall);
   box(g,cw-.22,.16,.1,0,2.22,cd/2-.08,accent);box(g,.1,2.15,cd-.22,cw/2-.08,1.08,0,wall);
   // Glowing zone perimeter, corner columns, and floor inset.
   line(g,[new T.Vector3(-cw/2+.2,.12,-cd/2+.2),new T.Vector3(cw/2-.2,.12,-cd/2+.2),new T.Vector3(cw/2-.2,.12,cd/2-.2),new T.Vector3(-cw/2+.2,.12,cd/2-.2),new T.Vector3(-cw/2+.2,.12,-cd/2+.2)],color,.9);
   const beacon=new T.Mesh(new T.SphereGeometry(.14,16,12),new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.8}));beacon.position.set(0,2.65,0);g.add(beacon);beacon.userData.pulse=true;
   const ring=new T.Mesh(new T.TorusGeometry(1.75,.035,8,48),new T.MeshBasicMaterial({color,transparent:true,opacity:.8}));ring.rotation.x=Math.PI/2;ring.position.y=.17;g.add(ring);
   furniture(g,z,cw,cd);const tag=labelSprite(z.name||"Zone");tag.position.set(0,3.45,0);g.add(tag);
   g.traverse(o=>{if(o.isMesh)o.userData.zoneId=z.id;});interactive.push(g);
   const start=new T.Vector3(0,.75,0),end=new T.Vector3(x,.72,zpos),mid=new T.Vector3(x*.5,2.5+((i%3)*.45),zpos*.5),curve=new T.QuadraticBezierCurve3(start,mid,end);
   const path=new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(48)),new T.LineBasicMaterial({color:0x31dcec,transparent:true,opacity:.48}));world.add(path);
   const pulse=new T.Mesh(new T.SphereGeometry(.09,12,10),new T.MeshBasicMaterial({color:0xa5fbff}));world.add(pulse);pulseMeshes.push({mesh:pulse,curve,phase:i*.21});
  });
  const radiusFit=Math.max(w,d)*1.42+8;radius=Math.max(17,Math.min(82,radiusFit));camera.lookAt(0,.4,0);drawSide();
  return{pulseMeshes,zoneCount:n};
 }
 let model=build();
 function resize(){if(disposed||!renderer)return;const w=Math.max(320,stage.clientWidth),h=Math.max(320,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 if(window.ResizeObserver){observer=new ResizeObserver(resize);observer.observe(stage);}else window.addEventListener("resize",resize);resize();
 function updateCamera(){camera.position.set(Math.sin(theta)*Math.sin(phi)*radius,Math.cos(phi)*radius,Math.cos(theta)*Math.sin(phi)*radius);camera.lookAt(0,.45,0);}
 updateCamera();
 function pointerMove(e){if(dragging){const dx=e.clientX-lastX,dy=e.clientY-lastY;if(Math.abs(dx)+Math.abs(dy)>3)dragMoved=true;theta-=dx*.006;phi=Math.max(.36,Math.min(1.38,phi+dy*.005));lastX=e.clientX;lastY=e.clientY;updateCamera();}const r=canvas.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;}
 function pointerDown(e){dragging=true;dragMoved=false;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture?.(e.pointerId);}
 function pointerUp(){if(!dragging)return;dragging=false;if(!dragMoved){raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(interactive,true).find(h=>h.object.userData.zoneId!==undefined);if(hit)options?.onZoneSelect?.(hit.object.userData.zoneId);}}
 function wheel(e){e.preventDefault();radius=Math.max(17,Math.min(100,radius+e.deltaY*.025));updateCamera();}
 canvas.addEventListener("pointerdown",pointerDown);canvas.addEventListener("pointermove",pointerMove);canvas.addEventListener("pointerup",pointerUp);canvas.addEventListener("pointercancel",()=>dragging=false);canvas.addEventListener("wheel",wheel,{passive:false});
 opsBtn.addEventListener("click",()=>{viewMode="operations";opsBtn.classList.add("is-active");teamBtn.classList.remove("is-active");model=build();updateCamera();});
 teamBtn.addEventListener("click",()=>{viewMode="team";teamBtn.classList.add("is-active");opsBtn.classList.remove("is-active");model=build();updateCamera();});
 function animate(){if(disposed)return;raf=requestAnimationFrame(animate);const time=performance.now()*.001;if(!reduced&&!dragging){theta+=.00032;updateCamera();}model.pulseMeshes.forEach(p=>{const t=reduced?.5:(time*.13+p.phase)%1;p.mesh.position.copy(p.curve.getPoint(t));});renderer.render(scene,camera);}
 animate();
 const controller={
  snapshot(){if(disposed||!renderer)return null;renderer.render(scene,camera);return canvas.toDataURL("image/png");},
  update(nextSite,nextZones,nextOps){site=nextSite;zones=nextZones||[];ops=nextOps||[];title.textContent=site?.name||"SITE DIGITAL TWIN";caption.textContent=site?.address||"Generated from saved location and zone records";build();updateCamera();},
  destroy(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer?.disconnect();window.removeEventListener("resize",resize);canvas.removeEventListener("pointerdown",pointerDown);canvas.removeEventListener("pointermove",pointerMove);canvas.removeEventListener("pointerup",pointerUp);canvas.removeEventListener("wheel",wheel);clearWorld();renderer.dispose();root.replaceChildren();}
 };
 title.textContent=site?.name||"SITE DIGITAL TWIN";caption.textContent=site?.address||"Generated from saved location and zone records";live.setAttribute("aria-label","Live visualisation based on saved site data");
 return controller;
}
window.MechnarFacility3D=Object.freeze({mount});
})();