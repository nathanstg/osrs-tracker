require('dotenv').config();
const express = require('express');
const path = require('path');
const cron = require('node-cron');
const fetch = require('node-fetch');
const Anthropic = require('@anthropic-ai/sdk');
const db = require('./database');

db.initDB();

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const anthropic = process.env.CLAUDE_API_KEY && process.env.CLAUDE_API_KEY !== 'your_api_key_here'
  ? new Anthropic({ apiKey: process.env.CLAUDE_API_KEY })
  : null;

const WOM_BASE = 'https://api.wiseoldman.net/v2';
const TEMPLE_BASE = 'https://templeosrs.com/api';
const RUNEPROFILE_BASE = 'https://api.runeprofile.com';
const USER_AGENT = 'OSRS-Tracker/1.0 (personal progress tracker)';

// ── Helpers ───────────────────────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

const XP_MILESTONES = [1e6, 5e6, 10e6, 25e6, 50e6, 100e6, 200e6];
const KC_MILESTONES = [100, 500, 1000, 2000, 5000, 10000];

function detectMilestones(oldSkills, newSkills, oldBosses, newBosses) {
  const milestones = [];
  const oldSkillMap = Object.fromEntries(oldSkills.map(s => [s.skill, s]));
  const oldBossMap  = Object.fromEntries(oldBosses.map(b => [b.boss, b]));

  for (const ns of newSkills) {
    if (ns.skill === 'overall') continue;
    const os = oldSkillMap[ns.skill];
    if (!os) continue;

    if (os.level < 99 && ns.level >= 99)
      milestones.push({ type: 'level99', message: `Level 99 ${ns.skill}!` });

    for (const t of XP_MILESTONES) {
      if ((os.xp || 0) < t && (ns.xp || 0) >= t) {
        const label = t >= 1e6 ? (t / 1e6) + 'm' : (t / 1e3) + 'k';
        milestones.push({ type: 'xp', message: `${ns.skill} reached ${label} XP!` });
      }
    }
  }

  for (const nb of newBosses) {
    const ob = oldBossMap[nb.boss];
    if (!ob) continue;
    for (const t of KC_MILESTONES) {
      if ((ob.kills || 0) < t && (nb.kills || 0) >= t)
        milestones.push({ type: 'kc', message: `${nb.boss} — ${t.toLocaleString()} KC!` });
    }
  }

  return milestones;
}

function periodToDate(period) {
  const now = new Date();
  switch (period) {
    case 'day':     return new Date(now - 864e5).toISOString();
    case 'week':    return new Date(now - 7 * 864e5).toISOString();
    case 'month':   return new Date(now - 30 * 864e5).toISOString();
    case '3months': return new Date(now - 90 * 864e5).toISOString();
    case 'year':    return new Date(now - 365 * 864e5).toISOString();
    default:        return '2000-01-01T00:00:00.000Z';
  }
}

