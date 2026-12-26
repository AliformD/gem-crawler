'use strict';
// ═══════════════════════════════════════════════════════
//  BAG AND ENEMY LOOT
// ═══════════════════════════════════════════════════════
// The bag holds item ids for the current run. Using an item never costs a move.
// where: 'fight' only works in a fight, 'any' also works on the map.
const BAG_SIZE=10;
const sparkAmount=()=>player.level>=12?.75:player.level>=6?.5:.25;
const missingHealth=()=>player.hp<player.maxHp;
const ITEMS={
  herb:{name:'Healing Herb',sale:4,where:'any',desc:()=>'Heal 4 to 6 health.',can:missingHealth,
    use:()=>talentHeal(4+Math.floor(chance()*3))},
  tonic:{name:'Healing Tonic',sale:9,cost:14,where:'any',desc:()=>'Heal 20 health.',can:missingHealth,use:()=>talentHeal(20)},
  hpot:{name:'Health Potion',sale:12,cost:22,where:'any',desc:()=>'Heal 40 health.',can:missingHealth,use:()=>talentHeal(40)},
  spark_dust:{name:'Spark Dust',sale:5,cost:10,where:'fight',desc:()=>`Add ${sparkAmount()} to your combo. Grows at levels 6 and 12.`,use:()=>addCombo(sparkAmount())},
  storm_vial:{name:'Storm Vial',sale:12,cost:24,where:'fight',desc:()=>'Add 1.5 to your combo.',use:()=>addCombo(1.5)},
  smoke:{name:'Smoke Bomb',sale:10,cost:20,where:'fight',desc:()=>'The enemy waits 1 more turn. Once per attack.',can:()=>!enemy.delayed,why:'Already delayed',use:()=>delayEnemy()},
  tooth:{name:'Cave Tooth',sale:9,desc:()=>'Worth 9 gold in a shop.'},
  idol:{name:'Old Idol',sale:20,desc:()=>'Worth 20 gold in a shop.'},
  goblet:{name:'Jeweled Goblet',sale:36,desc:()=>'Worth 36 gold in a shop.'},
  ink:{name:'Arcane Ink',sale:20,cost:42,desc:()=>'Raises the rank of a card at a campsite.'}
};
// Each elixir makes one color stronger for the next match and all that falls after it.
const ELIXIRS={
  ruby_elixir:['Ruby Elixir','R','Red gems deal double damage'],
  sapphire_elixir:['Sapphire Elixir','B','Blue gems give double mana'],
  emerald_elixir:['Emerald Elixir','G','Green gems heal double'],
  topaz_elixir:['Topaz Elixir','Y','Yellow gems give double gold'],
  amethyst_elixir:['Amethyst Elixir','P','Purple gems give double XP'],
  diamond_elixir:['Diamond Elixir','N','3 white gems are enough to clear a row']
};
for(const [id,[name,color,effect]] of Object.entries(ELIXIRS))ITEMS[id]={name,color,sale:9,cost:24,where:'fight',
  desc:()=>`${effect} in your next match and its cascades.`,can:()=>!gemBoosts.has(color),why:'Already active',use:()=>boostGems(color)};
for(const [id,item] of Object.entries(ITEMS))item.id=id;

const activeElixirs=()=>Object.values(ITEMS).filter(item=>gemBoosts.has(item.color));

let bag=[];
const holding=id=>bag.filter(item=>item===id).length;
function dropItem(id){bag.splice(bag.indexOf(id),1);}

// Returns what happened, for the reward and shop screens.
function takeItem(id){
  const {name,sale}=ITEMS[id];
  if(bag.length<BAG_SIZE){
    bag.push(id);
    return name;
  }
  player.gold+=sale;
  return `${name} (your bag was full, so it sold for ${sale} gold)`;
}

function itemBlocked(id){
  const item=ITEMS[id];
  const fighting=enemy&&enemy.hp>0&&document.getElementById('overlay').style.display==='none'
    &&document.getElementById('screen-game').classList.contains('active');
  if(!item.use)return id==='ink'?'Use it at a campsite':'Sell it in a shop';
  if(fighting&&(resolving||transitioning))return 'Wait for the gems to settle';
  if(item.where==='fight'&&!fighting)return 'Only works in a fight';
  if(item.can&&!item.can())return item.why||'You are at full health';
  return '';
}
function applyItem(id){
  if(!bag.includes(id)||itemBlocked(id))return false;
  const item=ITEMS[id];
  dropItem(id);
  startAction();
  count('items');
  item.use();
  addLog(`🎒 ${item.name}: ${item.desc()}`,'heal');
  playSound(item.where==='fight'?'spell':'heal');
  return true;
}

