'use strict';
// ═══════════════════════════════════════════════════════
//  VILLAGE: GOODS, PLACES, BUILDINGS AND PRICES
// ═══════════════════════════════════════════════════════
// Only lists and numbers. The rules that use them are in camp.js. docs/village.md
// explains how the numbers were chosen.
const CAMP_COLORS={R:'red',G:'green',B:'blue',Y:'yellow',P:'purple'};
// Gems of one color come in three sizes. A color letter alone is a small gem, R2 is
// a big red one and R3 a giant one. What they are combined and spent on is in gems.js.
const GEM_SIZES=[1,2,3];
const gemKey=(color,size=1)=>size>1?color+size:color;
const GEMS={};
for(const size of GEM_SIZES)for(const [color,name] of Object.entries(CAMP_COLORS))
  GEMS[gemKey(color,size)]={color,size,name:['','big ','giant '][size-1]+name+' gem'};
GEMS.rainbow={size:4,name:'rainbow gem'};
const gemText=(amount,key)=>`${amount} ${GEMS[key].name}${amount===1?'':'s'}`;
const noGems=()=>Object.fromEntries(Object.keys(GEMS).map(key=>[key,0]));
const GOODS={food:'Food',wood:'Wood',stone:'Stone',ore:'Iron ore',hides:'Hides'};
// What one untrained worker brings home for one step of work in the wilds, in gold, and
// what one piece of each thing is worth. Every place, building and price follows these.
const WORK_GOLD=6;
const GOOD_WORTH={food:2,wood:2,stone:2,hides:3,ore:6,gems:6,shards:10,gold:1};
const perStep=kind=>WORK_GOLD/GOOD_WORTH[kind];
// What cards are made of. The Scriptorium makes it and only the Card Workshop uses it.
const MATERIALS={paper:'Card paper',leaf:'Gold leaf',seal:'Rune seals'};
const materialText=(amount,key)=>`${amount} ${key==='seal'&&amount===1?'rune seal':MATERIALS[key].toLowerCase()}`;
const SKILLS={
  wood:{name:'Woodcutting'},farming:{name:'Farming'},fishing:{name:'Fishing'},hunting:{name:'Hunting'},
  mining:{name:'Mining'},building:{name:'Building'},smithing:{name:'Smithing'},leather:{name:'Leatherwork'},
  jewels:{name:'Jewelcraft'},scribing:{name:'Scribing'},healing:{name:'Healing'},charm:{name:'Charm'},
  scouting:{name:'Scouting'},fighting:{name:'Fighting'}
};
const RANK_NAMES=['','Novice','Skilled','Expert'];
const SKILL_SHARE=[0,1/3,2/3,1];   // extra yield for each rank
const TOP_RANK=3,MOST_SKILLS=4;
const QUIRKS={
  tireless:{name:'Tireless',desc:'2 more energy.'},
  careful:{name:'Careful',desc:'Gets hurt half as often.'},
  quick:{name:'Quick learner',desc:'Learns twice as fast.'},
  light:{name:'Light eater',desc:'Recovers without food, and twice as fast.'},
  lucky:{name:'Lucky',desc:'Sometimes brings back double.'},
  hardy:{name:'Hardy',desc:'Heals twice as fast.'}
};
// A name and a face are drawn apart from each other, but from the same list. Even faces are
// men and odd ones women. The first 20 are in styles/village/faces.webp, the rest in faces-2.webp.
const FACES=35;
const faceKind=face=>face%2?'women':'men';
const WORKER_NAMES={
  men:['Pip','Bram','Osk','Dag','Rook','Gus','Hob','Finn','Milo','Tam','Birk','Dorin','Falk','Hale','Ivo','Kasper','Marn','Nils','Perrin','Quill','Sten',
    'Ulf','Wim','Zeno','Bodo','Dell','Fitz','Hugo','Jory','Kit','Moss','Otto','Alder','Anselm','Arlo','Bastian','Bertil','Corin','Cyrus','Darragh',
    'Edric','Emeric','Florian','Garrick','Gideon','Halvar','Henrik','Idris','Jarek','Joss','Kian','Lorcan','Ludo','Magnus','Matteo','Nico','Odo','Osric',
    'Piers','Rafe','Roan','Rufus','Soren','Silas','Tobin','Torvald','Uri','Viggo','Walt','Yusuf'],
  women:['Mora','Tilly','Wren','Fenna','Isla','Nell','Yara','Greta','Sunna','Edda','Alba','Cora','Elke','Gerda','Juna','Lotta','Odette','Runa','Thea','Vera',
    'Ylva','Ada','Clover','Ember','Ginny','Ines','Linnea','Nora','Amina','Anouk','Astrid','Beatrix','Bryn','Celia','Dagny','Delia','Eira','Esme','Freya',
    'Gwen','Hanna','Hilda','Imke','Ingrid','Josie','Kaya','Keziah','Liv','Maeve','Marta','Mina','Nadia','Nessa','Odile','Petra','Pia','Romy','Rosalind',
    'Saga','Selma','Signe','Sybil','Tamsin','Una','Willa','Zora']
};
// In older villages these had a face each, in this order.
const OLD_FACES=['Pip','Mora','Bram','Tilly','Osk','Wren','Dag','Fenna','Rook','Isla','Gus','Nell','Hob','Yara','Finn','Greta','Milo','Sunna','Tam','Edda'];
const HURT_ROWS=4;
const START_ENERGY=3;
// The chance for each worker to die in a fight of the highest rarity.
const DEATH_RISK=.01,FALLEN_KEPT=30;