async function womFetch(path) {
  const res = await fetch(`${WOM_BASE}${path}`, {
    headers: { 'User-Agent': USER_AGENT, 'x-user-agent': USER_AGENT }
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw Object.assign(new Error(`WOM ${path}: ${res.status}`), { status: res.status, body: text });
  }
  return res.json();
}

// Fetch per-item collection log data from RuneProfile
async function fetchRuneProfile(username) {
  try {
    const res = await fetch(
      `${RUNEPROFILE_BASE}/profiles/${encodeURIComponent(username)}`,
      { headers: { 'User-Agent': USER_AGENT } }
    );
    if (!res.ok) {
      console.warn(`[RuneProfile] ${username}: HTTP ${res.status} — skipping per-item data`);
      return null;
    }
    const data = await res.json();
    // RuneProfile returns { items: [{id, name, quantity, createdAt}] }
    if (!data || !Array.isArray(data.items)) {
      console.warn(`[RuneProfile] ${username}: unexpected response shape`);
      return null;
    }
    return data.items.map(item => ({
      id:         item.id,
      name:       item.name,
      quantity:   item.quantity || 1,
      obtainedAt: item.createdAt || null,
    }));
  } catch (e) {
    console.warn(`[RuneProfile] ${username}: ${e.message} — skipping per-item data`);
    return null;
  }
}

// Core refresh: fetch latest stats from WOM, store snapshots
async function refreshPlayerData(username) {
  // Register/update on WOM
  let womPlayer;
  try {
    womPlayer = await womFetch(`/players/${encodeURIComponent(username)}`);
  } catch (e) {
    if (e.status === 404 || e.status === 429) {
      // Try to POST first (register), then GET
      try {
        await fetch(`${WOM_BASE}/players/${encodeURIComponent(username)}`, {
          method: 'POST',
          headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/json' }
        });
        await sleep(1500);
        womPlayer = await womFetch(`/players/${encodeURIComponent(username)}`);
      } catch (e2) {
        throw new Error(`Could not fetch WOM data for ${username}: ${e2.message}`);
      }
    } else {
      throw e;
    }
  }

  const playerId = db.upsertPlayer(
    username,
    womPlayer.type || 'normal',
    womPlayer.id,
    womPlayer.displayName || username
  );

  const snappedAt = new Date().toISOString();
  const latestSnapshot = womPlayer.latestSnapshot;

  if (!latestSnapshot) throw new Error('No snapshot data from WOM for this player.');

  // Capture state before inserting new snapshots (for milestone comparison)
  const oldSkills = db.getLatestSkills(playerId);
  const oldBosses = db.getLatestBosses(playerId);
  const hasHistory = oldSkills.length > 0;

  // Parse skills
  const skillRows = [];
  const skills = latestSnapshot.data?.skills;
  if (skills) {
    for (const [skillName, data] of Object.entries(skills)) {
      skillRows.push({
        player_id: playerId, skill: skillName,
        rank: data.rank, level: data.level, xp: data.experience,
        snapped_at: snappedAt,
      });
    }
  }
  if (skillRows.length) db.insertSkillSnapshotsBulk(skillRows);

  // Parse bosses
  const bossRows = [];
  const bosses = latestSnapshot.data?.bosses;
  if (bosses) {
    for (const [bossName, data] of Object.entries(bosses)) {
      bossRows.push({
        player_id: playerId, boss: bossName,
        rank: data.rank, kills: data.kills,
        snapped_at: snappedAt,
      });
    }
  }
  if (bossRows.length) db.insertBossSnapshotsBulk(bossRows);

  // Detect milestones by comparing old vs new state (skip on first-ever refresh)
  const milestones = hasHistory
    ? detectMilestones(oldSkills, db.getLatestSkills(playerId), oldBosses, db.getLatestBosses(playerId))
    : [];

  // Persist detected milestones to history
  if (milestones.length) {
    milestones.forEach(m => db.insertMilestone(playerId, m.type, m.message, snappedAt));
  }

  // Build collection log from WOM data we already have
  parseWomCollection(playerId, latestSnapshot.data);

  // Fetch per-item obtained data from RuneProfile (best-effort, non-blocking)
  const rpItems = await fetchRuneProfile(username);
  if (rpItems && rpItems.length > 0) {
    db.upsertCollectionItems(playerId, rpItems);
    console.log(`[RuneProfile] Stored ${rpItems.length} obtained items for ${username}`);
  }

  db.setSetting('last_startup_fetch', new Date().toISOString());
  return { playerId, snappedAt, skills: skillRows.length, bosses: bossRows.length, milestones };
}

function parseWomCollection(playerId, snapData) {
  if (!snapData) return;

  // ── Clue scrolls (from WOM activities) ───────────────────────────────────
  // Unique item counts per tier from OSRS wiki (used as total for progress display)
  const clueMap = {
    'clue_scrolls_beginner': { name: 'Clue Scrolls (Beginner)', uniqueItems: 19 },
    'clue_scrolls_easy':     { name: 'Clue Scrolls (Easy)',     uniqueItems: 78 },
    'clue_scrolls_medium':   { name: 'Clue Scrolls (Medium)',   uniqueItems: 130 },
    'clue_scrolls_hard':     { name: 'Clue Scrolls (Hard)',     uniqueItems: 141 },
    'clue_scrolls_elite':    { name: 'Clue Scrolls (Elite)',    uniqueItems: 180 },
    'clue_scrolls_master':   { name: 'Clue Scrolls (Master)',   uniqueItems: 141 },
  };
  const acts = snapData.activities || {};
  for (const [key, { name: displayName, uniqueItems }] of Object.entries(clueMap)) {
    const score = acts[key]?.score ?? -1;
    if (score >= 0) {
      // obtained = completions count (WOM doesn't give unique item counts per tier)
      // total = unique items available in that tier (from OSRS wiki)
      db.upsertCollectionLog(playerId, 'Clues', displayName, score, uniqueItems);
    }
  }

  // ── Total unique items logged — stored separately for the summary card ────
  const totalLogged = acts.collections_logged?.score ?? -1;
  if (totalLogged >= 0) {
    db.upsertCollectionLog(playerId, '_summary', 'collections_logged', totalLogged, 1764);
  }

  // ── Boss log — store actual kill count so the UI can show e.g. "77 kc" ──────
  const BOSS_CATEGORY = {
    // Original bosses
    abyssal_sire: 'Bosses', alchemical_hydra: 'Bosses', barrows_chests: 'Bosses',
    bryophyta: 'Bosses', callisto: 'Bosses', calvarion: 'Bosses', cerberus: 'Bosses',
    chambers_of_xeric: 'Raids', chambers_of_xeric_challenge_mode: 'Raids',
    chaos_elemental: 'Bosses', chaos_fanatic: 'Bosses',
    commander_zilyana: 'GWD', corporeal_beast: 'Bosses',
    dagannoth_prime: 'DKs', dagannoth_rex: 'DKs', dagannoth_supreme: 'DKs',
    duke_sucellus: 'Bosses', general_graardor: 'GWD', giant_mole: 'Bosses',
    grotesque_guardians: 'Bosses', hespori: 'Bosses', kalphite_queen: 'Bosses',
    king_black_dragon: 'Bosses', kraken: 'Bosses', kreearra: 'GWD',
    kril_tsutsaroth: 'GWD', nex: 'GWD', nightmare: 'Bosses',
    phosanis_nightmare: 'Bosses', obor: 'Bosses', phantom_muspah: 'Bosses',
    sarachnis: 'Bosses', scorpia: 'Bosses', skotizo: 'Bosses',
    sol_heredit: 'Bosses', tempoross: 'Minigames', the_gauntlet: 'Bosses',
    the_corrupted_gauntlet: 'Bosses', the_leviathan: 'Bosses', the_whisperer: 'Bosses',
    theatre_of_blood: 'Raids', theatre_of_blood_hard_mode: 'Raids',
    thermonuclear_smoke_devil: 'Bosses', tombs_of_amascut: 'Raids',
    tombs_of_amascut_expert: 'Raids', tzkal_zuk: 'Bosses', tztok_jad: 'Bosses',
    vardorvis: 'Bosses', venenatis: 'Bosses', vetion: 'Bosses', vorkath: 'Bosses',
    wintertodt: 'Minigames', zalcano: 'Minigames', zulrah: 'Bosses',
    // Previously missing bosses
    artio: 'Bosses', spindel: 'Bosses', crazy_archaeologist: 'Bosses',
    deranged_archaeologist: 'Bosses', lunar_chests: 'Bosses', scurrius: 'Bosses',
    mimic: 'Bosses',
    // New bosses (2024–2025)
    amoxliatl: 'Bosses', the_hueycoatl: 'Bosses',
    the_royal_titans: 'Bosses', shellbane_gryphon: 'Bosses',
  };

  const BOSS_DISPLAY = {
    abyssal_sire: 'Abyssal Sire', alchemical_hydra: 'Alchemical Hydra', barrows_chests: 'Barrows',
    bryophyta: 'Bryophyta', callisto: 'Callisto', calvarion: "Calvar'ion", cerberus: 'Cerberus',
    chambers_of_xeric: 'Chambers of Xeric', chambers_of_xeric_challenge_mode: 'CoX Challenge Mode',
    chaos_elemental: 'Chaos Elemental', chaos_fanatic: 'Chaos Fanatic',
    commander_zilyana: 'Commander Zilyana', corporeal_beast: 'Corporeal Beast',
    dagannoth_prime: 'Dagannoth Prime', dagannoth_rex: 'Dagannoth Rex', dagannoth_supreme: 'Dagannoth Supreme',
    duke_sucellus: 'Duke Sucellus', general_graardor: 'General Graardor', giant_mole: 'Giant Mole',
    grotesque_guardians: 'Grotesque Guardians', hespori: 'Hespori', kalphite_queen: 'Kalphite Queen',
    king_black_dragon: 'King Black Dragon', kraken: 'Kraken', kreearra: "Kree'arra",
    kril_tsutsaroth: "K'ril Tsutsaroth", nex: 'Nex', nightmare: 'The Nightmare',
    phosanis_nightmare: "Phosani's Nightmare", obor: 'Obor', phantom_muspah: 'Phantom Muspah',
    sarachnis: 'Sarachnis', scorpia: 'Scorpia', skotizo: 'Skotizo',
    sol_heredit: 'Sol Heredit', tempoross: 'Tempoross', the_gauntlet: 'The Gauntlet',
    the_corrupted_gauntlet: 'Corrupted Gauntlet', the_leviathan: 'The Leviathan', the_whisperer: 'The Whisperer',
    theatre_of_blood: 'Theatre of Blood', theatre_of_blood_hard_mode: 'ToB Hard Mode',
    thermonuclear_smoke_devil: 'Thermonuclear Smoke Devil', tombs_of_amascut: 'Tombs of Amascut',
    tombs_of_amascut_expert: 'ToA Expert Mode', tzkal_zuk: 'TzKal-Zuk', tztok_jad: 'TzTok-Jad',
    vardorvis: 'Vardorvis', venenatis: 'Venenatis', vetion: "Vet'ion", vorkath: 'Vorkath',
    wintertodt: 'Wintertodt', zalcano: 'Zalcano', zulrah: 'Zulrah',
    artio: 'Artio', spindel: 'Spindel', crazy_archaeologist: 'Crazy Archaeologist',
    deranged_archaeologist: 'Deranged Archaeologist', lunar_chests: 'Lunar Chests',
    scurrius: 'Scurrius', mimic: 'The Mimic',
    amoxliatl: 'Amoxliatl', the_hueycoatl: 'The Hueycoatl',
    the_royal_titans: 'The Royal Titans', shellbane_gryphon: 'Shellbane Gryphon',
  };

  const bossData = snapData.bosses || {};
  for (const [key, category] of Object.entries(BOSS_CATEGORY)) {
    const kills = bossData[key]?.kills ?? -1;
    if (kills >= 0) {
      // Store actual kill count (not binary 0/1) so UI can show "77 kc" etc.
      // total stays 1 as a sentinel meaning "this is a boss entry not an item count"
      db.upsertCollectionLog(playerId, category, BOSS_DISPLAY[key] || key, kills, 1);
    }
  }
}

// Backfill 1 year of WOM historical snapshots
async function backfillHistory(username) {
  const player = db.getPlayerByUsername(username);
  if (!player) throw new Error('Player not found in DB');

  const SKILLS = [
    'overall','attack','defence','strength','hitpoints','ranged','prayer','magic',
    'cooking','woodcutting','fletching','fishing','firemaking','crafting','smithing',
    'mining','herblore','agility','thieving','slayer','farming','runecraft','hunter','construction'
  ];

  let totalInserted = 0;
  for (const skill of SKILLS) {
    try {
      const data = await womFetch(
        `/players/${encodeURIComponent(username)}/snapshots/timeline?metric=${skill}&period=year`
      );
      if (!Array.isArray(data) || data.length === 0) { await sleep(100); continue; }
      const rows = data.map(point => ({
        player_id: player.id,
        skill,
        rank: point.data?.rank ?? null,
        level: point.data?.level ?? null,
        xp: point.data?.experience ?? null,
        snapped_at: point.createdAt,
      })).filter(r => r.snapped_at);
      db.insertSkillSnapshotsBulkIgnore(rows);
      totalInserted += rows.length;
    } catch (e) {
      console.warn(`History backfill failed for ${skill}:`, e.message);
    }
    await sleep(120); // be polite to WOM
  }
  return totalInserted;
}

// ── Health ────────────────────────────────────────────────────────────────────

app.get('/api/health', (req, res) => {
  const player = db.getDefaultPlayer();
  const lastFetch = db.getSetting('last_startup_fetch');
  const intervalHours = parseInt(db.getSetting('snapshot_interval_hours')) || 6;
  res.json({ status: 'ok', default_player: player, last_fetch: lastFetch, snapshot_interval_hours: intervalHours });
});

// ── Player ────────────────────────────────────────────────────────────────────

app.get('/api/player/default', (req, res) => {
  res.json({ player: db.getDefaultPlayer() });
});

app.get('/api/player/list', (req, res) => {
  res.json({ players: db.listPlayers() });
});

app.post('/api/player/set-default', (req, res) => {
  const { username, account_type } = req.body;
  if (!username) return res.status(400).json({ error: 'username required' });
  db.upsertPlayer(username, account_type || 'normal', null, null);
  db.setDefaultPlayer(username);
  res.json({ success: true, player: db.getPlayerByUsername(username) });
});

app.delete('/api/player/:username', (req, res) => {
  db.deletePlayer(req.params.username);
  res.json({ success: true });
});

// ── Refresh ───────────────────────────────────────────────────────────────────

app.post('/api/refresh/:username', async (req, res) => {
  try {
    const result = await refreshPlayerData(req.params.username);
    res.json({ success: true, ...result });
  } catch (e) {
    console.error('Refresh error:', e);
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/refresh/:username/history', async (req, res) => {
  try {
    const inserted = await backfillHistory(req.params.username);
    res.json({ success: true, rows_inserted: inserted });
  } catch (e) {
    console.error('History backfill error:', e);
    res.status(500).json({ error: e.message });
  }
});

// ── Skills ────────────────────────────────────────────────────────────────────

app.get('/api/skills/:username', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  res.json({ skills: db.getLatestSkills(player.id) });
});

app.get('/api/skills/:username/history', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  const skill = req.query.skill || 'overall';
  const since = periodToDate(req.query.period || 'month');
  res.json({ skill, data: db.getSkillHistory(player.id, skill, since) });
});

