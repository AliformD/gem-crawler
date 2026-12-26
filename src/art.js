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
  heavy_strike:'sword-smithing',war_cry:'hunting-horn',blood_price:'bleeding-wound',battle_guard:'round-shield',
  shield_bash:'shield-bash',raise_shield:'checked-shield',living_stone:'stone-sphere',second_wind:'heart-wings',
  arcane_bolt:'bolt-spell-cast',mana_weave:'spider-web',frost_ward:'ice-shield',time_slip:'hourglass',
  coin_toss:'coinflip',bribe:'cash',appraise:'magnifying-glass',side_deal:'standing-potion',
  wild_touch:'vortex',shuffle_up:'cycle',lucky_shot:'archery-target',double_down:'rolling-dices',
  smite:'hammer-drop',holy_water:'holy-water',blessing:'prayer',radiance:'sun-radiations',
  // Deck cards
  fireball:'fireball',daggers:'plain-dagger',mend:'healing',iron_wall:'stone-wall',focus:'meditation',
  red_dye:'paint-brush',green_dye:'vine-leaf',blue_dye:'droplets',royal_dye:'grapes',pickaxe:'war-pick',purify:'water-splash',
  anchor:'anchor',quick_draw:'card-draw',small_bomb:'unlit-bomb',bomb_kit:'rolling-bomb',first_snow:'snowflake-2',
  wild_seed:'sprout',finisher:'sword-slice',lightning:'heavy-lightning',haste:'wingfoot',
  venom:'poison-bottle',hex:'evil-eyes',regrowth:'oak-leaf',thorn_coat:'cactus',mana_spring:'fountain',stone_skin:'rock-golem',
  ember_aura:'burning-embers',rain_dance:'heavy-rain',golden_hour:'sunrise',candle:'candle-light',domino:'domino-tiles',
  war_banner:'flying-flag',last_stand:'angel-wings',
  // Cards from strong enemies
  ambush:'cloak-dagger',echo_screech:'bat',guardian_wall:'defensive-wall',bone_ward:'skull-shield',lizard_brew:'lizardman',deep_gulp:'angler-fish',
  rampage:'orc-head',witch_brew:'cauldron',colossus_fist:'fist',crimson_feast:'vampire-dracula',petrify:'medusa-head',
  // Cards from the camp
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
  // Active effects, see fight-states.js
  st_frenzy:'enrage',st_triple:'star-formation',st_reach:'move',st_poison:'poison-bottle',st_drained:'droplets',st_stuck:'spider-web',st_waiting:'hourglass',
  st_weak:'broken-heart',st_strong:'mighty-force',st_armored:'checked-shield',st_cracked:'cracked-shield',st_charging:'lightning-arc',st_countdown:'sands-of-time',
  st_healing:'healing',st_faded:'cloak-dagger',st_angry:'enrage',st_sack:'swap-bag',st_watching:'evil-eyes',st_burning:'burning-embers',
  st_frozen:'frozen-block',st_rising:'big-wave',st_swarm:'monster-grasp',
  // Board powers
  extend:'move',recolor:'large-paint-brush',smash:'hammer-break',inject:'syringe',delete:'explosion-rays',rage:'enrage',
  blood:'bleeding-heart',thorn:'rose',void:'black-hole-bolas',jewel:'jewel-crown',prism:'prism',storm:'lightning-storm',
  // Talents
  study:'open-book',mint:'crown-coin',bounty:'wanted-reward',attune:'crystal-growth',ward:'stone-tower',ice:'ice-spear',
  brand:'flaming-claw',aegis:'magic-shield',toxin:'bubbling-flask',quick_hands:'card-play',
  echo:'wave-crest',mosaic:'cube',duelist:'sword-clash',omen:'crystal-ball',
  resolve:'heart-plus',reversal:'life-support',reservoir:'waves',nova:'star-swirl',sanctum:'castle',conduit:'lightning-arc',
  w_dmg1:'sword-spade',w_frenzy2:'quick-slash',w_vanguard:'armor-upgrade',w_berserker:'mighty-force',w_splash:'axe-swing',w_blood:'heart-drop',
  w_execute:'guillotine',w_critmass:'on-target',w_rally:'trumpet-flag',
  s_regen1:'leg-armor',s_shieldmax:'shield-echoes',s_briar:'thorny-vine',s_thorn:'spiked-armor',s_desperation:'broken-heart',s_fortress:'elven-castle',
  s_colossus_passive:'stone-bust',s_shieldburst:'cracked-shield',s_ram:'ram',
  a_discount:'price-tag',a_mpbonus:'battery-pack-alt',a_flux:'fluffy-swirl',a_chain:'crossed-chains',a_overload:'lightning-helix',a_grimoire:'white-book',
  a_quadcast:'star-formation',a_manaburn:'burning-dot',a_bolt:'burning-meteor',
  m_goldbonus:'gold-stack',m_golddelay2:'stopwatch',m_toll:'scales',m_buy_cheap:'shaking-hands',m_purge2:'double-face-mask',m_credit:'wallet',
  m_goldarmor:'breastplate',m_treasure:'open-treasure-chest',m_interest:'bank',
  wc_wildrate:'magnet',wc_comboless:'breaking-chain',wc_fortune:'clover',wc_contagion:'spill',wc_wildpower:'explosive-materials',wc_bluff:'poker-hand',
  wc_range3:'arrow-scope',wc_reroll:'dice-fire',wc_jackpot:'cherry',
  t_blueatkbonus:'energy-sword',t_mpbig:'battery-100',t_grace:'glowing-hands',t_barrier:'bubble-field',t_thunder:'lightning-trio',t_judgment:'gavel',
  t_halo:'sun',t_mana_surge:'water-bolt',t_discharge:'electric',
  // Relics
  power:'biceps',fountain:'fountain',greed:'coins-pile',wisdom:'bookshelf',cascade:'waterfall',magnet:'magnet',siphon:'fangs',
  volatile:'bright-explosion',focus_relic:'target-arrows',icepick:'ice-cube',poison_res:'medicines',thorn_relic:'heavy-thorny-triskelion',
  bastion:'gate',spring:'crystal-earrings',bounty_relic:'tied-scroll',scholar:'notebook',sleeve:'gauntlet',
  // Supplies and bag items
  hpot:'health-potion',mpot:'magic-potion',egreed:'round-potion',etome:'secret-book',ward_supply:'rune-stone',
  herb:'herbs-bundle',tonic:'square-bottle',spark_dust:'sparkles',storm_vial:'fizzing-flask',smoke:'smoke-bomb',
  tooth:'saber-tooth',idol:'totem-head',goblet:'jeweled-chalice',ink:'quill-ink',
  ruby_elixir:'fire-bottle',sapphire_elixir:'water-flask',emerald_elixir:'heart-bottle',topaz_elixir:'honey-jar',amethyst_elixir:'potion-ball',diamond_elixir:'snow-bottle',
  pack:'card-pick',bag:'swap-bag',hire:'swap-bag',worker_hire:'miner',
  // Camp
  chest:'open-treasure-chest',footprints:'footprint',pray:'prayer',tablet:'stone-tablet',backpack:'backpack',map:'treasure-map',hand:'hand',leave:'walking-boot',page:'scroll-unfurled',burn:'burning-book',tea:'teapot',master:'monk-face',shrine:'candle-holder',statue:'totem-head',
  camp:'village',hall:'castle-ruins',farm:'barn',lodge:'tavern-sign',prospector:'gem-pendant',smithy:'anvil-impact',tannery:'leather-vest',
  scriptorium:'scroll-quill',infirmary:'bandage-roll',yard:'target-dummy',market:'shopping-bag',
  wood:'wood-pile',stone:'stone-pile',food:'bread',ore:'ore',hides:'animal-hide',energy:'electric',hurt:'arm-bandage',time:'sands-of-time',
  forest:'forest',berries:'berry-bush',hunt:'deer-track',quarry:'stone-pile',iron:'gold-mine',gem_vein:'crystal-cluster',old_mine:'mine-wagon',lake:'circling-fish',
  wreck:'ship-wreck',meadow:'wheat',caravan_job:'old-wagon',village:'village',ruins:'ancient-ruins',vault:'locked-chest',bandits:'bandit',den:'monster-grasp',
  plate:'breastplate',coat:'leather-armor',loot:'open-treasure-chest',worker:'farmer',
  // Skills
  sk_wood:'wood-axe',sk_farming:'wheat',sk_fishing:'fishing-pole',sk_hunting:'bow-arrow',sk_mining:'mining',sk_building:'hammer-nails',sk_smithing:'anvil',
  sk_leather:'animal-hide',sk_jewels:'cut-diamond',sk_scribing:'quill',sk_healing:'healing',sk_charm:'talk',sk_scouting:'spyglass',sk_fighting:'crossed-swords',
  // Menus
  career:'histogram',trophy:'trophy',star:'laurels-trophy',settings:'cog',talents:'skills',relics:'gem-necklace',deck:'card-pickup',log:'scroll-unfurled',lock:'padlock'
};

// A drawing as inline SVG, or the emoji when there is none.
function art(id,fallback=''){
  const shape=ICON_SHAPES[ART[id]];
  return shape?`<svg class="art" viewBox="0 0 512 512" aria-hidden="true"><path d="${shape}"/></svg>`:fallback;
}
// Shop items, relics and rewards carry their own id, and `art` when two share one.
const itemArt=item=>art(item.art||item.id,item.icon);
