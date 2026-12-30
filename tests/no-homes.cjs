// Stand-ins for the shard upgrades and hero homes, for tests that load only a few
// scripts. Every one of them changes nothing. Scripts loaded later replace them.
const none=()=>0,no=()=>false,noop=()=>{},same=value=>value;
module.exports={
  perk:none,cardPower:()=>1,lessDamage:Math.round,attackMisses:no,manaBlocks:none,
  LEECH:0,GILDED_MAX:0,SHINE_MORE:0,WILD_MORE:0,RENEWAL:0,SHIELD_BACK:0,
  homeHas:no,homeValue:none,isFreeCard:no,netCatches:no,warpTime:noop,firstHit:same,avenge:()=>1,titanDamage:none,goldenEdge:none,
  angelSaves:no,startFightPerks:noop,afterWinPerks:noop,angelUsed:false,vengeful:false,fightCards:0,
  noteFoil:noop
};