// ── Bosses ────────────────────────────────────────────────────────────────────

app.get('/api/bosses/:username', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  res.json({ bosses: db.getLatestBosses(player.id) });
});

app.get('/api/bosses/:username/history', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  const boss = req.query.boss;
  if (!boss) return res.status(400).json({ error: 'boss param required' });
  const since = periodToDate(req.query.period || 'month');
  res.json({ boss, data: db.getBossHistory(player.id, boss, since) });
});

// ── Collection Log ────────────────────────────────────────────────────────────

app.get('/api/collection/:username', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  const rows = db.getCollection(player.id);
  const grouped = {};
  let summaryObtained = 0, summaryTotal = 1764;
  for (const row of rows) {
    if (row.category === '_summary' || row.category === 'Summary') {
      if (row.category === '_summary') {
        summaryObtained = row.obtained;
        summaryTotal = row.total;
      }
      continue; // don't include in category display
    }
    if (!grouped[row.category]) grouped[row.category] = [];
    grouped[row.category].push({ log_name: row.log_name, obtained: row.obtained, total: row.total });
  }

  // Include per-item obtained data from RuneProfile
  const collItems = db.getCollectionItems(player.id);
  const obtainedItemNames = collItems.map(i => i.item_name);

  res.json({
    collection: grouped,
    summary: { total_obtained: summaryObtained, total_possible: summaryTotal },
    obtained_items: obtainedItemNames,
  });
});

