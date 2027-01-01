'use strict';
// ═══════════════════════════════════════════════════════
//  ART
// ═══════════════════════════════════════════════════════
// One drawing for every talent, relic, card, power and item, by id. The
// drawings are from game-icons.net (CC BY 3.0, see docs/CREDITS.md).
// After adding a name here, run `node tools/icons.cjs` to collect its shape.
const ART={
  // Heroes
  warlord:'barbute',sentinel:'shield-reflect',arcanist:'wizard-face',merchant:'swap-bag',wildcard:'jester-hat',templar:'winged-sword',
  // Map
  basic:'crossed-swords',elite:'horned-skull',rest:'campfire',shop:'shop',mystery:'perspective-dice-six-faces-random',boss:'crowned-skull',
  // Numbers
  gold:'two-coins',shards:'cut-diamond',health:'hearts',mana:'water-drop',xp:'spell-book',level:'upgrade',wins:'crossed-swords',score:'laurels',
  // Hero cards
  heavy_strike:'sword-smithing',war_cry:'hunting-horn',savage_swing:'bleeding-wound',battle_trance:'dripping-sword',battle_guard:'round-shield',
  shield_bash:'shield-bash',raise_shield:'checked-shield',living_stone:'stone-sphere',second_wind:'heart-wings',
  arcane_bolt:'bolt-spell-cast',mana_weave:'spider-web',frost_ward:'ice-shield',time_slip:'hourglass',
  buyout:'coins-pile',coin_toss:'coinflip',bribe:'cash',corner_market:'profit',greedy_business:'swap-bag',
  wild_touch:'vortex',shuffle_up:'cycle',lucky_shot:'archery-target',double_down:'rolling-dices',
  smite:'hammer-drop',holy_water:'holy-water',devote:'prayer',radiance:'sun-radiations',
  // Deck cards
  fireball:'fireball',daggers:'plain-dagger',knife_storm:'quick-slash',whetstone:'sword-smithing',battle_rhythm:'drum',mend:'healing',iron_wall:'stone-wall',focus:'meditation',
  red_dye:'paint-brush',green_dye:'vine-leaf',blue_dye:'droplets',royal_dye:'grapes',pickaxe:'war-pick',purify:'water-splash',
  anchor:'anchor',quick_draw:'card-draw',small_bomb:'unlit-bomb',bomb_kit:'rolling-bomb',first_snow:'snowflake-2',
  wild_seed:'sprout',finisher:'sword-slice',lightning:'heavy-lightning',haste:'wingfoot',
  venom:'poison-bottle',hex:'evil-eyes',regrowth:'oak-leaf',thorn_coat:'cactus',mana_spring:'fountain',stone_skin:'rock-golem',
  ember_aura:'burning-embers',rain_dance:'heavy-rain',golden_hour:'sunrise',candle:'candle-light',domino:'domino-tiles',
  war_banner:'flying-flag',last_stand:'angel-wings',
  red_rally:'drum',green_gift:'present',blue_insight:'light-bulb',golden_deal:'shaking-hands',violet_vision:'crystal-ball',
  white_flurry:'snowing',chain_reaction:'crossed-chains',big_haul:'basket',
  // Cards from strong enemies
  ambush:'cloak-dagger',echo_screech:'bat',guardian_wall:'defensive-wall',bone_ward:'skull-shield',lizard_brew:'lizardman',deep_gulp:'angler-fish',
  rampage:'orc-head',witch_brew:'cauldron',colossus_fist:'fist',crimson_feast:'vampire-dracula',petrify:'medusa-head',
  // Cards from the Card Workshop
  harvest_feast:'hot-meal',warm_hearth:'fireplace',hide_drum:'drum',field_surgery:'sewing-needle',sparring:'boxing-glove',trade_route:'trade',
  call_to_arms:'rally-the-troops',rune_blade:'rune-sword',gem_cutter:'crystal-bars',second_draft:'pencil',collectors_pride:'laurel-crown',
  masterwork:'sword-hilt',gem_heart:'gem-chain',war_council:'round-table',
  // Cards from achievements
  bomb_walk:'sparky-bomb',light_fuse:'time-bomb',turntable:'clockwise-rotation',stir:'whirlwind',dust_devil:'tornado',magnet_pull:'magnet-blast',
  lodestone:'crystal-shine',brittle:'earth-crack',avalanche:'falling-rocks',
  red_moon:'evil-moon',green_season:'shamrock',high_tide:'high-tide',gold_rush:'gold-nuggets',violet_dusk:'moon-orbit',wild_wind:'windy-stripes',powder_rain:'falling-bomb',
  follow_up:'crossed-swords',fresh_sap:'curled-leaf',undertow:'big-wave',golden_touch:'glowing-hands',violet_flame:'fluffy-flame',snap_freeze:'frozen-block',
  drawn_bow:'high-shot',deep_breath:'lungs',siege_shot:'cannon-shot',crescendo:'musical-notes',encore:'theater-curtains',
  hungry_blade:'relic-blade',young_oak:'oak',tide_pearl:'oyster-pearl',sleeping_book:'black-book',
  blood_ink:'fountain-pen',soul_bread:'sliced-bread',sleepless:'night-sleep',golden_cannon:'cannon',shield_throw:'shield-bounces',
  puppet_strings:'puppet',marked:'human-target',fester:'poison-cloud',old_tricks:'card-exchange',care_package:'cardboard-box-closed',
  // Cards from bosses
  dragon_breath:'dragon-breath',golden_scales:'scale-mail',crashing_tide:'wave-strike',coral_armor:'coral',
  stone_throne:'throne-king',kings_wrath:'sharp-crown',wyrm_fang:'bestial-fangs',bramble_cage:'thorny-tentacle',
  // Cards for one hero
  titan_slam:'giant',great_heart:'heart-inside',shield_crush:'shield-impact',blood_feast:'jeweled-chalice',mind_burst:'brainstorm',
  polishing_cloth:'gems',wild_harvest:'scythe',holy_burst:'sunbeams',
  // A hero's own shard upgrades
  vampirism:'vampire-cape',iron_hide:'layered-armor',vitality:'shining-heart',fortitude:'surrounded-shield',spellpower:'wizard-staff',mana_shield:'energy-shield',
  polish:'floating-crystal',gilded:'shoulder-armor',wild_blood:'star-prominences',dumb_luck:'horseshoe',zeal:'shining-sword',renewal:'healing-shield',
  // Hero homes and their talents
  home_warlord:'barracks-tent',home_sentinel:'guarded-tower',home_arcanist:'white-tower',home_merchant:'warehouse',home_wildcard:'house',home_templar:'church',
  wl_ready:'enrage',wl_thirst:'blood',wl_scars:'scar-wound',wl_finish:'guillotine',wl_grit:'mighty-force',
  bs_wall:'spiked-wall',bs_quarry:'war-pick',bs_roots:'oak',bs_titan:'rock-golem',bs_spikes:'spiked-shield',
  st_dawn:'polar-star',st_free:'star-formation',st_sight:'crystal-eye',st_fire:'falling-star',st_warp:'clock-tower',
  th_purse:'shiny-purse',th_rebate:'price-tag',th_interest:'profit',th_blade:'broadsword',th_guard:'guards',
  hc_ace:'card-ace-spades',hc_hand:'card-pickup',hc_warm:'flame',hc_fury:'vortex',hc_net:'fishing-net',
  ch_prayer:'prayer',ch_fire:'fire-shrine',ch_armor:'templar-shield',ch_avenge:'winged-sword',ch_angel:'angel-outfit',
  transmute:'crystalize',
  // Board powers
  extend:'move',recolor:'large-paint-brush',smash:'hammer-break',inject:'syringe',delete:'explosion-rays',detonate:'time-bomb',gravity:'falling-star',rage:'enrage',
  blood:'bleeding-heart',thorn:'rose',void:'black-hole-bolas',jewel:'jewel-crown',prism:'prism',storm:'lightning-storm',
  // Talents
  study:'open-book',mint:'crown-coin',bounty:'wanted-reward',attune:'crystal-growth',ward:'stone-tower',ice:'ice-spear',
  brand:'flaming-claw',aegis:'magic-shield',toxin:'bubbling-flask',quick_hands:'card-play',
  echo:'wave-crest',mosaic:'cube',duelist:'sword-clash',omen:'crystal-ball',
  resolve:'heart-plus',reversal:'life-support',reservoir:'waves',nova:'star-swirl',well:'well',spill:'heart-beats',bloom:'flower-twirl',sanctum:'castle',conduit:'lightning-arc',
  w_dmg1:'sword-spade',w_frenzy2:'quick-slash',w_vanguard:'armor-upgrade',w_berserker:'mighty-force',w_splash:'axe-swing',w_blood:'heart-drop',
  w_execute:'guillotine',w_critmass:'on-target',w_rally:'trumpet-flag',w_bloodlust:'drop',w_lessons:'evil-book',w_plunder:'swap-bag',w_spoils:'locked-chest',
  w_rations:'meat',w_drinker:'dripping-sword',t_fervor:'energy-sword',w_harvest:'wheat',w_triumph:'laurel-crown',w_thirst:'goblin-head',w_council:'drum',
  s_regen1:'leg-armor',s_shieldmax:'shield-echoes',s_briar:'thorny-vine',s_thorn:'spiked-armor',s_desperation:'broken-heart',s_fortress:'elven-castle',
  s_quake:'falling-rocks',s_moss:'mushroom-gills',s_prospect:'war-pick',s_keystone:'stone-block',s_worldtree:'tree-roots',
  s_colossus_passive:'stone-bust',s_shieldburst:'cracked-shield',s_ram:'ram',
  a_discount:'price-tag',a_mpbonus:'battery-pack-alt',a_flux:'fluffy-swirl',a_siphon:'glass-heart',a_overload:'lightning-helix',a_grimoire:'white-book',
  a_quadcast:'star-formation',a_spark:'sparkles',a_balm:'heart-bottle',a_dye:'large-paint-brush',a_still:'meditation',a_runes:'rune-stone',a_burst:'bright-explosion',
  a_drink:'jeweled-chalice',a_violet:'raining',a_haven:'moon',a_swift:'fast-forward-button',a_eternal:'infinity',a_manaburn:'burning-dot',a_bolt:'burning-meteor',
  m_goldbonus:'gold-stack',m_golddelay2:'stopwatch',m_toll:'scales',m_business:'cash',m_purge2:'double-face-mask',m_credit:'wallet',
  m_goldarmor:'breastplate',m_treasure:'open-treasure-chest',m_interest:'bank',m_healer:'medical-pack',m_blades:'daggers',m_harvest:'wheat',
  wc_wildrate:'magnet',wc_comboless:'breaking-chain',wc_fortune:'clover',wc_contagion:'spill',wc_wildpower:'explosive-materials',wc_charm:'three-leaves',
  wc_range3:'arrow-scope',wc_reroll:'dice-fire',wc_jackpot:'cherry',wc_bite:'fangs',wc_patch:'bandage-roll',wc_streak:'medal',
  t_blueatkbonus:'energy-sword',t_mpbig:'battery-100',t_grace:'glowing-hands',t_absolve:'prayer',t_tithe:'two-coins',t_thunder:'lightning-trio',
  t_halo:'sun',t_mana_surge:'water-bolt',t_discharge:'electric',
  // Relics
  power:'biceps',fountain:'fountain',greed:'coins-pile',wisdom:'bookshelf',cascade:'waterfall',magnet:'magnet',siphon:'fangs',
  volatile:'bright-explosion',focus_relic:'target-arrows',icepick:'ice-cube',poison_res:'medicines',thorn_relic:'heavy-thorny-triskelion',
  bastion:'gate',spring:'crystal-earrings',bounty_relic:'tied-scroll',scholar:'notebook',sleeve:'gauntlet',coin_knife:'cloak-dagger',spiked_glove:'boxing-glove',old_dummy:'target-dummy',
  // Supplies and bag items
  hpot:'health-potion',mpot:'magic-potion',egreed:'round-potion',etome:'secret-book',ward_supply:'rune-stone',
  mana_potion:'magic-potion',stone_ward:'rune-stone',scholar_scroll:'scroll-unfurled',lucky_coin:'two-coins',trail_rope:'rope-coil',monster_bait:'meat',
  herb:'herbs-bundle',tonic:'square-bottle',spark_dust:'sparkles',storm_vial:'fizzing-flask',smoke:'smoke-bomb',
  tooth:'saber-tooth',idol:'totem-head',goblet:'jeweled-chalice',ink:'quill-ink',
  ruby_elixir:'fire-bottle',sapphire_elixir:'water-flask',emerald_elixir:'heart-bottle',topaz_elixir:'honey-jar',amethyst_elixir:'potion-ball',diamond_elixir:'snow-bottle',
  pack:'card-pick',bag:'swap-bag',hire:'swap-bag',worker_hire:'miner',
  // Camp
  chest:'open-treasure-chest',footprints:'footprint',pray:'prayer',tablet:'stone-tablet',backpack:'backpack',map:'treasure-map',hand:'hand',leave:'walking-boot',page:'scroll-unfurled',burn:'burning-book',tea:'teapot',master:'monk-face',shrine:'candle-holder',statue:'totem-head',
  camp:'village',hall:'castle-ruins',farm:'barn',lodge:'tavern-sign',prospector:'gem-pendant',smithy:'anvil-impact',tannery:'leather-vest',
  scriptorium:'scroll-quill',infirmary:'bandage-roll',yard:'target-dummy',market:'shopping-bag',workshop:'card-pick',
  paper:'papers',leaf:'gold-bar',seal:'wax-seal',blueprint:'pencil-ruler',study:'pencil-ruler',cardcase:'briefcase',
  sawmill:'hand-saw',stoneyard:'stone-block',pasture:'cow',watchtower:'watchtower',stables:'stable',crystal_spring:'crystal-shrine',furnace:'fire-shrine',monument:'totem-head',
  wood:'wood-pile',stone:'stone-pile',food:'bread',ore:'ore',hides:'animal-hide',energy:'electric',hurt:'arm-bandage',time:'sands-of-time',
  forest:'forest',berries:'berry-bush',hunt:'deer-track',quarry:'stone-pile',iron:'gold-mine',gem_vein:'crystal-cluster',great_vein:'minerals',rainbow_cave:'crystal-shrine',old_mine:'mine-wagon',lake:'circling-fish',
  wreck:'ship-wreck',meadow:'wheat',caravan_job:'old-wagon',village:'village',ruins:'ancient-ruins',vault:'locked-chest',bandits:'bandit',
  driftwood:'log',pearls:'oyster-pearl',giant_tree:'pine-tree',granite:'mountains',great_hunt:'bison',herbs:'herbs-bundle',hives:'tree-beehive',library:'book-pile',hoard:'chest',den:'monster-grasp',
  plate:'breastplate',coat:'leather-armor',loot:'open-treasure-chest',worker:'farmer',
  // Skills
  sk_wood:'wood-axe',sk_farming:'wheat',sk_fishing:'fishing-pole',sk_hunting:'bow-arrow',sk_mining:'mining',sk_building:'hammer-nails',sk_smithing:'anvil',
  sk_leather:'animal-hide',sk_jewels:'cut-diamond',sk_scribing:'quill',sk_healing:'healing',sk_charm:'talk',sk_scouting:'spyglass',sk_fighting:'crossed-swords',
  // Menus
  career:'histogram',trophy:'trophy',star:'laurels-trophy',settings:'cog',talents:'skills',relics:'gem-necklace',deck:'card-pickup',log:'scroll-unfurled',lock:'padlock'
};

