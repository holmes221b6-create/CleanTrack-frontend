(function(){
"use strict";
const API=window.CleanTrackApi, AUTH=window.CleanTrackAuth;
const role=()=>String(AUTH?.getCurrentUser?.()?.role||"").toLowerCase();
const $=(t,c,txt)=>{const n=document.createElement(t);if(c)n.className=c;if(txt!==undefined)n.textContent=String(txt);return n};
const btn=(label,fn,primary)=>{const b=$("button","mt-btn"+(primary?" mt-btn-primary":""),label);b.type="button";b.addEventListener("click",fn);return b};
const field=(label,control)=>{const l=$("label","mt-field");l.append($("span","",label),control);return l};
const input=(name,value,type)=>{const n=$("input","mt-input");n.name=name;n.type=type||"text";n.value=value??"";return n};
const area=(name,value)=>{const n=$("textarea","mt-input");n.name=name;n.value=value||"";n.rows=3;return n};
const select=(name,opts,value)=>{const n=$("select","mt-input");n.name=name;opts.forEach(([v,l])=>{const o=$("option","",l);o.value=v;n.append(o)});n.value=value??opts[0]?.[0]??"";return n};
function notice(root,msg,error){let n=root.querySelector(".mt-notice");if(!n){n=$("p","mt-notice");root.prepend(n)}n.textContent=msg;n.classList.toggle("is-error",!!error);n.hidden=!msg}
function panel(title,subtitle,content){
 const overlay=$("div","mt-overlay"),dialog=$("section","mt-panel");dialog.setAttribute("role","dialog");dialog.setAttribute("aria-modal","true");
 const head=$("header","mt-panel-head"),copy=$("div","");copy.append($("p","mt-eyebrow","MECHNAR WORKSPACE"),$("h2","",title),$("p","mt-muted",subtitle));
 const close=btn("×",()=>overlay.remove());close.className="mt-close";close.setAttribute("aria-label","Close panel");head.append(copy,close);dialog.append(head,content);overlay.append(dialog);
 overlay.addEventListener("click",e=>{if(e.target===overlay)overlay.remove()});document.addEventListener("keydown",function esc(e){if(e.key==="Escape"&&overlay.isConnected){overlay.remove();document.removeEventListener("keydown",esc)}});
 const teamWorkspace=document.querySelector(".ct-team-fullscreen-shell");
 (teamWorkspace||document.body).append(overlay);return {overlay,dialog};
}
function shell(container,eyebrow,title,desc){container.replaceChildren();const root=$("section","mt-page");const head=$("header","mt-page-head"),copy=$("div","");copy.append($("p","mt-eyebrow",eyebrow),$("h1","",title),$("p","mt-muted",desc));head.append(copy);root.append(head);container.append(root);return root}
function table(headers,rows){const wrap=$("div","mt-table-wrap"),t=$("table","mt-table"),thead=$("thead"),tr=$("tr");headers.forEach(x=>tr.append($("th","",x)));thead.append(tr);const body=$("tbody");rows.forEach(row=>{const r=$("tr");row.forEach(cell=>{const td=$("td");if(cell instanceof Node)td.append(cell);else td.textContent=cell??"—";r.append(td)});body.append(r)});t.append(thead,body);wrap.append(t);return wrap}
function stats(items){const n=$("div","mt-stats");items.forEach(([k,v])=>{const x=$("div","mt-stat");x.append($("span","mt-muted",k),$("strong","",v));n.append(x)});return n}
async function renderInventory(container){
 const root=shell(container,"OPERATIONS RESOURCES","Inventory","A unified inventory control centre for assets, procurement, stock, locations and demand.");
  root.classList.add("mt-inventory-page");
 if(role()==="supervisor")root.classList.add("mt-inventory-page--supervisor");
 const canManage=["admin","supervisor"].includes(role());
 const state={items:[],requests:[],purchases:[],suppliers:[],transfers:[],locations:[],maintenance:[],analytics:null,view:"overview"};
 const toolbar=$("div","mt-toolbar mt-inventory-toolbar"),search=input("search","","search"),searchWrap=$("form","mt-inventory-search");
 search.placeholder="Search item, SKU, supplier, location, request or transfer";search.setAttribute("aria-label","Search all inventory records");
 const searchButton=btn("Search",null,true);searchButton.type="submit";searchWrap.append(search,searchButton);
 const toolbarTop=$("div","mt-inventory-toolbar-top");
 const moreActions=$("details","mt-inventory-more-actions");
 const moreToggle=$("summary","mt-inventory-more-toggle","More actions");
 moreToggle.setAttribute("aria-label","Open inventory sections and navigation");
 const moreMenu=$("div","mt-inventory-more-menu");
 const toolbarActions=$("div","mt-toolbar-actions mt-inventory-action-group");
 const isSupervisor=role()==="supervisor";
 if(isSupervisor){
  [
   ["+ Register item",()=>itemPanel(null),true],
   ["Record purchase",()=>purchasePanel()],
   ["Upload invoice",()=>invoicePanel()],
   ["Record stock movement",()=>movementPicker()],
   ["Receive stock",()=>movementPicker("receipt")],
   ["Record consumption",()=>movementPicker("consumption")],
   ["Create transfer",()=>transferPanel()],
   ["New request",()=>requestPanel()],
   ["Export items CSV",exportItemsCsv],
   ["Refresh",load]
  ].forEach(([label,action,primary])=>toolbarActions.append(btn(label,action,!!primary)));
 }else{
  if(canManage)toolbarActions.append(btn("+ Register item",()=>itemPanel(null),true),btn("Record stock movement",()=>movementPicker()));
  toolbarActions.append(btn("New request",()=>requestPanel()),btn("Export items CSV",exportItemsCsv),btn("Refresh",load));
 }
 const tabs=$("nav","mt-inventory-tabs");
 const views=[["overview","Overview"],["items","Items & assets"],["procurement","Procurement"],["stock","Stock control"],["locations","Locations"],["transfers","Transfers"],["requests","Requests"],["maintenance","Maintenance"],["analytics","Analytics"],["forecast","Forecast"],["history","Movement history"]];
 views.forEach(([id,label])=>{const b=btn(label,()=>{moreActions.open=false;openViewPanel(id,label)});b.dataset.view=id;tabs.append(b)});
 moreMenu.append(tabs);moreActions.append(moreToggle,moreMenu);toolbarTop.append(searchWrap,moreActions);
 toolbar.append(toolbarTop,toolbarActions);root.append(toolbar);
 searchWrap.addEventListener("submit",e=>{e.preventDefault();drawSearchResults()});
 search.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();drawSearchResults()}});
 const content=$("div","mt-content");let activeContent=content;root.append(content);
 async function load(){
  activeContent.replaceChildren($("p","mt-muted","Synchronising inventory records…"));
  try{
   const [inv,req]=await Promise.all([API.get("org-tools/inventory"),API.get("org-tools/inventory-requests")]);
   state.items=inv.items||[];state.requests=req.requests||[];
   if(canManage){
    const results=await Promise.all([API.get("org-tools/inventory-purchases"),API.get("org-tools/inventory-suppliers"),API.get("org-tools/inventory-transfers")]);
    state.purchases=results[0].purchases||[];state.suppliers=results[1].suppliers||[];state.transfers=results[2].transfers||[];const maintenance=await API.get("org-tools/inventory-maintenance");state.maintenance=maintenance.records||[];
   }
   const loc=await API.get("org-tools/inventory-locations").catch(()=>({locations:[]}));
   state.locations=loc.locations||[];
   root.querySelector(".mt-stats")?.remove();draw();
  }catch(e){activeContent.replaceChildren($("p","mt-error",e.message||"Inventory could not be loaded."),btn("Retry",load))}
 }
 function metric(label,value,sub,action){const b=btn("",action);b.className="mt-stat mt-stat-action";b.append($("span","mt-muted",label),$("strong","",String(value)),$("small","mt-muted",sub));return b}
 function openViewPanel(id,label){state.view=id;const body=$("div","mt-content");panel(label,"Inventory workspace · "+label,body);activeContent=body;draw()}
 function drawSearchResults(){
  const q=search.value.trim().toLowerCase();
  if(!q){draw();return}
  const groups=[
   ["Items & assets",state.items],["Requests",state.requests],["Purchases",state.purchases],
   ["Suppliers",state.suppliers],["Transfers",state.transfers],["Stock locations",state.locations],
   ["Maintenance",state.maintenance]
  ];
  const matches=[];
  const searchable=value=>{
   if(value===null||value===undefined)return "";
   if(typeof value==="object")return Object.values(value).map(searchable).join(" ");
   return String(value);
  };
  groups.forEach(([label,records])=>(records||[]).forEach(record=>{
   if(searchable(record).toLowerCase().includes(q)){
    const title=record.name||record.item_name||record.supplier_name||record.description||record.invoice_number||record.reference||record.id||label;
    const detail=Object.entries(record).filter(([key,value])=>value!==null&&value!==undefined&&typeof value!=="object"&&!["id","created_at","updated_at"].includes(key)).slice(0,5).map(([key,value])=>key.replaceAll("_"," ")+": "+value).join(" · ");
    matches.push([label,title,detail||"Matching record"]);
   }
  }));
  tabs.querySelectorAll("button").forEach(b=>b.classList.remove("is-active"));
  activeContent.replaceChildren();
  const heading=$("section","mt-section");
  heading.append($("h2","","Search results"),$("p","mt-muted",matches.length+" matching record"+(matches.length===1?"":"s")+" for “"+search.value.trim()+"”"));
  activeContent.append(heading);
  if(!matches.length){activeContent.append($("p","mt-empty","No inventory records matched that search. Try an item name, SKU, supplier, location or request reference."));return}
  const byType=new Map();
  matches.forEach(row=>{if(!byType.has(row[0]))byType.set(row[0],[]);byType.get(row[0]).push(row.slice(1))});
  byType.forEach((rows,label)=>activeContent.append(tableSection(label,["Record","Matching details"],rows)));
 }
 function draw(){
  tabs.querySelectorAll("button").forEach(b=>b.classList.toggle("is-active",b.dataset.view===state.view));
  activeContent.replaceChildren();const q=search.value.trim().toLowerCase();
  if(state.view==="overview"){drawOverview();return}
  if(state.view==="items"){drawItems(q);return}
  if(state.view==="procurement"){drawProcurement(q);return}
  if(state.view==="stock"){drawStock();return}
  if(state.view==="locations"){drawLocations(q);return}
  if(state.view==="transfers"){drawTransfers(q);return}
  if(state.view==="requests"){drawRequests(q);return}
  if(state.view==="maintenance"){drawMaintenance(q);return}
  if(state.view==="analytics"){drawAnalytics();return}
  if(state.view==="forecast"){drawForecast();return}
  if(state.view==="history"){drawHistory(q);return}
 }
 function downloadCsv(filename,rows){const csv=rows.map(row=>row.map(value=>'"'+String(value??"").replaceAll('"','""')+'"').join(",")).join("\r\n");const blob=new Blob([String.fromCharCode(65279)+csv],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=$("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url)}
 function exportItemsCsv(){downloadCsv("mechnar-inventory-items.csv",[["Item","Category","SKU","Asset tag","Serial","On hand","Unit","Minimum","Maximum","Condition","Status","Location"],...state.items.map(x=>[x.name,x.category,x.sku,x.asset_tag,x.serial_number,x.quantity,x.unit,x.minimum_quantity,x.maximum_quantity,x.condition,x.status,x.storage_location])])}
 function exportPurchasesCsv(){downloadCsv("mechnar-inventory-purchases.csv",[["Supplier","Invoice","Date","Currency","Subtotal","Tax","Discount","Total","Status"],...state.purchases.map(x=>[x.supplier_name,x.invoice_number,x.invoice_date,x.currency,x.subtotal,x.tax_total,x.discount_total,x.grand_total,x.status])])}
 function tableSection(title,heads,rows,empty="No matching records."){const sec=$("section","mt-section");sec.append($("h2","",title));if(!rows.length){sec.append($("p","mt-empty",empty));return sec}sec.append(table(heads,rows));return sec}
 function drawOverview(){
  const low=state.items.filter(x=>x.low_stock),due=state.items.filter(x=>x.maintenance_due_at&&new Date(x.maintenance_due_at)<=new Date()),open=state.requests.filter(x=>["pending","approved","partially_fulfilled"].includes(x.status)),over=state.items.filter(x=>Number(x.maximum_quantity)>0&&Number(x.quantity)>Number(x.maximum_quantity));
  const overview=$("div","mt-inventory-command"),vault=$("section","mt-inventory-vault"),vaultHead=$("div","mt-inventory-section-head");
  vaultHead.append($("p","mt-inventory-eyebrow","THE VAULT · "+state.items.length+" ITEMS REGISTERED"));
  const slots=$("div","mt-inventory-slots"),addSlot=btn("+",()=>itemPanel(null),true);addSlot.className="mt-inventory-slot mt-inventory-slot-add";addSlot.setAttribute("aria-label","Register item");slots.append(addSlot);
  for(let i=0;i<49;i++){const item=state.items[i];if(item){const slot=btn("",()=>itemDetails(item));slot.className="mt-inventory-slot mt-inventory-slot-filled";slot.title=item.name+" · "+item.quantity+" "+item.unit;slot.append($("span","mt-inventory-slot-name",item.name.slice(0,2).toUpperCase()),$("small","",String(item.quantity)));slots.append(slot)}else{const empty=$("div","mt-inventory-slot mt-inventory-slot-empty");empty.setAttribute("aria-hidden","true");slots.append(empty)}}
  vault.append(vaultHead,slots,$("p","mt-inventory-empty-copy",state.items.length?"Select an item slot to inspect its asset record.":"Empty vault. Register your first item to fill a slot."));
  const wheelSection=$("section","mt-inventory-wheel-section"),wheelHead=$("p","mt-inventory-eyebrow","INVENTORY ACTIONS"),wheel=$("div","mt-inventory-wheel"),svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 400 400");svg.setAttribute("role","group");svg.setAttribute("aria-label","Eight inventory actions");
  const ns="http://www.w3.org/2000/svg",polar=(r,deg)=>({x:200+r*Math.cos((deg-90)*Math.PI/180),y:200+r*Math.sin((deg-90)*Math.PI/180)});
  const actions=[["Register item",()=>itemPanel(null)],["Record purchase",()=>purchasePanel()],["Upload invoice",()=>invoicePanel()],["Stock movement",()=>movementPicker()],["Receive stock",()=>movementPicker("receipt")],["Consumption",()=>movementPicker("consumption")],["Transfer",()=>transferPanel()],["New request",()=>requestPanel()]];
  const orbit=document.createElementNS(ns,"circle");orbit.setAttribute("cx","200");orbit.setAttribute("cy","200");orbit.setAttribute("r","177");orbit.setAttribute("class","mt-inventory-wheel-orbit");svg.append(orbit);
  actions.forEach(([label,action],i)=>{const start=i*45-22.5,end=start+45,p1=polar(160,start),p2=polar(160,end),p3=polar(57,end),p4=polar(57,start),path=document.createElementNS(ns,"path");path.setAttribute("d","M "+p1.x+" "+p1.y+" A 160 160 0 0 1 "+p2.x+" "+p2.y+" L "+p3.x+" "+p3.y+" A 57 57 0 0 0 "+p4.x+" "+p4.y+" Z");path.setAttribute("class","mt-inventory-wheel-sector"+(i===0?" is-primary":""));path.setAttribute("tabindex","0");path.setAttribute("role","button");path.setAttribute("aria-label",label);path.addEventListener("click",action);path.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();action()}});svg.append(path);const mid=start+22.5,point=polar(112,mid),number=document.createElementNS(ns,"text");number.setAttribute("x",point.x);number.setAttribute("y",point.y+5);number.setAttribute("class","mt-inventory-wheel-number");number.textContent=String(i+1);svg.append(number);const lp=polar(188,mid),caption=document.createElementNS(ns,"text");caption.setAttribute("x",lp.x);caption.setAttribute("y",lp.y+4);caption.setAttribute("class","mt-inventory-wheel-label");caption.textContent=label;svg.append(caption)});
  const core=document.createElementNS(ns,"circle");core.setAttribute("cx","200");core.setAttribute("cy","200");core.setAttribute("r","54");core.setAttribute("class","mt-inventory-wheel-core");svg.append(core);
  const lens=document.createElementNS(ns,"circle");lens.setAttribute("cx","194");lens.setAttribute("cy","190");lens.setAttribute("r","13");lens.setAttribute("class","mt-inventory-wheel-lens");svg.append(lens);const handle=document.createElementNS(ns,"path");handle.setAttribute("d","M 204 200 L 218 214");handle.setAttribute("class","mt-inventory-wheel-handle");svg.append(handle);
  const coreLabel=document.createElementNS(ns,"text");coreLabel.setAttribute("x","200");coreLabel.setAttribute("y","244");coreLabel.setAttribute("class","mt-inventory-wheel-core-label");coreLabel.textContent="ACTIONS";svg.append(coreLabel);wheel.append(svg);wheelSection.append(wheelHead,wheel);
  const status=$("section","mt-inventory-vault-status");status.append($("p","mt-inventory-eyebrow","VAULT STATUS · "+(state.items.length?"LIVE":"ALL QUIET")));
  const metrics=$("div","mt-inventory-hex-metrics"),metricRows=[["REGISTERED ITEMS",state.items.length,"Catalogue records",()=>openListPanel("Registered items",state.items)],["LOW STOCK",low.length,"At or below minimum",()=>openListPanel("Low-stock items",low)],["MAINTENANCE DUE",due.length,"Due now or overdue",()=>openListPanel("Maintenance due",due)],["OPEN REQUESTS",open.length,"Awaiting fulfilment or review",()=>openRequestList(open)],["OVER MAXIMUM",over.length,"Above preferred stock ceiling",()=>openListPanel("Overstock items",over)]];
  metricRows.forEach(([label,value,sub,action])=>{const item=btn("",action);item.className="mt-inventory-hex-metric";item.append($("span","mt-inventory-hex",String(value)),$("b","",label),$("small","",sub));metrics.append(item)});status.append(metrics);
  const feeds=$("div","mt-inventory-feeds"),recentItems=$("section","mt-inventory-feed"),recentRequests=$("section","mt-inventory-feed");recentItems.append($("p","mt-inventory-eyebrow","RECENTLY REGISTERED ITEMS"));recentRequests.append($("p","mt-inventory-eyebrow","RECENT REQUESTS"));
  const itemRows=state.items.slice().sort((a,b)=>b.id-a.id).slice(0,4),requestRows=state.requests.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,4);
  if(itemRows.length)itemRows.forEach(x=>{const row=btn("",()=>itemDetails(x));row.className="mt-inventory-feed-row";row.append($("span","mt-inventory-feed-token",x.name.slice(0,1).toUpperCase()),$("span","",x.name),$("small","",x.quantity+" "+x.unit));recentItems.append(row)});else recentItems.append($("p","mt-inventory-feed-empty","No matching records."));
  if(requestRows.length)requestRows.forEach(x=>{const row=btn("",()=>requestDetails(x));row.className="mt-inventory-feed-row";row.append($("span","mt-inventory-feed-token",String(x.item_name||"R").slice(0,1).toUpperCase()),$("span","",x.item_name||"Inventory request"),$("small","",x.status));recentRequests.append(row)});else recentRequests.append($("p","mt-inventory-feed-empty","No matching records."));
  feeds.append(recentItems,recentRequests);overview.append(vault,wheelSection,status,feeds);activeContent.append(overview);
 }
