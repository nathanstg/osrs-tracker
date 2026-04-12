import { playClick, toggleSound, isSoundEnabled } from './sound.js';
import { renderOverview } from './pages/overview.js';
import { renderSkills } from './pages/skills.js';
import { renderBosses } from './pages/bosses.js';
import { renderCollection } from './pages/collection.js';
import { renderGoals } from './pages/goals.js';
import { renderDrops } from './pages/drops.js';

let currentUsername = null;
let activeTab = 'overview';

// ── Utils ─────────────────────────────────────────────────────────────────────

export function formatNumber(n) {
  if (n == null || n < 0) return '—';
  return Number(n).toLocaleString();
}

export function formatXP(n) {
  if (n == null || n < 0) return '—';
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}

export function timeAgo(iso) {
  if (!iso) return 'never';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 2) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 3500);
}

export function setLoading(on, msg = 'Loading...') {
  const overlay = document.getElementById('loading-overlay');
  const text = document.getElementById('loading-text');
  overlay.classList.toggle('hidden', !on);
  if (text) text.textContent = msg;
}

export function getCurrentUsername() { return currentUsername; }

// ── API helpers ───────────────────────────────────────────────────────────────

export async function apiFetch(path, opts = {}) {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...opts });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

// ── Tab routing ───────────────────────────────────────────────────────────────

async function renderTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  const content = document.getElementById('app-content');
  content.innerHTML = '<div class="loading-inline">Loading...</div>';
  try {
    switch (tab) {
      case 'overview':   await renderOverview(currentUsername, content); break;
      case 'skills':     await renderSkills(currentUsername, content); break;
      case 'bosses':     await renderBosses(currentUsername, content); break;
      case 'collection': await renderCollection(currentUsername, content); break;
      case 'goals':      await renderGoals(currentUsername, content); break;
      case 'drops':      await renderDrops(currentUsername, content); break;
    }
  } catch (e) {
    content.innerHTML = `<div class="error-state">Failed to load: ${e.message}</div>`;
  }
}

// ── Username setup ────────────────────────────────────────────────────────────

async function saveUsername(username, accountType) {
  if (!username.trim()) return;
  setLoading(true, 'Saving player...');
  try {
    await apiFetch('/api/player/set-default', {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), account_type: accountType }),
    });
    currentUsername = username.trim();
    document.getElementById('username-input').value = currentUsername;
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');
    await doRefresh(true);
  } catch (e) {
    showToast('Error saving player: ' + e.message, 'error');
    setLoading(false);
  }
}

async function doRefresh(isFirstTime = false) {
  if (!currentUsername) return;
  setLoading(true, isFirstTime ? 'Fetching your stats...' : 'Refreshing...');
  try {
    const result = await apiFetch(`/api/refresh/${encodeURIComponent(currentUsername)}`, { method: 'POST' });
    document.getElementById('last-updated').textContent = 'Updated just now';

    if (isFirstTime) {
      showToast('Backfilling 1 year of history from Wise Old Man...', 'info');
      apiFetch(`/api/refresh/${encodeURIComponent(currentUsername)}/history`, { method: 'POST' })
        .then(() => showToast('Historical data loaded!', 'success'))
        .catch(e => console.warn('History backfill:', e.message));
    } else {
      const milestones = result?.milestones || [];
      if (milestones.length > 0) {
        milestones.forEach((m, i) => {
          setTimeout(() => showToast(m.message, 'success'), i * 1800);
        });
      } else {
        showToast('Stats updated!', 'success');
      }
    }

    await renderTab(activeTab);
  } catch (e) {
    showToast('Refresh failed: ' + e.message, 'error');
  } finally {
    setLoading(false);
  }
}

// ── Init ──────────────────────────────────────────────────────────────────────

async function init() {
  // Sound toggle
  const soundBtn = document.getElementById('sound-btn');
  const updateSoundBtn = () => { soundBtn.textContent = isSoundEnabled() ? '🔉' : '🔇'; };
  updateSoundBtn();
  soundBtn.addEventListener('click', () => { toggleSound(); updateSoundBtn(); });

  // Tab buttons
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => { playClick(); renderTab(btn.dataset.tab); });
  });

  // Refresh button
  document.getElementById('refresh-btn').addEventListener('click', () => { playClick(); doRefresh(false); });

  // Username save on enter or blur
  const usernameInput = document.getElementById('username-input');
  const accountTypeSelect = document.getElementById('account-type');
  usernameInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') saveUsername(usernameInput.value, accountTypeSelect.value);
  });
  document.getElementById('save-username-btn').addEventListener('click', () => {
    playClick();
    saveUsername(usernameInput.value, accountTypeSelect.value);
  });

  // Setup screen save button
  document.getElementById('setup-save-btn').addEventListener('click', () => {
    const u = document.getElementById('setup-username').value;
    const t = document.getElementById('setup-account-type').value;
    saveUsername(u, t);
  });
  document.getElementById('setup-username').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const u = document.getElementById('setup-username').value;
      const t = document.getElementById('setup-account-type').value;
      saveUsername(u, t);
    }
  });

  // Check health / existing player
  try {
    const health = await apiFetch('/api/health');
    const player = health.default_player;

    if (!player || !player.username) {
      document.getElementById('setup-screen').classList.remove('hidden');
      document.getElementById('main-app').classList.add('hidden');
      setLoading(false);
      return;
    }

    currentUsername = player.username;
    document.getElementById('username-input').value = currentUsername;
    document.getElementById('account-type').value = player.account_type || 'normal';
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');

    // Check if data is stale
    const lastFetch = health.last_fetch;
    const intervalMs = (health.snapshot_interval_hours || 6) * 3600 * 1000;
    const isStale = !lastFetch || (Date.now() - new Date(lastFetch).getTime()) > intervalMs;

    if (lastFetch) {
      document.getElementById('last-updated').textContent = `Updated ${timeAgo(lastFetch)}`;
    }

    if (isStale) {
      await doRefresh(false);
    } else {
      setLoading(false);
      await renderTab('skills');
    }
  } catch (e) {
    setLoading(false);
    showToast('Could not connect to server', 'error');
  }
}

document.addEventListener('DOMContentLoaded', init);
