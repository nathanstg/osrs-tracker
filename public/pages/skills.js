import { SKILLS, SKILL_DISPLAY, SKILL_ICON_URL, XP_TABLE, xpToNextLevel } from '../constants.js';
import { formatNumber, formatXP, apiFetch, showToast } from '../app.js';

let activeChart = null;

export async function renderSkills(username, container) {
  const { skills } = await apiFetch(`/api/skills/${encodeURIComponent(username)}`);

  const skillMap = {};
  for (const s of skills) skillMap[s.skill] = s;

  const overall = skillMap['overall'];
  const totalLevel = skills.filter(s => s.skill !== 'overall').reduce((sum, s) => sum + (s.level || 1), 0);

  container.innerHTML = `
    <div class="skills-page">
      ${overall ? `
        <div class="overall-card" onclick="window.__openSkillChart('overall')">
          <div class="overall-icon"><img src="${SKILL_ICON_URL('overall')}" alt="Overall" onerror="this.style.display='none'"></div>
          <div class="overall-info">
            <div class="overall-label">Total Level</div>
            <div class="overall-level">${formatNumber(totalLevel)}</div>
            <div class="overall-xp">${formatXP(overall.xp)} XP &nbsp;|&nbsp; Rank ${formatNumber(overall.rank)}</div>
          </div>
          <div class="card-hint">Click for rank chart</div>
        </div>
      ` : ''}
      <div class="skills-grid">
        ${SKILLS.filter(s => s !== 'overall').map(skill => {
          const s = skillMap[skill] || {};
          const toNext = xpToNextLevel(s.level || 1, s.xp || 0);
          return `
            <div class="skill-card" onclick="window.__openSkillChart('${skill}')" title="Click for rank chart">
              <img class="skill-icon" src="${SKILL_ICON_URL(skill)}" alt="${SKILL_DISPLAY[skill]}" onerror="this.style.display='none'">
              <div class="skill-name">${SKILL_DISPLAY[skill]}</div>
              <div class="skill-level">${s.level != null ? s.level : '—'}</div>
              <div class="skill-xp">${s.xp != null ? formatXP(s.xp) : '—'} XP</div>
              <div class="skill-rank">Rank ${s.rank != null ? formatNumber(s.rank) : '—'}</div>
              ${s.level < 99 && s.xp != null ? `<div class="skill-to-next">${formatXP(toNext)} to ${(s.level || 1) + 1}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Chart Modal -->
    <div id="chart-modal" class="modal hidden">
      <div class="modal-backdrop" onclick="window.__closeSkillChart()"></div>
      <div class="modal-box">
        <div class="modal-header">
          <span id="chart-title">Skill History</span>
          <div class="period-btns">
            <button class="period-btn" data-period="day">Day</button>
            <button class="period-btn active" data-period="week">Week</button>
            <button class="period-btn" data-period="month">Month</button>
            <button class="period-btn" data-period="3months">3M</button>
            <button class="period-btn" data-period="year">Year</button>
          </div>
          <button class="modal-close" onclick="window.__closeSkillChart()">✕</button>
        </div>
        <div class="chart-wrap">
          <canvas id="skill-chart"></canvas>
          <div id="chart-no-data" class="chart-no-data hidden">Not enough data yet — check back after a few sessions.</div>
        </div>
      </div>
    </div>
  `;

  // Period button handlers
  let currentSkill = null;
  let currentPeriod = 'week';
  container.querySelectorAll('.period-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentPeriod = btn.dataset.period;
      if (currentSkill) loadChart(currentSkill, currentPeriod);
    });
  });

  async function loadChart(skill, period) {
    const titleEl = document.getElementById('chart-title');
    titleEl.textContent = `${SKILL_DISPLAY[skill] || skill} — Rank History`;
    const noData = document.getElementById('chart-no-data');
    const canvas = document.getElementById('skill-chart');

    try {
      const { data } = await apiFetch(
        `/api/skills/${encodeURIComponent(username)}/history?skill=${skill}&period=${period}`
      );

      if (!data || data.length < 2) {
        canvas.classList.add('hidden');
        noData.classList.remove('hidden');
        return;
      }
      canvas.classList.remove('hidden');
      noData.classList.add('hidden');

      if (activeChart) { activeChart.destroy(); activeChart = null; }

      const labels = data.map(d => d.snapped_at);
      const rankData = data.map(d => d.rank);
      const baseXp = data[0]?.xp ?? 0;
      const xpGainedData = data.map(d => (d.xp ?? 0) - baseXp);

      const unitMap = { day: 'hour', week: 'day', month: 'week', '3months': 'month', year: 'month' };

      activeChart = new Chart(canvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'Rank',
              data: rankData,
              borderColor: '#c0a830',
              backgroundColor: 'rgba(192,168,48,0.1)',
              tension: 0.3,
              yAxisID: 'yRank',
              pointRadius: data.length > 30 ? 0 : 3,
            },
            {
              label: 'XP Gained',
              data: xpGainedData,
              borderColor: '#5fa85f',
              backgroundColor: 'rgba(95,168,95,0.1)',
              tension: 0.3,
              yAxisID: 'yXP',
              pointRadius: data.length > 30 ? 0 : 3,
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { labels: { color: '#ccc' } },
            tooltip: {
              callbacks: {
                title: (items) => new Date(items[0].label).toLocaleDateString(),
                afterBody: (items) => {
                  const idx = items[0]?.dataIndex;
                  return (idx !== undefined && data[idx]) ? [`Level: ${data[idx].level}`] : [];
                },
              }
            }
          },
          scales: {
            x: {
              type: 'time',
              time: { unit: unitMap[period] || 'day' },
              ticks: { color: '#999', maxRotation: 0 },
              grid: { color: '#2a2a2a' },
            },
            yRank: {
              position: 'left',
              reverse: true,
              title: { display: true, text: 'Rank (lower = better)', color: '#c0a830' },
              ticks: { color: '#c0a830', callback: v => v?.toLocaleString() },
              grid: { color: '#2a2a2a' },
            },
            yXP: {
              position: 'right',
              min: 0,
              title: { display: true, text: 'XP Gained', color: '#5fa85f' },
              ticks: {
                color: '#5fa85f',
                callback: v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'm' : v >= 1e3 ? (v / 1e3).toFixed(0) + 'k' : v,
              },
              grid: { drawOnChartArea: false },
            }
          }
        }
      });
    } catch (e) {
      canvas.classList.add('hidden');
      noData.classList.remove('hidden');
      noData.textContent = 'Failed to load chart: ' + e.message;
    }
  }

  window.__openSkillChart = (skill) => {
    currentSkill = skill;
    currentPeriod = 'week';
    container.querySelectorAll('.period-btn').forEach(b => b.classList.toggle('active', b.dataset.period === 'week'));
    document.getElementById('chart-modal').classList.remove('hidden');
    loadChart(skill, 'week');
  };

  window.__closeSkillChart = () => {
    document.getElementById('chart-modal').classList.add('hidden');
    if (activeChart) { activeChart.destroy(); activeChart = null; }
  };
}
