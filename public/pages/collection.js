import { apiFetch } from '../app.js';
import { COLLECTION_DATA } from '../constants.js';

const CATEGORY_ORDER = ['Bosses', 'Raids', 'GWD', 'DKs', 'Clues', 'Minigames', 'Other'];

let activeCategory = null;
let expandedCard = null;

export async function renderCollection(username, container) {
  const { collection, summary } = await apiFetch(`/api/collection/${encodeURIComponent(username)}`);

  const hasData = summary.total_possible > 0 || Object.keys(collection).length > 0;
  if (!hasData) {
    container.innerHTML = `
      <div class="col-log-page">
        <div class="empty-state">
          <p>Collection log data not available yet.</p>
          <p style="color:#888;font-size:0.9rem;margin-top:0.5rem">Refresh your stats to load data from Wise Old Man.</p>
        </div>
      </div>`;
    return;
  }

  const summaryPct = summary.total_possible > 0
    ? Math.round((summary.total_obtained / summary.total_possible) * 100) : 0;

  // Build ordered category list
  const allCats = Object.keys(collection);
  const orderedCats = [...CATEGORY_ORDER.filter(c => allCats.includes(c)), ...allCats.filter(c => !CATEGORY_ORDER.includes(c))];

  if (!activeCategory || !orderedCats.includes(activeCategory)) {
    activeCategory = orderedCats[0] || null;
  }

  const catCounts = {};
  for (const cat of orderedCats) {
    const entries = collection[cat] || [];
    catCounts[cat] = { obtained: entries.filter(e => e.obtained > 0).length, total: entries.length };
  }

  container.innerHTML = `
    <div class="col-log-page">

      <!-- Top summary bar -->
      <div class="col-summary-bar">
        <div class="col-summary-left">
          <span class="col-summary-title">Collection Log</span>
          <span class="col-summary-count">${summary.total_obtained.toLocaleString()} <span class="col-summary-sep">/</span> ${summary.total_possible.toLocaleString()} unique</span>
        </div>
        <div class="col-summary-right">
          <div class="col-summary-progress">
            <div class="col-summary-fill" style="width:${summaryPct}%"></div>
          </div>
          <span class="col-summary-pct">${summaryPct}%</span>
        </div>
      </div>

      <!-- Two-panel layout -->
      <div class="col-layout">

        <!-- Left sidebar: category tabs -->
        <div class="col-sidebar">
          ${orderedCats.map(cat => {
            const cc = catCounts[cat];
            const pct = cc.total > 0 ? Math.round((cc.obtained / cc.total) * 100) : 0;
            const pctClass = pct === 0 ? 'none' : pct === 100 ? 'full' : 'partial';
            return `
              <button class="col-cat-btn ${cat === activeCategory ? 'active' : ''} ${pctClass}" data-cat="${escHtml(cat)}">
                <span class="col-cat-name">${escHtml(cat)}</span>
                <span class="col-cat-count">${cc.obtained}/${cc.total}</span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- Right panel: content grid -->
        <div class="col-panel" id="col-panel">
          ${renderPanel(activeCategory, collection[activeCategory] || [], expandedCard)}
        </div>

      </div>
    </div>
  `;

  // Category tab clicks
  container.querySelectorAll('.col-cat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      expandedCard = null;
      container.querySelectorAll('.col-cat-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === activeCategory));
      document.getElementById('col-panel').innerHTML = renderPanel(activeCategory, collection[activeCategory] || [], null);
      bindPanelClicks(collection);
    });
  });

  bindPanelClicks(collection);
}

function renderPanel(category, entries, expandedName) {
  if (!entries.length) return '<p class="col-empty">No data for this category.</p>';

  const isClues = category === 'Clues';

  return `
    <div class="col-grid">
      ${entries.map(entry => {
        const data = COLLECTION_DATA[entry.log_name];
        const hasKills = entry.obtained > 0;
        const isExpanded = expandedName === entry.log_name;
        const imgUrl = data?.image || '';

        let badge = '';
        if (isClues) {
          badge = `<span class="col-card-badge ${hasKills ? 'gold' : 'red'}">${entry.obtained} done</span>`;
        } else {
          const kcLabel = entry.obtained > 0 ? `${entry.obtained.toLocaleString()} kc` : '0 kc';
          badge = `<span class="col-card-badge ${hasKills ? 'gold' : 'red'}">${kcLabel}</span>`;
        }

        return `
          <div class="col-card ${hasKills ? 'active' : 'inactive'} ${isExpanded ? 'expanded' : ''}" data-name="${escHtml(entry.log_name)}">
            <div class="col-card-inner">
              ${imgUrl
                ? `<img src="${imgUrl}" class="col-card-img ${hasKills ? '' : 'greyscale'}" alt="${escHtml(entry.log_name)}" loading="lazy" onerror="this.style.display='none'">`
                : `<div class="col-card-img-placeholder"></div>`
              }
              ${badge}
              <div class="col-card-name">${escHtml(entry.log_name)}</div>
            </div>

            ${isExpanded ? renderExpanded(entry, data, isClues) : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderExpanded(entry, data, isClues) {
  const hasKills = entry.obtained > 0;

  if (isClues) {
    return `
      <div class="col-expanded">
        <div class="col-exp-row">
          <div class="col-exp-stat">
            <span class="col-exp-label">Completions</span>
            <span class="col-exp-value">${entry.obtained.toLocaleString()}</span>
          </div>
          <div class="col-exp-stat">
            <span class="col-exp-label">Unique rewards available</span>
            <span class="col-exp-value">${entry.total}</span>
          </div>
        </div>
        <p class="col-exp-note">Individual clue reward tracking requires the RuneLite Collection Log plugin.</p>
      </div>
    `;
  }

  const uniques = data?.uniques || [];
  const kcText = entry.obtained > 0 ? `${entry.obtained.toLocaleString()} kc` : 'Not killed';

  return `
    <div class="col-expanded">
      <div class="col-exp-row">
        <div class="col-exp-stat">
          <span class="col-exp-label">Kill Count</span>
          <span class="col-exp-value ${hasKills ? 'text-gold' : 'text-dim'}">${kcText}</span>
        </div>
        ${hasKills
          ? '<span class="col-exp-killed-badge">✓ Visited</span>'
          : '<span class="col-exp-zero-badge">✗ Never killed</span>'
        }
      </div>

      ${uniques.length ? `
        <div class="col-exp-droptable-header">
          <span class="col-exp-label">Notable Drop Table</span>
          ${hasKills
            ? '<span class="col-exp-hint">You have kills here — check your in-game log for exact items obtained</span>'
            : '<span class="col-exp-hint">Kill this boss to start unlocking its collection log</span>'
          }
        </div>
        <div class="col-items-grid">
          ${uniques.map(u => `
            <div class="col-item ${hasKills ? 'in-progress' : 'locked'}" title="${escHtml(u.name)}">
              <img src="${u.image}" class="col-item-img" alt="${escHtml(u.name)}" loading="lazy"
                   onerror="this.src='https://oldschool.runescape.wiki/images/Bank_filler.png'">
              <span class="col-item-name">${escHtml(u.name)}</span>
            </div>
          `).join('')}
        </div>
        <p class="col-exp-note">Per-item tracking (obtained/not obtained) requires the RuneLite Collection Log plugin + collectionlog.net.</p>
      ` : '<p class="col-exp-note">No unique drop data mapped for this boss.</p>'}
    </div>
  `;
}

function bindPanelClicks(collection) {
  document.querySelectorAll('.col-card').forEach(card => {
    card.addEventListener('click', () => {
      const name = card.dataset.name;
      expandedCard = expandedCard === name ? null : name;
      document.getElementById('col-panel').innerHTML = renderPanel(activeCategory, collection[activeCategory] || [], expandedCard);
      bindPanelClicks(collection);
      if (expandedCard) {
        const el = document.querySelector(`.col-card[data-name="${CSS.escape(expandedCard)}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  });
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