// ── Goals ─────────────────────────────────────────────────────────────────────

const GOAL_SYSTEM_PROMPT = `You are an expert Old School RuneScape (OSRS) advisor embedded in a personal progress tracker. Your job is to analyze a player's goal and return a structured JSON response containing everything they need to achieve it.

You have deep knowledge of:
- All OSRS skill requirements, XP tables, and level thresholds
- Quest requirements (prerequisites, skill requirements, item requirements)
- Item crafting, creation, and acquisition methods
- Boss requirements (recommended stats, gear, quests unlocking access)
- The most efficient methods to achieve goals

IMPORTANT RULES:
1. Always respond with ONLY valid JSON. No prose, no markdown, no code fences.
2. If the goal is ambiguous, interpret it as the most common OSRS meaning.
3. Skill levels in requirements refer to the BASE level needed.
4. Be comprehensive but practical.

Response schema (return exactly this structure):
{
  "goal_summary": "one sentence describing the goal",
  "skill_requirements": [
    { "skill": "Crafting", "required_level": 98, "notes": "Already met (current: 99)" }
  ],
  "quest_requirements": [
    { "quest": "Monkey Madness II", "reason": "Required to craft zenyte jewellery" }
  ],
  "item_requirements": [
    { "item": "Zenyte shard", "quantity": 1, "notes": "Dropped by demonic gorillas" }
  ],
  "steps": ["Complete Monkey Madness II", "Obtain a zenyte shard from demonic gorillas", "Cut the shard into a zenyte gem (requires 89 Crafting)", "String with a gold bar and Magic spell (93 Magic required)"],
  "tips": "Any important caveats, ironman considerations, or efficiency notes",
  "difficulty": "beginner"
}
Valid difficulty values: beginner, intermediate, advanced, endgame`;

