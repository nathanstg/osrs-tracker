export const SKILLS = [
  'overall','attack','defence','strength','hitpoints','ranged','prayer','magic',
  'cooking','woodcutting','fletching','fishing','firemaking','crafting','smithing',
  'mining','herblore','agility','thieving','slayer','farming','runecraft','hunter','construction'
];

export const SKILL_DISPLAY = {
  overall:'Overall', attack:'Attack', defence:'Defence', strength:'Strength',
  hitpoints:'Hitpoints', ranged:'Ranged', prayer:'Prayer', magic:'Magic',
  cooking:'Cooking', woodcutting:'Woodcutting', fletching:'Fletching', fishing:'Fishing',
  firemaking:'Firemaking', crafting:'Crafting', smithing:'Smithing', mining:'Mining',
  herblore:'Herblore', agility:'Agility', thieving:'Thieving', slayer:'Slayer',
  farming:'Farming', runecraft:'Runecrafting', hunter:'Hunter', construction:'Construction'
};

export const SKILL_ICON_URL = (skill) => {
  const map = {
    overall: 'Stats_icon', attack: 'Attack_icon', defence: 'Defence_icon',
    strength: 'Strength_icon', hitpoints: 'Hitpoints_icon', ranged: 'Ranged_icon',
    prayer: 'Prayer_icon', magic: 'Magic_icon', cooking: 'Cooking_icon',
    woodcutting: 'Woodcutting_icon', fletching: 'Fletching_icon', fishing: 'Fishing_icon',
    firemaking: 'Firemaking_icon', crafting: 'Crafting_icon', smithing: 'Smithing_icon',
    mining: 'Mining_icon', herblore: 'Herblore_icon', agility: 'Agility_icon',
    thieving: 'Thieving_icon', slayer: 'Slayer_icon', farming: 'Farming_icon',
    runecraft: 'Runecrafting_icon', hunter: 'Hunter_icon', construction: 'Construction_icon',
  };
  return `https://oldschool.runescape.wiki/images/${map[skill] || 'Stats_icon'}.png`;
};

// OSRS XP table (levels 1-99)
export const XP_TABLE = [
  0, 83, 174, 276, 388, 512, 650, 801, 969, 1154, 1358, 1584, 1833, 2107, 2411,
  2746, 3115, 3523, 3973, 4470, 5018, 5624, 6291, 7028, 7842, 8740, 9730, 10824,
  12031, 13363, 14833, 16456, 18247, 20224, 22406, 24815, 27473, 30408, 33648,
  37224, 41171, 45529, 50339, 55649, 61512, 67983, 75127, 83014, 91721, 101333,
  111945, 123660, 136594, 150872, 166636, 184040, 203254, 224466, 247886, 273742,
  302288, 333804, 368599, 407015, 449428, 496254, 547953, 605032, 668051, 737627,
  814445, 899257, 992895, 1096278, 1210421, 1336443, 1475581, 1629200, 1798808,
  1986068, 2192818, 2421087, 2673114, 2951373, 3258594, 3597792, 3972294, 4385776,
  4842295, 5346332, 5902831, 6517253, 7195629, 7944614, 8771558, 9684577, 10692629,
  11805606, 13034431
];

export function xpToNextLevel(level, xp) {
  if (level >= 99) return 0;
  return Math.max(0, XP_TABLE[level] - xp);
}

