'use strict';
// ═══════════════════════════════════════════════════════
//  SCREEN SIZE
// ═══════════════════════════════════════════════════════
// The whole page is enlarged with the CSS property `zoom`, so text, pictures and
// boxes grow together on a big screen. Phones and small windows stay at 1.
//
// Two rules for other code:
//  - In styles, a part of the window is written calc(50vw/var(--ui)), never just 50vw.
//  - A place measured on screen must be turned into page pixels before it is used
//    in style.left, style.top or translate(). Use boxOnPage(), pointOnPage(),
//    viewWidth() and viewHeight() below.
const DESIGN={width:1440,height:900};   // the window size the screens were drawn for
const LEAST_ROOM={width:1060,height:660};   // enlarging stops when the game would get less room than this
const SIZES=[50,60,70,80,90,100,110,120,130,140,150];
let uiScale=1;

// `size` is the player's choice in percent of what fits the window.
function scaleFor(width,height,size=100){
  const fits=(room)=>Math.min(width/room.width,height/room.height);
  const auto=Math.max(1,fits(DESIGN));
  // Smaller may go below 1 on a computer. A phone has nothing to spare.
  const least=width>1000?.5:1,most=Math.max(1,fits(LEAST_ROOM));
  return Math.round(Math.max(least,Math.min(most,auto*size/100))*100)/100;
}
const viewWidth=()=>innerWidth/uiScale;
const viewHeight=()=>innerHeight/uiScale;
const pointOnPage=({clientX,clientY})=>({x:clientX/uiScale,y:clientY/uiScale});
function boxOnPage(element){
  const {left,top,width,height}=element.getBoundingClientRect();
  return new DOMRect(left/uiScale,top/uiScale,width/uiScale,height/uiScale);
}

let chosenSize=100;
function sizeScreen(size=chosenSize){
  chosenSize=size;
  const scale=scaleFor(innerWidth,innerHeight,size),page=document.documentElement;
  if(scale===uiScale)return;
  uiScale=scale;
  page.style.zoom=scale===1?'':scale;
  page.style.setProperty('--ui',scale);
}
if(typeof document!=='undefined'&&typeof innerWidth==='number'){
  sizeScreen();
  addEventListener('resize',()=>sizeScreen());   // first in line, so later listeners measure the new size
}
