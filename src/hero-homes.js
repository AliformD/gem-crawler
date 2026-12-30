'use strict';
// ═══════════════════════════════════════════════════════
//  HERO HOMES
// ═══════════════════════════════════════════════════════
// Each hero can have a home in the village. It is a normal building with `hero`.
// Its talents work in every run of that hero, except the daily run. The first one
// comes with level 1 and grows with the home. Levels 2 and 3 each open a pair, and
// the player picks one of the two.
//
// Prices of the levels. `hall` is the Great Hall level it needs.
const HOME_COSTS=[{hall:2,wood:120,stone:100,hides:15,gold:10},{hall:4,wood:320,stone:280,ore:40,hides:40,gold:30},{hall:6,wood:750,stone:700,ore:130,hides:100,gold:70}];

const GRIT=.15,THIRST=.05,FINAL_BLOW={below:.3,more:.5};
const QUARRY=.5,DEEP_ROOTS=.5,TITAN_HEALTH=50,SPIKES=1/6;
const FREE_CARD=4,STARFIRE={mana:2,most:40},WARP_BELOW=.4;
const REBATE=.15,INTEREST={gold:10,most:10},GOLD_EDGE={gold:40,most:4},HIRED={gold:4,most:40};
const WARM_UP=2,WILD_FURY=8;
const HOLY_FIRE=3,SHINING=6,ANGEL_HEALTH=.3;
const PRAYER=[4,7,10],LIVING_WALL=[5,8,12],READY=[10,15,20],DAWN=[6,12,18],PURSE=[20,35,50],ACES=[2,3,4];

const HOME_COLORS={warlord:'RY',sentinel:'GR',arcanist:'PB',merchant:'YG',wildcard:'PY',templar:'BG'};   // the gems its higher levels ask for