// These sheets also stand in for the drawings, and a few drawings take a picture with another name.
const SIGN_SHEETS=['signs','ui','cards-5','bag'];
const OTHER_FACE={health:'sign_health',shield:'sign_shield',mana:'sign_mana',gold:'sign_gold',xp:'sign_xp',chest:'open_chest',shards:'shards'};
// A drawing as inline SVG, or the emoji when there is none.
function art(id,fallback=''){
  const face=OTHER_FACE[id]||id,sheet=(OTHER_FACE[id]?Object.keys(ICON_SHEETS):SIGN_SHEETS).find(name=>ICON_SHEETS[name].includes(face));
  // Its own tag, because many styles speak to every <i> or <span> in their part.
  if(sheet)return paintedIcon(sheet,face,'painted art').replace('<i','<art-icon').replace('</i>','</art-icon>');
  const shape=ICON_SHAPES[ART[id]];
  return shape?`<svg class="art" viewBox="0 0 512 512" aria-hidden="true"><path d="${shape}"/></svg>`:fallback;
}
// Shop items, relics and rewards carry their own id, and `art` when two share one.
const itemArt=item=>painted(item.art||item.id,item.icon);

// ── ICON_SHEETS ICONS ────────────────────────────────────
// Sheets of 6 by 4, in the order of tools/ui_sheets.py. Their ground is see-through
// and only looks right on something dark. The others come from
// tools/village_new_sheets.py and tools/symbol_sheets.py and look right anywhere.
const ICON_SHEETS={
  effects:['frenzy','triple','reach','poison','drained','stuck','waiting','weak','strong','armored','cracked','charging',
    'countdown','healing','faded','angry','sack','watching','burning','frozen','rising','swarm','bomb_walk','powder_rain'],
  cards:['anchor','bone_ward','gem_heart','regrowth','thorn_coat','mana_spring','stone_skin','ember_aura','rain_dance','golden_hour','candle','domino',
    'war_banner','last_stand','brittle','red_moon','green_season','high_tide','gold_rush','violet_dusk','wild_wind','encore','puppet_strings','marked'],
  powers:['extend','recolor','smash','inject','delete','rage','blood','thorn','void','jewel','prism','storm',
    'floor','level','gold','shards','score','kills','health','mana','xp','shield','attack','bag'],
  upgrades:['strength','learning','mana_well','vampirism','iron_hide','vitality','fortitude','spellpower','mana_shield','polish','gilded','wild_blood',
    'dumb_luck','zeal','renewal','paper','leaf','seal','blueprint','cardcase','warm_hearth','hide_drum','village','vault'],
  places:['forest','berries','hunt','quarry','iron','gem_vein','old_mine','lake','wreck','meadow','caravan_job','ruins',
    'driftwood','pearls','giant_tree','granite','great_hunt','herbs','hives','shrine','library','hoard','great_vein','rainbow_cave'],
  'hero-1':['wl_ready','wl_thirst','wl_scars','wl_finish','wl_grit','bs_wall','bs_quarry','bs_roots','bs_titan','bs_spikes','st_dawn','st_free',
    'st_sight','st_fire','st_warp','titan_slam','great_heart','shield_crush','blood_feast','mind_burst','harvest_feast','field_surgery','sparring','trade_route'],
  'hero-2':['th_purse','th_rebate','th_interest','th_blade','th_guard','hc_ace','hc_hand','hc_warm','hc_fury','hc_net','ch_prayer','ch_fire',
    'ch_armor','ch_avenge','ch_angel','wild_harvest','holy_burst','call_to_arms','rune_blade','gem_cutter','second_draft','collectors_pride','masterwork','war_council'],
  signs:['sign_damage','sign_health','sign_shield','sign_mana','sign_gold','sign_xp','sign_card','sign_combo','sign_turn','sign_move','sign_foe','sign_poison',
    'warlord','sentinel','arcanist','merchant','wildcard','templar','basic','elite','rest','shop','mystery','boss'],
  ui:['detonate','gravity','lock','time','energy','hurt','worker','deck','trophy','leave','sk_wood','sk_farming',
    'sk_fishing','sk_hunting','sk_mining','sk_building','sk_smithing','sk_leather','sk_jewels','sk_scribing','sk_healing','sk_charm','sk_scouting','sk_fighting'],
  'cards-hero':['heavy_strike','war_cry','savage_swing','battle_trance','shield_bash','raise_shield','living_stone','second_wind','arcane_bolt','mana_weave','frost_ward','time_slip',
    'buyout','bribe','corner_market','greedy_business','wild_touch','shuffle_up','lucky_shot','double_down','smite','holy_water','devote','radiance'],
  'cards-1':['fireball','daggers','mend','iron_wall','focus','red_dye','green_dye','blue_dye','royal_dye','pickaxe','purify','coin_toss',
    'battle_guard','quick_draw','small_bomb','bomb_kit','first_snow','wild_seed','finisher','lightning','haste','ambush','echo_screech','guardian_wall'],
  'cards-2':['lizard_brew','deep_gulp','rampage','witch_brew','colossus_fist','crimson_feast','petrify','venom','hex','red_rally','green_gift','blue_insight',
    'golden_deal','violet_vision','white_flurry','chain_reaction','big_haul','light_fuse','turntable','stir','dust_devil','magnet_pull','lodestone','avalanche'],
  'cards-3':['follow_up','fresh_sap','undertow','golden_touch','violet_flame','snap_freeze','drawn_bow','deep_breath','siege_shot','crescendo','hungry_blade','young_oak',
    'tide_pearl','sleeping_book','blood_ink','soul_bread','sleepless','golden_cannon','shield_throw','fester','old_tricks','care_package','dragon_breath','golden_scales'],
  'cards-4':['crashing_tide','coral_armor','stone_throne','kings_wrath','wyrm_fang','bramble_cage','open_chest','bull_rush','hound_bite','magma_plate','phoenix_plume','genie_favor',
    'forge_hammer','ink_cloud','eel_shock','shell_breaker','siren_song','blood_scent','heart_of_oak','wild_shape','falling_star','spring_bloom','fae_dust','bear_swipe'],
  'cards-5':['blubber','wolf_pack','frost_breath','mammoth_stomp','snowball','yeti_roar','crushing_jaws','thunder_step','night_swarm','coffin_rest','storm_heart','moon_howl',
    'grave_lantern','final_act','mirror_image','pocket_star','twin_stars','pack','backpack','page','burn','camp','tablet','pray'],
  bag:['herb','tonic','hpot','spark_dust','storm_vial','smoke','mana_potion','stone_ward','scholar_scroll','lucky_coin','trail_rope','monster_bait',
    'tooth','idol','goblet','ink','ruby_elixir','sapphire_elixir','emerald_elixir','topaz_elixir','amethyst_elixir','diamond_elixir','foil','order'],
  'talents-red':['w_dmg1','w_bloodlust','w_lessons','w_frenzy2','w_execute','w_plunder','w_berserker','reversal','attune','w_splash','w_blood','w_spoils',
    'brand','w_drinker','quick_hands','duelist','mosaic','omen','w_critmass','w_harvest','w_triumph','nova','resolve','w_vanguard'],
  'talents-green':['w_rally','w_thirst','w_council','s_briar','s_regen1','s_shieldmax','s_quake','s_moss','s_prospect','ice','well','s_thorn',
    's_desperation','s_fortress','w_rations','echo','s_shieldburst','s_colossus_passive','s_keystone','s_ram','reservoir','s_worldtree','sanctum','t_mana_surge'],
  'talents-purple':['a_manaburn','a_siphon','a_flux','a_spark','a_balm','a_dye','t_discharge','spill','a_overload','a_still','a_grimoire','conduit',
    'a_runes','a_discount','a_burst','a_drink','a_violet','a_bolt','a_haven','a_swift','a_mpbonus','a_quadcast','bloom','a_eternal'],
  'talents-gold':['m_toll','m_healer','m_goldbonus','m_blades','mint','m_golddelay2','m_purge2','m_business','m_credit','m_interest','m_harvest','m_treasure',
    'm_goldarmor','t_blueatkbonus','t_grace','t_mpbig','t_fervor','ward','t_thunder','t_absolve','t_tithe','t_halo','coat','plate'],
  'talents-wild':['wc_bite','wc_patch','wc_wildrate','wc_fortune','wc_comboless','wc_wildpower','wc_charm','wc_contagion','wc_jackpot','wc_streak','wc_range3','wc_reroll',
    'power','fountain','thorn_relic','greed','wisdom','cascade','magnet','siphon','volatile','focus_relic','icepick','coin_knife']
};
// A painted icon, or the drawing when there is none.
function painted(id,fallback=''){
  const sheet=Object.keys(ICON_SHEETS).find(name=>ICON_SHEETS[name].includes(id));
  return sheet?paintedIcon(sheet,id,'painted'):art(id,fallback);
}
function paintedIcon(sheet,id,kind,more=''){
  const at=ICON_SHEETS[sheet].indexOf(id);
  return `<i class="${kind}" data-sheet="${sheet}" style="--x:${at%6};--y:${Math.floor(at/6)}" ${more} aria-hidden="true"></i>`;
}
