import { apiFetch } from '../app.js';

export async function renderCollection(username, container) {
  const { collection, summary } = await apiFetch(`/api/collection/${encodeURIComponent(username)}`);

  const hasData = summary.total_possible > 0;
  const summaryPct = hasData ? Math.round((summary.total_obtained / summary.total_possible) * 100) : 0;

  const CATEGORY_ORDER = ['Bosses', 'Raids', 'GWD', 'DKs', 'Clues', 'Minigames', 'Other'];

  function pctClass(pct) {
    if (pct === 0) return 'red';
    if (pct === 100) return 'green';
    return 'yellow';
  }

  function renderCategory(category, entries) {
    const isClues = category === 'Clues';
    // For clues, catObtained = total completions; catTotal = sum of unique items per tier
    const catObtained = entries.reduce((s, e) => s + e.obtained, 0);
    const catTotal = entries.reduce((s, e) => s + e.total, 0);
    const catPct = catTotal > 0 ? Math.round((catObtained / catTotal) * 100) : 0;

    return `
      <details class="collection-category" open>
        <summary class="category-header">
          <span class="cat-name">${category}</span>
          <div class="cat-progress-wrap">
            ${isClues
              ? `<span class="cat-count clue-completions">${catObtained} completions</span>`
              : `<div class="cat-progress-bar">
                  <div class="cat-progress-fill ${pctClass(catPct)}" style="width:${catPct}%"></div>
                </div>
                <span class="cat-count">${catObtained} / ${catTotal}</span>`
            }
          </div>
        </summary>
        <div class="collection-entries">
          ${entries.map(entry => {
            const pct = entry.total > 0 ? Math.round((entry.obtained / entry.total) * 100) : 0;
            if (isClues) {
              // Show completion count with a note about unique items available
              const hasAny = entry.obtained > 0;
              return `
                <div class="collection-entry">
                  <span class="entry-name">${entry.log_name}</span>
                  <div class="entry-progress-bar">
                    <div class="entry-progress-fill ${hasAny ? 'yellow' : 'red'}" style="width:${hasAny ? Math.min(pct, 100) : 0}%"></div>
                  </div>
                  <span class="entry-count">${entry.obtained} <span class="clue-label">done</span> <span class="clue-unique">/ ${entry.total} unique</span></span>
                </div>
              `;
            }
            return `
              <div class="collection-entry">
                <span class="entry-name">${entry.log_name}</span>
                <div class="entry-progress-bar">
                  <div class="entry-progress-fill ${pctClass(pct)}" style="width:${pct}%"></div>
                </div>
                <span class="entry-count">${entry.obtained} / ${entry.total}</span>
              </div>
            `;
          }).join('')}
        </div>
      </details>
    `;
  }

  if (!hasData) {
    container.innerHTML = `
      <div class="collection-page">
        <div class="empty-state">
          <p>Collection log data not available yet.</p>
          <p style="color:#888;font-size:0.9rem;margin-top:0.5rem">
            Make sure your account is registered on TempleOSRS.com, then refresh.
          </p>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="collection-page">
      <div class="collection-summary-card">
        <div class="summary-label">Collection Log</div>
        <div class="summary-numbers">${summary.total_obtained} <span class="summary-sep">/</span> ${summary.total_possible}</div>
        <div class="summary-bar-wrap">
          <div class="summary-bar">
            <div class="summary-bar-fill" style="width:${summaryPct}%"></div>
          </div>
          <span class="summary-pct">${summaryPct}%</span>
        </div>
      </div>
      <div class="collection-categories">
        ${CATEGORY_ORDER
          .filter(cat => collection[cat]?.length)
          .map(cat => renderCategory(cat, collection[cat]))
          .join('')}
        ${Object.keys(collection)
          .filter(cat => !CATEGORY_ORDER.includes(cat))
          .map(cat => renderCategory(cat, collection[cat]))
          .join('')}
      </div>
    </div>
  `;
}
