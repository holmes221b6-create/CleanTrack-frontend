/* MECHNAR Nexus / Feed — isolated coming-soon entry point. */
(function(){
  "use strict";
  function init(){
    const launcher=document.getElementById("mn-social-hub-launcher");
    const overlay=document.getElementById("mn-social-hub-overlay");
    const dialog=overlay&&overlay.querySelector(".mn-social-hub-dialog");
    const close=overlay&&overlay.querySelector(".mn-social-hub-close");
    const workspace=document.getElementById("workspace-view");
    if(!launcher||!overlay||!dialog||!close||!workspace)return;
    let previousFocus=null;
    const syncVisibility=()=>{launcher.hidden=workspace.hidden; if(workspace.hidden)closePanel();};
    function openPanel(){
      if(launcher.hidden)return;
      previousFocus=document.activeElement;
      overlay.hidden=false;
      document.body.style.overflow="hidden";
      close.focus({preventScroll:true});
    }
    function closePanel(){
      if(overlay.hidden)return;
      overlay.hidden=true;
      document.body.style.overflow="";
      if(previousFocus&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});
    }
    launcher.addEventListener("click",openPanel);
    close.addEventListener("click",closePanel);
    overlay.addEventListener("click",event=>{if(event.target===overlay)closePanel();});
    document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!overlay.hidden)closePanel();});
    const observer=new MutationObserver(syncVisibility);
    observer.observe(workspace,{attributes:true,attributeFilter:["hidden","class","style"]});
    syncVisibility();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();