// ── LEVELS ───────────────────────────────────────────
// A level is slow to reach. It makes a worker bring LEVEL_SHARE more from all work.
// Every second level adds 1 energy and room for one more skill.
const WORKER_TOP=10,LEVEL_SHARE=.1;
const XP_FIRST=10,XP_MORE=14;    // the first level takes 24, each one after that 14 more
const HOME_XP=1,BUILD_XP=2;      // for a job in the village
const WILD_XP=1.5;               // for each step out in the wilds
const FIGHT_XP=[0,2,2.5,3,4];    // for each row of a fight, by strength
const SKILL_LEVELS=2;            // levels for each new skill

// ── FOOD ─────────────────────────────────────────────
// Every worker eats before a job, more before a long one. Gathering food is free, so
// a hungry village can always get going again.
const LONG_JOB=4,MEALS=[1,2];
const SHIFT=3;                   // keepers eat, and learn a little, once in this many steps

// ── SPOTS ON THE LAND ────────────────────────────────
// need is the smallest group, seats the biggest. goods says what a place pays: the
// share of its worth that comes in each good. Work, group, rarity and region set the
// amounts, see spotPay. pay holds what has no such worth: what, least, most, chance
// (0 when it is certain) and the size of gems. skill raises the yield. needs must be
// met by someone in the group, everyone by each worker. rarity goes from 0 (common) to
// 3 (epic). An event never gets a rich version. A fight has a tier.
const RARITY_NAMES=['Common','Uncommon','Rare','Epic'];
const RARITY_PAY=[1,1.15,1.45,1.9];
const NEEDS_PAY=1.25;            // for places that turn away workers without the skill
const GOLD_PLACE_PAY=.5;        // gold buys anything at the market, so places that hand it out pay less
const TEAM_PAY=.15;              // each worker brings this much more for every friend
const JOB_TYPES={
  forest:{name:'Old Forest',land:'forest',skill:'wood',rows:3,energy:1,risk:.03,seats:2,weight:16,goods:{wood:1}},
  berries:{name:'Berry Grove',land:'forest',skill:'farming',rows:2,energy:1,risk:.01,seats:2,weight:10,goods:{food:1}},
  hives:{name:'Wild Beehives',land:'forest',skill:'farming',rows:2,energy:1,risk:.08,seats:1,weight:7,rarity:1,goods:{food:1.1}},
  hunt:{name:'Deer Trail',land:'forest',skill:'hunting',rows:3,energy:1,risk:.06,seats:2,weight:12,goods:{hides:1}},
  giant_tree:{name:'Giant Tree',land:'forest',skill:'wood',rows:5,energy:2,risk:.07,seats:4,need:2,weight:6,rarity:1,goods:{wood:1}},
  quarry:{name:'Quarry',land:'hills',skill:'mining',rows:3,energy:1,risk:.05,seats:2,weight:16,goods:{stone:1}},
  granite:{name:'Granite Cliff',land:'hills',skill:'mining',rows:5,energy:2,risk:.08,seats:5,need:2,weight:6,rarity:1,goods:{stone:1}},
  iron:{name:'Iron Seam',land:'hills',skill:'mining',rows:4,energy:2,risk:.06,seats:4,weight:10,goods:{ore:1}},
  gem_vein:{name:'Gem Vein',land:'hills',skill:'jewels',rows:3,energy:1,risk:.06,seats:4,weight:14,goods:{gems:1},pay:[['rainbow',1,1,.02]]},
  old_mine:{name:'Old Mine',land:'hills',skill:'mining',rows:5,energy:2,risk:.1,seats:5,need:2,weight:8,rarity:1,goods:{shards:1}},
  lake:{name:'Quiet Lake',land:'water',skill:'fishing',needs:{fishing:1},rows:3,energy:1,risk:.015,seats:2,weight:12,goods:{food:1}},
  driftwood:{name:'Driftwood Shore',land:'water',skill:'wood',rows:2,energy:1,risk:.02,seats:2,weight:14,goods:{wood:1}},
  pearls:{name:'Pearl Bed',land:'water',skill:'fishing',needs:{fishing:1},rows:4,energy:2,risk:.05,seats:2,weight:7,rarity:1,goods:{shards:1}},
  wreck:{name:'Sunken Wreck',land:'water',skill:'fishing',needs:{fishing:1},rows:4,energy:2,risk:.075,seats:2,weight:6,rarity:1,goods:{gold:1}},
  meadow:{name:'Wild Wheat',land:'plains',skill:'farming',rows:3,energy:1,risk:.015,seats:2,weight:13,goods:{food:1}},
  herbs:{name:'Herb Meadow',land:'plains',skill:'healing',rows:2,energy:1,risk:.01,seats:1,weight:4,rarity:1,pay:[['herb',1,1]]},
  great_hunt:{name:'Great Hunt',land:'plains',skill:'hunting',rows:5,energy:3,risk:.12,seats:5,need:3,weight:3,rarity:2,goods:{hides:.65,food:.35}},
  caravan_job:{name:'Trade Caravan',land:'plains',skill:'charm',rows:3,energy:1,risk:.04,seats:2,weight:12,goods:{gold:1}},
  village:{name:'Lonely Village',land:'plains',skill:'charm',rows:4,energy:2,risk:.025,seats:1,weight:3,rarity:2,pay:[['worker',1,1]]},
  ruins:{name:'Ancient Ruins',land:'ruins',skill:'scouting',needs:{scouting:1},rows:4,energy:2,risk:.1,seats:2,weight:7,rarity:2,pay:[['card',1,1]]},
  hoard:{name:'Buried Hoard',land:'ruins',skill:'scouting',needs:{scouting:1},rows:4,energy:2,risk:.08,seats:3,weight:9,rarity:1,goods:{gold:1}},
  shrine:{name:'Moonlit Shrine',land:'ruins',skill:'scribing',rows:4,energy:2,risk:.04,seats:2,weight:11,rarity:1,goods:{shards:1}},
  library:{name:'Lost Library',land:'ruins',skill:'scribing',needs:{scribing:1},rows:5,energy:2,risk:.06,seats:2,weight:5,rarity:2,pay:[['ink',1,1]]},
  vault:{name:'Sealed Vault',land:'ruins',skill:'smithing',needs:{smithing:1},rows:4,energy:2,risk:.1,seats:2,weight:5,rarity:2,pay:[['ink',1,1]]},
  foe:{name:'Enemy',tier:1,skill:'fighting',needs:{fighting:1},rows:2,energy:2,risk:.35,seats:3,goods:{gold:.6},pay:[['loot',1,1,.12]]},
  strong_foe:{name:'Strong Enemy',tier:2,skill:'fighting',needs:{fighting:1},rows:3,energy:3,risk:.45,seats:4,rarity:1,goods:{gold:.8},pay:[['loot',1,1,.25]]},
  bandits:{name:'Bandit Camp',tier:2,skill:'fighting',needs:{fighting:1},rows:3,energy:3,risk:.5,seats:5,need:2,rarity:1,goods:{gold:.8,ore:.4}},
  rare_foe:{name:'Rare Enemy',tier:3,skill:'fighting',needs:{fighting:1},rows:4,energy:3,risk:.55,seats:5,rarity:2,goods:{gold:.8},pay:[['loot',1,1,.55]]},
  den:{name:'Monster Den',tier:4,skill:'fighting',needs:{fighting:2},rows:5,energy:4,risk:.7,seats:5,need:2,rarity:3,goods:{shards:1},pay:[['loot',1,1]]}
};
// A rich version of a common place needs three workers and pays a second good as well.
const RICH={need:3,seats:5,rarity:2,share:.9,second:.5,with:{wood:'hides',stone:'ore',food:'hides',hides:'wood',ore:'stone',gems:'stone',gold:'ore'}};
// How often each strength shows up when there is a fight. A small village only meets
// regular enemies: the first number is the Great Hall level a list starts at.
const FIGHTS=[
  [1,[['foe',100]]],
  [3,[['foe',75],['strong_foe',25]]],
  [5,[['foe',60],['strong_foe',25],['bandits',10],['rare_foe',5]]],
  [7,[['foe',48],['strong_foe',25],['bandits',10],['rare_foe',13],['den',4]]]
];
// The chance that an enemy leaves the blueprint of its own card, by strength.
const FOE_CARD=[0,.05,.1,.2,.35];
const WILD_FOES={
  foe:{forest:['slime','forest_troll','puffcap'],hills:['kobold','cave_spider'],water:['shore_crab','pufferfish'],plains:['slime','cave_rat'],ruins:['skel_war','cave_rat','zombie']},
  strong_foe:{forest:['goblin','orc'],hills:['bat','lizard'],water:['fish','piranhas'],plains:['goblin','gnoll'],ruins:['guardian','mimic']},
  rare_foe:{forest:['witch','walking_oak'],hills:['ice_golem','bat'],water:['siren','storm_eel'],plains:['orc','winter_wolf'],ruins:['mage','witch','guardian']},
  den:{forest:['werewolf'],hills:['colossus','mammoth'],water:['reef_shark'],plains:['minotaur'],ruins:['vampire','petrifier']}
};
const FIGHT_CHANCE=.12;          // for each place that opens
const fightLimit=place=>1+Math.floor(spotCount(place)/14);
const FOE_TITLES=['','','Strong ','Rare ','Epic '];
const foeOf=post=>post.foe&&foeById(post.foe);
// The land around the village. hall is the Great Hall level that opens a region. Each
// one is good for something: goods in best pay BEST_PAY as much there. Far places pay
// and hurt more. places names the layout in village-art.js, turned around by mirror.
const BEST_PAY=1.25;
const REGIONS=[
  {id:'land',name:'Homelands',hall:1,places:'land',pay:1,rare:.1,danger:.7,best:['food'],about:'Safe. There is always food.',lands:['forest','forest','hills','hills','water','plains','plains','ruins']},
  {id:'far',name:'Far Wilds',hall:2,places:'far',pay:1.05,rare:.13,danger:1,best:['wood','hides'],about:'Good for wood, hides and old ruins.',lands:['forest','forest','water','plains','ruins','ruins']},
  {id:'river',name:'River Valley',hall:3,places:'land',mirror:true,pay:1.1,rare:.15,danger:1.1,best:['food','gold'],about:'Good for fish, wheat and gold.',lands:['water','water','water','forest','forest','plains','plains','hills']},
  {id:'peaks',name:'High Peaks',hall:4,places:'far',mirror:true,pay:1.15,rare:.17,danger:1.4,best:['stone','ore','gems'],about:'Good for stone, iron and gems. Big teams wanted.',lands:['hills','hills','hills','hills','water','ruins']},
  {id:'lost',name:'Lost Kingdom',hall:5,places:'land',pay:1.25,rare:.2,danger:1.7,best:['shards','gold'],about:'Dangerous. Good for shards, gold and rare finds.',lands:['ruins','ruins','ruins','forest','hills','hills','water','plains']}
];
let regionStart=0;
for(const region of REGIONS){region.from=regionStart;regionStart+=region.lands.length;}
const BOARD_PLACES=regionStart;
const regionAt=slot=>REGIONS.findLast(region=>slot>=region.from);
const slotsOf=region=>region.lands.map((land,index)=>region.from+index);
const regionHall=region=>region.hall;
// How many places are waiting for workers at once: a few, and more for a bigger crew.
const WAITING=4,WAITING_EACH=.4,FOUND=.7;   // FOUND is the chance a missing one shows up on a step
const STAY=[12,20];                          // steps a place waits, most of a run or more
// These need no special skill. Food can always be gathered somewhere, and wood or stone.
const BASICS={wood:['forest','driftwood'],stone:['quarry'],food:['meadow','berries','hives']};
// Gold to make a place go away. Something else is found there on the next step.
const CLEAR_PRICE=[4,2];                     // and this much for every level of the hall

