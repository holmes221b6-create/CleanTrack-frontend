/* MECHNAR Nexus / Feed — lightweight workspace visibility and panel controls. */
(function(){
 "use strict";
 function init(){
  const launcher=document.getElementById("mn-social-hub-launcher");
  const overlay=document.getElementById("mn-social-hub-overlay");
  const close=overlay&&overlay.querySelector(".mn-social-hub-close");
  const workspace=document.getElementById("workspace-view");
  if(!launcher||!overlay||!close||!workspace){
   console.error("MECHNAR Feed: launcher initialisation failed; required elements are missing.");
   return;
  }
  let previousFocus=null;
  function isWorkspaceVisible(){
   return !workspace.hidden && workspace.getAttribute("aria-hidden")!=="true";
  }
  function closePanel(restoreFocus){
   if(overlay.hidden)return;
   overlay.hidden=true;
   document.body.style.overflow="";
   if(restoreFocus!==false&&previousFocus&&previousFocus.isConnected){
    previousFocus.focus({preventScroll:true});
   }
  }
  function syncVisibility(){
   const visible=isWorkspaceVisible();
   if(launcher.hidden===visible)return;
   launcher.hidden=!visible;
   launcher.setAttribute("aria-hidden",visible?"false":"true");
   if(!visible)closePanel(false);
  }
  launcher.addEventListener("click",function(){
   if(!isWorkspaceVisible())return;
   previousFocus=document.activeElement;
   overlay.hidden=false;
   document.body.style.overflow="hidden";
   close.focus({preventScroll:true});
  });
  close.addEventListener("click",function(){closePanel(true);});
  overlay.addEventListener("click",function(event){
   if(event.target===overlay)closePanel(true);
  });
  document.addEventListener("keydown",function(event){
   if(event.key==="Escape"&&!overlay.hidden)closePanel(true);
  });
  // Observe only the authenticated workspace's visibility state. The prior
  // document-wide observer watched mutations caused by its own callback,
  // creating an unbounded MutationObserver feedback loop and freezing Edge.
  const observer=new MutationObserver(syncVisibility);
  observer.observe(workspace,{attributes:true,attributeFilter:["hidden","aria-hidden"]});
  syncVisibility();
 }
 if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",init,{once:true});
 }else{
  init();
 }
})();