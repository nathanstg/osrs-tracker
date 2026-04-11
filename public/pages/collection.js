import { apiFetch } from '../app.js';
import { COLLECTION_DATA } from '../constants.js';

const CATEGORY_ORDER = ['Bosses', 'Raids', 'GWD', 'DKs', 'Clues', 'Minigames', 'Other'];

let activeCategory = null;
let expandedCard = null;

export async function renderCollection(username, container) {
  const { collection, summary, obtained_items } = await apiFetch(`/api/collection/${encodeURIComponent(username)}`);

  // Build a Set of obtained item names for O(1) lookup
  const obtainedSet = new Set((obtained_items || []).map(n => n.toLowerCase()));
  const hasRuneProfile = obtainedSet.size > 0;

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
          ${hasRuneProfile
            ? `<span class="col-rp-badge" title="Per-item data from RuneProfile">✓ RuneProfile synced</span>`
            : `<span class="col-rp-badge col-rp-badge--missing" title="Sync RuneProfile at runeprofile.com to see per-item data">RuneProfile not linked</span>`
          }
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
          ${renderPanel(activeCategory, collection[activeCategory] || [], expandedCard, obtainedSet)}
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
      document.getElementById('col-panel').innerHTML = renderPanel(activeCategory, collection[activeCategory] || [], null, obtainedSet);
      bindPanelClicks(collection, obtainedSet);
    });
  });

  bindPanelClicks(collection, obtainedSet);
}

function renderPanel(category, entries, expandedName, obtainedSet) {
  if (!entries.length) return '<p class="col-empty">No data for this category.</p>';

  const isClues = category === 'Clues';

  return `
    <div class="col-grid">
      ${entries.map(entry => {
        const data = COLLECTION_DATA[entry.log_name];
        const hasKills = entry.obtained > 0;
        const isExpanded = expandedName === entry.log_name;
        const imgUrl = data?.image || '';

        // Per-item count from RuneProfile if available
        const uniques = data?.uniques || [];
        const rpObtainedCount = obtainedSet.size > 0
          ? uniques.filter(u => obtainedSet.has(u.name.toLowerCase())).length
          : null;

        let badge = '';
        if (isClues) {
          badge = `<span class="col-card-badge ${hasKills ? 'gold' : 'red'}">${entry.obtained} done</span>`;
        } else {
          const kcLabel = entry.obtained > 0 ? `${entry.obtained.toLocaleString()} kc` : '0 kc';
          badge = `<span class="col-card-badge ${hasKills ? 'gold' : 'red'}">${kcLabel}</span>`;
        }

        // Item progress badge (only if RuneProfile data exists and boss has uniques)
        let itemBadge = '';
        if (!isClues && rpObtainedCount !== null && uniques.length > 0) {
          const allObtained = rpObtainedCount === uniques.length;
          itemBadge = `<span class="col-card-items-badge ${allObtained ? 'complete' : ''}">${rpObtainedCount}/${uniques.length} items</span>`;
        }

        return `
          <div class="col-card ${hasKills ? 'active' : 'inactive'} ${isExpanded ? 'expanded' : ''}" data-name="${escHtml(entry.log_name)}">
            <div class="col-card-inner">
              ${imgUrl
                ? `<img src="${imgUrl}" class="col-card-img ${hasKills ? '' : 'greyscale'}" alt="${escHtml(entry.log_name)}" loading="lazy" onerror="this.style.display='none'">`
                : `<div class="col-card-img-placeholder"></div>`
              }
              ${badge}
              ${itemBadge}
              <div class="col-card-name">${escHtml(entry.log_name)}</div>
            </div>

            ${isExpanded ? renderExpanded(entry, data, isClues, obtainedSet) : ''}
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderExpanded(entry, data, isClues, obtainedSet) {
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
  const hasRuneProfile = obtainedSet.size > 0;

  const obtainedCount = uniques.filter(u => obtainedSet.has(u.name.toLowerCase())).length;
  const missingCount = uniques.length - obtainedCount;

  return `
    <div class="col-expanded">
      <div class="col-exp-row">
        <div class="col-exp-stat">
          <span class="col-exp-label">Kill Count</span>
          <span class="col-exp-value ${hasKills ? 'text-gold' : 'text-dim'}">${kcText}</span>
        </div>
        ${hasRuneProfile && uniques.length > 0
          ? `<div class="col-exp-stat">
               <span class="col-exp-label">Uniques</span>
               <span class="col-exp-value">${obtainedCount} <span class="text-dim">/ ${uniques.length}</span></span>
             </div>`
          : hasKills
            ? '<span class="col-exp-killed-badge">✓ Visited</span>'
            : '<span class="col-exp-zero-badge">✗ Never killed</span>'
        }
      </div>

      ${uniques.length ? `
        <div class="col-exp-droptable-header">
          <span class="col-exp-label">
            ${hasRuneProfile
              ? `Drop Table — ${obtainedCount} obtained, ${missingCount} remaining`
              : 'Notable Drop Table'
            }
          </span>
          ${!hasRuneProfile
            ? (hasKills
                ? '<span class="col-exp-hint">Sync RuneProfile to see per-item status</span>'
                : '<span class="col-exp-hint">Kill this boss to start unlocking its collection log</span>'
              )
            : ''
          }
        </div>
        <div class="col-items-grid">
          ${uniques.map(u => {
            const isObtained = hasRuneProfile
              ? obtainedSet.has(u.name.toLowerCase())
              : null; // unknown without RuneProfile

            let itemClass, titleSuffix;
            if (isObtained === true) {
              itemClass = 'obtained';
              titleSuffix = ' ✓';
            } else if (isObtained === false) {
              itemClass = 'locked';
              titleSuffix = ' (not yet obtained)';
            } else {
              // No RuneProfile data — show amber "in-progress" if has kills
              itemClass = hasKills ? 'in-progress' : 'locked';
              titleSuffix = '';
            }

            return `
              <div class="col-item ${itemClass}" title="${escHtml(u.name)}${titleSuffix}">
                <img src="${u.image}" class="col-item-img" alt="${escHtml(u.name)}" loading="lazy"
                     onerror="this.src='https://oldschool.runescape.wiki/images/Bank_filler.png'">
                <span class="col-item-name">${escHtml(u.name)}</span>
                ${isObtained === true ? '<span class="col-item-check">✓</span>' : ''}
              </div>
            `;
          }).join('')}
        </div>
        ${!hasRuneProfile
          ? '<p class="col-exp-note">Per-item tracking requires RuneProfile sync at <a href="https://runeprofile.com" target="_blank" rel="noopener">runeprofile.com</a>.</p>'
          : ''
        }
      ` : '<p class="col-exp-note">No unique drop data mapped for this boss.</p>'}
    </div>
  `;
}

function bindPanelClicks(collection, obtainedSet) {
  document.querySelectorAll('.col-card').forEach(card => {
    card.addEventListener('click', () => {
      const name = card.dataset.name;
      expandedCard = expandedCard === name ? null : name;
      document.getElementById('col-panel').innerHTML = renderPanel(activeCategory, collection[activeCategory] || [], expandedCard, obtainedSet);
      bindPanelClicks(collection, obtainedSet);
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
