
window.crash=function(message){window.FAIL=String(message);const block=document.getElementById('loading');block.hidden=false;block.style.opacity=1;document.getElementById('stage').textContent=window.FAIL};
window.addEventListener('error',e=>window.crash(e.message));window.addEventListener('unhandledrejection',e=>window.crash(e.reason));