// ── BUILDINGS ────────────────────────────────────────
// One entry per level. The hall is there from the start. `hall` is the Great Hall
// level a step needs, everything else but the text is its price.
const BUILDINGS={
  hall:{name:'Great Hall',levels:[
    {text:'Room for 5 workers.'},
    {text:'Room for 10 workers. The Far Wilds and the Hillside open.',wood:30,stone:25},
    {text:'Room for 15 workers. The River Valley opens.',food:15,wood:80,stone:70,gold:10},
    {text:'Room for 20 workers. The High Peaks and the Old Square open.',food:30,wood:180,stone:160,hides:25,gold:25},
    {text:'Room for 25 workers. The Lost Kingdom and Riverside open.',food:70,wood:320,stone:290,hides:50,ore:20,gold:60},
    {text:'Room for 30 workers.',food:190,wood:620,stone:580,hides:110,ore:70,gold:140},
    {text:'Room for 35 workers. The High Terrace opens.',food:390,wood:1000,stone:950,hides:200,ore:140,gold:280},
    {text:'Room for 40 workers.',food:700,wood:1550,stone:1500,hides:320,ore:240,gold:480},
    {text:'Room for 45 workers.',food:1100,wood:2250,stone:2200,hides:490,ore:390,gold:780},
    {text:'Room for 50 workers.',food:1700,wood:3200,stone:3200,hides:720,ore:620,gold:1250}]},
  farm:{name:'Farm',levels:[
    {text:'Food grows here. Room for two farmers, who bring in much more.',wood:20},
    {text:'More food grows.',wood:45,stone:20},
    {text:'More food grows.',wood:100,stone:70,hall:2},
    {text:'More food grows.',wood:210,stone:160,ore:15,hall:4},
    {text:'More food grows. Room for a third farmer.',wood:500,stone:400,ore:65,hall:6}]},
  sawmill:{name:'Lumber Yard',levels:[
    {text:'Makes wood. Room for two workers, who make much more.',wood:15,stone:20},
    {text:'Makes more wood.',wood:35,stone:40},
    {text:'Makes more wood.',wood:80,stone:100,hall:2},
    {text:'Makes more wood.',wood:170,stone:210,ore:20,hall:4},
    {text:'Makes more wood. Room for a third worker.',wood:420,stone:500,ore:80,hall:6}]},
  stoneyard:{name:'Stonecutter',levels:[
    {text:'Makes stone. Room for two workers, who make much more.',wood:25,stone:10},
    {text:'Makes more stone.',wood:50,stone:25},
    {text:'Makes more stone.',wood:110,stone:70,hall:2},
    {text:'Makes more stone.',wood:230,stone:150,ore:20,hall:4},
    {text:'Makes more stone. Room for a third worker.',wood:540,stone:380,ore:80,hall:6}]},
  pasture:{name:'Pasture',levels:[
    {text:'Makes hides. Room for two workers, who make much more.',wood:35,stone:15},
    {text:'Makes more hides.',wood:70,stone:40,hall:2},
    {text:'Makes more hides.',wood:140,stone:90,hall:2},
    {text:'Makes more hides.',wood:260,stone:190,ore:15,hall:4},
    {text:'Makes more hides. Room for a third worker.',wood:570,stone:440,ore:65,hall:6}]},
  lodge:{name:'Hearth Inn',levels:[
    {text:'3 beds. Guests recover 2 energy per day and eat nothing.',wood:20,stone:8},
    {text:'5 beds. Guests recover 3 energy per day.',wood:55,stone:35,hides:5},
    {text:'7 beds. Guests recover 3 energy per day.',wood:130,stone:90,hides:25,hall:4},
    {text:'9 beds. Guests recover 4 energy per day.',wood:300,stone:230,hides:60,hall:6},
    {text:'11 beds. Guests recover 5 energy per day.',wood:640,stone:520,hides:140,hall:8}]},
  prospector:{name:'Jeweler',levels:[
    {text:'Set gems into your gear, sell them, or combine them into big gems.',wood:22,stone:18},
    {text:'Combine big gems into giant ones. Turn gems into shards and elixirs.',wood:60,stone:65},
    {text:'Make rainbow gems. Trade giant and rainbow gems for treasures.',wood:260,stone:280,ore:40,R2:1,G2:1,B2:1,Y2:1,P2:1,hall:4}]},
  smithy:{name:'Smithy',levels:[
    {text:'Forge armor from iron ore.',wood:30,stone:38},
    {text:'Forge with less ore.',wood:80,stone:110,ore:25,hall:2}]},
  tannery:{name:'Tannery',levels:[{text:'Turn hides into coats and useful bits.',wood:38,stone:20}]},
  scriptorium:{name:'Scriptorium',levels:[
    {text:'Make card paper and gold leaf, and brew Arcane Ink.',wood:34,stone:40},
    {text:'Make rune seals and draw new blueprints.',wood:100,stone:120,hides:15,hall:2}]},
  workshop:{name:'Card Workshop',levels:[
    {text:'Make bronze cards from blueprints. They are yours for good.',wood:60,stone:50},
    {text:'Make silver cards, and raise made cards to rank 2.',wood:170,stone:150,hides:25,hall:2},
    {text:'Make gold and violet cards, and raise made cards to rank 3.',wood:420,stone:380,ore:60,hides:60,hall:4}]},
  infirmary:{name:'Healer\'s House',levels:[
    {text:'Workers get hurt less often and heal twice as fast. A healer speeds it up more.',wood:34,stone:26},
    {text:'Workers get hurt even less and heal three times as fast.',wood:120,stone:110,hides:20,hall:4}]},
  yard:{name:'Training Yard',levels:[
    {text:'Teach a worker a skill, or let one forget a skill.',wood:60,stone:45},
    {text:'Training takes a third less time, and 3 workers can learn together.',food:120,wood:230,stone:190,ore:30,hall:4}]},
  market:{name:'Market',levels:[
    {text:'Sell goods and trade with neighbors. More workers look for a job in shops.',wood:40,stone:34},
    {text:'Everything sells for half as much again, and neighbors give better prices.',wood:130,stone:120,hides:25,hall:4}]},
  watchtower:{name:'Watchtower',levels:[
    {text:'Places in the wilds wait 3 days longer. One more is found.',wood:50,stone:60,hall:2},
    {text:'Places wait 6 days longer. Three more are found.',wood:180,stone:220,ore:25,hall:4}]},
  stables:{name:'Stables',levels:[
    {text:'Trips of 4 days or more take 1 day less.',wood:90,stone:60,hides:15,hall:2},
    {text:'Hard trips cost 1 energy less.',wood:260,stone:180,hides:50,hall:4}]},
  crystal_spring:{name:'Crystal Spring',levels:[
    {text:'Shards form here, even without a worker.',wood:290,stone:380,ore:60,hall:4},
    {text:'More shards form.',wood:630,stone:800,ore:170,hall:6},
    {text:'Many more shards form.',wood:1180,stone:1470,ore:380,hall:8}]},
  furnace:{name:'Shard Furnace',levels:[
    {text:'Burn goods you have too much of. A few shards stay in the ashes.',wood:260,stone:420,ore:70,hall:4},
    {text:'Burns bigger loads.',wood:560,stone:900,ore:180,hall:6},
    {text:'Burns huge loads.',wood:1050,stone:1600,ore:360,hall:8}]},
  monument:{name:'Great Monument',levels:[
    {text:'Bring 1 more item on every run.',food:500,wood:900,stone:1800,hides:200,gold:200,hall:5},
    {text:'Bring 2 more items on every run.',food:900,wood:1700,stone:3400,hides:450,gold:500,hall:6},
    {text:'Bring 3 more items on every run.',food:1500,wood:2900,stone:5600,hides:800,gold:1000,hall:7},
    {text:'Bring 4 more items on every run.',food:2400,wood:4500,stone:8600,hides:1300,gold:2000,hall:8},
    {text:'Two thirds of the items you did not use come home from a run.',food:3600,wood:6800,stone:13000,hides:2000,gold:4000,hall:10}]}
};
// Higher levels also ask for gems, so somebody has to go and find them. The Great Hall
// level a step needs decides how many. Each building has two colors of its own.
const BUILD_COLORS={farm:'GY',sawmill:'RG',stoneyard:'BR',pasture:'YP',lodge:'PB',smithy:'RY',scriptorium:'BP',workshop:'PR',infirmary:'GB',
  yard:'YR',market:'YG',watchtower:'BY',stables:'GP',crystal_spring:'PB',furnace:'RP'};
