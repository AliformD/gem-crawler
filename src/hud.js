'use strict';

// Keep the last audible level when the speaker is toggled.
const volumeSlider=document.getElementById('vol-slider');
const muteButton=document.getElementById('mute');
let lastVolume=Number(volumeSlider.value);
function changeVolume(value){
  if(value>0)lastVolume=value;
  volumeSlider.value=value;
  volumeSlider.style.setProperty('--volume',value+'%');
  volumeSlider.setAttribute('aria-valuetext',value+'%');
  muteButton.setAttribute('aria-pressed',value===0);
  muteButton.setAttribute('aria-label',value===0?'Unmute sound':'Mute sound');
  setMasterVolume(value/100);
}
volumeSlider.oninput=()=>changeVolume(Number(volumeSlider.value));
muteButton.onclick=()=>changeVolume(Number(volumeSlider.value)?0:lastVolume);
changeVolume(lastVolume);

document.addEventListener('click',event=>{
  if(event.target.closest('button:not(.hand-card),select,.cc,summary'))playSound('click');
});
