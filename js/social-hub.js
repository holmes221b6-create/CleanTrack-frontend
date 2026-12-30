/* MECHNAR Nexus / Feed — robust authenticated-workspace launcher. */
(function(){
 "use strict";
 function init(){
  const launcher=document.getElementById("mn-social-hub-launcher");
  const overlay=document.getElementById("mn-social-hub-overlay");
  const close=overlay&&overlay.querySelector(".mn-social-hub-close");
  const workspace=document.getElementById("workspace-view");
  if(!launcher||!overlay||!close||!workspace){console.error("MECHNAR Feed: required launcher elements are missing.");return;}
  let previousFocus=null;
  function workspaceIsVisible(){
   if(workspace.hidden||workspace.getAttribute("aria-hidden")==="true")return false;
   const style=window.getComputedStyle(workspace);
   return style.display!=="none"&&style.visibility!=="hidden";
  }
  function closePanel(){
   if(overlay.hidden)return;
   overlay.hidden=true;document.body.style.overflow="";
   if(previousFocus&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});
  }
  function syncVisibility(){
   const visible=workspaceIsVisible();
   launcher.hidden=!visible;launcher.setAttribute("aria-hidden",String(!visible));
   if(!visible)closePanel();
  }
  launcher.addEventListener("click",function(){
   syncVisibility();if(launcher.hidden)return;
   previousFocus=document.activeElement;overlay.hidden=false;
   document.body.style.overflow="hidden";close.focus({preventScroll:true});
  });
  close.addEventListener("click",closePanel);
  overlay.addEventListener("click",event=>{if(event.target===overlay)closePanel();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!overlay.hidden)closePanel();});
  const observer=new MutationObserver(syncVisibility);
  observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","aria-hidden","style","class"]});
  window.addEventListener("pageshow",syncVisibility);window.addEventListener("focus",syncVisibility);
  syncVisibility();
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();