const gemsFor=([one,two],hall)=>hall>=8?{[one+3]:1,[two+2]:4}:hall>=6?{[one+2]:4,[two]:12}:hall>=4?{[one]:10,[two]:6}:{};
for(const [id,colors] of Object.entries(BUILD_COLORS))for(const level of BUILDINGS[id].levels)Object.assign(level,gemsFor(colors,level.hall||1));
const HALL_GEMS={6:{R2:2,G2:2},7:{B2:3,Y2:3,P2:3},8:{R3:1,G3:1},9:{B3:1,Y3:1,P3:1},10:{R3:2,G3:2,B3:2,Y3:2,P3:2}};
const MONUMENT_GEMS=[{R2:3,B2:3},{G2:5,Y2:5,P2:5},{R3:2,B3:2},{G3:3,Y3:3,P3:3},{rainbow:2}];
for(const [level,gems] of Object.entries(HALL_GEMS))Object.assign(BUILDINGS.hall.levels[level-1],gems);
MONUMENT_GEMS.forEach((gems,index)=>Object.assign(BUILDINGS.monument.levels[index],gems));
// Gold for the later levels of a building. The hall and the homes have their own.
const BUILD_GOLD=[0,0,6,20,60,140];
for(const [id,{levels}] of Object.entries(BUILDINGS))if(!['hall','monument'].includes(id))levels.forEach((level,index)=>{if(index)level.gold=BUILD_GOLD[index+1];});
// Many buildings can stand in the village more than once, so more work goes on at a time. The Great Hall level for
// each of them. The second farm has the key farm#2 in built, plots and sites.
const COPIES={farm:[1,3,6],sawmill:[1,2,5],stoneyard:[1,2,5],pasture:[1,3,6],lodge:[1,5],tannery:[1,3],infirmary:[1,3],
  smithy:[1,4],scriptorium:[1,4],yard:[1,5],prospector:[1,6],workshop:[1,5],crystal_spring:[4,7],furnace:[4,7]};