export const BOSSES = [
  { key: 'abyssal_sire', display: 'Abyssal Sire', category: 'Slayer' },
  { key: 'alchemical_hydra', display: 'Alchemical Hydra', category: 'Slayer' },
  { key: 'artio', display: 'Artio', category: 'Wilderness' },
  { key: 'barrows_chests', display: 'Barrows', category: 'Other' },
  { key: 'bryophyta', display: 'Bryophyta', category: 'Other' },
  { key: 'callisto', display: 'Callisto', category: 'Wilderness' },
  { key: 'calvarion', display: "Calvar'ion", category: 'Wilderness' },
  { key: 'cerberus', display: 'Cerberus', category: 'Slayer' },
  { key: 'chambers_of_xeric', display: 'Chambers of Xeric', category: 'Raids' },
  { key: 'chambers_of_xeric_challenge_mode', display: 'CoX Challenge Mode', category: 'Raids' },
  { key: 'chaos_elemental', display: 'Chaos Elemental', category: 'Wilderness' },
  { key: 'chaos_fanatic', display: 'Chaos Fanatic', category: 'Wilderness' },
  { key: 'commander_zilyana', display: 'Commander Zilyana', category: 'GWD' },
  { key: 'corporeal_beast', display: 'Corporeal Beast', category: 'Other' },
  { key: 'crazy_archaeologist', display: 'Crazy Archaeologist', category: 'Wilderness' },
  { key: 'dagannoth_prime', display: 'Dagannoth Prime', category: 'DKs' },
  { key: 'dagannoth_rex', display: 'Dagannoth Rex', category: 'DKs' },
  { key: 'dagannoth_supreme', display: 'Dagannoth Supreme', category: 'DKs' },
  { key: 'deranged_archaeologist', display: 'Deranged Archaeologist', category: 'Other' },
  { key: 'duke_sucellus', display: 'Duke Sucellus', category: 'Fortis Colosseum' },
  { key: 'general_graardor', display: 'General Graardor', category: 'GWD' },
  { key: 'giant_mole', display: 'Giant Mole', category: 'Other' },
  { key: 'grotesque_guardians', display: 'Grotesque Guardians', category: 'Slayer' },
  { key: 'hespori', display: 'Hespori', category: 'Other' },
  { key: 'kalphite_queen', display: 'Kalphite Queen', category: 'Other' },
  { key: 'king_black_dragon', display: 'King Black Dragon', category: 'Other' },
  { key: 'kraken', display: 'Kraken', category: 'Slayer' },
  { key: 'kreearra', display: "Kree'arra", category: 'GWD' },
  { key: 'kril_tsutsaroth', display: "K'ril Tsutsaroth", category: 'GWD' },
  { key: 'lunar_chests', display: 'Lunar Chests', category: 'Other' },
  { key: 'mimic', display: 'The Mimic', category: 'Other' },
  { key: 'nex', display: 'Nex', category: 'GWD' },
  { key: 'nightmare', display: 'The Nightmare', category: 'Other' },
  { key: 'phosanis_nightmare', display: "Phosani's Nightmare", category: 'Other' },
  { key: 'obor', display: 'Obor', category: 'Other' },
  { key: 'phantom_muspah', display: 'Phantom Muspah', category: 'Other' },
  { key: 'sarachnis', display: 'Sarachnis', category: 'Other' },
  { key: 'scorpia', display: 'Scorpia', category: 'Wilderness' },
  { key: 'scurrius', display: 'Scurrius', category: 'Other' },
  { key: 'skotizo', display: 'Skotizo', category: 'Other' },
  { key: 'sol_heredit', display: 'Sol Heredit', category: 'Fortis Colosseum' },
  { key: 'spindel', display: 'Spindel', category: 'Wilderness' },
  { key: 'tempoross', display: 'Tempoross', category: 'Minigames' },
  { key: 'the_gauntlet', display: 'The Gauntlet', category: 'Other' },
  { key: 'the_corrupted_gauntlet', display: 'Corrupted Gauntlet', category: 'Other' },
  { key: 'the_leviathan', display: 'The Leviathan', category: 'Fortis Colosseum' },
  { key: 'the_whisperer', display: 'The Whisperer', category: 'Fortis Colosseum' },
  { key: 'theatre_of_blood', display: 'Theatre of Blood', category: 'Raids' },
  { key: 'theatre_of_blood_hard_mode', display: 'ToB Hard Mode', category: 'Raids' },
  { key: 'thermonuclear_smoke_devil', display: 'Thermonuclear Smoke Devil', category: 'Slayer' },
  { key: 'tombs_of_amascut', display: 'Tombs of Amascut', category: 'Raids' },
  { key: 'tombs_of_amascut_expert', display: 'ToA Expert Mode', category: 'Raids' },
  { key: 'tzkal_zuk', display: 'TzKal-Zuk', category: 'Other' },
  { key: 'tztok_jad', display: 'TzTok-Jad', category: 'Other' },
  { key: 'vardorvis', display: 'Vardorvis', category: 'Fortis Colosseum' },
  { key: 'venenatis', display: 'Venenatis', category: 'Wilderness' },
  { key: 'vetion', display: "Vet'ion", category: 'Wilderness' },
  { key: 'vorkath', display: 'Vorkath', category: 'Other' },
  { key: 'wintertodt', display: 'Wintertodt', category: 'Minigames' },
  { key: 'zalcano', display: 'Zalcano', category: 'Minigames' },
  { key: 'zulrah', display: 'Zulrah', category: 'Other' },
];
