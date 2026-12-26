'use strict';
// Fire and volcanoes.
// See docs/worlds.md for everything a world can hold.
addWorld(2,{
  name:'Ashfall Steps',
  cave:'wildcard',
  strength:2.55,
  boss:{
    id:'basalt_king',name:'Basalt King',portrait:'colossus',art:'🗿',type:'BOSS',isBoss:true,
    maxHp:355,atk:41,turns:2,gold:108,xp:94,petrify:true,petrifyEvery:2,petrifyCount:4,
    berserk:true,berserkAt:7,berserkBonus:24,
    tip:'Turns four gems to stone every two turns and goes berserk on turn seven.'},
  basic:[
    {id:'lantern_rat',name:'Lantern Rat',portrait:'cave_rat',art:'🐀',type:'Basic',maxHp:128,atk:56,turns:2,gold:7,xp:8,shield:15,
     tip:'Its armor soaks up the first hits.'},
    {id:'crag_troll',name:'Crag Troll',portrait:'forest_troll',art:'🪨',type:'Basic',maxHp:185,atk:52,turns:3,gold:8,xp:12,petrify:true,petrifyEvery:3,petrifyCount:2,
     tip:'Turns two gems to stone every three turns.'}
  ],
  strong:[]
});
