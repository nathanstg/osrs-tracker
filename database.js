// Simple JSON file-based database — no native dependencies
const path = require('path');
const fs   = require('fs');

const dataDir = path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });

const DB_FILE = path.join(dataDir, 'tracker.json');

// ── Load / Save ───────────────────────────────────────────────────────────────

function load() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function save(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function getDB() {
  const db = load() || {};
  return {
    players:           db.players           || [],
    skill_snapshots:   db.skill_snapshots   || [],
    boss_snapshots:    db.boss_snapshots    || [],
    collection_log:    db.collection_log    || [],
    collection_items:  db.collection_items  || [],
    goals:             db.goals             || [],
    drop_trackers:     db.drop_trackers     || [],
    milestone_history: db.milestone_history || [],
    settings: db.settings || {
      default_username:       '',
      snapshot_interval_hours: '6',
      last_startup_fetch:     '',
    },
    _nextId: db._nextId || { players: 1, skills: 1, bosses: 1, collection: 1, goals: 1 },
  };
}

function nextId(db, table) {
  const id = db._nextId[table] || 1;
  db._nextId[table] = id + 1;
  return id;
}

function now() { return new Date().toISOString(); }

// ── Init (no-op for JSON, just ensures file exists) ───────────────────────────

function initDB() {
  if (!load()) save(getDB());
}

// ── Players ───────────────────────────────────────────────────────────────────

function getDefaultPlayer() {
  return getDB().players.find(p => p.is_default === 1) || null;
}

function getPlayerByUsername(username) {
  return getDB().players.find(p => p.username.toLowerCase() === username.toLowerCase()) || null;
}

function upsertPlayer(username, accountType, womId, displayName) {
  const db = getDB();
  const idx = db.players.findIndex(p => p.username.toLowerCase() === username.toLowerCase());
  if (idx >= 0) {
    const p = db.players[idx];
    p.account_type  = accountType  || p.account_type;
    p.wom_id        = womId        || p.wom_id;
    p.display_name  = displayName  || p.display_name;
    p.last_updated  = now();
    save(db);
    return p.id;
  } else {
    const id = nextId(db, 'players');
    db.players.push({
      id,
      username,
      account_type: accountType || 'normal',
      wom_id:       womId       || null,
      display_name: displayName || username,
      is_default:   0,
      last_updated: null,
      created_at:   now(),
    });
    save(db);
    return id;
  }
}

function setDefaultPlayer(username) {
  const db = getDB();
  db.players.forEach(p => { p.is_default = 0; });
  const p = db.players.find(p => p.username.toLowerCase() === username.toLowerCase());
  if (p) p.is_default = 1;
  db.settings.default_username = username;
  save(db);
}

function listPlayers() {
  return [...getDB().players].sort((a, b) => b.is_default - a.is_default);
}

function deletePlayer(username) {
  const db = getDB();
  const player = db.players.find(p => p.username.toLowerCase() === username.toLowerCase());
  if (!player) return;
  db.players          = db.players.filter(p => p.id !== player.id);
  db.skill_snapshots  = db.skill_snapshots.filter(s => s.player_id !== player.id);
  db.boss_snapshots   = db.boss_snapshots.filter(s => s.player_id !== player.id);
  db.collection_log   = db.collection_log.filter(c => c.player_id !== player.id);
  db.goals            = db.goals.filter(g => g.player_id !== player.id);
  db.drop_trackers    = (db.drop_trackers || []).filter(t => t.player_id !== player.id);
  db.milestone_history = (db.milestone_history || []).filter(m => m.player_id !== player.id);
  save(db);
}

// ── Skill Snapshots ───────────────────────────────────────────────────────────

function insertSkillSnapshotsBulk(rows) {
  const db = getDB();
  for (const r of rows) {
    db.skill_snapshots.push({
      id: nextId(db, 'skills'),
      player_id:  r.player_id,
      skill:      r.skill,
      rank:       r.rank,
      level:      r.level,
      xp:         r.xp,
      snapped_at: r.snapped_at,
    });
  }
  save(db);
}

function insertSkillSnapshotsBulkIgnore(rows) {
  const db = getDB();
  for (const r of rows) {
    const exists = db.skill_snapshots.some(
      s => s.player_id === r.player_id && s.skill === r.skill && s.snapped_at === r.snapped_at
    );
    if (!exists) {
      db.skill_snapshots.push({
        id: nextId(db, 'skills'),
        player_id:  r.player_id,
        skill:      r.skill,
        rank:       r.rank,
        level:      r.level,
        xp:         r.xp,
        snapped_at: r.snapped_at,
      });
    }
  }
  save(db);
}

function getLatestSkills(playerId) {
  const db = getDB();
  const bySkill = {};
  for (const s of db.skill_snapshots) {
    if (s.player_id !== playerId) continue;
    if (!bySkill[s.skill] || s.snapped_at > bySkill[s.skill].snapped_at) {
      bySkill[s.skill] = s;
    }
  }
  return Object.values(bySkill).sort((a, b) => a.skill.localeCompare(b.skill));
}

function getSkillHistory(playerId, skill, since) {
  return getDB().skill_snapshots
    .filter(s => s.player_id === playerId && s.skill === skill && s.snapped_at >= since)
    .sort((a, b) => a.snapped_at.localeCompare(b.snapped_at));
}

// ── Boss Snapshots ────────────────────────────────────────────────────────────

function insertBossSnapshotsBulk(rows) {
  const db = getDB();
  for (const r of rows) {
    db.boss_snapshots.push({
      id: nextId(db, 'bosses'),
      player_id:  r.player_id,
      boss:       r.boss,
      rank:       r.rank,
      kills:      r.kills,
      snapped_at: r.snapped_at,
    });
  }
  save(db);
}

function getLatestBosses(playerId) {
  const db = getDB();
  const byBoss = {};
  for (const b of db.boss_snapshots) {
    if (b.player_id !== playerId) continue;
    if (!byBoss[b.boss] || b.snapped_at > byBoss[b.boss].snapped_at) {
      byBoss[b.boss] = b;
    }
  }
  return Object.values(byBoss).sort((a, b) => (b.kills || 0) - (a.kills || 0));
}

function getBossHistory(playerId, boss, since) {
  return getDB().boss_snapshots
    .filter(b => b.player_id === playerId && b.boss === boss && b.snapped_at >= since)
    .sort((a, b) => a.snapped_at.localeCompare(b.snapped_at));
}

// ── Collection Log ────────────────────────────────────────────────────────────

function upsertCollectionLog(playerId, category, logName, obtained, total) {
  const db = getDB();
  const idx = db.collection_log.findIndex(c => c.player_id === playerId && c.log_name === logName);
  if (idx >= 0) {
    db.collection_log[idx] = { ...db.collection_log[idx], category, obtained, total, fetched_at: now() };
  } else {
    db.collection_log.push({ id: nextId(db, 'collection'), player_id: playerId, category, log_name: logName, obtained, total, fetched_at: now() });
  }
  save(db);
}

function getCollection(playerId) {
  return getDB().collection_log
    .filter(c => c.player_id === playerId)
    .sort((a, b) => a.log_name.localeCompare(b.log_name));
}

// ── Collection Items (RuneProfile per-item obtained data) ─────────────────────

function upsertCollectionItems(playerId, items) {
  // items: array of { id, name, quantity, obtainedAt }
  const db = getDB();
  // Replace all items for this player
  db.collection_items = db.collection_items.filter(c => c.player_id !== playerId);
  for (const item of items) {
    db.collection_items.push({
      player_id:   playerId,
      item_id:     item.id,
      item_name:   item.name,
      quantity:    item.quantity,
      obtained_at: item.obtainedAt || null,
    });
  }
  save(db);
}

function getCollectionItems(playerId) {
  return getDB().collection_items.filter(c => c.player_id === playerId);
}

// ── Goals ─────────────────────────────────────────────────────────────────────

function insertGoal(playerId, goalText, requirementsJson) {
  const db = getDB();
  const id = nextId(db, 'goals');
  db.goals.push({ id, player_id: playerId, goal_text: goalText, requirements: requirementsJson, status: 'active', created_at: now(), completed_at: null });
  save(db);
  return id;
}

function getGoals(playerId) {
  return [...getDB().goals.filter(g => g.player_id === playerId)]
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function updateGoalStatus(goalId, status) {
  const db = getDB();
  const goal = db.goals.find(g => g.id === goalId);
  if (goal) {
    goal.status       = status;
    goal.completed_at = status === 'completed' ? now() : null;
    save(db);
  }
}

function deleteGoal(goalId) {
  const db = getDB();
  db.goals = db.goals.filter(g => g.id !== goalId);
  save(db);
}

// ── Drop Trackers ─────────────────────────────────────────────────────────────

function insertDropTracker(playerId, bossKey, itemName, dropRate, baselineKc) {
  const db = getDB();
  db.drop_trackers = db.drop_trackers || [];
  db._nextId.drops = db._nextId.drops || 1;
  const id = nextId(db, 'drops');
  db.drop_trackers.push({
    id, player_id: playerId, boss_key: bossKey, item_name: itemName,
    drop_rate: dropRate, baseline_kc: baselineKc, status: 'active',
    created_at: now(), received_at: null,
  });
  save(db);
  return id;
}

function getDropTrackers(playerId) {
  const db = getDB();
  db.drop_trackers = db.drop_trackers || [];
  return db.drop_trackers
    .filter(t => t.player_id === playerId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function markDropReceived(trackerId) {
  const db = getDB();
  db.drop_trackers = db.drop_trackers || [];
  const t = db.drop_trackers.find(t => t.id === trackerId);
  if (t) { t.status = 'received'; t.received_at = now(); save(db); }
}

function deleteDropTracker(trackerId) {
  const db = getDB();
  db.drop_trackers = db.drop_trackers || [];
  db.drop_trackers = db.drop_trackers.filter(t => t.id !== trackerId);
  save(db);
}

// ── Milestone History ─────────────────────────────────────────────────────────

function insertMilestone(playerId, type, message, achievedAt) {
  const db = getDB();
  db.milestone_history = db.milestone_history || [];
  db._nextId.milestones = db._nextId.milestones || 1;
  const id = nextId(db, 'milestones');
  db.milestone_history.push({ id, player_id: playerId, type, message, achieved_at: achievedAt });
  save(db);
  return id;
}

function getMilestoneHistory(playerId, limit = 20) {
  const db = getDB();
  db.milestone_history = db.milestone_history || [];
  return db.milestone_history
    .filter(m => m.player_id === playerId)
    .sort((a, b) => b.achieved_at.localeCompare(a.achieved_at))
    .slice(0, limit);
}

// ── Settings ──────────────────────────────────────────────────────────────────

function getSetting(key) {
  return getDB().settings[key] ?? null;
}

function setSetting(key, value) {
  const db = getDB();
  db.settings[key] = String(value);
  save(db);
}

module.exports = {
  initDB,
  getDefaultPlayer, getPlayerByUsername, upsertPlayer, setDefaultPlayer, listPlayers, deletePlayer,
  insertSkillSnapshotsBulk, insertSkillSnapshotsBulkIgnore, getLatestSkills, getSkillHistory,
  insertBossSnapshotsBulk, getLatestBosses, getBossHistory,
  upsertCollectionLog, getCollection,
  upsertCollectionItems, getCollectionItems,
  insertGoal, getGoals, updateGoalStatus, deleteGoal,
  insertDropTracker, getDropTrackers, markDropReceived, deleteDropTracker,
  insertMilestone, getMilestoneHistory,
  getSetting, setSetting,
};
