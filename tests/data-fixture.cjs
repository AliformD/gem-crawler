// Real game data for tests that build their own small world.
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../src/data.js'),'utf8');
module.exports=vm.runInNewContext(code+';({BP_DATA,HERO_GEMS,COLOR_NAMES,BLOOD_PRICE,TALENT,BLUE_MANA,signWorth,SKILL_TREES})');
