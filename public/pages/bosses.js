import { BOSSES } from '../constants.js';
import { formatNumber, apiFetch } from '../app.js';

let activeChart = null;

export async function renderBosses(username, container) {
  const { bosses } = await apiFetch(`/api/bosses/${encodeURIComponent(username)}`);

  const bossMap = {};
  for (const b of bosses) bossMap[b.boss] = b;

  const withKills = BOSSES.filter(b => (bossMap[b.key]?.kills || 0) > 0)
    .sort((a, b) => (bossMap[b.key]?.kills || 0) - (bossMap[a.key]?.kills || 0));
  const noKills = BOSSES.filter(b => !(bossMap[b.key]?.kills > 0));

  function bossCard(bossInfo) {
    const data = bossMap[bossInfo.key] || {};
    return `
      <div class="boss-card" onclick="window.__openBossChart('${bossInfo.key}','${bossInfo.display.replace(/'/g, "\\'")}')">
        <div class="boss-name">${bossInfo.display}</div>
        <div class="boss-category">${bossInfo.category}</div>
        <div class="boss-kills">${formatNumber(data.kills || 0)}</div>
        <div class="boss-label">kills</div>
        ${data.rank > 0 ? `<div class="boss-rank">Rank ${formatNumber(data.rank)}</div>` : ''}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="bosses-page">
      <div class="bosses-grid">
        ${withKills.map(bossCard).join('')}
      </div>
      ${noKills.length ? `
        <details class="unstarted-section">
          <summary>Unstarted Bosses (${noKills.length})</summary>
          <div class="bosses-grid unstarted-grid">
            ${noKills.map(bossCard).join('')}
          </div>
        </details>
      ` : ''}
    </div>

    <!-- Chart Modal -->
    <div id="boss-chart-modal" class="modal hidden">
      <div class="modal-backdrop" onclick="window.__closeBossChart()"></div>
      <div class="modal-box">
        <div class="modal-header">
          <span id="boss-chart-title">Boss History</span>
          <div class="period-btns">
            <button class="period-btn active" data-period="month">Month</button>
            <button class="period-btn" data-period="3months">3M</button>
            <button class="period-btn" data-period="year">Year</button>
            <button class="period-btn" data-period="all">All</button>
          </div>
          <button class="modal-close" onclick="window.__closeBossChart()">✕</button>
        </div>
        <div class="chart-wrap">
          <canvas id="boss-chart"></canvas>
          <div id="boss-no-data" class="chart-no-data hidden">Not enough data yet — check back after a few sessions.</div>
        </div>
      </div>
    </div>
  `;

  let currentBoss = null;
  let currentPeriod = 'month';

  container.querySelectorAll('.period-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.period-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentPeriod = btn.dataset.period;
      if (currentBoss) loadBossChart(currentBoss.key, currentBoss.display, currentPeriod);
    });
  });

  async function loadBossChart(bossKey, bossDisplay, period) {
    document.getElementById('boss-chart-title').textContent = `${bossDisplay} — Kill History`;
    const noData = document.getElementById('boss-no-data');
    const canvas = document.getElementById('boss-chart');

    try {
      const { data } = await apiFetch(
        `/api/bosses/${encodeURIComponent(username)}/history?boss=${bossKey}&period=${period}`
      );

      if (!data || data.length < 2) {
        canvas.classList.add('hidden');
        noData.classList.remove('hidden');
        noData.textContent = 'Not enough data yet — check back after a few sessions.';
        return;
      }
      canvas.classList.remove('hidden');
      noData.classList.add('hidden');

      if (activeChart) { activeChart.destroy(); activeChart = null; }

      activeChart = new Chart(canvas, {
        type: 'line',
        data: {
          labels: data.map(d => d.snapped_at),
          datasets: [{
            label: 'Kill Count',
            data: data.map(d => d.kills),
            borderColor: '#c0a830',
            backgroundColor: 'rgba(192,168,48,0.1)',
            tension: 0.3,
            fill: true,
            pointRadius: data.length > 30 ? 0 : 3,
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: '#ccc' } } },
          scales: {
            x: {
              type: 'time',
              time: { unit: period === 'month' ? 'week' : 'month' },
              ticks: { color: '#999' },
              grid: { color: '#2a2a2a' },
            },
            y: {
              title: { display: true, text: 'Kill Count', color: '#c0a830' },
              ticks: { color: '#999', callback: v => v?.toLocaleString() },
              grid: { color: '#2a2a2a' },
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

  window.__openBossChart = (key, display) => {
    currentBoss = { key, display };
    currentPeriod = 'month';
    container.querySelectorAll('.period-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
    document.getElementById('boss-chart-modal').classList.remove('hidden');
    loadBossChart(key, display, 'month');
  };

  window.__closeBossChart = () => {
    document.getElementById('boss-chart-modal').classList.add('hidden');
    if (activeChart) { activeChart.destroy(); activeChart = null; }
  };
}