const kindOf=key=>key.split('#')[0];
const buildingOf=key=>BUILDINGS[kindOf(key)];
const copyKey=(kind,number)=>number>1?kind+'#'+number:kind;
const copyKeys=kind=>(COPIES[kind]||[1]).map((hall,index)=>copyKey(kind,index+1));
// Any building can stand on any plot. The first plots are named after the building
// that stood there before players could choose. The hall never moves.
const LOTS=['hall','scriptorium','lodge','market','farm','prospector','smithy','tannery','infirmary','yard'];
// Parts of the village, with the Great Hall level that opens them. The others
// have the same lots as the first, with their own names.
const DISTRICTS=[
  {id:'village',name:'Village Green',hall:1,plots:LOTS},
  {id:'hillside',name:'Hillside',hall:2,plots:LOTS.map(lot=>'hillside-'+lot)},
  {id:'square',name:'Old Square',hall:4,plots:LOTS.map(lot=>'square-'+lot)},
  {id:'riverside',name:'Riverside',hall:5,plots:LOTS.map(lot=>'riverside-'+lot)},
  {id:'terrace',name:'High Terrace',hall:7,plots:LOTS.map(lot=>'terrace-'+lot)}
];
const districtOf=plot=>DISTRICTS.find(district=>district.plots.includes(plot));
// A plot has to be bought before something can stand on it. These come with the village.
const FREE_PLOTS=['farm','lodge','prospector','scriptorium'];
const PLOT_PRICE={gold:[4,2],wood:[5,6],stone:[5,6]};   // and this much more for each one bought
// What a building makes on every step, without any worker, for each level. It stays below
// what one worker brings, so sending somebody always pays.
const GROWS={
  farm:{kind:'food',amounts:[0,1,1.5,2,2.5,3]},
  sawmill:{kind:'wood',amounts:[0,1,1.5,2,2.5,3]},
  stoneyard:{kind:'stone',amounts:[0,1,1.5,2,2.5,3]},
  pasture:{kind:'hides',amounts:[0,.5,.75,1,1.25,1.5]},
  crystal_spring:{kind:'shards',amounts:[0,1,2,4]}
};
const growsNow=key=>GROWS[kindOf(key)]?.amounts[buildingLevel(key)]||0;
// Workers who stay in one of them: how many fit at each level, and how much more each one
// brings for every level of the building. At level 1 they bring what a common place in the
// wilds pays.
const KEEPERS=[0,2,2,2,2,3],KEEPER_LEVEL=.1;
const BUILD_ROWS=[0,2,3,4,5,6,7,8,9,10,12],BUILD_SEATS=4;
const BUILD_ENERGY=2;
const REST_ENERGY=[0,2,3,3,4,5];             // for each level of the inn
const BOOST_LIMIT=2,GEAR_LIMIT=2;
const BOOST_PRICE=8;             // times the level being bought
const BOOST_TEXT={R:'damage',G:'health',B:'mana',Y:'gold',P:'XP'};
// The Market pays a part of what goods are worth, by its level. The Jeweler buys gems.
const SALE_SHARE=[.5,.5,.75];
const TRAIN_COST={food:12,wood:10,stone:10,gold:5};
const FORGET_COST={food:4,gold:8};
const RECRUIT_FOOD=[8,2];                    // and this much for everybody who lives here
// Someone with crew stays until called back, and brings in a little on every step.
// Work inside a building. `at` is the building and `level` the level it needs.
const ORDERS={
  farm:{at:'farm',name:'Work the fields',skill:'farming',crew:true,stay:true,energy:0},
  saw:{at:'sawmill',name:'Saw timber',skill:'wood',crew:true,stay:true,energy:0},
  hew:{at:'stoneyard',name:'Cut stone',skill:'mining',crew:true,stay:true,energy:0},
  herd:{at:'pasture',name:'Tend the herd',skill:'hunting',crew:true,stay:true,energy:0},
  recruit:{at:'hall',name:'Look for a new worker',skill:'charm',rows:4,energy:2,
    cost:()=>({food:RECRUIT_FOOD[0]+RECRUIT_FOOD[1]*camp().workers.length}),
    problem:()=>camp().workers.length>=workerRoom()?'The Great Hall is full':'',pay:()=>[{kind:'worker',amount:1}]},
  rest:{at:'lodge',name:'Rest at the inn',stay:true,energy:0},
  care:{at:'infirmary',name:'Look after the hurt',skill:'healing',needs:{healing:1},stay:true,energy:0},
  tonic:{at:'infirmary',name:'Brew Healing Tonics',skill:'healing',rows:1,energy:1,cost:()=>({food:6,G:4}),item:'tonic'},
  mpot:{at:'infirmary',name:'Mix Mana Potions',skill:'healing',rows:1,energy:1,cost:()=>({food:10,wood:6}),item:'mana_potion'},
  bigpot:{at:'infirmary',level:2,name:'Brew Health Potions',skill:'healing',rows:2,energy:2,cost:()=>({food:24,G:6}),item:'hpot'},
  plate:{at:'smithy',name:'Battle Plate',text:'Start every fight with 8 shield.',skill:'smithing',rows:2,energy:2,cost:()=>({ore:bestLevel('smithy')>1?3:5,wood:2,gold:4}),gear:'plate'},
  coat:{at:'tannery',name:'Padded Coat',text:'10 more health.',skill:'leather',rows:2,energy:2,cost:()=>({hides:8,gold:3}),gear:'coat'},
  smoke:{at:'tannery',name:'Pack Smoke Bombs',skill:'leather',rows:1,energy:1,cost:()=>({hides:8}),item:'smoke'},
  rope:{at:'tannery',name:'Braid Trail Ropes',skill:'leather',rows:1,energy:1,cost:()=>({hides:7,wood:6}),item:'trail_rope'},
  bait:{at:'tannery',name:'Mix Monster Bait',skill:'leather',rows:2,energy:1,cost:()=>({food:24,hides:8}),item:'monster_bait'},
  ward:{at:'smithy',name:'Carve Stone Wards',skill:'smithing',rows:1,energy:1,cost:()=>({stone:18}),item:'stone_ward'},
  coin:{at:'smithy',name:'Strike Lucky Coins',skill:'smithing',rows:1,energy:1,cost:()=>({stone:8,ore:3}),item:'lucky_coin'},
  scroll:{at:'scriptorium',name:'Write Scholar\'s Scrolls',skill:'scribing',rows:1,energy:1,cost:()=>({wood:12,hides:3}),item:'scholar_scroll'},
  paper:{at:'scriptorium',name:'Press Card Paper',skill:'scribing',rows:1,energy:1,cost:()=>({hides:4,wood:12}),makes:['paper',2]},
  leaf:{at:'scriptorium',name:'Beat Gold Leaf',skill:'scribing',rows:2,energy:2,cost:()=>({ore:5,Y:8}),makes:['leaf',2]},
  seal:{at:'scriptorium',level:2,name:'Pour a Rune Seal',skill:'scribing',needs:{scribing:1},rows:2,energy:2,cost:()=>({B2:1,P2:1,stone:30}),makes:['seal',1]},
  ink:{at:'scriptorium',name:'Brew Arcane Ink',skill:'scribing',rows:3,energy:2,cost:()=>({B:6,P:6}),item:'ink'},
  train:{at:'yard',name:'Training',rows:6,energy:2,cost:()=>TRAIN_COST},
  forget:{at:'yard',name:'Forget a skill',screen:true,rows:2,energy:1,cost:()=>FORGET_COST}
};
// How many items one job makes. Arcane Ink and gear come one at a time.
const BATCH=2;
const batchOf=order=>order.item&&order.item!=='ink'?BATCH:1;
// The Shard Furnace: what one load burns at each level, and how much makes a shard. It is
// a bad trade on purpose, about an eighth of what the goods are worth.
const FURNACE_LOAD=[0,120,300,700],FURNACE_RATE=[0,40,36,32];
for(const [key,name] of Object.entries({food:'food',wood:'wood',stone:'stone',hides:'hides'})){
  const worth=GOOD_WORTH[key]/GOOD_WORTH.wood,level=post=>Math.max(1,buildingLevel(post?.at||'furnace'));
  ORDERS['burn_'+key]={at:'furnace',name:`Burn ${name}`,skill:'smithing',rows:1,energy:1,flat:true,face:key,
    cost:post=>({[key]:Math.round(FURNACE_LOAD[level(post)]/worth)}),
    pay:post=>[{kind:'shards',amount:Math.round(FURNACE_LOAD[level(post)]/FURNACE_RATE[level(post)])}]};
}
// What a keeper adds on each step.
for(const order of Object.values(ORDERS))if(order.crew)order.pay=post=>{
  const {kind}=GROWS[order.at],level=buildingLevel(post?.at||order.at);
  return [{kind,amount:perStep(kind)*(1+KEEPER_LEVEL*Math.max(0,level-1))}];
};
for(const color of Object.keys(CAMP_COLORS)){
  ORDERS['boost'+color]={at:'prospector',name:`Set ${CAMP_COLORS[color]} gems`,skill:'jewels',rows:1,energy:1,color,
    cost:()=>({[color]:boostPrice(color)}),gear:color};
}
