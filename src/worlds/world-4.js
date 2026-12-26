'use strict';
// Forest, elves and spirits.
// See docs/worlds.md for everything a world can hold.
addWorld(4,{
  name:'Verdant Crypt',
  cave:'sentinel',
  strength:3.3,
  boss:{
    id:'briar_wyrm',name:'Briar Wyrm',portrait:'dragon',art:'🐲',type:'BOSS',isBoss:true,
    maxHp:335,atk:44,turns:2,gold:120,xp:105,poisonPlayer:true,poisonAmt:3,
    colossus:true,healThreshold:2,healAmt:.03,
    tip:'Venom on hit. Match green to cure poison and make large matches to interrupt regeneration.'},
  basic:[],
  strong:[
    {id:'thorn_orc',name:'Thorn Orc',portrait:'orc',art:'👹',type:'Toxic',maxHp:400,atk:66,turns:2,gold:23,xp:25,poisonPlayer:true,poisonAmt:2,berserk:true,berserkAt:4,berserkBonus:12}
  ]
});