app.post('/api/goals', async (req, res) => {
  const { username, goal_text } = req.body;
  if (!username || !goal_text) return res.status(400).json({ error: 'username and goal_text required' });

  const player = db.getPlayerByUsername(username);
  if (!player) return res.status(404).json({ error: 'Player not found' });

  if (!anthropic) {
    return res.status(503).json({ error: 'Claude API key not configured. Add CLAUDE_API_KEY to your .env file.' });
  }

  // Build context from current stats
  const skills = db.getLatestSkills(player.id);
  const skillContext = skills.length
    ? skills.map(s => `${s.skill}: ${s.level || '?'}`).join(', ')
    : 'No stats loaded yet';

  const userMessage = `Player: ${username}
Account type: ${player.account_type || 'normal'}
Current stats: ${skillContext}

Goal: ${goal_text}

Return the JSON requirements to achieve this goal. Where skill requirements are already met by the player's current stats, still include them in skill_requirements but add a note "Already met (current: X)".`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1500,
      system: GOAL_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    });

    let raw = message.content[0].text;
    // Strip markdown code fences if present
    raw = raw.replace(/^```json?\n?/i, '').replace(/```\s*$/, '').trim();

    let requirements;
    try {
      requirements = JSON.parse(raw);
    } catch (parseErr) {
      requirements = { raw_text: raw, parse_error: true };
    }

    const goalId = db.insertGoal(player.id, goal_text, JSON.stringify(requirements));
    res.json({ success: true, goal_id: goalId, requirements });
  } catch (e) {
    console.error('Claude API error:', e);
    res.status(500).json({ error: 'Failed to get AI response: ' + e.message });
  }
});

