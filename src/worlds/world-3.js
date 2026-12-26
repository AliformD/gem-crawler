'use strict';
// Creatures of the deep water.
// See docs/worlds.md for everything a world can hold.
addWorld(3,{
  name:'Sunken Vault',
  cave:'templar',
  strength:3.2,
  boss:{
    id:'tide_queen',name:'Tide Queen',portrait:'witch',art:'🔱',type:'BOSS',isBoss:true,
    maxHp:320,atk:42,turns:2,gold:96,xp:85,shield:65,manaDrain:true,drainTurns:1,
    tip:'Starts with 65 armor. Her strikes drain half your mana. Spend it before she hits.'},
  basic:[],
  strong:[
    {id:'fish',     name:'Mana Fish',      art:'🐟',type:'Drainer',  maxHp:300, atk:68,  turns:2,gold:11, xp:14,
     manaDrain:true,drainTurns:2},
    {id:'flood_wight',name:'Flood Wight',portrait:'skel_war',art:'👻',type:'Drainer',maxHp:330,atk:60,turns:2,gold:20,xp:21,manaDrain:true,drainTurns:1,shield:22}
  ]
});
