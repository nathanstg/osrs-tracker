import { apiFetch, showToast, formatNumber } from '../app.js';
import { BOSSES } from '../constants.js';

const BOSS_DISPLAY = Object.fromEntries(BOSSES.map(b => [b.key, b.display]));

export async function renderDrops(username, container) {
  container.innerHTML = '<div class="loading-inline">Loading drop trackers...</div>';

  const { trackers } = await apiFetch(`/api/drops/${encodeURIComponent(username)}`);
  const active   = trackers.filter(t => t.status === 'active');
  const received = trackers.filter(t => t.status === 'received');

  container.innerHTML = `
    <div class="drops-page">

      <!-- Add tracker form -->
      <div class="drop-form">
        <select id="drop-boss-select">
          <option value="">Select boss...</option>
          ${BOSSES.map(b => `<option value="${b.key}">${b.display}</option>`).join('')}
        </select>
        <input id="drop-item-input" type="text" placeholder="Item name (e.g. Tanzanite Fang)" maxlength="60">
        <input id="drop-rate-input" type="text" placeholder="Drop rate (e.g. 1/512 or 512)" maxlength="20">
        <button class="btn-add" id="drop-add-btn">Add Tracker</button>
      </div>

      <!-- Active trackers -->
      <div class="drop-cards" id="drop-active-cards">
        ${active.length === 0
          ? '<p class="ov-empty">No active drop trackers. Add one above to start hunting!</p>'
          : active.map(t => cardHTML(t)).join('')
        }
      </div>

      <!-- Received trackers -->
      ${received.length > 0 ? `
        <div class="drop-received-section">
          <button class="drop-received-toggle" id="drop-received-toggle">
            Show received drops (${received.length})
          </button>
          <div class="drop-cards hidden" id="drop-received-cards">
            ${received.map(t => cardHTML(t, true)).join('')}
          </div>
        </div>
      ` : ''}

    </div>
  `;

  // Add tracker
  document.getElementById('drop-add-btn').addEventListener('click', async () => {
    const bossKey  = document.getElementById('drop-boss-select').value;
    const itemName = document.getElementById('drop-item-input').value.trim();
    const rateRaw  = document.getElementById('drop-rate-input').value.trim();

    if (!bossKey)  { showToast('Please select a boss', 'error'); return; }
    if (!itemName) { showToast('Please enter an item name', 'error'); return; }
    if (!rateRaw)  { showToast('Please enter a drop rate', 'error'); return; }

    const dropRate = rateRaw.includes('/') ? parseInt(rateRaw.split('/')[1]) : parseInt(rateRaw);
    if (!dropRate || dropRate < 1) { showToast('Invalid drop rate', 'error'); return; }

    try {
      const { baseline_kc } = await apiFetch('/api/drops', {
        method: 'POST',
        body: JSON.stringify({ username, boss_key: bossKey, item_name: itemName, drop_rate: dropRate }),
      });
      showToast(`Tracker started at ${formatNumber(baseline_kc)} KC`, 'success');
      await renderDrops(username, container);
    } catch (e) {
      showToast('Failed: ' + e.message, 'error');
    }
  });

  // Got it buttons
  container.querySelectorAll('.btn-got-it').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/drops/${btn.dataset.id}`, { method: 'PATCH' });
        showToast('Congrats on the drop!', 'success');
        await renderDrops(username, container);
      } catch (e) {
        showToast('Failed: ' + e.message, 'error');
      }
    });
  });

  // Remove buttons
  container.querySelectorAll('.btn-remove').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/drops/${btn.dataset.id}`, { method: 'DELETE' });
        showToast('Tracker removed', 'info');
        await renderDrops(username, container);
      } catch (e) {
        showToast('Failed: ' + e.message, 'error');
      }
    });
  });

  // Toggle received section
  const toggle = document.getElementById('drop-received-toggle');
  if (toggle) {
    toggle.addEventListener('click', () => {
      const cards = document.getElementById('drop-received-cards');
      const hidden = cards.classList.toggle('hidden');
      toggle.textContent = hidden
        ? `Show received drops (${received.length})`
        : `Hide received drops`;
    });
  }
}

function cardHTML(t, isReceived = false) {
  const bossName  = BOSS_DISPLAY[t.boss_key] || t.boss_key;
  const kcGained  = t.kc_gained || 0;
  const prob      = t.probability || 0;
  const probPct   = Math.round(prob * 100);
  const barFill   = Math.min(kcGained / t.drop_rate, 1) * 100;

  let barClass = 'prob-normal';
  if (kcGained >= t.drop_rate * 2) barClass = 'prob-very-dry';
  else if (kcGained >= t.drop_rate) barClass = 'prob-dry';

  const kcLabel = kcGained < t.drop_rate
    ? `${formatNumber(t.drop_rate - kcGained)} KC to average`
    : `${formatNumber(kcGained - t.drop_rate)} KC over average`;

  return `
    <div class="drop-card${isReceived ? ' received' : ''}">
      <div class="drop-card-header">
        <span class="drop-card-title">${escHtml(bossName)} &rarr; ${escHtml(t.item_name)}</span>
        <span class="drop-card-rate">1 / ${formatNumber(t.drop_rate)}</span>
      </div>
      <div class="drop-card-kc">${formatNumber(kcGained)} KC tracked</div>
      <div class="drop-prob-bar-wrap">
        <div class="drop-prob-bar">
          <div class="drop-prob-fill ${barClass}" style="width:${barFill}%"></div>
        </div>
      </div>
      <div class="drop-prob-label">
        <span>${kcLabel}</span>
        <span>${probPct}% chance</span>
      </div>
      ${isReceived ? `
        <div class="drop-card-actions">
          <button class="btn-remove" data-id="${t.id}">Remove</button>
        </div>
      ` : `
        <div class="drop-card-actions">
          <button class="btn-got-it" data-id="${t.id}">Got it</button>
          <button class="btn-remove" data-id="${t.id}">Remove</button>
        </div>
      `}
    </div>
  `;
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