// tier is the level of the home that opens it. `values` has one number per level.
const HOMES={
  warlord:{name:'War Lodge',talents:[
    {id:'wl_ready',tier:1,icon:'😤',name:'Battle Ready',values:READY,desc:v=>`Start every fight with Frenzy ready. Frenzy deals ${v}% more damage.`},
    {id:'wl_thirst',tier:2,icon:'🩸',name:'Thirst',desc:()=>`Red groups of 5 or more heal ${THIRST*100}% of your maximum health.`},
    {id:'wl_scars',tier:2,icon:'⚔️',name:'Old Scars',desc:()=>`The first ${PACE} attacks of each fight deal half damage.`},
    {id:'wl_finish',tier:3,icon:'🪓',name:'Final Blow',desc:()=>`Red gems deal ${FINAL_BLOW.more*100}% more damage to enemies below ${FINAL_BLOW.below*100}% health.`},
    {id:'wl_grit',tier:3,icon:'🪨',name:'Grit',desc:()=>`Take ${GRIT*100}% less damage while below half health.`}]},
  sentinel:{name:'Bastion',talents:[
    {id:'bs_wall',tier:1,icon:'🧱',name:'Living Wall',values:LIVING_WALL,desc:v=>`Start every fight with shield worth ${v}% of your maximum health.`},
    {id:'bs_quarry',tier:2,icon:'⛏️',name:'Stone Breaker',desc:()=>`Broken stones hurt and heal ${QUARRY*100}% more.`},
    {id:'bs_roots',tier:2,icon:'🌳',name:'Deep Roots',desc:()=>`Healing above full health gives ${DEEP_ROOTS*100}% more shield.`},
    {id:'bs_titan',tier:3,icon:'🗿',name:'Titan',desc:()=>`Each red gem deals 1 more damage for every ${TITAN_HEALTH} maximum health. You start a run at +${titanFor(startHealth('sentinel',profile.heroes.sentinel?.upg||{}))}.`},
    {id:'bs_spikes',tier:3,icon:'🌵',name:'Spiked Shield',desc:()=>'When the enemy attacks, a sixth of your shield hits it first.'}]},
  arcanist:{name:'Star Tower',talents:[
    {id:'st_dawn',tier:1,icon:'🌟',name:'Morning Star',values:DAWN,desc:v=>`Gain ${v} mana at the start of every fight.`},
    {id:'st_free',tier:2,icon:'✨',name:'Fourth Star',desc:()=>'Every fourth card you play in a fight costs no mana.'},
    {id:'st_sight',tier:2,icon:'👁️',name:'Foresight',desc:()=>'Purple groups of 5 or more draw a card.'},
    {id:'st_fire',tier:3,icon:'☄️',name:'Starfire',desc:()=>`Attack cards deal 1 more damage for every ${STARFIRE.mana} mana you have left, up to ${STARFIRE.most}.`},
    {id:'st_warp',tier:3,icon:'⏳',name:'Time Warp',desc:()=>`Once per fight, when you are below ${WARP_BELOW*100}% health, the enemy waits 1 more turn.`}]},
  merchant:{name:'Trading House',talents:[
    {id:'th_purse',tier:1,icon:'👛',name:'Full Purse',values:PURSE,desc:v=>`Start every run with ${v} gold.`},
    {id:'th_rebate',tier:2,icon:'🏷️',name:'Good Customer',desc:()=>`Everything in shops costs ${REBATE*100}% less.`},
    {id:'th_interest',tier:2,icon:'📈',name:'Interest',desc:()=>`After a win, gain 1 gold for every ${INTEREST.gold} you hold, up to ${INTEREST.most}.`},
    {id:'th_blade',tier:3,icon:'🗡️',name:'Golden Blade',desc:()=>`Yellow gems deal 1 more damage each for every ${GOLD_EDGE.gold} gold you hold, up to ${GOLD_EDGE.most}.`},
    {id:'th_guard',tier:3,icon:'💂',name:'Hired Guards',desc:()=>`Start every fight with 1 shield for every ${HIRED.gold} gold you hold, up to ${HIRED.most}.`}]},
  wildcard:{name:'House of Cards',talents:[
    {id:'hc_ace',tier:1,icon:'🂡',name:'Ace Up the Sleeve',values:ACES,desc:v=>`Every fight starts with ${v} more wild gems.`},
    {id:'hc_hand',tier:2,icon:'🃏',name:'Fifth Card',desc:()=>'Start every fight with 1 more card.'},
    {id:'hc_warm',tier:2,icon:'🔥',name:'Warm-Up',desc:()=>`Start every fight with a combo of ${WARM_UP}.`},
    {id:'hc_fury',tier:3,icon:'🌀',name:'Wild Fury',desc:()=>`Each wild gem deals ${WILD_FURY} damage, more with a combo.`},
    {id:'hc_net',tier:3,icon:'🕸️',name:'Safety Net',desc:()=>'Once per fight, a combo of 2 or more that would end goes on.'}]},
  templar:{name:'Chapel of Light',talents:[
    {id:'ch_prayer',tier:1,icon:'🙏',name:'Evening Prayer',values:PRAYER,desc:v=>`Heal ${v}% of your maximum health after every win.`},
    {id:'ch_fire',tier:2,icon:'🔥',name:'Holy Fire',desc:()=>`Green gems deal ${HOLY_FIRE} damage each, more with a combo.`},
    {id:'ch_armor',tier:2,icon:'🛡️',name:'Shining Armor',desc:()=>`Blue groups of 4 or more give ${SHINING} shield.`},
    {id:'ch_avenge',tier:3,icon:'⚡',name:'Avenger',desc:()=>'After an attack hurts you, your next blue group deals 50% more damage.'},
    {id:'ch_angel',tier:3,icon:'👼',name:'Guardian Angel',desc:()=>`Once per run, get back up with ${ANGEL_HEALTH*100}% of your health.`}]}
};
const HOME_TALENTS={};
for(const [hero,{name,talents}] of Object.entries(HOMES)){
  const id='home_'+hero;
  for(const talent of talents)HOME_TALENTS[talent.id]={...talent,hero};
  BUILDINGS[id]={name,hero,levels:HOME_COSTS.map((cost,index)=>({text:[`A new talent for the ${CLASSES[hero].name}.`,'Choose a second talent. The first one grows.','Choose a third talent. The first one grows.'][index],...cost,...gemsFor(HOME_COLORS[hero],cost.hall)}))};
}
// The Templar's chapel can also turn gems into something for a run.
ORDERS.transmute={at:'home_templar',name:'Transmute gems',text:'A rare item.',skill:'jewels',rows:2,energy:2,cost:()=>({B:12}),pay:()=>[{kind:'loot',amount:1}]};

// ── WHICH ONES WORK ──────────────────────────────────
const homeLevel=hero=>buildingLevel('home_'+hero);
const homePicks=hero=>camp().homes?.[hero]??{};
function isTalentOn({id,tier,hero}){
  return homeLevel(hero)>=tier&&(tier===1||profile.camp.homes?.[hero]?.[tier]===id);
}
const homeHas=id=>!daily&&HOME_TALENTS[id].hero===classKey&&isTalentOn(HOME_TALENTS[id]);
const homeValue=id=>homeHas(id)?HOME_TALENTS[id].values[homeLevel(classKey)-1]:0;
const talentText=(talent,level)=>talent.desc(talent.values?.[Math.max(1,level)-1]);
// The home talents of the hero in play, for the build screen.
const homeTalents=()=>Object.values(HOME_TALENTS).filter(({id})=>homeHas(id)).map(talent=>({...talent,desc:talentText(talent,homeLevel(classKey))}));
function pickHomeTalent(id){
  const {hero,tier}=HOME_TALENTS[id];
  if(tier<2||homeLevel(hero)<tier)return false;
  ((camp().homes??={})[hero]??={})[tier]=id;
  return true;
}
// A pair is open and nothing is picked yet.
const homeWaits=hero=>[2,3].some(tier=>homeLevel(hero)>=tier&&!homePicks(hero)[tier]);