function drawItems(q){const rows=state.items.filter(x=>([x.name,x.category,x.sku,x.asset_tag,x.serial_number,x.storage_location].join(" ")).toLowerCase().includes(q));const actions=$("div","mt-actions");if(canManage)actions.append(btn("+ Register item",()=>itemPanel(null),true));activeContent.append(actions,tableSection("Items & assets",["Item","Category","SKU / asset tag","On hand","Min","Max","Condition","Location",""],rows.map(x=>[x.name,x.category,[x.sku,x.asset_tag].filter(Boolean).join(" · ")||"—",x.quantity+" "+x.unit,x.minimum_quantity,x.maximum_quantity||"—",x.condition,x.storage_location||"Unassigned",btn("Open details",()=>itemDetails(x))])));}
 function drawProcurement(q){if(!canManage){activeContent.append($("p","mt-muted","Procurement records are restricted to Admin and Supervisor."));return}const actions=$("div","mt-actions");actions.append(btn("+ Record purchase",()=>purchasePanel(),true),btn("Upload invoice",()=>invoicePanel()),btn("+ Add supplier",supplierPanel),btn("Export purchases CSV",exportPurchasesCsv));activeContent.append(actions,tableSection("Purchases & invoices",["Supplier","Invoice","Date","Total","Status",""],state.purchases.filter(x=>(x.supplier_name+" "+x.invoice_number+" "+x.status).toLowerCase().includes(q)).map(x=>[x.supplier_name,x.invoice_number||"—",x.invoice_date||"—",x.currency+" "+x.grand_total,x.status,btn("Open",()=>purchaseDetails(x))])));activeContent.append(tableSection("Suppliers",["Supplier","Contact","Email","Phone"],state.suppliers.filter(x=>(x.name+" "+x.email).toLowerCase().includes(q)).map(x=>[x.name,x.contact_name||"—",x.email||"—",x.phone||"—"])));}
 function drawStock(){const actions=$("div","mt-actions");actions.append(btn("Receive stock",()=>movementPicker("receipt"),true),btn("Record consumption / issue",()=>movementPicker("consumption")),btn("Adjust stock balance",()=>movementPicker("adjustment")));activeContent.append(actions,$("p","mt-muted","Every confirmed action writes a dated stock movement. Receipts increase on-hand stock; consumption reduces it; adjustments require a recorded reference and reason."),tableSection("Stock position",["Item","On hand","Minimum","Maximum","Status",""],state.items.map(x=>[x.name,x.quantity+" "+x.unit,x.minimum_quantity,x.maximum_quantity||"Not set",x.low_stock?"LOW STOCK":Number(x.maximum_quantity)>0&&Number(x.quantity)>Number(x.maximum_quantity)?"OVER MAX":"Normal",btn("Move stock",()=>movementPanel(x))])));}
 function drawLocations(q){activeContent.append(btn("+ Record location transfer",()=>transferPanel(),true),tableSection("Location balances",["Location","Item","Quantity",""],state.locations.filter(x=>(x.location+" "+(state.items.find(i=>i.id===x.item_id)?.name||"")).toLowerCase().includes(q)).map(x=>[x.location,state.items.find(i=>i.id===x.item_id)?.name||"Item #"+x.item_id,x.quantity,btn("Open item",()=>{const item=state.items.find(i=>i.id===x.item_id);if(item)itemDetails(item)})])));}
 function drawTransfers(q){if(!canManage){activeContent.append($("p","mt-muted","Transfers are managed by Admin and Supervisor."));return}activeContent.append(btn("+ Create transfer",()=>transferPanel(),true),tableSection("Transfer register",["Item","Source","Destination","Quantity","Status",""],state.transfers.filter(x=>(x.from_location+" "+x.to_location+" "+x.status).toLowerCase().includes(q)).map(x=>[state.items.find(i=>i.id===x.item_id)?.name||"Item #"+x.item_id,x.from_location,x.to_location,x.quantity,x.status,x.status==="pending"?btn("Dispatch",()=>transferAction(x,"dispatch")):x.status==="in_transit"?btn("Confirm receipt",()=>transferAction(x,"receive")):btn("Details",()=>transferDetails(x))])));}
 function drawRequests(q){activeContent.append(btn("+ New request",()=>requestPanel(),true),tableSection("Inventory requests",["Item","Type","Quantity","Fulfilled","Status","Reason",""],state.requests.filter(x=>(x.item_name+" "+x.status+" "+x.reason).toLowerCase().includes(q)).map(x=>[x.item_name,x.type,x.quantity,x.fulfilled_quantity||0,x.status,x.reason||"—",canManage&&["pending","approved","partially_fulfilled"].includes(x.status)?btn("Review",()=>reviewRequest(x)):btn("Details",()=>requestDetails(x))])));}
 function drawMaintenance(q){const rows=state.items.filter(x=>(x.maintenance_due_at||x.condition==="poor"||x.condition==="damaged")&&(x.name+" "+x.category+" "+x.condition).toLowerCase().includes(q));if(canManage)activeContent.append(btn("+ Schedule maintenance",()=>maintenancePanel(),true));activeContent.append($("p","mt-muted","Schedule service, record completion, provider, cost and next due date. Completing a record updates the asset maintenance dates."),tableSection("Equipment maintenance status",["Asset","Condition","Last serviced","Next due","Warranty",""],rows.map(x=>[x.name,x.condition,x.last_maintenance_at?String(x.last_maintenance_at).slice(0,10):"—",x.maintenance_due_at?String(x.maintenance_due_at).slice(0,10):"Not scheduled",x.warranty_until||"—",btn("Manage asset",()=>itemPanel(x))])),tableSection("Maintenance work orders",["Asset","Type","Scheduled","Provider","Cost","Status",""],state.maintenance.filter(x=>(x.provider+" "+x.type+" "+x.status).toLowerCase().includes(q)).map(x=>[state.items.find(i=>i.id===x.item_id)?.name||"Asset #"+x.item_id,x.type,x.scheduled_at?String(x.scheduled_at).slice(0,10):"—",x.provider||"—",x.cost,x.status,x.status==="scheduled"?btn("Complete",()=>completeMaintenance(x)):btn("Details",()=>maintenanceDetails(x))])));}
 function maintenancePanel(){const form=$("form","mt-form"),item=select("item_id",state.items.map(x=>[String(x.id),x.name])),type=select("type",[["preventive","Preventive"],["corrective","Corrective"],["inspection","Inspection"],["repair","Repair"]]),date=input("scheduled_at","","date"),provider=input("provider","","text"),cost=input("cost","0","number"),status=select("status",[["scheduled","Schedule"],["completed","Record completed"]]),next=input("next_due_at","","date"),notes=area("notes","");cost.min="0";form.append(field("Asset",item),field("Maintenance type",type),field("Scheduled date",date),field("Service provider",provider),field("Cost",cost),field("Record as",status),field("Next due date (if completed)",next),field("Notes",notes));const save=btn("Save maintenance record",null,true);save.type="submit";form.append(save);const p=panel("Schedule maintenance","Create a service record linked to an inventory asset.",form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.post("org-tools/inventory-maintenance",{item_id:Number(item.value),type:type.value,scheduled_at:date.value,provider:provider.value,cost:Number(cost.value),status:status.value,next_due_at:next.value,notes:notes.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function completeMaintenance(x){const form=$("form","mt-form"),next=input("next_due_at","","date");form.append(field("Next maintenance due (optional)",next));const save=btn("Mark completed",null,true);save.type="submit";form.append(save);const p=panel("Complete maintenance",state.items.find(i=>i.id===x.item_id)?.name||"Asset",form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.patch("org-tools/inventory-maintenance/"+x.id,{status:"completed",next_due_at:next.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function maintenanceDetails(x){const body=$("div","mt-content");body.append($("p","",x.type+" · "+x.status),$("p","mt-muted","Provider: "+(x.provider||"—")+" · Cost: "+x.cost),$("p","",x.notes||"No notes."));panel("Maintenance record","Work order #"+x.id,body)}
 async function drawAnalytics(){activeContent.append($("p","mt-muted","Calculating from recorded stock movements. Transfers are shown separately from consumption in the movement ledger."));try{const a=await API.get("org-tools/inventory-analytics");const m=$("div","mt-stats");m.append(stats([["Catalogue items",a.summary.items],["Total on hand",a.summary.on_hand],["Low stock",a.summary.low_stock],["Over maximum",a.summary.over_maximum]]));activeContent.replaceChildren(m,tableSection("Monthly movement analysis",["Month","Receipts","Consumption","Adjustments","Purchase spend"],a.monthly.map(x=>[x.month,x.receipts.toFixed(2),x.consumption.toFixed(2),x.adjustments.toFixed(2),x.purchase_spend.toFixed(2)])));activeContent.append(tableSection("Supplier expenditure",["Supplier","Recorded spend"],a.supplier_spend.map(x=>[x.supplier,x.spend.toFixed(2)])));activeContent.append($("p","mt-muted","Based on "+a.data_points+" recorded movements and recorded purchase invoices. Spend excludes cancelled purchases; this is not a stock valuation."))}catch(e){activeContent.append($("p","mt-error",e.message||"Analytics unavailable."))}}
 async function drawForecast(){if(!canManage){activeContent.append($("p","mt-muted","Forecasting is restricted to Admin and Supervisor."));return}const horizon=select("days",[["7","7 days"],["14","14 days"],["30","30 days"],["60","60 days"],["90","90 days"]],"30"),go=btn("Calculate forecast",null,true),bar=$("div","mt-actions");bar.append(field("Forecast horizon",horizon),go);activeContent.append(bar);const results=$("div","mt-content");activeContent.append(results);async function run(){results.replaceChildren($("p","mt-muted","Analysing recorded consumption…"));try{const f=await API.get("org-tools/inventory-forecast?days="+horizon.value);results.replaceChildren(tableSection("Demand forecast · "+f.days+" days",["Item","On hand","Avg / day","Expected use","Projected balance","Suggested replenishment","History"],f.forecasts.map(x=>[x.item_name,x.on_hand+" "+x.unit,x.average_daily_consumption,x.forecast_consumption,x.projected_balance,x.suggested_replenishment,x.observations+" records / "+x.history_days+" days"])));results.append($("p","mt-muted",f.method+" Forecasts appear only with at least 3 consumption records spanning 14 days. Estimates are indicative, not guarantees."))}catch(e){results.replaceChildren($("p","mt-error",e.message))}}go.addEventListener("click",run);run();}
 function drawHistory(q){const candidates=state.items.filter(x=>(x.name+" "+x.sku).toLowerCase().includes(q));activeContent.append(tableSection("Select an item to inspect its complete stock ledger",["Item","Current balance","Location",""],candidates.map(x=>[x.name,x.quantity+" "+x.unit,x.storage_location||"Unassigned",btn("View movements",()=>movementHistory(x))])));}
 function openListPanel(title,rows){const body=$("div","mt-content");body.append(tableSection(title,["Item","On hand","Minimum","Maximum","Location",""],rows.map(x=>[x.name,x.quantity+" "+x.unit,x.minimum_quantity,x.maximum_quantity||"—",x.storage_location||"Unassigned",btn("Open",()=>itemDetails(x))])));panel(title,rows.length+" matching inventory records",body)}
 function openRequestList(rows){const body=$("div","mt-content");body.append(tableSection("Open requests",["Item","Quantity","Status",""],rows.map(x=>[x.item_name,x.quantity,x.status,btn("Open",()=>requestDetails(x))])));panel("Open inventory requests",rows.length+" active requests",body)}
 function itemDetails(x){const body=$("div","mt-content");body.append(stats([["On hand",x.quantity+" "+x.unit],["Minimum",x.minimum_quantity],["Maximum",x.maximum_quantity||"Not set"],["Condition",x.condition]]));const dl=$("dl","mt-inventory-details");[["Category",x.category],["SKU",x.sku||"—"],["Asset tag",x.asset_tag||"—"],["Serial",x.serial_number||"—"],["Location",x.storage_location||"Unassigned"],["Purchase date",x.purchase_date||"—"],["Warranty",x.warranty_until||"—"],["Maintenance due",x.maintenance_due_at?String(x.maintenance_due_at).slice(0,10):"—"],["Description",x.description||"—"],["Notes",x.notes||"—"]].forEach(([k,v])=>dl.append($("dt","",k),$("dd","",String(v))));body.append(dl);const a=$("div","mt-actions");if(canManage)a.append(btn("Edit item",()=>itemPanel(x),true),btn("Record movement",()=>movementPanel(x)));a.append(btn("Movement history",()=>movementHistory(x)));body.append(a);panel("Inventory item",x.name,body)}
 function itemPanel(item){const form=$("form","mt-form"),keys=["name","category","description","sku","asset_tag","serial_number","quantity","minimum_quantity","maximum_quantity","unit","condition","status","storage_location","purchase_date","warranty_until","maintenance_due_at","last_maintenance_at","notes"],v={};const grid=$("div","mt-form-grid");keys.forEach(k=>{const date=["purchase_date","warranty_until","maintenance_due_at","last_maintenance_at"].includes(k),num=["quantity","minimum_quantity","maximum_quantity"].includes(k);v[k]=["description","notes"].includes(k)?area(k,item?.[k]||""):input(k,date?String(item?.[k]||"").slice(0,10):String(item?.[k]??({quantity:0,minimum_quantity:0,maximum_quantity:0,category:"General",unit:"units",condition:"good",status:"available"}[k]??"")),date?"date":num?"number":"text");if(num){v[k].min="0";v[k].step=".01"}if(item&&k==="quantity"){v[k].disabled=true;v[k].title="Use Stock Control to change the balance."}grid.append(field(k==="quantity"&&item?"Current on-hand · use Stock Control to change":k.replaceAll("_"," ").replace(/^./,z=>z.toUpperCase()),v[k]))});form.append(grid);const save=btn(item?"Save item changes":"Register item",null,true);save.type="submit";form.append(save);const p=panel(item?"Edit inventory item":"Register inventory item","Set catalogue data, stock thresholds and storage location.",form);form.addEventListener("submit",async e=>{e.preventDefault();const d={};keys.forEach(k=>d[k]=v[k].value);["quantity","minimum_quantity","maximum_quantity"].forEach(k=>d[k]=Number(d[k]||0));try{if(!d.name.trim())throw Error("Item name is required.");if(d.maximum_quantity>0&&d.maximum_quantity<d.minimum_quantity)throw Error("Maximum stock must be greater than or equal to minimum stock.");if(item)await API.patch("org-tools/inventory/"+item.id,d);else await API.post("org-tools/inventory",d);p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function movementPicker(preferred){const body=$("div","mt-content");body.append(tableSection("Choose an item",["Item","On hand",""],state.items.map(x=>[x.name,x.quantity+" "+x.unit,btn("Select",()=>movementPanel(x,preferred))])));panel("Select inventory item","Choose which item is being moved.",body)}
 function movementPanel(item,preferred){const form=$("form","mt-form"),type=select("type",[["receipt","Goods received"],["consumption","Consumption / issue"],["adjustment","Correct stock balance"]],preferred||"receipt"),qty=input("quantity","","number"),loc=input("location",item.storage_location||"Unassigned / central stock","text"),ref=input("reference","","text"),notes=area("notes","");qty.min=".01";qty.step=".01";form.append(field("Movement",type),field("Quantity",qty),field("Location",loc),field("Reference",ref),field("Reason / notes",notes));const save=btn("Record movement",null,true);save.type="submit";form.append(save);const p=panel("Stock movement",item.name+" · Current total "+item.quantity+" "+item.unit,form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.post("org-tools/inventory/"+item.id+"/movements",{type:type.value,quantity:Number(qty.value),location:loc.value,reference:ref.value,notes:notes.value,allow_over_maximum:override.checked,override_reason:overrideReason.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 async function movementHistory(item){const body=$("div","mt-content");body.append($("p","mt-muted","Loading movement history…"));const p=panel("Movement ledger",item.name,body);try{const r=await API.get("org-tools/inventory/"+item.id+"/movements");body.replaceChildren(btn("Export movement CSV",()=>downloadCsv("mechnar-stock-movements-"+item.id+".csv",[["Date","Type","Quantity","Balance after","Reference","Notes"],...(r.movements||[]).map(x=>[x.created_at,x.type,x.quantity,x.balance_after,x.reference,x.notes])])),tableSection("Stock movements",["Date","Type","Quantity","Balance after","Reference","Notes"],(r.movements||[]).map(x=>[new Date(x.created_at).toLocaleString(),x.type,x.quantity,x.balance_after,x.reference||"—",x.notes||"—"])))}catch(e){body.replaceChildren($("p","mt-error",e.message))}}
 function purchasePanel(){const form=$("form","mt-form"),supplier=select("supplier_id",[["","Select supplier"],...state.suppliers.map(x=>[String(x.id),x.name])]),supplierName=input("supplier_name","","text"),invoice=input("invoice_number","","text"),date=input("invoice_date","","date"),desc=input("description","","text"),item=select("item_id",[["","New / unlinked catalogue item"],...state.items.map(x=>[String(x.id),x.name])]),qty=input("quantity","1","number"),unit=input("unit","units","text"),price=input("unit_price","0","number"),tax=input("tax_amount","0","number"),discount=input("discount_amount","0","number");qty.min=".01";price.min=tax.min=discount.min="0";form.append(field("Existing supplier",supplier),field("Or supplier name",supplierName),field("Invoice number",invoice),field("Invoice date",date),field("Invoice line description",desc),field("Catalogue match",item),field("Quantity",qty),field("Unit",unit),field("Unit price",price),field("Tax",tax),field("Discount",discount));const save=btn("Save purchase draft",null,true);save.type="submit";form.append(save);const p=panel("Record purchase","One line per purchase entry. A purchase draft never changes on-hand stock.",form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.post("org-tools/inventory-purchases",{supplier_id:supplier.value?Number(supplier.value):null,supplier_name:supplierName.value||state.suppliers.find(x=>String(x.id)===supplier.value)?.name,invoice_number:invoice.value,invoice_date:date.value,lines:[{description:desc.value,item_id:item.value?Number(item.value):null,quantity:Number(qty.value),unit:unit.value,unit_price:Number(price.value),tax_amount:Number(tax.value),discount_amount:Number(discount.value)}],confirm_total_mismatch:mismatchConfirm.checked});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function invoicePanel(){const form=$("form","mt-form"),file=input("invoice","","file");file.accept=".pdf,.jpg,.jpeg,.png,.webp";form.append(field("Invoice PDF or image (maximum 8 MB)",file),$("p","mt-muted","Digital PDF text is parsed locally using deterministic rules. Image OCR runs locally only when the Tesseract engine is available on the server. Every extracted value must be checked; no stock is changed by upload."));const save=btn("Upload and read invoice",null,true);save.type="submit";form.append(save);const p=panel("Smart invoice reader","Private upload · local extraction · human verification required.",form);form.addEventListener("submit",async e=>{e.preventDefault();if(!file.files[0])return notice(form,"Choose an invoice file.",true);const fd=new FormData();fd.append("invoice",file.files[0]);try{const r=await API.request("org-tools/inventory-purchases/invoice-upload",{method:"POST",body:fd});p.overlay.remove();await load();state.view="procurement";draw();const x=state.purchases.find(z=>z.id===r.purchase?.id);if(x)verifyPurchase(x,r.extraction?.fields)}catch(err){notice(form,err.message,true)}})}
 function verifyPurchase(x,extracted){const form=$("form","mt-form"),supplier=input("supplier_name",extracted?.supplier_name||x.supplier_name||"","text"),invoice=input("invoice_number",extracted?.invoice_number||x.invoice_number||"","text"),date=input("invoice_date",x.invoice_date||"","date"),desc=input("description",x.lines?.[0]?.description||"","text"),item=select("item_id",[["","No catalogue match"],...state.items.map(i=>[String(i.id),i.name])],String(x.lines?.[0]?.item_id||"")),qty=input("quantity",x.lines?.[0]?.quantity||"1","number"),unit=input("unit",x.lines?.[0]?.unit||"units","text"),price=input("unit_price",x.lines?.[0]?.unit_price||"0","number"),tax=input("tax_amount",x.lines?.[0]?.tax_amount||"0","number"),discount=input("discount_amount",x.lines?.[0]?.discount_amount||"0","number");form.append(field("Supplier",supplier),field("Invoice number",invoice),field("Invoice date",date),field("Line description",desc),field("Catalogue match",item),field("Quantity",qty),field("Unit",unit),field("Unit price",price),field("Tax",tax),field("Discount",discount));const mismatchConfirm=document.createElement("input");mismatchConfirm.type="checkbox";if(extracted?.grand_total_raw)form.append($("p","mt-muted","Detected invoice total: "+extracted.grand_total_raw+" · compare it against the entered line total."),field("I checked and confirm any total mismatch",mismatchConfirm));const save=btn("Confirm verified details",null,true);save.type="submit";form.append(save);const p=panel("Verify invoice details","Review every value. Extraction suggestions are not trusted until you confirm them.",form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.patch("org-tools/inventory-purchases/"+x.id,{action:"verify_details",supplier_name:supplier.value,invoice_number:invoice.value,invoice_date:date.value,lines:[{description:desc.value,item_id:item.value?Number(item.value):null,quantity:Number(qty.value),unit:unit.value,unit_price:Number(price.value),tax_amount:Number(tax.value),discount_amount:Number(discount.value)}],confirm_total_mismatch:mismatchConfirm.checked});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function purchaseDetails(x){const body=$("div","mt-content");body.append(tableSection("Purchase line",["Description","Ordered","Received","Unit price","Tax","Total"],x.lines.map(l=>[l.description,l.quantity,l.received_quantity,l.unit_price,l.tax_amount,l.line_total])));if(x.invoice_filename)body.append(btn("View / download invoice",async()=>{try{window.open(await API.download("org-tools/inventory-purchases/"+x.id+"/invoice"),"_blank","noopener")}catch(e){notice(body,e.message,true)}}));if(x.status==="draft"){body.append(btn("Verify details",()=>verifyPurchase(x),true),btn("Cancel draft",()=>purchaseAction(x,"cancel")));if(x.extraction_status==="human_verified"&&x.lines.length)body.append(btn("Approve purchase",()=>purchaseAction(x,"approve"),true))}if(["approved","partially_received"].includes(x.status))body.append(btn("Receive goods",()=>receivePurchase(x),true));panel("Purchase #"+x.id,x.supplier_name+" · "+x.status,body)}
 async function purchaseAction(x,action){try{await API.patch("org-tools/inventory-purchases/"+x.id,{action});await load()}catch(e){notice(activeContent,e.message,true)}}
 function receivePurchase(x){const form=$("form","mt-form"),l=x.lines[0],qty=input("received_quantity",String(Math.max(0,l.quantity-l.received_quantity)),"number"),loc=input("location",state.items.find(i=>i.id===l.item_id)?.storage_location||"Unassigned / central stock","text"),override=document.createElement("input"),overrideReason=input("override_reason","","text");override.type="checkbox";qty.min="0";qty.max=String(l.quantity-l.received_quantity);qty.step=".01";form.append(field("Quantity received · "+l.description,qty),field("Receiving location",loc),field("Authorise above maximum stock",override),field("Override reason",overrideReason));const save=btn("Confirm physical receipt",null,true);save.type="submit";form.append(save);const p=panel("Receive purchased goods","Only the confirmed received quantity is added to inventory.",form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.patch("org-tools/inventory-purchases/"+x.id,{action:"receive",received_quantities:{[l.id]:Number(qty.value)+Number(l.received_quantity)},location:loc.value,allow_over_maximum:override.checked,override_reason:overrideReason.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function supplierPanel(){const form=$("form","mt-form"),v={};["name","contact_name","email","phone","tax_reference","address"].forEach(k=>{v[k]=k==="address"?area(k,""):input(k,"",k==="email"?"email":"text");form.append(field(k.replaceAll("_"," "),v[k]))});const save=btn("Save supplier",null,true);save.type="submit";form.append(save);const p=panel("Add supplier","Supplier records remain inside this organisation.",form);form.addEventListener("submit",async e=>{e.preventDefault();const d={};Object.keys(v).forEach(k=>d[k]=v[k].value);try{await API.post("org-tools/inventory-suppliers",d);p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function transferPanel(){const form=$("form","mt-form"),item=select("item_id",state.items.map(x=>[String(x.id),x.name])),from=select("from_location",[]),to=input("to_location","","text"),qty=input("quantity","1","number"),notes=area("notes","");function syncSources(){const id=Number(item.value),names=state.locations.filter(x=>x.item_id===id&&Number(x.quantity)>0).map(x=>x.location);const fallback=state.items.find(x=>x.id===id)?.storage_location||"Unassigned / central stock";if(!names.includes(fallback))names.unshift(fallback);from.replaceChildren(...[...new Set(names)].map(name=>{const o=$("option","",name);o.value=name;return o}))}item.addEventListener("change",syncSources);syncSources();qty.min=".01";qty.step=".01";form.append(field("Item",item),field("Source location · available stock only",from),field("Destination location",to),field("Quantity",qty),field("Notes",notes));const save=btn("Create transfer request",null,true);save.type="submit";form.append(save);const p=panel("Create stock transfer","Request → dispatch → receive. Source selection is limited to locations with recorded stock. Destination is added to the location ledger on receipt.",form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.post("org-tools/inventory-transfers",{item_id:Number(item.value),from_location:from.value,to_location:to.value,quantity:Number(qty.value),notes:notes.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 async function transferAction(x,action){if(action==="receive"){const form=$("form","mt-form"),override=document.createElement("input"),reason=input("override_reason","","text");override.type="checkbox";form.append(field("Authorise above maximum stock",override),field("Override reason",reason));const save=btn("Confirm receipt",null,true);save.type="submit";form.append(save);const p=panel("Receive transfer",x.from_location+" → "+x.to_location+" · "+x.quantity,form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.patch("org-tools/inventory-transfers/"+x.id,{action,allow_over_maximum:override.checked,override_reason:reason.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}});return}try{await API.patch("org-tools/inventory-transfers/"+x.id,{action});await load()}catch(e){notice(activeContent,e.message,true)}}
 function transferDetails(x){const body=$("div","mt-content");body.append($("p","",x.from_location+" → "+x.to_location),$("p","mt-muted","Quantity "+x.quantity+" · "+x.status));panel("Transfer #"+x.id,"Transfer lifecycle",body)}
 function requestPanel(){const form=$("form","mt-form"),item=select("item_id",[["","Unlinked request"],...state.items.map(x=>[String(x.id),x.name])]),name=input("item_name","","text"),type=select("type",[["supply","Supply"],["equipment","Equipment"]]),qty=input("quantity","1","number"),reason=area("reason","");qty.min=".01";qty.step=".01";item.addEventListener("change",()=>{const x=state.items.find(i=>String(i.id)===item.value);if(x)name.value=x.name});form.append(field("Catalogue item",item),field("Item name",name),field("Request type",type),field("Quantity",qty),field("Reason",reason));const save=btn("Submit request",null,true);save.type="submit";form.append(save);const p=panel("New inventory request","Requests are routed to the relevant management workflow.",form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.post("org-tools/inventory-requests",{item_id:item.value?Number(item.value):null,item_name:name.value,type:type.value,quantity:Number(qty.value),reason:reason.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 function requestDetails(x){const body=$("div","mt-content");body.append($("p","",x.item_name),$("p","mt-muted","Requested "+x.quantity+" · fulfilled "+(x.fulfilled_quantity||0)+" · "+x.status),$("p","",x.reason||"No reason supplied."));if(canManage&&["pending","approved","partially_fulfilled"].includes(x.status))body.append(btn("Review request",()=>reviewRequest(x),true));panel("Request #"+x.id,"Inventory request",body)}
 function reviewRequest(x){const form=$("form","mt-form"),status=select("status",[["approved","Approve"],["rejected","Reject"],["fulfilled","Fulfil"],["partially_fulfilled","Partially fulfil"]],"approved"),qty=input("fulfilled_quantity",String(x.quantity),"number"),item=state.items.find(i=>i.id===x.item_id),locations=select("location",item?[...new Set(state.locations.filter(l=>l.item_id===item.id&&Number(l.quantity)>0).map(l=>l.location)),item.storage_location||"Unassigned / central stock"].map(l=>[l,l]):[["","Choose location"]]);qty.min=String(x.fulfilled_quantity||0);qty.max=String(x.quantity);qty.step=".01";form.append(field("Decision",status),field("Cumulative quantity fulfilled",qty),field("Issue from location",locations));const save=btn("Save decision",null,true);save.type="submit";form.append(save);const p=panel("Review inventory request",x.item_name,form);form.addEventListener("submit",async e=>{e.preventDefault();try{await API.patch("org-tools/inventory-requests/"+x.id,{status:status.value,fulfilled_quantity:Number(qty.value),location:locations.value});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}})}
 search.addEventListener("input",draw);await load();
}
async function renderWorkforce(container){
 const root=shell(container,"WORKFORCE INTELLIGENCE","Capacity & Coverage","Understand operational demand, team capacity and workload using recorded assignments and estimates.");
 const content=$("div","mt-content");root.append(content);content.append($("p","mt-muted","Calculating current workload…"));
 try{const r=await API.get("org-tools/workforce");content.replaceChildren();const teams=r.teams||[];content.append(stats([["Teams",teams.length],["Open operations",teams.reduce((n,x)=>n+Number(x.open_operations||0),0)],["Estimated workload",teams.reduce((n,x)=>n+Number(x.estimated_workload_minutes||0),0)+" min"],["Capacity flags",teams.filter(x=>x.capacity_flag==="over_capacity").length]]));teams.forEach(t=>{const section=$("section","mt-section");section.append($("h2","",t.team_name),$("p","mt-muted",t.staff_count===null?"Your assigned workload":"Active members: "+t.staff_count+" · Capacity: "+(t.configured_capacity??"Not configured")),table(["Workload","Open operations","Estimated effort","Capacity"],[[t.staff_count===null?"My assignments":t.staff_count,t.open_operations,t.estimated_workload_minutes+" min",t.capacity_flag.replace("_"," ")]]));if(t.people?.length)section.append(table(["Person","Open operations","Estimated effort"],t.people.map(p=>[p.name,p.open_operations,p.estimated_minutes+" min"])));if((t.recommendations||[]).length){const rec=$("div","mt-recommendations");rec.append($("h3","","Recommended attention"));t.recommendations.forEach(x=>rec.append($("p","",x)));section.append(rec)}content.append(section)});if(!teams.length)content.append($("p","mt-empty","No active team data is available."));content.append($("p","mt-footnote",r.method||"Workload uses recorded operation estimates. Missing estimates are not guessed; availability and skills are not yet modelled."));
 }catch(e){content.replaceChildren($("p","mt-error",e.message||"Workforce data could not be loaded."),btn("Retry",()=>renderWorkforce(container)))}
}
async function renderEscalations(container){
 const root=shell(container,"OPERATIONAL OVERSIGHT","Intelligent Escalations","A traceable record of rule-triggered operational risks, acknowledgements and resolutions.");
 const toolbar=$("div","mt-toolbar");if(role()==="admin")toolbar.append(btn("+ Create rule",()=>openRule(root),true));root.append(toolbar);
 const content=$("div","mt-content");root.append(content);
 async function load(){content.replaceChildren($("p","mt-muted","Checking configured escalation conditions…"));try{const r=await API.get("org-tools/escalations");content.replaceChildren();const events=r.events||[];content.append(stats([["Open",events.filter(x=>x.status==="open").length],["Acknowledged",events.filter(x=>x.status==="acknowledged").length],["Resolved",events.filter(x=>x.status==="resolved").length],["Rules",r.rules?.length??"—"]]));if(role()==="admin"){const rules=$("section","mt-section");rules.append($("h2","","Configured rules"));rules.append(rulesTable(r.rules||[]));content.append(rules)}const section=$("section","mt-section");section.append($("h2","","Escalation register"));if(!events.length)section.append($("p","mt-empty","No escalation events have been triggered."));else section.append(table(["Risk","Severity","Status","Detected","Action"],events.map(x=>[x.title,x.severity,x.status,new Date(x.created_at).toLocaleString(),x.status==="resolved"?"Resolved":!x.can_update?"Awaiting authorised review":btn(x.status==="open"?"Acknowledge":"Resolve",async()=>{try{await API.patch("org-tools/escalations/"+x.id,{action:x.status==="open"?"acknowledge":"resolve"});await load()}catch(e){notice(root,e.message,true)}})])));content.append(section)}catch(e){content.replaceChildren($("p","mt-error",e.message||"Escalations could not be loaded."),btn("Retry",load))}}
 function rulesTable(rules){if(!rules.length)return $("p","mt-muted","No rules configured yet.");return table(["Rule","Trigger","Threshold","Severity","Scope","Enabled"],rules.map(x=>[x.name,x.trigger_type.replaceAll("_"," "),x.threshold_minutes+" min",x.severity,x.team_id?"Team #"+x.team_id:"Organisation",x.enabled?"Yes":"No"]))}
 function openRule(){const form=$("form","mt-form"),name=input("name",""),trigger=select("trigger_type",[["operation_overdue","Operation overdue"],["high_priority_overdue","High-priority operation overdue"]]),minutes=input("threshold_minutes",60,"number"),severity=select("severity",[["low","Low"],["medium","Medium"],["high","High"],["critical","Critical"]]),notify=input("notify_admin","on","checkbox");const teams=API.get("teams").then(r=>r.teams||[]).catch(()=>[]);const team=select("team_id",[["","All organisation teams"]]);teams.then(list=>list.forEach(t=>{const o=$("option","",t.name);o.value=t.id;team.append(o)}));const grid=$("div","mt-form-grid");grid.append(field("Rule name",name),field("Trigger",trigger),field("Threshold (minutes)",minutes),field("Severity",severity),field("Team scope",team),field("Notify Admin",notify));const actions=$("div","mt-actions"),save=btn("Save escalation rule",null,true);save.type="submit";actions.append(save,btn("Cancel",()=>p.overlay.remove()));form.append(grid,actions);const p=panel("Create escalation rule","Set an organisation policy for overdue operational work.",form);form.addEventListener("submit",async e=>{e.preventDefault();save.disabled=true;try{await API.post("org-tools/escalations/rules",{name:name.value,trigger_type:trigger.value,threshold_minutes:Number(minutes.value),severity:severity.value,team_id:team.value?Number(team.value):null,notify_admin:notify.checked});p.overlay.remove();await load()}catch(err){notice(form,err.message,true)}finally{save.disabled=false}})}
 await load();
}
async function renderTeamPolicy(container,embedded){
 const root=embedded?container:shell(container,"TEAM GOVERNANCE","Team Policy","The current instructions and standards your team is expected to follow.");
 root.replaceChildren();if(!embedded)container.append(root);
 const canEdit=role()==="supervisor";
 const head=$("div","mt-policy-toolbar"),teamSelect=select("team_id",[]);
 const teamField=field("Team",teamSelect);
 const writeButton=canEdit?btn("Write your first policy",openEditor,true):null;
 head.append(teamField);if(writeButton)head.append(writeButton);
 root.append(head);
 const content=$("div","mt-policy-content");root.append(content);
 let teamRows=[];
 function selectedTeam(){return teamRows.find(x=>String(x.team.id)===teamSelect.value)||teamRows[0]||null}
 function openEditor(){
  if(!selectedTeam()){notice(root,"No team is available for policy creation.",true);return}
  try{editPolicy(null)}catch(error){console.error("MECHNAR team policy editor:",error);notice(root,error.message||"The policy editor could not be opened.",true)}
 }
 async function load(){
  content.replaceChildren($("p","mt-muted","Loading team policy…"));
  try{
   const r=await API.get("org-tools/team-policy");teamRows=r.teams||[];
   teamSelect.replaceChildren();
   teamRows.forEach(x=>{const o=$("option","",x.team.name);o.value=x.team.id;teamSelect.append(o)});
   teamField.hidden=teamRows.length<2;
   if(writeButton){writeButton.hidden=!teamRows.length;writeButton.textContent=selectedTeam()?.policy?"Write policy":"Write your first policy"}
   if(!teamRows.length){content.replaceChildren($("div","mt-policy-empty","No team policy is available for your membership yet."));return}
   draw();
  }catch(e){content.replaceChildren($("p","mt-error",e.message||"Team policy could not be loaded."))}
 }
 function draw(){
  const selected=selectedTeam();content.replaceChildren();if(!selected)return;
  const policy=selected.policy;
  const teamHead=$("div","mt-policy-teamhead");
  teamHead.append($("div","mt-eyebrow","TEAM STANDARD"),$("h2","",selected.team.name));
  if(policy)teamHead.append($("span","mt-policy-version","CURRENT VERSION · "+policy.version));
  content.append(teamHead);
  if(!policy){
   const empty=$("div","mt-policy-empty");
   empty.append($("strong","","No published policy yet"),$("p","","Your supervisor has not published the team's instructions. Once published, the current policy will appear here for everyone in the team."));
   content.append(empty);return;
  }
  const intro=$("div","mt-policy-intro");
  intro.append($("span","mt-policy-live","● PUBLISHED"),$("span","mt-footnote","Effective version "+policy.version));
  content.append(intro);
  const body=$("article","mt-policy-document");body.append($("h2","mt-policy-document-title",policy.title));
  if(policy.policy_type==="custom"){body.append($("div","mt-policy-custom-copy",policy.instructions||""))}
  else{
   const sections=[["Purpose & objectives",policy.objectives],["Roles & responsibilities",policy.responsibilities],["Instructions to follow",policy.instructions],["Standards & expectations",policy.standards],["Safety guidance",policy.safety_guidance]];
   sections.forEach(([label,value])=>{if(!String(value||"").trim())return;const section=$("section","mt-policy-block");section.append($("h3","",label),$("p","mt-policy-copy",value));body.append(section)});
  }
  const meta=$("footer","mt-policy-meta");meta.append($("span","","Published "+(policy.published_at?new Date(policy.published_at).toLocaleString():"date unavailable")));body.append(meta);content.append(body);
  if(canEdit){
   content.append(btn("Publish new version",()=>editPolicy(policy),true));
   if((selected.drafts||[]).length){
    const drafts=$("section","mt-policy-drafts"),title=$("div","mt-policy-drafts-head");
    title.append($("h3","","Unpublished drafts"),$("span","mt-footnote",String(selected.drafts.length)+" saved"));drafts.append(title);
    selected.drafts.forEach(d=>{const row=$("div","mt-policy-draft-row"),copy=$("div","mt-policy-draft-copy");copy.append($("strong","",d.title),$("small","","Draft · Version "+d.version));row.append(copy,btn("Edit draft",()=>editPolicy(d)));drafts.append(row)});
    content.append(drafts);
   }
  }
 }
 teamSelect.addEventListener("change",()=>{if(writeButton)writeButton.textContent=selectedTeam()?.policy?"Write policy":"Write your first policy";draw()});
 function editPolicy(existing){
  const form=$("form","mt-form mt-policy-form"),fields={};
  const currentType=existing?.policy_type||"structured";
  const typeSelect=$("select","mt-input");typeSelect.name="policy_type";
  [["structured","Structured policy"],["custom","Custom policy — free writing"]].forEach(([value,label])=>{const option=$("option","",label);option.value=value;typeSelect.append(option)});
  typeSelect.value=currentType;
  const typeField=field("Policy format",typeSelect);
  const formatChoices=$("div","mt-policy-format-choices");
  const structuredChoice=btn("Structured policy",()=>setPolicyMode("structured"),false);
  const customChoice=btn("Custom policy",()=>setPolicyMode("custom"),false);
  formatChoices.append(structuredChoice,customChoice);
  function setPolicyMode(mode){typeSelect.value=mode;typeSelect.dispatchEvent(new Event("change"));structuredChoice.classList.toggle("is-selected",mode==="structured");customChoice.classList.toggle("is-selected",mode==="custom")}
  const defs=[["title","Policy title","Single, clear title for this team's policy."],["objectives","Purpose & objectives","What the team is responsible for achieving."],["responsibilities","Roles & responsibilities","Who is responsible for each part of the work."],["instructions","Instructions to follow","Write the actual steps and procedures team members must follow."],["standards","Standards & expectations","Define expected quality, conduct and completion standards."],["safety_guidance","Safety guidance","Required precautions, reporting steps and safety rules."]];
  defs.forEach(([key])=>{fields[key]=key==="title"?input(key,existing?.[key]||""):area(key,existing?.[key]||"")});
  const customContent=area("custom_content",currentType==="custom"?(existing?.instructions||""):"");
  const customField=field("Write your policy",customContent);
  const grid=$("div","mt-policy-form-grid");grid.append(formatChoices,typeField);
  defs.forEach(([key,label,hint])=>{const group=$("div","mt-policy-field-group");group.append(field(label,fields[key]),$("small","mt-policy-field-hint",hint));grid.append(group)});
  grid.append(customField);
  function updateMode(){
   const custom=typeSelect.value==="custom";
   defs.forEach(([key])=>{const group=fields[key].closest(".mt-policy-field-group");if(group)group.hidden=custom});
   customField.hidden=!custom;
  }
  updateMode();typeSelect.addEventListener("change",updateMode);setPolicyMode(currentType);
  const actions=$("div","mt-policy-form-actions"),save=btn("Save draft",null,false),publish=btn("Publish to team",null,true);
  actions.append(save,publish);
  const p=panel(existing?.status==="draft"?"Edit policy draft":existing?"Prepare new policy version":"Write team policy","Choose structured sections or write freely. Publishing makes the policy visible to every member of the selected team.",form);
  actions.append(btn("Cancel",()=>p.overlay.remove()));
  form.append(grid,actions);
  async function savePolicy(publishNow){
   const isCustom=typeSelect.value==="custom";
   const title=isCustom?(fields.title.value.trim()||"Custom policy"):fields.title.value.trim();
   if(!isCustom&&!title){notice(form,"Enter a policy title before saving.",true);fields.title.focus();return}
   if(isCustom&&!customContent.value.trim()){notice(form,"Write the policy before saving or publishing.",true);customContent.focus();return}
   const selected=selectedTeam();if(!selected){notice(form,"Select a team before saving.",true);return}
   const payload={team_id:Number(selected.team.id),publish:publishNow,policy_type:typeSelect.value,custom_content:customContent.value.trim(),title};
   if(existing?.status==="draft")payload.policy_id=existing.id;
   defs.forEach(([key])=>payload[key]=isCustom?"":fields[key].value.trim());
   save.disabled=publish.disabled=true;
   try{
    const result=await API.post("org-tools/team-policy",payload);
    p.overlay.remove();await load();
    if(publishNow)notice(root,result.message||"The policy is now published for the team.");
   }catch(e){notice(form,e.message||"Could not save policy.",true)}
   finally{save.disabled=publish.disabled=false}
  }
  save.addEventListener("click",()=>savePolicy(false));
  publish.addEventListener("click",()=>savePolicy(true));
 }
 await load();
}
window.MechnarOrgTools=Object.freeze({renderInventory,renderWorkforce,renderEscalations,renderTeamPolicy});
})();