app.get('/api/goals/:username', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  const goals = db.getGoals(player.id).map(g => ({
    ...g,
    requirements: g.requirements ? (() => { try { return JSON.parse(g.requirements); } catch { return { raw_text: g.requirements }; } })() : null
  }));
  res.json({ goals });
});

app.patch('/api/goals/:id', (req, res) => {
  const { status } = req.body;
  if (!['active', 'completed', 'dismissed'].includes(status)) return res.status(400).json({ error: 'invalid status' });
  db.updateGoalStatus(parseInt(req.params.id), status);
  res.json({ success: true });
});

app.delete('/api/goals/:id', (req, res) => {
  db.deleteGoal(parseInt(req.params.id));
  res.json({ success: true });
});

// ── Overview ──────────────────────────────────────────────────────────────────

app.get('/api/overview/:username', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });

  const since7d = new Date(Date.now() - 7 * 864e5).toISOString();

  // Skill gains over last 7 days
  const latestSkills = db.getLatestSkills(player.id);
  const skillGains = [];
  for (const skill of latestSkills) {
    const history = db.getSkillHistory(player.id, skill.skill, since7d);
    if (history.length >= 2) {
      const oldest = history[0];
      const newest = history[history.length - 1];
      const xpGained = (newest.xp || 0) - (oldest.xp || 0);
      if (xpGained > 0) {
        skillGains.push({
          skill: skill.skill,
          xp_gained: xpGained,
          levels_gained: (newest.level || 0) - (oldest.level || 0),
          level_now: newest.level || 0,
        });
      }
    }
  }
  skillGains.sort((a, b) => b.xp_gained - a.xp_gained);

  // Boss kill gains over last 7 days
  const latestBosses = db.getLatestBosses(player.id);
  const bossGains = [];
  for (const entry of latestBosses) {
    const history = db.getBossHistory(player.id, entry.boss, since7d);
    if (history.length >= 2) {
      const oldest = history[0];
      const newest = history[history.length - 1];
      const killsGained = (newest.kills || 0) - (oldest.kills || 0);
      if (killsGained > 0) {
        bossGains.push({ boss: entry.boss, kills_gained: killsGained, total_kills: newest.kills });
      }
    }
  }
  bossGains.sort((a, b) => b.kills_gained - a.kills_gained);

  // Collection summary
  const collRows = db.getCollection(player.id);
  const sumRow = collRows.find(r => r.category === '_summary' || r.category === 'Summary');
  const collObtained = sumRow ? sumRow.obtained : 0;
  const collPct = Math.round((collObtained / 1764) * 100);

  // Active goals
  const goals = db.getGoals(player.id).filter(g => g.status === 'active');
  const activeGoalsList = goals.slice(0, 5).map(g => {
    let diff = null;
    try { diff = JSON.parse(g.requirements || '{}').difficulty || null; } catch {}
    return { id: g.id, goal_text: g.goal_text, difficulty: diff };
  });

  // Total level from latest skills
  const totalLevel = latestSkills.find(s => s.skill === 'overall')?.level || 0;

  // Recent milestone history
  const recentMilestones = db.getMilestoneHistory(player.id, 10);

  // Active drop trackers (up to 3 for the overview widget)
  const allTrackers = db.getDropTrackers(player.id);
  const activeDrop = enrichTrackers(
    allTrackers.filter(t => t.status === 'active').slice(0, 3),
    latestBosses
  );

  res.json({
    player: {
      username: player.username,
      display_name: player.display_name,
      account_type: player.account_type,
      last_updated: player.last_updated,
      total_level: totalLevel,
    },
    week_xp_gained: skillGains.reduce((s, g) => s + g.xp_gained, 0),
    skill_gains: skillGains,
    boss_gains: bossGains,
    collection_obtained: collObtained,
    collection_pct: collPct,
    active_goals: goals.length,
    active_goals_list: activeGoalsList,
    recent_milestones: recentMilestones,
    active_drops: activeDrop,
  });
});

