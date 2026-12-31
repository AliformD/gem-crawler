'use strict';
// ═══════════════════════════════════════════════════════
//  SHARD UPGRADES
// ═══════════════════════════════════════════════════════
// Six upgrades per hero: four that every hero has, and two of their own.
//   cost, grow   the price of the first level, and how much each next one adds
//   desc         what a level gives
//   face         its painted icon, when that is not its id
//   total        what this many levels give together
// The effects are the functions below. They are called from the fight code.
const ATTUNED=4;               // maximum mana that comes with every level of Attunement
const CARD_STRENGTH=.13;        // how much stronger every level of Strength makes damage cards
const COST_SPEED=.5;            // how fast their mana cost grows with it: 0 never, .5 half as fast as the damage, 1 just as fast
// More mana for each blue gem: +2 for the first level, +1 for each up to level 5, then +1 every second level.
const blueBonus=n=>n?Math.min(n,5)+1+Math.floor(Math.max(0,n-5)/2):0;
const strongCards=levels=>1+levels*CARD_STRENGTH;             // times the damage
const strongCost=levels=>1+levels*CARD_STRENGTH*COST_SPEED;   // times the mana cost
const SHARED_UPGRADES=[
  {id:'atk',face:'strength',art:'wins',icon:'⚔️',name:'Strength',desc:`+1 damage per red gem. Attack cards hit ${Math.round(CARD_STRENGTH*100)}% harder and cost more mana`,cost:45,grow:22.5,total:n=>`+${n} damage`},
  {id:'xp',face:'learning',art:'xp',icon:'🔮',name:'Insight',desc:'+1 XP per purple gem',cost:30,grow:15,total:n=>`+${n} XP`},
  {id:'mana',face:'mana_well',art:'mana',icon:'💧',name:'Attunement',desc:`More mana per blue gem, +${ATTUNED} maximum mana`,cost:35,grow:17.5,total:n=>`+${blueBonus(n)} per blue gem, +${n*ATTUNED} maximum`},
  {id:'gold',art:'gold',icon:'✨',name:'Fortune',desc:'+1 gold per yellow gem',cost:30,grow:15,total:n=>`+${n} gold`}
];
const UNIQUE_PRICE={cost:120,grow:120};
const TOUGHER_BODY=8;          // health that comes with every level of any upgrade
const LEECH=1,VITALITY=60,FORT_MAX=25,FORT_START=15,CARD_POWER=.2,SHIELD_BACK=.2,MANA_BLOCK=6,BLOCK_PER_MANA=4,
  SHINE_MORE=.02,GILDED_MAX=10,WILD_MORE=.005,RENEWAL=5;
const whole=share=>`${Math.round(share*100)}%`;
const hideShare=n=>1-.98*.95**n;     // of all damage. The Warlord always has the first 2%.
const luckShare=n=>1-.95**n;         // of all attacks
const UNIQUE_UPGRADES={
  warlord:[
    {id:'vampirism',icon:'🧛',name:'Vampirism',desc:`+${LEECH} health per red gem`,total:n=>`+${n*LEECH} health`},
    {id:'iron_hide',icon:'🦏',name:'Iron Hide',desc:'Take less damage from everything',total:n=>`${whole(hideShare(n))} less`,base:true}],
  sentinel:[
    {id:'vitality',icon:'❤️',name:'Vitality',desc:`+${VITALITY} starting health`,total:n=>`+${n*VITALITY} health`},
    {id:'fortitude',icon:'🛡️',name:'Fortitude',desc:`+${FORT_MAX} maximum shield, +${FORT_START} at the start of a fight. Blocked hits hurt the enemy ${whole(SHIELD_BACK)} more`,total:n=>`+${n*FORT_MAX} maximum, +${n*FORT_START} at the start, +${whole(n*SHIELD_BACK)}`}],
  arcanist:[
    {id:'spellpower',icon:'🪄',name:'Spellpower',desc:`Cards and purple gems are ${whole(CARD_POWER)} stronger`,total:n=>`+${whole(n*CARD_POWER)}`},
    {id:'mana_shield',icon:'🔵',name:'Mana Shield',desc:`Mana blocks ${MANA_BLOCK} more damage of each hit. 1 mana blocks ${BLOCK_PER_MANA}`,total:n=>`up to ${n*MANA_BLOCK} blocked`}],
  merchant:[
    {id:'polish',icon:'💎',name:'Polish',desc:`${whole(SHINE_MORE)} more new gems are shiny and count double`,total:n=>`+${whole(n*SHINE_MORE)} shiny gems`},
    {id:'gilded',icon:'🥇',name:'Gilded Armor',desc:`+1 shield per yellow gem. +${GILDED_MAX} maximum shield`,total:n=>`+${n} per gem, +${n*GILDED_MAX} maximum`}],
  wildcard:[
    {id:'wild_blood',icon:'🌀',name:'Wild Blood',desc:`${WILD_MORE*100}% more new gems are wild`,total:n=>`+${Math.round(n*WILD_MORE*1000)/10}% wild gems`},
    {id:'dumb_luck',icon:'🍀',name:'Dumb Luck',desc:'Attacks miss more often',total:n=>`${whole(luckShare(n))} miss`}],
  templar:[
    {id:'zeal',icon:'🗡️',name:'Zeal',desc:'+1 damage per blue gem',total:n=>`+${n} damage`},
    {id:'renewal',icon:'💗',name:'Renewal',desc:`Heal ${RENEWAL} more health after every enemy turn`,total:n=>`+${n*RENEWAL} health`}]
};
for(const list of Object.values(UNIQUE_UPGRADES))for(const upgrade of list)Object.assign(upgrade,UNIQUE_PRICE,{unique:true});
const upgradesFor=hero=>[...UNIQUE_UPGRADES[hero],...SHARED_UPGRADES];

