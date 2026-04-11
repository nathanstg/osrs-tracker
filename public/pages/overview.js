import { apiFetch, formatNumber, formatXP, timeAgo } from '../app.js';
import { SKILL_ICON_URL, SKILL_DISPLAY, BOSSES } from '../constants.js';

const BOSS_DISPLAY = Object.fromEntries(BOSSES.map(b => [b.key, b.display]));

const ACCOUNT_BADGES = {
  ironman:          { label: 'Ironman',          icon: 'https://oldschool.runescape.wiki/images/Ironman_chat_badge.png' },
  hardcore_ironman: { label: 'Hardcore Ironman',  icon: 'https://oldschool.runescape.wiki/images/Hardcore_ironman_chat_badge.png' },
  ultimate_ironman: { label: 'Ultimate Ironman',  icon: 'https://oldschool.runescape.wiki/images/Ultimate_ironman_chat_badge.png' },
};

const DIFF_COLORS = {
  beginner:     '#5fa85f',
  intermediate: '#c0a830',
  advanced:     '#e07830',
  endgame:      '#e03030',
};

function fmt(n) { return formatNumber(n); }
function fmtXP(n) { return formatXP(n); }

export async function renderOverview(username, container) {
  container.innerHTML = '<div class="loading-inline">Loading overview...</div>';

  const data = await apiFetch(`/api/overview/${encodeURIComponent(username)}`);
  const { player, week_xp_gained, skill_gains, boss_gains,
          collection_obtained, collection_pct, active_goals, active_goals_list } = data;

  const badge = ACCOUNT_BADGES[player.account_type];
  const maxXp = skill_gains.length ? skill_gains[0].xp_gained : 1;

  container.innerHTML = `
    <div class="overview-page">

      <!-- Player Card -->
      <div class="ov-player-card">
        <div class="ov-player-left">
          <div class="ov-username">
            ${badge ? `<img src="${badge.icon}" class="ov-account-badge" alt="${badge.label}" title="${badge.label}">` : ''}
            ${escHtml(player.display_name || player.username)}
          </div>
          <div class="ov-player-meta">
            ${badge ? `<span class="ov-acct-type">${badge.label}</span>` : '<span class="ov-acct-type">Normal</span>'}
            &nbsp;·&nbsp;
            <span>Total Level: <strong>${fmt(player.total_level)}</strong></span>
            &nbsp;·&nbsp;
            <span class="ov-last-updated">Updated ${timeAgo(player.last_updated)}</span>
          </div>
        </div>
        <div class="ov-player-stats">
          <div class="ov-stat-pill">
            <span class="ov-stat-label">Collection Log</span>
            <span class="ov-stat-value">${collection_obtained} <span class="ov-stat-dim">/ 1,764</span></span>
            <div class="ov-mini-bar"><div class="ov-mini-bar-fill" style="width:${collection_pct}%"></div></div>
          </div>
          <div class="ov-stat-pill">
            <span class="ov-stat-label">Active Goals</span>
            <span class="ov-stat-value">${active_goals}</span>
          </div>
        </div>
      </div>

      <!-- Two-column body -->
      <div class="ov-body">

        <!-- Left: XP Gains -->
        <div class="ov-section">
          <div class="ov-section-header">
            <h2 class="ov-section-title">This Week's XP</h2>
            <span class="ov-section-total">${fmtXP(week_xp_gained)} gained</span>
          </div>
          ${skill_gains.length === 0
            ? '<p class="ov-empty">No XP gains recorded in the last 7 days.<br><span class="ov-empty-hint">Refresh after your next play session to track gains.</span></p>'
            : `<div class="ov-xp-list">
                ${skill_gains.map(g => {
                  const barPct = Math.round((g.xp_gained / maxXp) * 100);
                  return `
                    <div class="ov-xp-row">
                      <img src="${SKILL_ICON_URL(g.skill)}" class="ov-skill-icon" alt="${g.skill}">
                      <span class="ov-skill-name">${SKILL_DISPLAY[g.skill] || g.skill}</span>
                      ${g.levels_gained > 0 ? `<span class="ov-level-up">+${g.levels_gained} lv → ${g.level_now}</span>` : `<span class="ov-level-now">Lv ${g.level_now}</span>`}
                      <div class="ov-xp-bar-wrap">
                        <div class="ov-xp-bar">
                          <div class="ov-xp-bar-fill ${g.levels_gained > 0 ? 'levelled' : ''}" style="width:${barPct}%"></div>
                        </div>
                      </div>
                      <span class="ov-xp-gained">+${fmtXP(g.xp_gained)}</span>
                    </div>
                  `;
                }).join('')}
              </div>`
          }
        </div>

        <!-- Right: Boss Gains + Goals -->
        <div class="ov-right-col">

          <!-- Boss Progress -->
          <div class="ov-section">
            <div class="ov-section-header">
              <h2 class="ov-section-title">Boss Progress (7d)</h2>
            </div>
            ${boss_gains.length === 0
              ? '<p class="ov-empty">No boss kills recorded this week.</p>'
              : `<div class="ov-boss-list">
                  ${boss_gains.map(b => `
                    <div class="ov-boss-row">
                      <span class="ov-boss-name">${escHtml(BOSS_DISPLAY[b.boss] || b.boss)}</span>
                      <span class="ov-boss-gained">+${fmt(b.kills_gained)} kc</span>
                      <span class="ov-boss-total">${fmt(b.total_kills)} total</span>
                    </div>
                  `).join('')}
                </div>`
            }
          </div>

          <!-- Active Goals -->
          <div class="ov-section">
            <div class="ov-section-header">
              <h2 class="ov-section-title">Active Goals</h2>
            </div>
            ${active_goals_list.length === 0
              ? '<p class="ov-empty">No active goals. Head to the Goals tab to add some!</p>'
              : `<div class="ov-goals-list">
                  ${active_goals_list.map(g => {
                    const col = DIFF_COLORS[g.difficulty] || '#888';
                    return `
                      <div class="ov-goal-row">
                        ${g.difficulty ? `<span class="ov-diff-dot" style="background:${col}" title="${g.difficulty}"></span>` : ''}
                        <span class="ov-goal-text">${escHtml(g.goal_text)}</span>
                      </div>
                    `;
                  }).join('')}
                  ${active_goals > active_goals_list.length
                    ? `<p class="ov-goals-more">+${active_goals - active_goals_list.length} more — see Goals tab</p>`
                    : ''}
                </div>`
            }
          </div>

        </div>
      </div>
    </div>
  `;
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
