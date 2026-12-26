'use strict';
// Goblins, trolls and a dragon. The first world.
// See docs/worlds.md for everything a world can hold.
addWorld(1,{
  name:'Ember Hollow',
  cave:'warlord',
  strength:1.7,
  boss:{id:'dragon',   name:'Dragon Boss',    art:'🐉',type:'BOSS',     maxHp:330,  atk:45, turns:2,gold:90, xp:72,
   isBoss:true,eggEvery:2,berserk:true,berserkAt:6,berserkBonus:50,
   tip:'Lays eggs every two turns. Break eggs with adjacent matches before they cluster.'},
  basic:[
    {id:'slime',       name:'Green Slime',      art:'🟢',type:'Basic',  maxHp:105, atk:60, turns:3,gold:4, xp:5,
     feedsOn:'G',feedHeal:.008,tip:'Feeds on green. Every green gem you clear also heals it a little.'},
    {id:'cave_rat',    name:'Cave Rat',          art:'🐀',type:'Basic',  maxHp:80,  atk:70, turns:2,gold:3, xp:4,
     steals:6,tip:'Steals 6 gold with every hit. Beat it to win back double.'},
    {id:'skel_war',    name:'Skeleton Warrior',  art:'💀',type:'Basic',  maxHp:160, atk:55, turns:2,gold:5, xp:6,
     hardBones:true,tip:'Hard bones: red groups of 3 deal half damage. Bigger groups hit in full.'},
    {id:'forest_troll',name:'Forest Troll',      art:'🧌',type:'Basic',  maxHp:240, atk:40, turns:3,gold:6, xp:8,
     regrow:.05,tip:'Heals 5% every turn. A red group of 4 or more stops the healing that turn.'}
  ],
  strong:[
    {id:'goblin',   name:'Goblin Scout',    art:'👹',type:'Standard', maxHp:300, atk:68,  turns:2,gold:9,  xp:12,
     bolder:.12,tip:'Gets bolder: every hit makes its next attack 12% stronger.'},
    {id:'bat',      name:'Cave Bat',        art:'🦇',type:'Berserker',maxHp:350, atk:75,  turns:3,gold:8,  xp:10,
     berserk:true,berserkAt:4,berserkBonus:30},
    {id:'guardian', name:'Stone Guardian', art:'🪨',type:'Armored',  maxHp:500, atk:88,  turns:2,gold:14, xp:18,
     shield:30},
    {id:'mage',     name:'Skeleton Mage',  art:'💀',type:'Caster',   maxHp:320, atk:72,  turns:2,gold:13, xp:16,
     mageShield:true,shieldHp:20,shieldMax:20},
    {id:'lizard',   name:'Poison Lizard',  art:'🦎',type:'Toxic',    maxHp:380, atk:65,  turns:2,gold:12, xp:15,
     poisonPlayer:true,poisonAmt:2},
    {id:'orc',      name:'Orc Brute',      art:'👺',type:'Berserker',maxHp:425, atk:82,  turns:2,gold:18, xp:22,
     berserk:true,berserkAt:3,berserkBonus:15},
    {id:'witch',    name:'Dark Witch',     art:'🧙',type:'Caster',   maxHp:250, atk:78,  turns:2,gold:20, xp:28,
     mageShield:true,shieldHp:25,shieldMax:25},
    {id:'colossus', name:'Stone Colossus', art:'🗿',type:'Healer',   maxHp:480, atk:60,  turns:2,gold:30, xp:40,
     colossus:true,healThreshold:2,healAmt:.05},
    {id:'petrifier',name:'Stone Shaper',   art:'⛰️',type:'Petrifier',maxHp:420, atk:72,  turns:2,gold:20, xp:15,
     petrify:true,petrifyEvery:2,petrifyCount:3}
  ]
});