function homeHtml(id){
  const {hero}=BUILDINGS[id],level=homeLevel(hero),picks=homePicks(hero);
  const rows=[1,2,3].map(tier=>{
    const open=level>=tier;
    const cards=HOMES[hero].talents.filter(talent=>talent.tier===tier).map(talent=>{
      const on=open&&(tier===1||picks[tier]===talent.id);
      const inside=`${itemArt(talent)}<span><strong>${talent.name}</strong><small>${talentText(talent,level)}</small></span>`;
      return tier===1||!open?`<div class="home-talent${on?' on':''}">${inside}</div>`
        :`<button type="button" class="home-talent${on?' on':''}" data-talent="${talent.id}" aria-pressed="${on}">${inside}</button>`;}).join('');
    return `<section class="home-tier${open?'':' closed'}"><h4>${open?tier===1?'':'Choose one':`${art('lock')} Level ${tier}`}</h4>${cards}</section>`;
  }).join('');
  return `<div class="home">${rows}</div>`;
}

// ── WHAT THEY DO ─────────────────────────────────────
let scarred=0,warped=false,netUsed=false,vengeful=false;   // this fight
let angelUsed=false;                                           // this run
let fightCards=0;
function startFightPerks(){
  scarred=0;
  keystoneUsed=false;
  bashCharge=0;
  warped=netUsed=vengeful=false;
  fightCards=0;
  if(homeHas('wl_ready'))frenzyReady=true;
  talentShield(perk('fortitude')*FORT_START+Math.round(player.maxHp*homeValue('bs_wall')/100)
    +(homeHas('th_guard')?Math.min(HIRED.most,Math.floor(player.gold/HIRED.gold)):0));
  player.mp=Math.min(player.maxMp,player.mp+homeValue('st_dawn'));
  if(homeHas('hc_warm'))combo=WARM_UP;
  let aces=homeValue('hc_ace');
  if(aces)for(const [r,c] of looseGems(isPlain)){
    if(!aces)break;
    const old=board[r][c];
    board[r][c]='W';
    // A wild gem must not finish a line before the first move.
    if(findMatches().length)board[r][c]=old;
    else aces--;
  }
}
function afterWinPerks(){
  const healed=homeValue('ch_prayer');
  if(healed)talentHeal(Math.round(player.maxHp*healed/100));
  if(homeHas('th_interest'))player.gold+=Math.min(INTEREST.most,Math.floor(player.gold/INTEREST.gold));
}
const scarsLeft=()=>homeHas('wl_scars')&&scarred<PACE;
function firstHit(damage){
  if(!scarsLeft())return damage;
  scarred++;
  return Math.ceil(damage/2);
}
const titanFor=health=>Math.floor(health/TITAN_HEALTH);
const titanDamage=()=>homeHas('bs_titan')?titanFor(player.maxHp):0;
const goldenEdge=()=>homeHas('th_blade')?Math.min(GOLD_EDGE.most,Math.floor(player.gold/GOLD_EDGE.gold)):0;
const isFreeCard=()=>fightCards%FREE_CARD===FREE_CARD-1&&homeHas('st_free');
const starfire=()=>Math.min(STARFIRE.most,Math.floor(player.mp/STARFIRE.mana));
function warpTime(){
  if(warped||!homeHas('st_warp')||player.hp>=player.maxHp*WARP_BELOW||!delayEnemy())return;
  warped=true;
  addLog('⏳ Time Warp! The enemy waits 1 more turn.','shape');
  floatTxt('TIME WARP!','#c9a2ff');
}
function netCatches(){
  if(netUsed||combo<2||!homeHas('hc_net'))return false;
  netUsed=true;
  addLog(`🕸️ Safety Net keeps your combo at ${combo}.`,'combo');
  return true;
}
// Makes one blue group stronger after an attack got through.
function avenge(){
  if(!vengeful||!homeHas('ch_avenge'))return 1;
  vengeful=false;
  addLog('⚡ Avenger! 50% more damage.','shape');
  return 1.5;
}
function angelSaves(){
  if(angelUsed||!homeHas('ch_angel'))return false;
  angelUsed=true;
  player.hp=Math.round(player.maxHp*ANGEL_HEALTH);
  addLog(`👼 Your Guardian Angel lifts you up with ${player.hp} health.`,'heal');
  floatTxt('GUARDIAN ANGEL!','#ffe28c');
  updateUI();
  return true;
}