const upgradeCost=(upgrade,level)=>upgrade.cost+Math.floor(level*upgrade.grow);
// The price of all levels bought so far.
const spentOn=(upgrade,levels)=>Array.from({length:levels},(_,level)=>upgradeCost(upgrade,level)).reduce((sum,cost)=>sum+cost,0);
const upgradeSpend=(hero,wallet)=>upgradesFor(hero).reduce((sum,upgrade)=>sum+spentOn(upgrade,wallet.upg[upgrade.id]||0),0);

// ── OLDER SAVES ──────────────────────────────────────
// Every hero once had the same six upgrades. Two of them are gone, so their full
// price goes back to the hero who paid it. The other four keep their levels.
const RETIRED_UPGRADES=[{id:'hp',cost:35,grow:17.5},{id:'lvlhp',cost:35,grow:17.5}];
function refundRetired(wallet){
  for(const upgrade of RETIRED_UPGRADES){
    const back=spentOn(upgrade,wallet.upg[upgrade.id]||0);
    delete wallet.upg[upgrade.id];
    if(!back)continue;
    wallet.shards+=back;
    wallet.refund=(wallet.refund||0)+back;   // shown on the Upgrades screen until something is bought
  }
}
// The very first saves had one shared wallet and lower prices.
const FIRST_PRICES={hp:20,atk:25,xp:15,gold:15,mana:20,lvlhp:20};
const firstSpend=wallet=>Object.entries(FIRST_PRICES).reduce((sum,[id,cost])=>sum+spentOn({cost,grow:cost/2},wallet.upg[id]||0),0);

// ── WHAT THEY DO IN A FIGHT ──────────────────────────
let perks={};                 // the levels that count in this run, by id
const perk=id=>perks[id]||0;
const cardPower=()=>1+perk('spellpower')*CARD_POWER;
const upgradeHealth=levels=>Object.values(levels).reduce((sum,level)=>sum+level,0)*TOUGHER_BODY+(levels.vitality||0)*VITALITY;
const startHealth=(hero,levels)=>CLASSES[hero].hp+upgradeHealth(levels);
const mostMana=(hero,levels)=>CLASSES[hero].mp+(levels.mana||0)*ATTUNED;
const mostShield=(hero,levels)=>CLASSES[hero].shield+(levels.fortitude||0)*FORT_MAX+(levels.gilded||0)*GILDED_MAX;
const startShieldLimit=hero=>mostShield(hero,perks);

// Everything that hurts the player passes through here, before any shield.
function lessDamage(damage){
  let share=classKey==='warlord'?1-hideShare(perk('iron_hide')):1;
  if(homeHas('wl_grit')&&player.hp<player.maxHp/2)share*=1-GRIT;
  return Math.round(damage*share);
}
// Only the Wildcard rolls, so other heroes keep the same luck in a seeded run.
function attackMisses(){
  if(!perk('dumb_luck')||chance()>=luckShare(perk('dumb_luck')))return false;
  addLog(`🍀 Dumb Luck! ${enemy.name} misses.`,'shape');
  floatTxt('MISS!','#8ff0c0');
  return true;
}
// Mana takes what is left of a hit after the shield.
function manaBlocks(damage){
  const blocked=Math.min(damage,perk('mana_shield')*MANA_BLOCK,player.mp*BLOCK_PER_MANA);
  if(blocked<=0)return 0;
  player.mp-=Math.min(player.mp,Math.ceil(blocked/BLOCK_PER_MANA));
  count('blocked',blocked);
  addLog(`🔵 Your mana blocks ${blocked} damage.`,'mana');
  return blocked;
}
