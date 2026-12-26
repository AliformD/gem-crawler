'use strict';
// Classic horror creatures.
// See docs/worlds.md for everything a world can hold.
addWorld(7,{
  name:'Moonless Manor',
  cave:'arcanist',
  strength:3.3,
  basic:[],
  strong:[
    {id:'vampire',  name:'Vampire Lord',   art:'🧛',type:'Standard', maxHp:600, atk:95,  turns:2,gold:30, xp:38,
     drinks:true,tip:'Drinks blood: heals for all the damage it deals to your health.'}
  ]
});
