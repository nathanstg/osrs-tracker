import { apiFetch, showToast, getCurrentUsername } from '../app.js';

const DIFF_COLORS = { beginner:'#5fa85f', intermediate:'#c0a830', advanced:'#e07830', endgame:'#e03030' };

let selectedGoalId = null;

export async function renderGoals(username, container) {
  const { goals } = await apiFetch(`/api/goals/${encodeURIComponent(username)}`);

  container.innerHTML = `
    <div class="goals-page">
      <div class="goals-left">

        <!-- AI Suggestions -->
        <div class="suggestions-section">
          <div class="suggestions-label">Suggested for You</div>
          <div id="suggestions-grid" class="suggestions-grid">
            <div class="suggestions-loading"><div class="spinner-tiny"></div> Generating suggestions...</div>
          </div>
        </div>

        <div class="goal-input-card">
          <h3>Set a New Goal</h3>
          <p class="goal-hint">Describe what you want to achieve and the AI advisor will tell you exactly what's needed.</p>
          <textarea id="goal-input" placeholder="e.g. Craft an Amulet of Torture, get 99 Slayer, complete the Fire Cape..." rows="3"></textarea>
          <button id="goal-submit-btn" class="btn-primary">Get Requirements</button>
          <div id="goal-loading" class="goal-loading hidden">
            <div class="spinner-small"></div> Consulting advisor...
          </div>
        </div>

        <div class="goals-list">
          <h3>Saved Goals</h3>
          ${goals.length === 0 ? '<p class="empty-goals">No goals yet. Add one above!</p>' : ''}
          ${goals.map(g => `
            <div class="goal-chip ${g.status} ${g.id === selectedGoalId ? 'selected' : ''}" data-id="${g.id}">
              <div class="goal-chip-text">${escHtml(g.goal_text)}</div>
              <div class="goal-chip-meta">
                <span class="goal-badge ${g.status}">${g.status}</span>
                <button class="goal-delete-btn" data-id="${g.id}" title="Delete">✕</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="goals-right" id="goal-detail">
        ${selectedGoalId ? '' : '<div class="select-hint">Select a goal to see its requirements, or add a new one.</div>'}
      </div>
    </div>
  `;

  // Load suggestions async (non-blocking)
  loadSuggestions(username, container);

  // Submit new goal
  document.getElementById('goal-submit-btn').addEventListener('click', async () => {
    const text = document.getElementById('goal-input').value.trim();
    if (!text) { showToast('Please enter a goal first', 'error'); return; }

    document.getElementById('goal-submit-btn').disabled = true;
    document.getElementById('goal-loading').classList.remove('hidden');

    try {
      const { goal_id, requirements } = await apiFetch('/api/goals', {
        method: 'POST',
        body: JSON.stringify({ username, goal_text: text }),
      });
      document.getElementById('goal-input').value = '';
      showToast('Goal analysis complete!', 'success');
      selectedGoalId = goal_id;
      await renderGoals(username, container); // re-render with new goal
    } catch (e) {
      showToast('Failed: ' + e.message, 'error');
    } finally {
      document.getElementById('goal-submit-btn').disabled = false;
      document.getElementById('goal-loading').classList.add('hidden');
    }
  });

  // Click goal chip to view details
  container.querySelectorAll('.goal-chip').forEach(chip => {
    chip.addEventListener('click', (e) => {
      if (e.target.classList.contains('goal-delete-btn')) return;
      const id = parseInt(chip.dataset.id);
      const goal = goals.find(g => g.id === id);
      if (goal) {
        selectedGoalId = id;
        container.querySelectorAll('.goal-chip').forEach(c => c.classList.toggle('selected', parseInt(c.dataset.id) === id));
        renderGoalDetail(goal, document.getElementById('goal-detail'));
      }
    });
  });

  // Delete goal
  container.querySelectorAll('.goal-delete-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = parseInt(btn.dataset.id);
      try {
        await apiFetch(`/api/goals/${id}`, { method: 'DELETE' });
        if (selectedGoalId === id) selectedGoalId = null;
        showToast('Goal removed', 'info');
        await renderGoals(username, container);
      } catch (e) {
        showToast('Delete failed: ' + e.message, 'error');
      }
    });
  });

  // Auto-select last viewed goal
  if (selectedGoalId) {
    const goal = goals.find(g => g.id === selectedGoalId);
    if (goal) renderGoalDetail(goal, document.getElementById('goal-detail'));
  } else if (goals.length > 0) {
    selectedGoalId = goals[0].id;
    container.querySelector(`.goal-chip[data-id="${selectedGoalId}"]`)?.classList.add('selected');
    renderGoalDetail(goals[0], document.getElementById('goal-detail'));
  }
}

async function loadSuggestions(username, pageContainer) {
  const grid = document.getElementById('suggestions-grid');
  if (!grid) return;
  try {
    const { suggestions } = await apiFetch(`/api/goals/${encodeURIComponent(username)}/suggestions`);
    if (!suggestions?.length) { grid.innerHTML = '<p class="ov-empty">No suggestions available.</p>'; return; }
    grid.innerHTML = suggestions.map((s, i) => {
      const col = DIFF_COLORS[s.difficulty] || '#888';
      return `
        <div class="suggestion-card" data-idx="${i}">
          <div class="suggestion-diff" style="background:${col}"></div>
          <div class="suggestion-body">
            <div class="suggestion-title">${escHtml(s.title)}</div>
            <div class="suggestion-desc">${escHtml(s.description)}</div>
          </div>
          <button class="suggestion-add" data-goal="${escHtml(s.goal_text)}">+ Add</button>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.suggestion-add').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const goalText = btn.dataset.goal;
        const input = document.getElementById('goal-input');
        const submitBtn = document.getElementById('goal-submit-btn');
        const loadingEl = document.getElementById('goal-loading');
        if (!input || !submitBtn) return;

        input.value = goalText;
        submitBtn.disabled = true;
        loadingEl?.classList.remove('hidden');
        try {
          const { goal_id } = await apiFetch('/api/goals', {
            method: 'POST',
            body: JSON.stringify({ username, goal_text: goalText }),
          });
          input.value = '';
          showToast('Goal added!', 'success');
          selectedGoalId = goal_id;
          await renderGoals(username, pageContainer);
        } catch (e) {
          showToast('Failed: ' + e.message, 'error');
        } finally {
          submitBtn.disabled = false;
          loadingEl?.classList.add('hidden');
        }
      });
    });
  } catch (e) {
    if (grid) grid.innerHTML = '<p class="ov-empty" style="font-size:0.78rem">Suggestions unavailable (Claude API key needed).</p>';
  }
}

