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
const USER_AGENT = 'OSRS-Tracker/1.0 (personal progress tracker)';

// ── Helpers ───────────────────────────────────────────────────────────────────

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function periodToDate(period) {
  const now = new Date();
  switch (period) {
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

  // Build collection log from WOM data we already have
  parseWomCollection(playerId, latestSnapshot.data);

  db.setSetting('last_startup_fetch', new Date().toISOString());
  return { playerId, snappedAt, skills: skillRows.length, bosses: bossRows.length };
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

  // ── Boss log status — derived from boss kills we already store ────────────
  const BOSS_CATEGORY = {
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
  };

  const bossData = snapData.bosses || {};
  for (const [key, category] of Object.entries(BOSS_CATEGORY)) {
    const kills = bossData[key]?.kills ?? -1;
    if (kills >= 0) {
      db.upsertCollectionLog(playerId, category, BOSS_DISPLAY[key] || key, kills > 0 ? 1 : 0, 1);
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
  res.json({ collection: grouped, summary: { total_obtained: summaryObtained, total_possible: summaryTotal } });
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
    await refreshPlayerData(player.username);
    console.log('[cron] Snapshot complete.');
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
