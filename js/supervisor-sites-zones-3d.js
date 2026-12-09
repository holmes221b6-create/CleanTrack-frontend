(function(){
"use strict";
let THREE_PROMISE=null;
function three(){if(!THREE_PROMISE)THREE_PROMISE=import("https://cdn.jsdelivr.net/npm/three@0.170.0/+esm");return THREE_PROMISE;}
const STATUS={overdue:0xe45b69,attention:0xe58b55,"in-progress":0x6a9ce8,pending:0xd5ad58,completed:0x5bc49a,"no-data":0x778397};
function heat(ops){const list=Array.isArray(ops)?ops:[];if(!list.length)return{key:"no-data",count:0,open:0,overdue:0,completed:0};const norm=o=>String(o.status||"pending").trim().toLowerCase().replace(/[_-]+/g," ");const done=o=>["completed","complete","approved","verified","done","closed"].includes(norm(o));const cancelled=o=>["cancelled","canceled"].includes(norm(o));const overdue=o=>!done(o)&&!cancelled(o)&&(o.overdue===true||(o.due_at&&Number.isFinite(Date.parse(o.due_at))&&Date.parse(o.due_at)<Date.now()));const oc=list.filter(overdue).length,cc=list.filter(done).length,open=list.filter(o=>!done(o)&&!cancelled(o)).length;return{key:oc?"overdue":list.some(o=>norm(o)==="rejected")?"attention":list.some(o=>["in progress","started"].includes(norm(o)))?"in-progress":open?"pending":"completed",count:list.length,open,overdue:oc,completed:cc};}
function escapeText(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function mount(container,site,zones,operations,options){
 const T=await three(),root=container;root.replaceChildren();
 const shell=document.createElement("div");shell.className="msz3d-shell";
 const stage=document.createElement("div");stage.className="msz3d-stage";
 const canvas=document.createElement("canvas");canvas.setAttribute("aria-label","Interactive procedurally generated three-dimensional site model");
 const overlay=document.createElement("div");overlay.className="msz3d-overlay";
 const title=document.createElement("div");title.className="msz3d-title";
 const caption=document.createElement("div");caption.className="msz3d-caption";
 const mode=document.createElement("div");mode.className="msz3d-mode";
 const opsButton=document.createElement("button");opsButton.type="button";opsButton.textContent="Operational status";opsButton.className="is-active";
 const peopleButton=document.createElement("button");peopleButton.type="button";peopleButton.textContent="Team coverage";
 mode.append(opsButton,peopleButton);
 const hint=document.createElement("div");hint.className="msz3d-hint";hint.textContent="Drag to orbit · Scroll to zoom · Select a zone to inspect";
 const badge=document.createElement("div");badge.className="msz3d-badge";badge.textContent="PROCEDURAL 3D MODEL · SCHEMATIC";
 const loading=document.createElement("div");loading.className="msz3d-loading";loading.textContent="Constructing 3D site model…";
 stage.append(canvas,overlay,title,caption,mode,hint,badge,loading);shell.append(stage);
 const side=document.createElement("aside");side.className="msz3d-side";
 const sideHead=document.createElement("div");sideHead.className="msz3d-side-head";
 const sideTitle=document.createElement("div");sideTitle.innerHTML="<span>LOCATION INTELLIGENCE</span><strong></strong>";
 const sideCount=document.createElement("small");
 sideHead.append(sideTitle,sideCount);
 const zoneList=document.createElement("div");zoneList.className="msz3d-zone-list";
 const metrics=document.createElement("div");metrics.className="msz3d-metrics";
 const note=document.createElement("p");note.className="msz3d-note";note.textContent="This is an automatically generated spatial schematic. It is not a surveyed architectural model; exact building geometry requires a supplied site/floor plan or verified 3D source.";
 side.append(sideHead,metrics,zoneList,note);shell.append(side);root.append(shell);
 let renderer,scene,camera,world,raycaster,pointer,raf=0,resizeObserver=null,disposed=false,dragging=false,dragMoved=false,lastX=0,lastY=0,theta=Math.PI/4,phi=1.05,radius=27,viewMode="operations",currentSite=site,currentZones=zones||[],currentOps=operations||[],interactive=[];
 const reduce=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.outputColorSpace=T.SRGBColorSpace;
  scene=new T.Scene();scene.fog=new T.FogExp2(0x080d19,.018);
  camera=new T.PerspectiveCamera(34,1,.1,180);raycaster=new T.Raycaster();pointer=new T.Vector2();
  scene.add(new T.HemisphereLight(0xb9d1ff,0x111827,2.0));
  const key=new T.DirectionalLight(0xd9e6ff,3.0);key.position.set(12,22,10);key.castShadow=true;key.shadow.mapSize.set(1024,1024);scene.add(key);
  const rim=new T.PointLight(0x8b70d5,22,60);rim.position.set(-12,8,-10);scene.add(rim);
  const fill=new T.PointLight(0x4a87bd,13,55);fill.position.set(12,7,14);scene.add(fill);
  world=new T.Group();scene.add(world);
 }catch(err){loading.textContent="3D rendering is unavailable in this browser or graphics environment.";loading.classList.add("is-error");throw err;}
 const mat=(color,roughness=.72,metalness=.12,emissive=0x000000,intensity=0)=>new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:intensity});
 const baseMat=mat(0x182438,.85,.25),edgeMat=mat(0x34435d,.5,.45),roadMat=mat(0x101a2b,.95,.05),windowMat=mat(0x8eadd5,.3,.45,0x35547d,.42);
 function box(parent,w,h,d,x,y,z,material,opts={}){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=opts.shadow!==false;m.receiveShadow=true;parent.add(m);return m;}
 function textSprite(label){const c=document.createElement("canvas");c.width=512;c.height=128;const ctx=c.getContext("2d");ctx.fillStyle="rgba(7,13,25,.88)";ctx.strokeStyle="rgba(150,166,199,.5)";ctx.lineWidth=3;roundRect(ctx,8,8,496,112,18);ctx.fill();ctx.stroke();ctx.fillStyle="#eef3ff";ctx.font="600 34px Arial";ctx.textAlign="center";ctx.textBaseline="middle";let text=String(label||"Zone");while(ctx.measureText(text).width>450&&text.length>8)text=text.slice(0,-2)+"…";ctx.fillText(text,256,64);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sprite.scale.set(4.8,1.2,1);return sprite;}
 function roundRect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
 function zoneOps(z){return currentOps.filter(o=>String(o.zone_id)===String(z.id)||(!o.zone_id&&String(o.location_id)===String(currentSite.id)));}
 function colorFor(z){if(viewMode==="workforce"){const id=z.effective_team_id||z.team_id||currentSite.team_id;return id?0x548fc9:0xc17b65;}return STATUS[heat(zoneOps(z)).key]||STATUS["no-data"];}
 function buildModel(){
  while(world.children.length){const child=world.children.pop();child.traverse?.(o=>{o.geometry?.dispose?.();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.map?.dispose?.();m.dispose?.();});}});}
  interactive=[];const zs=currentZones.filter(z=>String(z.location_id)===String(currentSite.id));
  const count=Math.max(1,zs.length),cols=Math.max(1,Math.ceil(Math.sqrt(count))),rows=Math.max(1,Math.ceil(count/cols));
  const width=Math.max(18,cols*6.3+8),depth=Math.max(14,rows*5.6+7);
  box(world,width,.7,depth,0,-.45,0,baseMat);box(world,width+.55,.18,depth+.55,0,-.86,0,edgeMat);
  const floor=box(world,width-.9,.08,depth-.9,0,-.04,0,roadMat,{shadow:false});
  const grid=new T.GridHelper(Math.max(width,depth),Math.max(12,Math.ceil(Math.max(width,depth)/1.8)),0x3a4b69,0x25344b);grid.position.y=.015;world.add(grid);
  const perimeter=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(width-.5,.04,depth-.5)),new T.LineBasicMaterial({color:0x657b9e,transparent:true,opacity:.65}));perimeter.position.y=.08;world.add(perimeter);
  // A central service spine is a visual connector, not a claim about physical routes.
  const hub=box(world,3.5,.5,2.6,0,.28,0,mat(0x263b58,.48,.35,0x172e4e,.55));hub.userData={hub:true};
  box(world,2.7,1.8,1.9,0,1.35,0,mat(0x30435f,.4,.35,0x263c61,.5));
  const cap=box(world,3.0,.14,2.2,0,2.32,0,mat(0x526b91,.4,.45,0x2a456e,.5));cap.userData={hub:true};
  const coreLight=new T.Mesh(new T.TorusGeometry(1.55,.035,8,64),new T.MeshBasicMaterial({color:0x9a80dc,transparent:true,opacity:.8}));coreLight.rotation.x=Math.PI/2;coreLight.position.y=.62;world.add(coreLight);
  const pulseObjects=[];
  if(!zs.length){
   const generic=box(world,5,.24,4,0,.15,0,mat(0x33445e,.5,.25));box(world,3.2,2.8,2.4,0,1.65,0,mat(0x40536e,.42,.35,0x263e61,.35));box(world,3.6,.12,2.8,0,3.1,0,windowMat);
  }
  zs.forEach((z,i)=>{
   const col=i%cols,row=Math.floor(i/cols),x=(col-(cols-1)/2)*6.3,zp=(row-(rows-1)/2)*5.6;
   const group=new T.Group();group.position.set(x,0,zp);group.userData.zoneId=z.id;world.add(group);
   const c=colorFor(z),accent=mat(c,.42,.38,c,.28),structure=mat(0x293b55,.45,.32,0x1d3452,.3);
   box(group,4.9,.2,4.1,0,.16,0,mat(0x25344b,.68,.2));
   box(group,3.1,2.1,2.75,0,1.28,0,structure);
   box(group,3.35,.16,3.0,0,2.4,0,accent);
   // Recessed glass bands make each generated block read as a facility volume.
   for(let k=-1;k<=1;k++)box(group,3.13,.17,.035,0,.85,k*0.78,windowMat,{shadow:false});
   for(let k=-1;k<=1;k++)box(group,.035,.17,2.75,k*1.02,.85,0,windowMat,{shadow:false});
   const beacon=new T.Mesh(new T.SphereGeometry(.13,14,10),new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.5}));beacon.position.set(0,2.85,0);group.add(beacon);beacon.userData.pulse=true;
   const ring=new T.Mesh(new T.TorusGeometry(1.9,.035,8,48),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.7}));ring.rotation.x=Math.PI/2;ring.position.y=.29;group.add(ring);
   const label=textSprite(z.name||"Unnamed zone");label.position.set(0,3.7,0);group.add(label);
   group.traverse(o=>{if(o.isMesh){o.userData.zoneId=z.id;if(o.material)o.material.userData.baseEmissive=o.material.emissiveIntensity||0;}});
   interactive.push(group);
   const points=[new T.Vector3(0,.48,0),new T.Vector3(x,.48,zp)];
   const path=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineDashedMaterial({color:0x7b83b2,dashSize:.28,gapSize:.2,transparent:true,opacity:.55}));path.computeLineDistances();world.add(path);
   const pulse=new T.Mesh(new T.SphereGeometry(.075,10,8),new T.MeshBasicMaterial({color:0xc5b8ff}));world.add(pulse);pulseObjects.push({mesh:pulse,x,z:zp,phase:i*.73});
  });
  const titleText=currentSite.name||"Selected site";sideTitle.querySelector("strong").textContent=titleText;sideCount.textContent=zs.length+" ZONES";
  metrics.replaceChildren();
  const siteOpsList=currentOps.filter(o=>String(o.location_id)===String(currentSite.id)||zs.some(z=>String(z.id)===String(o.zone_id)));
  const total=siteOpsList.length,open=siteOpsList.filter(o=>!["completed","complete","approved","verified","done","closed","cancelled","canceled"].includes(String(o.status||"").toLowerCase())).length,late=siteOpsList.filter(o=>heat([o]).overdue>0).length;
  [[total,"OPERATIONS"],[open,"OPEN"],[late,"OVERDUE"]].forEach(([v,l])=>{const item=document.createElement("div");item.className="msz3d-metric";item.innerHTML="<strong>"+v+"</strong><span>"+l+"</span>";metrics.append(item);});
  zoneList.replaceChildren();
  if(!zs.length){const empty=document.createElement("p");empty.className="msz3d-empty";empty.textContent="No zones are recorded for this site yet. The generated environment is a site shell; no zone structures or sample records have been invented.";zoneList.append(empty);}
  zs.forEach(z=>{
   const h=heat(zoneOps(z)),row=document.createElement("button");row.type="button";row.className="msz3d-zone-row";row.innerHTML="<span class=\"msz3d-dot\" style=\"--zone-color:#"+colorFor(z).toString(16).padStart(6,"0")+"\"></span><span class=\"msz3d-zone-copy\"><strong>"+escapeText(z.name||"Unnamed zone")+"</strong><small>"+escapeText(z.floor_label||"Area not specified")+" · "+h.count+" operations · "+escapeText(z.effective_team_name||z.team_name||"Team not recorded")+"</small></span><span class=\"msz3d-zone-state\">"+escapeText(h.key.replace("-"," "))+"</span>";
   row.addEventListener("click",()=>options?.onZoneSelect?.(z.id));zoneList.append(row);
  });
  caption.textContent=(currentSite.address||"Address not recorded")+" · "+(currentSite.team_name||"No site-level team label")+(currentSite.latitude!=null&&currentSite.longitude!=null?" · GPS saved":"");
  const source=document.createElement("span");source.textContent="Generated from saved site and zone records";badge.title=source.textContent;
  camera.position.set(Math.sin(theta)*radius,Math.sin(phi)*radius,Math.cos(theta)*radius);camera.lookAt(0,0,0);
  return {pulseObjects,zoneCount:zs.length};
 }
 let model=buildModel();
 function resize(){if(disposed||!renderer)return;const w=Math.max(320,stage.clientWidth),h=Math.max(320,stage.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 if(window.ResizeObserver){resizeObserver=new ResizeObserver(resize);resizeObserver.observe(stage);}else window.addEventListener("resize",resize);
 resize();
 function updateCamera(){const r=radius;camera.position.set(Math.sin(theta)*Math.sin(phi)*r,Math.cos(phi)*r,Math.cos(theta)*Math.sin(phi)*r);camera.lookAt(0,.35,0);}
 updateCamera();
 function onPointerDown(ev){dragging=true;dragMoved=false;lastX=ev.clientX;lastY=ev.clientY;stage.setPointerCapture?.(ev.pointerId);}
 function onPointerMove(ev){if(dragging){const dx=ev.clientX-lastX,dy=ev.clientY-lastY;if(Math.abs(dx)+Math.abs(dy)>3)dragMoved=true;theta-=dx*.006;phi=Math.max(.35,Math.min(1.38,phi+dy*.005));lastX=ev.clientX;lastY=ev.clientY;updateCamera();}const rect=canvas.getBoundingClientRect();pointer.x=((ev.clientX-rect.left)/rect.width)*2-1;pointer.y=-((ev.clientY-rect.top)/rect.height)*2+1;}
 function onPointerUp(ev){if(!dragging)return;dragging=false;if(!dragMoved){raycaster.setFromCamera(pointer,camera);const hits=raycaster.intersectObjects(interactive,true);const hit=hits.find(x=>x.object.userData.zoneId!==undefined);if(hit)options?.onZoneSelect?.(hit.object.userData.zoneId);}}
 function onWheel(ev){ev.preventDefault();radius=Math.max(13,Math.min(45,radius+ev.deltaY*.018));updateCamera();}
 canvas.addEventListener("pointerdown",onPointerDown);canvas.addEventListener("pointermove",onPointerMove);canvas.addEventListener("pointerup",onPointerUp);canvas.addEventListener("pointercancel",()=>{dragging=false;});canvas.addEventListener("wheel",onWheel,{passive:false});
 opsButton.addEventListener("click",()=>{viewMode="operations";opsButton.classList.add("is-active");peopleButton.classList.remove("is-active");model=buildModel();});
 peopleButton.addEventListener("click",()=>{viewMode="workforce";peopleButton.classList.add("is-active");opsButton.classList.remove("is-active");model=buildModel();});
 function animate(){if(disposed)return;raf=requestAnimationFrame(animate);if(!reduce&&!dragging){theta+=.00055;updateCamera();}const time=performance.now()*.001;model.pulseObjects.forEach(p=>{const t=(time*.16+p.phase)%1;p.mesh.position.set(p.x*t,.48,p.z*t);});renderer.render(scene,camera);}
 animate();loading.remove();
 const controller={
  update(nextSite,nextZones,nextOps){currentSite=nextSite;currentZones=nextZones||[];currentOps=nextOps||[];model=buildModel();},
  destroy(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);resizeObserver?.disconnect();window.removeEventListener("resize",resize);canvas.removeEventListener("pointerdown",onPointerDown);canvas.removeEventListener("pointermove",onPointerMove);canvas.removeEventListener("pointerup",onPointerUp);canvas.removeEventListener("wheel",onWheel);renderer.dispose();world.traverse(o=>{o.geometry?.dispose?.();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{m.map?.dispose?.();m.dispose?.();});}});root.replaceChildren();}
 };
 return controller;
}
window.MechnarFacility3D=Object.freeze({mount});
})();