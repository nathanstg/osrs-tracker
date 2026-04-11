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

// ── Collection Log Data ────────────────────────────────────────────────────────
// Maps log_name (from DB) to boss/content image and known unique drops
// Images sourced from OSRS wiki CDN

function wiki(name) { return `https://oldschool.runescape.wiki/images/${name.replace(/ /g,'_')}.png`; }

export const COLLECTION_DATA = {
  // ── Bosses ────────────────────────────────────────────────────────────────
  'Abyssal Sire': {
    image: wiki('Abyssal_Sire'),
    uniques: ['Abyssal whip','Abyssal dagger','Abyssal head','Jar of miasma','Unsired'].map(n=>({name:n,image:wiki(n)})),
  },
  'Alchemical Hydra': {
    image: wiki('Alchemical_Hydra'),
    uniques: ['Hydra tail','Hydra leather','Hydra\'s eye','Hydra\'s fang','Hydra\'s heart','Brimstone ring','Jar of chemicals','Alchemical hydra heads'].map(n=>({name:n,image:wiki(n)})),
  },
  'Barrows': {
    image: wiki('Barrows'),
    uniques: ['Ahrim\'s hood','Ahrim\'s robetop','Ahrim\'s robeskirt','Ahrim\'s wand','Dharok\'s helm','Dharok\'s platebody','Dharok\'s platelegs','Dharok\'s greataxe','Guthan\'s helm','Guthan\'s platebody','Guthan\'s chainskirt','Guthan\'s warspear','Karil\'s coif','Karil\'s leathertop','Karil\'s leatherskirt','Karil\'s crossbow','Torag\'s helm','Torag\'s platebody','Torag\'s platelegs','Torag\'s hammers','Verac\'s helm','Verac\'s brassard','Verac\'s plateskirt','Verac\'s flail'].map(n=>({name:n,image:wiki(n)})),
  },
  'Bryophyta': {
    image: wiki('Bryophyta'),
    uniques: ['Bryophyta\'s essence','Mossy key'].map(n=>({name:n,image:wiki(n)})),
  },
  'Callisto': {
    image: wiki('Callisto'),
    uniques: ['Tyrannical ring','Callisto cub','Voidwaker gem'].map(n=>({name:n,image:wiki(n)})),
  },
  'Calvar\'ion': {
    image: wiki('Calvar\'ion'),
    uniques: ['Tyrannical ring','Callisto cub','Voidwaker gem'].map(n=>({name:n,image:wiki(n)})),
  },
  'Cerberus': {
    image: wiki('Cerberus'),
    uniques: ['Primordial crystal','Pegasian crystal','Eternal crystal','Smouldering stone','Jar of souls','Hellpuppy'].map(n=>({name:n,image:wiki(n)})),
  },
  'Chaos Elemental': {
    image: wiki('Chaos_Elemental'),
    uniques: ['Dragon 2h sword','Dragon pickaxe','Pet chaos elemental'].map(n=>({name:n,image:wiki(n)})),
  },
  'Chaos Fanatic': {
    image: wiki('Chaos_Fanatic'),
    uniques: ['Ancient staff','Odium shard 1','Malediction shard 1'].map(n=>({name:n,image:wiki(n)})),
  },
  'Corporeal Beast': {
    image: wiki('Corporeal_Beast'),
    uniques: ['Spirit shield','Holy elixir','Spectral sigil','Arcane sigil','Elysian sigil','Jar of spirits','Pet dark core'].map(n=>({name:n,image:wiki(n)})),
  },
  'Corrupted Gauntlet': {
    image: wiki('Corrupted_Hunllef'),
    uniques: ['Blade of saeldor (c)','Bow of faerdhinen (c)','Crystal helm','Crystal body','Crystal legs','Youngllef'].map(n=>({name:n,image:wiki(n)})),
  },
  'Duke Sucellus': {
    image: wiki('Duke_Sucellus'),
    uniques: ['Soulreaper axe','Chromium ingot','Awakener\'s orb','Jar of darkness','Duke\'s head'].map(n=>({name:n,image:wiki(n)})),
  },
  'Giant Mole': {
    image: wiki('Giant_Mole'),
    uniques: ['Mole skin','Mole claw','Baby mole'].map(n=>({name:n,image:wiki(n)})),
  },
  'Grotesque Guardians': {
    image: wiki('Dusk'),
    uniques: ['Granite gloves','Granite ring','Granite hammer','Black tourmaline core','Jar of stone','Noon','Dusk'].map(n=>({name:n,image:wiki(n)})),
  },
  'Hespori': {
    image: wiki('Hespori'),
    uniques: ['Bottomless compost bucket','White lily seed','Anima seeds'].map(n=>({name:n,image:wiki(n)})),
  },
  'Kalphite Queen': {
    image: wiki('Kalphite_Queen'),
    uniques: ['Dragon chainbody','Dragon 2h sword','Kalphite princess'].map(n=>({name:n,image:wiki(n)})),
  },
  'King Black Dragon': {
    image: wiki('King_Black_Dragon'),
    uniques: ['Dragon pickaxe','Draconic visage','Prince black dragon'].map(n=>({name:n,image:wiki(n)})),
  },
  'Kraken': {
    image: wiki('Kraken'),
    uniques: ['Trident of the seas','Kraken tentacle','Pet kraken','Jar of dirt'].map(n=>({name:n,image:wiki(n)})),
  },
  'Obor': {
    image: wiki('Obor'),
    uniques: ['Hill giant club','Giant\'s hand'].map(n=>({name:n,image:wiki(n)})),
  },
  'Phantom Muspah': {
    image: wiki('Phantom_Muspah'),
    uniques: ['Frozen cache','Saturated heart','Ancient sceptre','Jar of dreams','Muphin'].map(n=>({name:n,image:wiki(n)})),
  },
  'Phosani\'s Nightmare': {
    image: wiki('Phosani\'s_Nightmare'),
    uniques: ['Inquisitor\'s great helm','Inquisitor\'s hauberk','Inquisitor\'s plateskirt','Inquisitor\'s mace','Nightmare staff','Eldritch orb','Volatile orb','Harmonised orb','Little nightmare','Jar of dreams'].map(n=>({name:n,image:wiki(n)})),
  },
  'Sarachnis': {
    image: wiki('Sarachnis'),
    uniques: ['Sarachnis cudgel','Giant egg sac','Jar of eyes','Sraracha'].map(n=>({name:n,image:wiki(n)})),
  },
  'Scorpia': {
    image: wiki('Scorpia'),
    uniques: ['Odium shard 3','Malediction shard 3','Scorpia\'s offspring'].map(n=>({name:n,image:wiki(n)})),
  },
  'Skotizo': {
    image: wiki('Skotizo'),
    uniques: ['Uncut onyx','Dark totem base','Dark totem middle','Dark totem top','Jar of darkness','Skotos'].map(n=>({name:n,image:wiki(n)})),
  },
  'Sol Heredit': {
    image: wiki('Sol_Heredit'),
    uniques: ['Dizana\'s quiver','Tonalztics of ralos','Echo crystal','Sunfire fanatic helm','Sunfire fanatic cuirass','Sunfire fanatic chausses'].map(n=>({name:n,image:wiki(n)})),
  },
  'The Gauntlet': {
    image: wiki('Crystalline_Hunllef'),
    uniques: ['Crystal helm','Crystal body','Crystal legs','Youngllef'].map(n=>({name:n,image:wiki(n)})),
  },
  'The Leviathan': {
    image: wiki('The_Leviathan'),
    uniques: ['Siren\'s staff','Chromium ingot','Awakener\'s orb','Jar of waves','Leviathan\'s lure'].map(n=>({name:n,image:wiki(n)})),
  },
  'The Nightmare': {
    image: wiki('The_Nightmare'),
    uniques: ['Inquisitor\'s great helm','Inquisitor\'s hauberk','Inquisitor\'s plateskirt','Inquisitor\'s mace','Nightmare staff','Eldritch orb','Volatile orb','Harmonised orb','Little nightmare','Jar of dreams'].map(n=>({name:n,image:wiki(n)})),
  },
  'The Whisperer': {
    image: wiki('The_Whisperer'),
    uniques: ['Bellator ring','Chromium ingot','Awakener\'s orb','Jar of whispers','Wisp'].map(n=>({name:n,image:wiki(n)})),
  },
  'Thermonuclear Smoke Devil': {
    image: wiki('Thermonuclear_Smoke_Devil'),
    uniques: ['Occult necklace','Smoke battlestaff','Dragon chainbody','Jar of smoke','Pet smoke devil'].map(n=>({name:n,image:wiki(n)})),
  },
  'TzKal-Zuk': {
    image: wiki('TzKal-Zuk'),
    uniques: ['Tzkal-zuk','Infernal cape','Jar of antiquities'].map(n=>({name:n,image:wiki(n)})),
  },
  'TzTok-Jad': {
    image: wiki('TzTok-Jad'),
    uniques: ['Fire cape','Jal-nib-rek'].map(n=>({name:n,image:wiki(n)})),
  },
  'Vardorvis': {
    image: wiki('Vardorvis'),
    uniques: ['Ultor ring','Chromium ingot','Awakener\'s orb','Jar of decay','Butch'].map(n=>({name:n,image:wiki(n)})),
  },
  'Venenatis': {
    image: wiki('Venenatis'),
    uniques: ['Treasonous ring','Venenatis spiderling','Voidwaker blade'].map(n=>({name:n,image:wiki(n)})),
  },
  'Vet\'ion': {
    image: wiki('Vet\'ion'),
    uniques: ['Ring of the gods','Vet\'ion jr.','Voidwaker hilt'].map(n=>({name:n,image:wiki(n)})),
  },
  'Vorkath': {
    image: wiki('Vorkath'),
    uniques: ['Draconic visage','Skeletal visage','Dragonbone necklace','Jar of decay','Vorki'].map(n=>({name:n,image:wiki(n)})),
  },
  'Zulrah': {
    image: wiki('Zulrah'),
    uniques: ['Tanzanite fang','Magic fang','Serpentine visage','Jar of swamp','Tanzanite mutagen','Magma mutagen','Snakeling'].map(n=>({name:n,image:wiki(n)})),
  },
  // ── Raids ─────────────────────────────────────────────────────────────────
  'Chambers of Xeric': {
    image: wiki('Chambers_of_Xeric'),
    uniques: ['Twisted bow','Elder maul','Kodai insignia','Dragon hunter crossbow','Dinh\'s bulwark','Ancestral hat','Ancestral robe top','Ancestral robe bottom','Dragon claws','Olmlet','Twisted ancestral colour kit','Metamorphic dust'].map(n=>({name:n,image:wiki(n)})),
  },
  'CoX Challenge Mode': {
    image: wiki('Chambers_of_Xeric'),
    uniques: ['Twisted bow','Elder maul','Kodai insignia','Dragon hunter crossbow','Dinh\'s bulwark','Ancestral hat','Ancestral robe top','Ancestral robe bottom','Dragon claws','Olmlet','Twisted ancestral colour kit','Metamorphic dust'].map(n=>({name:n,image:wiki(n)})),
  },
  'Theatre of Blood': {
    image: wiki('Theatre_of_Blood'),
    uniques: ['Justiciar faceguard','Justiciar chestguard','Justiciar legguards','Ghrazi rapier','Sanguinesti staff','Avernic defender hilt','Scythe of vitur','Lil\' Zik','Sanguine dust','Sanguine ornament kit'].map(n=>({name:n,image:wiki(n)})),
  },
  'ToB Hard Mode': {
    image: wiki('Theatre_of_Blood'),
    uniques: ['Justiciar faceguard','Justiciar chestguard','Justiciar legguards','Ghrazi rapier','Sanguinesti staff','Avernic defender hilt','Scythe of vitur','Lil\' Zik','Sanguine dust','Sanguine ornament kit'].map(n=>({name:n,image:wiki(n)})),
  },
  'Tombs of Amascut': {
    image: wiki('Tombs_of_Amascut'),
    uniques: ['Tumeken\'s shadow','Elidinis\' ward','Masori mask','Masori body','Masori chaps','Osmumten\'s fang','Lightbearer','Thread of elidinis','Breach of the scarab','Eye of the corruptor','Nexling'].map(n=>({name:n,image:wiki(n)})),
  },
  'ToA Expert Mode': {
    image: wiki('Tombs_of_Amascut'),
    uniques: ['Tumeken\'s shadow','Elidinis\' ward','Masori mask','Masori body','Masori chaps','Osmumten\'s fang','Lightbearer','Thread of elidinis','Breach of the scarab','Eye of the corruptor','Nexling'].map(n=>({name:n,image:wiki(n)})),
  },
  // ── GWD ───────────────────────────────────────────────────────────────────
  'Commander Zilyana': {
    image: wiki('Commander_Zilyana'),
    uniques: ['Saradomin sword','Armadyl crossbow','Saradomin\'s light','Zaryte vambraces','Saradomin hilt','Pet zilyana'].map(n=>({name:n,image:wiki(n)})),
  },
  'General Graardor': {
    image: wiki('General_Graardor'),
    uniques: ['Bandos chestplate','Bandos tassets','Bandos boots','Bandos hilt','Pet general graardor'].map(n=>({name:n,image:wiki(n)})),
  },
  'Kree\'arra': {
    image: wiki('Kree\'arra'),
    uniques: ['Armadyl helmet','Armadyl chestplate','Armadyl chainskirt','Armadyl hilt','Pet kree\'arra'].map(n=>({name:n,image:wiki(n)})),
  },
  'K\'ril Tsutsaroth': {
    image: wiki('K\'ril_Tsutsaroth'),
    uniques: ['Zamorakian spear','Staff of the dead','Zamorak hilt','Pet k\'ril tsutsaroth'].map(n=>({name:n,image:wiki(n)})),
  },
  'Nex': {
    image: wiki('Nex'),
    uniques: ['Torva full helm','Torva platebody','Torva platelegs','Nihil horn','Ancient hilt','Zaryte bow','Zaryte vambraces','Nexling'].map(n=>({name:n,image:wiki(n)})),
  },
  // ── DKs ───────────────────────────────────────────────────────────────────
  'Dagannoth Prime': {
    image: wiki('Dagannoth_Prime'),
    uniques: ['Seers ring','Archer ring','Berserker ring','Warrior ring','Dragon axe','Pet dagannoth prime','Pet dagannoth rex','Pet dagannoth supreme'].map(n=>({name:n,image:wiki(n)})),
  },
  'Dagannoth Rex': {
    image: wiki('Dagannoth_Rex'),
    uniques: ['Seers ring','Archer ring','Berserker ring','Warrior ring','Dragon axe','Pet dagannoth prime','Pet dagannoth rex','Pet dagannoth supreme'].map(n=>({name:n,image:wiki(n)})),
  },
  'Dagannoth Supreme': {
    image: wiki('Dagannoth_Supreme'),
    uniques: ['Seers ring','Archer ring','Berserker ring','Warrior ring','Dragon axe','Pet dagannoth prime','Pet dagannoth rex','Pet dagannoth supreme'].map(n=>({name:n,image:wiki(n)})),
  },
  // ── Minigames ─────────────────────────────────────────────────────────────
  'Tempoross': {
    image: wiki('Tempoross'),
    uniques: ['Dragon harpoon','Tome of water','Spirit angler\'s quiver','Fish sack barrel','Tiny tempor'].map(n=>({name:n,image:wiki(n)})),
  },
  'Wintertodt': {
    image: wiki('Wintertodt'),
    uniques: ['Tome of fire','Warm gloves','Bruma torch','Phoenix','Pyromancer hood','Pyromancer garb','Pyromancer robe','Pyromancer boots','Blighted ancient ice sack'].map(n=>({name:n,image:wiki(n)})),
  },
  'Zalcano': {
    image: wiki('Zalcano'),
    uniques: ['Smolcano','Zalcano shard','Crystal tool seed','Crystal pickaxe'].map(n=>({name:n,image:wiki(n)})),
  },
  // ── Previously missing bosses ─────────────────────────────────────────────
  'Artio': {
    image: wiki('Artio'),
    uniques: ['Callisto cub','Tyrannical ring','Voidwaker gem'].map(n=>({name:n,image:wiki(n)})),
  },
  'Spindel': {
    image: wiki('Spindel'),
    uniques: ['Venenatis spiderling','Treasonous ring','Voidwaker blade'].map(n=>({name:n,image:wiki(n)})),
  },
  'Crazy Archaeologist': {
    image: wiki('Crazy_archaeologist'),
    uniques: ['Fedora','Odium shard 2','Malediction shard 2'].map(n=>({name:n,image:wiki(n)})),
  },
  'Deranged Archaeologist': {
    image: wiki('Deranged_archaeologist'),
    uniques: ['Tattered moon page','Tattered sun page','Tattered temple page'].map(n=>({name:n,image:wiki(n)})),
  },
  'Lunar Chests': {
    image: wiki('Lunar_chest'),
    uniques: ['Saturated heart','Venator shard','Sunfire splinter','Mossy key'].map(n=>({name:n,image:wiki(n)})),
  },
  'Scurrius': {
    image: wiki('Scurrius'),
    uniques: ['Scurrius\' spine','Giant squirrel'].map(n=>({name:n,image:wiki(n)})),
  },
  'The Mimic': {
    image: wiki('The_Mimic'),
    uniques: ['3rd age pickaxe','Lil\' creator','Bloodhound'].map(n=>({name:n,image:wiki(n)})),
  },
  // ── New bosses (2024–2025) ─────────────────────────────────────────────────
  'Amoxliatl': {
    image: wiki('Amoxliatl'),
    uniques: ['Tonalztics of ralos','Hueycoatl scale','Quetzin'].map(n=>({name:n,image:wiki(n)})),
  },
  'The Hueycoatl': {
    image: wiki('The_Hueycoatl'),
    uniques: ['Hueycoatl hide','Tonalztics of ralos','Quetzin'].map(n=>({name:n,image:wiki(n)})),
  },
  'The Royal Titans': {
    image: wiki('The_Royal_Titans'),
    uniques: ['Obsidian armour set','Sulphur blades','Iguana'].map(n=>({name:n,image:wiki(n)})),
  },
  'Shellbane Gryphon': {
    image: wiki('Shellbane_Gryphon'),
    uniques: ['Shellbane wing','Gryphon feather'].map(n=>({name:n,image:wiki(n)})),
  },

  // ── Clues ─────────────────────────────────────────────────────────────────
  'Clue Scrolls (Beginner)': { image: wiki('Clue_scroll_(beginner)'), uniques: [] },
  'Clue Scrolls (Easy)':     { image: wiki('Clue_scroll_(easy)'),     uniques: [] },
  'Clue Scrolls (Medium)':   { image: wiki('Clue_scroll_(medium)'),   uniques: [] },
  'Clue Scrolls (Hard)':     { image: wiki('Clue_scroll_(hard)'),     uniques: [] },
  'Clue Scrolls (Elite)':    { image: wiki('Clue_scroll_(elite)'),    uniques: [] },
  'Clue Scrolls (Master)':   { image: wiki('Clue_scroll_(master)'),   uniques: [] },
};
