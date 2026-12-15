'use strict';
// Show shard count on title screen at page load
updateShardUI();

// ── iOS TOUCH FIX ─────────────────────────────────────
// 1. Doc-level passive touchstart suppresses 300ms click delay on all elements
document.addEventListener('touchstart',function(){},{passive:true});
// 2. Wire pointerdown on title class cards (they only had onclick, which iOS local files ignore)
document.querySelectorAll('.cc').forEach(function(el){
  el.addEventListener('pointerdown',function(e){
    e.preventDefault();
    var match=(el.getAttribute('onclick')||'').match(/startGame\('(\w+)'\)/);
    if(match)startGame(match[1]);
  });
});