function renderGoalDetail(goal, container) {
  const req = goal.requirements;
  if (!req) { container.innerHTML = '<div class="select-hint">No requirement data.</div>'; return; }

  if (req.parse_error || req.raw_text) {
    container.innerHTML = `<div class="goal-detail"><div class="req-raw">${escHtml(req.raw_text || '')}</div></div>`;
    return;
  }

  const diffColors = { beginner: '#5fa85f', intermediate: '#c0a830', advanced: '#e07830', endgame: '#e03030' };
  const diffColor = diffColors[req.difficulty] || '#888';

  container.innerHTML = `
    <div class="goal-detail">
      <div class="goal-detail-header">
        <div class="goal-detail-title">${escHtml(goal.goal_text)}</div>
        <div class="goal-detail-badges">
          <span class="difficulty-badge" style="background:${diffColor}">${req.difficulty || 'unknown'}</span>
          <span class="goal-badge ${goal.status}">${goal.status}</span>
        </div>
      </div>

      ${req.goal_summary ? `<p class="goal-summary-text">${escHtml(req.goal_summary)}</p>` : ''}

      ${req.skill_requirements?.length ? `
        <div class="req-section">
          <h4>Skill Requirements</h4>
          <table class="req-table">
            <thead><tr><th>Skill</th><th>Level</th><th>Notes</th></tr></thead>
            <tbody>
              ${req.skill_requirements.map(s => `
                <tr class="${s.notes?.toLowerCase().includes('already met') ? 'req-met' : 'req-needed'}">
                  <td>${escHtml(s.skill)}</td>
                  <td>${s.required_level}</td>
                  <td>${escHtml(s.notes || '')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}

      ${req.quest_requirements?.length ? `
        <div class="req-section">
          <h4>Quest Requirements</h4>
          <ul class="req-list">
            ${req.quest_requirements.map(q => `
              <li><strong>${escHtml(q.quest)}</strong>${q.reason ? ` — ${escHtml(q.reason)}` : ''}</li>
            `).join('')}
          </ul>
        </div>
      ` : ''}

      ${req.item_requirements?.length ? `
        <div class="req-section">
          <h4>Items / Resources</h4>
          <ul class="req-list">
            ${req.item_requirements.map(i => `
              <li>${i.quantity > 1 ? `<strong>${i.quantity}x</strong> ` : ''}${escHtml(i.item)}${i.notes ? ` <span class="req-note">— ${escHtml(i.notes)}</span>` : ''}</li>
            `).join('')}
          </ul>
        </div>
      ` : ''}

      ${req.steps?.length ? `
        <div class="req-section">
          <h4>Steps</h4>
          <ol class="req-steps">
            ${req.steps.map(s => `<li>${escHtml(s)}</li>`).join('')}
          </ol>
        </div>
      ` : ''}

      ${req.tips ? `
        <div class="req-section req-tips">
          <h4>Tips</h4>
          <p>${escHtml(req.tips)}</p>
        </div>
      ` : ''}

      <div class="goal-actions">
        ${goal.status === 'active' ? `
          <button class="btn-success goal-action-btn" data-id="${goal.id}" data-status="completed">Mark Complete</button>
          <button class="btn-secondary goal-action-btn" data-id="${goal.id}" data-status="dismissed">Dismiss</button>
        ` : `
          <button class="btn-secondary goal-action-btn" data-id="${goal.id}" data-status="active">Reactivate</button>
        `}
      </div>
    </div>
  `;

  container.querySelectorAll('.goal-action-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      try {
        await apiFetch(`/api/goals/${btn.dataset.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: btn.dataset.status }),
        });
        const username = getCurrentUsername();
        const { goals } = await apiFetch(`/api/goals/${encodeURIComponent(username)}`);
        const updated = goals.find(g => g.id === parseInt(btn.dataset.id));
        if (updated) renderGoalDetail(updated, container);
        showToast('Goal updated', 'success');
      } catch (e) {
        showToast('Update failed: ' + e.message, 'error');
      }
    });
  });
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