// ── Activity Heatmap ─────────────────────────────────────────────────────────

app.get('/api/heatmap/:username', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });

  const since = periodToDate('year');
  const snapshots = db.getSkillHistory(player.id, 'overall', since);

  // Walk consecutive snapshot pairs, accumulate XP deltas per local date
  const dayMap = new Map();
  for (let i = 1; i < snapshots.length; i++) {
    const prev = snapshots[i - 1];
    const curr = snapshots[i];
    const delta = (curr.xp || 0) - (prev.xp || 0);
    if (delta <= 0) continue;
    // 'sv' locale gives YYYY-MM-DD in local time
    const date = new Date(curr.snapped_at).toLocaleDateString('sv');
    dayMap.set(date, (dayMap.get(date) || 0) + delta);
  }

  // Build a 365-day array ending today
  const today = new Date();
  const days = [];
  for (let i = 364; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toLocaleDateString('sv');
    days.push({ date: dateStr, xp_gained: dayMap.get(dateStr) || 0 });
  }

  const activeDays = days.filter(d => d.xp_gained > 0).length;
  const bestDayXp = days.reduce((max, d) => Math.max(max, d.xp_gained), 0);

  res.json({ days, total_active_days: activeDays, best_day_xp: bestDayXp });
});

// ── Drop Trackers ─────────────────────────────────────────────────────────────

function enrichTrackers(trackers, latestBosses) {
  const kcMap = Object.fromEntries(latestBosses.map(b => [b.boss, b.kills || 0]));
  return trackers.map(t => {
    const kcGained = Math.max(0, (kcMap[t.boss_key] || 0) - t.baseline_kc);
    const prob = t.drop_rate > 0 ? 1 - Math.pow(1 - 1 / t.drop_rate, kcGained) : 0;
    return { ...t, kc_gained: kcGained, probability: prob };
  });
}

app.get('/api/drops/:username', (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  const trackers = db.getDropTrackers(player.id);
  const enriched = enrichTrackers(trackers, db.getLatestBosses(player.id));
  res.json({ trackers: enriched });
});

app.post('/api/drops', (req, res) => {
  const { username, boss_key, item_name, drop_rate } = req.body;
  if (!username || !boss_key || !item_name || !drop_rate)
    return res.status(400).json({ error: 'username, boss_key, item_name, drop_rate required' });
  const player = db.getPlayerByUsername(username);
  if (!player) return res.status(404).json({ error: 'Player not found' });
  const latestBosses = db.getLatestBosses(player.id);
  const bossSnap = latestBosses.find(b => b.boss === boss_key);
  const baselineKc = bossSnap ? (bossSnap.kills || 0) : 0;
  const id = db.insertDropTracker(player.id, boss_key, item_name, parseInt(drop_rate), baselineKc);
  res.json({ success: true, id, baseline_kc: baselineKc });
});

app.patch('/api/drops/:id', (req, res) => {
  db.markDropReceived(parseInt(req.params.id));
  res.json({ success: true });
});