// ── LOOT ─────────────────────────────────────────────
// Weighted tables: [item, weight]. Strong enemies always drop something and
// each kind favors its own item.
const DROP_CHANCE=.4;
const elixirLoot=weight=>Object.keys(ELIXIRS).map(id=>[id,weight]);
const COMMON_LOOT=[['herb',46],['spark_dust',26],['tooth',22],['ink',6],...elixirLoot(2)];
const STRONG_LOOT=[['tonic',22],['storm_vial',18],['idol',20],['goblet',8],['smoke',10],['ink',22],...elixirLoot(3)];
const CARD_DROP=.12;
const FAVORITE_LOOT={
  goblin:'goblet',bat:'storm_vial',guardian:'idol',mage:'ink',lizard:'tonic',fish:'storm_vial',orc:'idol',
  witch:'ink',colossus:'goblet',vampire:'tonic',petrifier:'idol',flood_wight:'smoke',thorn_orc:'tonic'
};
const RARE_CARDS={
  goblin:'ambush',bat:'echo_screech',guardian:'guardian_wall',mage:'bone_ward',lizard:'lizard_brew',fish:'deep_gulp',
  orc:'rampage',witch:'witch_brew',colossus:'colossus_fist',vampire:'crimson_feast',petrifier:'petrify',
  flood_wight:'deep_gulp',thorn_orc:'rampage'
};
function pickWeighted(table){
  let roll=chance()*table.reduce((sum,[,weight])=>sum+weight,0);
  return table.find(([,weight])=>(roll-=weight)<0)?.[0]??table[0][0];
}
function rollLoot(foe,strong){
  if(!strong)return {item:chance()<DROP_CHANCE?pickWeighted(COMMON_LOOT):null,card:null};
  const favorite=FAVORITE_LOOT[foe.id];
  return {
    item:pickWeighted(favorite?[...STRONG_LOOT,[favorite,30]]:STRONG_LOOT),
    card:RARE_CARDS[foe.id]&&chance()<CARD_DROP?RARE_CARDS[foe.id]:null
  };
}

// ── SHOWING THE BAG ──────────────────────────────────
function bagButton(id){
  const item=ITEMS[id];
  const blocked=itemBlocked(id);
  const button=document.createElement('button');
  button.type='button';
  button.className='kit-tile bag-item'+(blocked?' blocked':'');
  button.dataset.item=id;
  button.dataset.tone='item';
  button.dataset.tip=`${item.name}|${item.desc()}${blocked?` ${blocked}.`:' Click to use.'}`;
  button.setAttribute('aria-label',`${item.name}, ${holding(id)}. ${item.desc()} ${blocked}`);
  button.innerHTML=itemArt(item)+(holding(id)>1?`<b>${holding(id)}</b>`:'');
  button.onclick=()=>{
    if(!applyItem(id))return;
    hideTip();
    if(document.getElementById('screen-map').classList.contains('active')){
      saveRun();
      renderMap();
    }else updateUI();
  };
  return button;
}
function renderBag(place){
  if(!place)return;
  const kinds=[...new Set(bag)];
  const look=JSON.stringify([bag,kinds.map(itemBlocked),player.level]);
  if(place.dataset.look===look)return;
  place.dataset.look=look;
  place.innerHTML=`<h3>Bag <small>${bag.length} / ${BAG_SIZE}</small></h3>`;
  const row=document.createElement('div');
  row.className='kit-row';
  if(kinds.length)row.append(...kinds.map(bagButton));
  else row.innerHTML='<small>Empty. Enemies drop items.</small>';
  place.append(row);
}

function showBagSale(news='Shops buy anything in your bag.'){
  const grid=openScreen({mode:'deck',scene:'shop',title:'Sell Items',text:bag.length?news:'Your bag is empty.',button:'Back'});
  afterDeck=()=>showShopScreen();
  for(const id of [...new Set(bag)]){
    const item=ITEMS[id];
    const card=offerCard({...item,cost:0,tone:'supply',look:'pouch',desc:item.desc(),tag:`You have ${holding(id)}. Sell 1 for 🪙 ${item.sale}`,gain:{gold:item.sale}});
    card.onclick=()=>{
      if(overlayMode!=='deck'||!bag.includes(id))return;
      dropItem(id);
      player.gold+=item.sale;
      playSound('gold');
      showBagSale(`You sold ${item.name} for ${item.sale} gold.`);
    };
    grid.appendChild(card);
  }
}
