'use strict';
// How to write these: docs/taunts.md
addTaunts({
  briar_wyrm:{
    start:["Everything that walks in here becomes compost.","My garden needs bones. You brought some. How kind."],
    again:["Your last visit did wonders for the roses."],
    hurt:["Thorns first. Then roots. Then silence.","You bleed beautifully. The moss agrees."],
    blocked:["Vines find every crack. Give them time."],
    trick:["Grow, my darlings. Mind the ankles.","Hold still. They only want a hug."],
    big:["You prune like a butcher!"],
    combo:["Stop hacking at my garden!"],
    low:["Cut me down. I'll be back by spring."],
    winning:["Soon you'll be the prettiest flower bed."],
    wait:["Stand there long enough and you'll take root."],
    dead:["Winter... came early...","Every gardener... gets buried..."],
    win:["Watered. Planted. Forgotten."]
  },
  marsh_wisp:{
    start:["This way! No, this way! Oh, you're hopeless.","Follow me. It's only a little bit fatal."],
    hurt:["Mind the gap. And the bog. And me."],
    trick:["Over here now! Keep up!","Too slow. I'm the light, you're the moth."],
    foiled:["Hands off! That's my GLOW!"],
    big:["You blew on me! Who does that?"],
    wait:["Lost? Good. That's my whole job."],
    low:["Flickering. It's just mood lighting."],
    dead:["Lights... out...","Who's going to mislead people now?"],
    win:["You followed a floating light into a swamp. Think about that."]
  },
  briar_sprite:{
    start:["You stepped on my cousin. She was a daisy.","Roses are red, your nose will be too."],
    hurt:["Every hug has its thorns!"],
    trick:["All tied up? Aww. So busy!","I made you a bow. It's strangling your gems."],
    blocked:["Hmph! Shields don't even bloom."],
    big:["You bent my petals, you brute!"],
    combo:["No cutting! There's a sign! NO CUTTING!"],
    low:["I'm wilting! WILTING!"],
    dead:["He loves me... he loves me... ow.","Pressed... like a flower..."],
    win:["I'll plant something ugly on you."]
  },
  puffcap:{
    start:["Breathe in. Deeper. There we go.","I'm a fun guy. That's the last joke you'll hear."],
    hurt:["Bonk! With the cap! Bonk!"],
    trick:["Look, it has your eyes!","Let that one grow. It'll be a blast."],
    big:["Careful! I bruise!"],
    combo:["Stop picking my friends!"],
    low:["I'm feeling a bit... mushy."],
    winning:["You're turning a lovely shade of mold."],
    dead:["Poof...","I'm... in your lungs... forever..."],
    win:["Never eat, touch or fight strange mushrooms."]
  },
  elven_archer:{
    start:["I could do this with my eyes closed. I might.","Stand by that tree. No, left. Perfect."],
    hurt:["I was aiming for the other eye."],
    foiled:["You nudged me! That's cheating!"],
    blocked:["The shield was in the way. Obviously."],
    big:["Not the hair! ANYTHING but the hair!"],
    wait:["I'm immortal, and you're still wasting my time."],
    low:["This is beneath me. So is the ground, soon."],
    winning:["Shall I shoot the apple or the head?"],
    dead:["Four hundred years old... and THIS gets me?","At least... I looked good."],
    win:["Bullseye. As always."]
  },
  old_stag:{
    start:["You're standing in my row, peasant.","These antlers have hats on them. Guess from whom."],
    hurt:["Trampled by royalty. You should be honored."],
    trick:["Clear the way! I shan't ask twice!","That row is mine now. Kindly suffer."],
    foiled:["A root! I tripped on a ROOT!"],
    big:["Unhoof me at once!"],
    low:["Not above the fireplace. Anywhere but there."],
    winning:["I shall hang YOU on MY wall."],
    dead:["Oh... deer...","The forest... had better... salute."],
    win:["Kneel. Ah. You already are."]
  },
  mischief_pixie:{
    start:["I hid your keys! And your future!","Bet you can't catch me, big clumsy!"],
    hurt:["Pinch! Heehee! Pinch!"],
    trick:["Switcheroo! Which one was red again?","I swapped them! I swap ALL the things!"],
    blocked:["Boooring! Put it down and play!"],
    big:["You flicked me! Big meanie!"],
    combo:["Ooh, shiny! Do it wrong next time!"],
    low:["I don't want to play anymore!"],
    winning:["Next I'll swap your head and your feet!"],
    dead:["You're no... fun...","I swapped... my luck... oops..."],
    win:["Tag! You're dead!"]
  },
  bark_beetle:{
    start:["Hit me hard. Hit me twice. I'll keep chewing.","I ate a whole oak this morning. You're the salad."],
    hurt:["Crunch. Bit dry. Needs sap."],
    blocked:["Is that shield oak? Asking for me."],
    big:["Is that all of it? I barely spilled my sawdust."],
    weak:["Did somebody lean on me?"],
    wait:["Munch munch. Don't mind me. Munch."],
    low:["My shell's got a hole. Nice view, though."],
    dead:["My bark... was worse... than my bite.","Bugged... out..."],
    win:["Knock on wood. Or don't. I ate it."]
  },
  magpie:{
    start:["Shiny! Mine! That too! ALL mine!","What have you got? Show me! Show me!"],
    hurt:["Give! Give! GIVE!"],
    card:["Hey! I was going to steal that one!"],
    blocked:["Ooh, shiny shield! I want it!"],
    big:["My tail! Those feathers are collector's items!"],
    weak:["All those cards and you do THAT?"],
    low:["Fine! Keep your junk! I have better junk!"],
    winning:["Your boots won't need you soon. Dibs!"],
    dead:["Leave my nest... to me...","One for... sorrow..."],
    win:["Finders keepers. I found a dead hero."]
  },
  walking_oak:{
    start:["I was a tree when your castle was a puddle.","You carved your name in my cousin. I remember."],
    hurt:["That's a branch. I have four hundred."],
    trick:["Hold hands with my roots. Tightly.","I'm putting down roots. In your way."],
    big:["TIMBER? Don't you dare say timber!"],
    weak:["A woodpecker does more than that."],
    wait:["Take a century. I've got plenty."],
    low:["Losing leaves. It's just autumn."],
    winning:["You'd make an excellent fertilizer."],
    dead:["At least... make me... a nice table.","Count my rings... if you can count."],
    win:["Barking up the wrong tree, were you?"]
  },
  grove_druid:{
    start:["Bear, elf or wolf? Pick how you lose.","I talked to the squirrels. They don't like you."],
    hurt:["That was the bear. The wolf says hi next."],
    blocked:["Nature finds a way. Around you."],
    weak:["You hit me while I'm fluffy? Pointless."],
    big:["Not while I'm wearing the elf!"],
    wait:["I've been three animals since you last moved."],
    low:["Which form has the most health? Quickly!"],
    winning:["The vultures asked if you're taken."],
    dead:["Turning into... compost...","I should've picked... turtle."],
    win:["The circle of life. You're the bottom part."]
  },
  star_weaver:{
    start:["The stars foretold your arrival. They were laughing.","Your horoscope today: ouch."],
    hurt:["Written in the stars. In capital letters."],
    trick:["Look, they twinkle! Don't touch. Or do.","I hung those myself. Go on, grab one."],
    big:["You knocked a whole constellation loose!"],
    combo:["Stop picking my stars out of the sky!"],
    low:["The stars didn't mention this part."],
    winning:["I see a tall, dark hole in your future."],
    dead:["Make... a wish...","Burning out... still brighter... than you."],
    win:["As predicted. Page four."]
  },
  dryad:{
    start:["You're trampling my flowers with your huge ugly feet.","I made peace with every creature here. Except you."],
    hurt:["That's for every flower you ever picked."],
    trick:["Smell the flowers. Quickly, before they feed me.","Bloom, little ones. Mother is hungry."],
    big:["Violence! In MY garden!"],
    combo:["Hands off the petals, you goat!"],
    low:["I need sunlight. And you gone."],
    winning:["Pale skin, droopy leaves... you need repotting."],
    dead:["Plant me... somewhere nice...","Every petal... hates you."],
    win:["At last, you're good for the soil."]
  },
  fae_drake:{
    start:["You'll never lay a hand on me. Watch. See?","I'm tiny, I'm gorgeous and I'm behind you."],
    hurt:["Blink and you missed it! You blinked!"],
    weak:["Missed! Missed again! Is this your first day?"],
    big:["You CAUGHT me? That was one time!"],
    combo:["Okay, stop. That's fast. Stop that."],
    blocked:["You blocked glitter. It'll never come off."],
    low:["My wings are NOT for sale!"],
    wait:["I flew around the world while you thought about it."],
    dead:["Too... slow... me...","Sparkle... sparkle... thud."],
    win:["Swatted by a butterfly. Tell everyone."]
  }
});