app.delete('/api/drops/:id', (req, res) => {
  db.deleteDropTracker(parseInt(req.params.id));
  res.json({ success: true });
});

// ── Goal Suggestions ──────────────────────────────────────────────────────────

const SUGGESTION_SYSTEM_PROMPT = `You are an expert Old School RuneScape advisor. Analyze the player's current stats and suggest exactly 3 personalised next goals.

Rules:
1. Always respond with ONLY valid JSON — no prose, no markdown, no code fences.
2. Tailor suggestions to the player's actual level ranges. Don't suggest 99 skills to a low-level player.
3. For ironman accounts: never suggest buying from the Grand Exchange or player trading.
4. Each suggestion should be achievable within a reasonable play session or short-term goal.
5. Vary the suggestions: aim for a mix of skilling, bossing, and progression.
6. Avoid suggesting goals the player already has active.

Response schema (return exactly this structure):
[
  {
    "title": "Short goal title (max 8 words)",
    "description": "One sentence explaining why this goal is good for this player right now.",
    "goal_text": "The goal as the player would type it (used to auto-submit)",
    "difficulty": "beginner"
  }
]
Valid difficulty values: beginner, intermediate, advanced, endgame`;

app.get('/api/goals/:username/suggestions', async (req, res) => {
  const player = db.getPlayerByUsername(req.params.username);
  if (!player) return res.status(404).json({ error: 'Player not found' });

  if (!anthropic) return res.status(503).json({ error: 'Claude API key not configured.' });

  const skills = db.getLatestSkills(player.id);
  const bosses = db.getLatestBosses(player.id);
  const activeGoals = db.getGoals(player.id).filter(g => g.status === 'active');

  const skillCtx = skills.length
    ? skills.map(s => `${s.skill}: ${s.level || 1}`).join(', ')
    : 'No stats yet';

  const bossCtx = bosses.filter(b => b.kills > 0)
    .map(b => `${b.boss}: ${b.kills} kc`)
    .join(', ') || 'No boss kills yet';

  const activeCtx = activeGoals.map(g => g.goal_text).join('; ') || 'none';

  const userMessage = `Player: ${player.display_name || player.username}
Account type: ${player.account_type || 'normal'}
Current skill levels: ${skillCtx}
Boss kill counts (non-zero only): ${bossCtx}
Currently active goals (do not suggest these again): ${activeCtx}

Suggest exactly 3 personalised next goals for this player. Return only the JSON array.`;

  try {
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 800,
      system: SUGGESTION_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
    });

    let raw = message.content[0].text.replace(/^```json?\n?/i, '').replace(/```\s*$/, '').trim();
    let suggestions;
    try {
      suggestions = JSON.parse(raw);
      if (!Array.isArray(suggestions)) suggestions = [suggestions];
      suggestions = suggestions.slice(0, 3);
    } catch {
      return res.status(500).json({ error: 'Failed to parse AI suggestions' });
    }
    res.json({ suggestions });
  } catch (e) {
    console.error('Suggestions error:', e);
    res.status(500).json({ error: 'Failed to get suggestions: ' + e.message });
  }
});

// ── Settings ──────────────────────────────────────────────────────────────────

app.get('/api/settings', (req, res) => {
  res.json({
    default_username: db.getSetting('default_username'),
    snapshot_interval_hours: db.getSetting('snapshot_interval_hours'),
    last_startup_fetch: db.getSetting('last_startup_fetch'),
  });
});

app.patch('/api/settings', (req, res) => {
  const { key, value } = req.body;
  if (!key) return res.status(400).json({ error: 'key required' });
  db.setSetting(key, value);
  res.json({ success: true });
});

// ── Cron ──────────────────────────────────────────────────────────────────────

cron.schedule('0 */6 * * *', async () => {
  const player = db.getDefaultPlayer();
  if (!player) return;
  console.log(`[cron] Snapshotting ${player.username}...`);
  try {
    const result = await refreshPlayerData(player.username);
    console.log('[cron] Snapshot complete.');
    if (result.milestones?.length) {
      result.milestones.forEach(m => console.log('[milestone]', m.message));
    }
  } catch (e) {
    console.error('[cron] Snapshot failed:', e.message);
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🗡️  OSRS Tracker running at http://localhost:${PORT}\n`);
  if (!anthropic) console.warn('⚠️  Claude API key not set — Goal Advisor will be disabled until you add it to .env\n');
});
