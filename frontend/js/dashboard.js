/* ===================================================
   js/dashboard.js — Painel do Estudante
   =================================================== */
(function () {
  'use strict';

  const DIFF_LABEL = { beginner: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado' };
  const STATUS_LABEL = { pending: 'Pendente', approved: 'Aprovado', rejected: 'Rejeitado' };
  const STATUS_DOT   = { pending: 'dot-amber', approved: 'dot-green', rejected: 'dot-purple' };

  const initialsOf = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2)
    .map(w => w[0].toUpperCase()).join('') || '?';
  const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('pt-BR') : '—';
  const langLabel = (l) => l ? l.charAt(0).toUpperCase() + l.slice(1) : '—';

  // Holds the latest progress payload so different sections can render off it without refetching.
  let progressData = null;

  // ── Card renderers ──────────────────────────────────
  function renderProgressCards(container, data) {
    const total = data.submissions.total;
    const approvalPct = total > 0 ? Math.round((data.submissions.approved / total) * 100) : 0;
    container.innerHTML = `
      <div class="progress-card" style="--pct: ${approvalPct};">
        <div class="circular-progress">
          <svg viewBox="0 0 100 100"><circle class="cp-bg" cx="50" cy="50" r="40"/><circle class="cp-fill" cx="50" cy="50" r="40"/></svg>
          <div class="cp-value">${approvalPct}%</div>
        </div>
        <h4>Aprovação</h4>
        <p>${data.submissions.approved} de ${total} envios</p>
      </div>
      <div class="progress-card">
        <div style="font-family:var(--font-heading); font-size:2.2rem; font-weight:800; color:var(--primary); line-height:1;">${data.saved_count}</div>
        <h4 style="margin-top:14px;">Projetos Salvos</h4>
        <p>Na sua biblioteca</p>
      </div>
      <div class="progress-card">
        <div style="font-family:var(--font-heading); font-size:2.2rem; font-weight:800; color:var(--warning); line-height:1;">${data.submissions.pending}</div>
        <h4 style="margin-top:14px;">Aguardando Avaliação</h4>
        <p>Envios em revisão</p>
      </div>
      <div class="progress-card">
        <div style="font-family:var(--font-heading); font-size:2.2rem; font-weight:800; color:var(--success); line-height:1;">${data.projects_completed.length}</div>
        <h4 style="margin-top:14px;">Projetos Concluídos</h4>
        <p>Com todos os passos aprovados</p>
      </div>
    `;
  }

  function renderInProgressList(container, projects, emptyMsg) {
    if (!projects.length) {
      container.innerHTML = `<div style="text-align:center;padding:24px;color:var(--text-muted);font-size:.88rem;">${emptyMsg}</div>`;
      return;
    }
    container.innerHTML = projects.map(p => `
      <a href="project-detail.html?id=${p.id}" class="skill-node active" style="margin-bottom:10px;">
        <div class="skill-icon">${escHtml(p.icon || '📁')}</div>
        <div class="skill-info" style="flex:1;">
          <h5>${escHtml(p.title)}</h5>
          <p>${escHtml(DIFF_LABEL[p.difficulty] || p.difficulty)} · ${escHtml(langLabel(p.language))}</p>
          <div style="display:flex; align-items:center; gap:10px; margin-top:8px;">
            <div style="flex:1; height:6px; background:var(--bg-tertiary); border-radius:3px; overflow:hidden;">
              <div style="height:100%; width:${p.progress_pct}%; background:linear-gradient(90deg, var(--primary), var(--accent));"></div>
            </div>
            <span style="font-size:.78rem; color:var(--text-muted); font-weight:600; min-width:90px; text-align:right;">${p.approved_steps}/${p.total_steps} passos</span>
          </div>
        </div>
      </a>
    `).join('');
  }

  function renderActivityTimeline(container, items, emptyMsg) {
    if (!items.length) {
      container.innerHTML = `<div style="text-align:center;padding:16px;color:var(--text-muted);font-size:.88rem;">${emptyMsg}</div>`;
      return;
    }
    container.innerHTML = items.map(a => `
      <div class="activity-item">
        <div class="activity-dot ${STATUS_DOT[a.status] || 'dot-blue'}"></div>
        <div class="activity-content" style="flex:1;">
          <p>${escHtml(a.project_icon || '📁')} <strong>${escHtml(a.project_title)}</strong> · Passo ${a.step_order}: ${escHtml(a.step_title)}</p>
          <span class="activity-time">${escHtml(STATUS_LABEL[a.status] || a.status)} · ${fmtDate(a.submitted_at)}</span>
        </div>
      </div>
    `).join('');
  }

  function renderSavedSummary(container, projects, emptyMsg) {
    if (!projects.length) {
      container.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:24px; color:var(--text-muted);">
        <div style="font-size:2rem; margin-bottom:8px;">🔖</div>
        <p style="font-size:.88rem;">${emptyMsg} <a href="projects.html" style="color:var(--primary);">Explorar projetos</a></p>
      </div>`;
      return;
    }
    container.innerHTML = projects.slice(0, 6).map(p => `
      <a href="project-detail.html?id=${p.id}" class="saved-item-dash">
        <h5>${escHtml(p.icon || '📁')} ${escHtml(p.title)}</h5>
        <p>${escHtml(DIFF_LABEL[p.difficulty] || p.difficulty)} · ${escHtml(langLabel(p.language))}</p>
      </a>
    `).join('');
  }

  function projectCard(p, badge) {
    return `
      <a href="project-detail.html?id=${p.id}" class="project-card">
        <div class="card-thumb">
          <div class="card-thumb-overlay"></div>
          <span style="position:relative;">${escHtml(p.icon || '📁')}</span>
        </div>
        <div class="card-body">
          <h3>${escHtml(p.title)}</h3>
          <p class="card-desc">${escHtml(p.desc || p.description || '')}</p>
          <div class="card-tags">
            ${(p.tags || []).slice(0, 3).map(t => `<span class="card-tag">${escHtml(t)}</span>`).join('')}
          </div>
          <div class="card-footer">
            <span class="badge badge-${p.difficulty}">${escHtml(DIFF_LABEL[p.difficulty] || p.difficulty)}</span>
            <span style="font-size:.78rem; color:var(--text-muted);">${badge || ''}</span>
          </div>
        </div>
      </a>
    `;
  }

  function renderProjectGrid(container, projects, emptyHtml) {
    if (!projects.length) { container.innerHTML = emptyHtml; return; }
    container.innerHTML = projects.map(p => projectCard(p, p.time || langLabel(p.language))).join('');
  }

  // ── Section orchestration ───────────────────────────
  function renderSection(name) {
    if (!progressData) return;
    if (name === 'overview') {
      renderProgressCards(document.getElementById('progress-cards-container'), progressData);
      renderInProgressList(document.getElementById('overview-in-progress'), progressData.projects_in_progress.slice(0, 4),
        'Você ainda não começou nenhum projeto. <a href="projects.html" style="color:var(--primary);">Explorar projetos</a>');
      renderActivityTimeline(document.getElementById('overview-activity'), progressData.recent_activity.slice(0, 5),
        'Nenhuma atividade ainda.');
      renderSavedSummary(document.getElementById('overview-saved-grid'), savedCache || [],
        'Você ainda não salvou nenhum projeto.');
    } else if (name === 'progress') {
      renderProgressCards(document.getElementById('progress-stats-cards'), progressData);
      renderInProgressList(document.getElementById('progress-in-progress'), progressData.projects_in_progress, 'Nenhum projeto em andamento.');
      renderInProgressList(document.getElementById('progress-completed'),   progressData.projects_completed,   'Nenhum projeto concluído ainda.');
      renderActivityTimeline(document.getElementById('progress-activity'),  progressData.recent_activity,      'Sem atividade registrada.');
    } else if (name === 'saved') {
      renderProjectGrid(document.getElementById('saved-projects-grid'), savedCache || [],
        `<div style="grid-column:1/-1; text-align:center; padding:48px; color:var(--text-muted);">
          <div style="font-size:3rem; margin-bottom:12px;">🔖</div>
          <p>Você ainda não salvou nenhum projeto.</p>
          <a href="projects.html" class="btn btn-primary" style="margin-top:16px; display:inline-flex;">Explorar projetos</a>
        </div>`);
    } else if (name === 'recommended') {
      renderProjectGrid(document.getElementById('recommended-projects-grid'), progressData.recommended,
        `<div style="grid-column:1/-1; text-align:center; padding:48px; color:var(--text-muted);">
          <p>Sem recomendações no momento. Volte mais tarde!</p>
        </div>`);
    }
  }

  function switchSection(name) {
    document.querySelectorAll('.dash-section').forEach(s => {
      s.style.display = s.id === `section-${name}` ? '' : 'none';
    });
    document.querySelectorAll('.dash-nav-item[data-section]').forEach(item => {
      item.classList.toggle('active', item.dataset.section === name);
    });
    renderSection(name);
  }

  let savedCache = null;

  // ── Init ────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', async () => {
    if (!requireAuth('login.html')) return;
    const user = API.getMe();
    if (!user) return;

    // Header / sidebar profile
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('dash-avatar', initialsOf(user.name));
    set('dash-name',   user.name);
    set('dash-role-label', '🎓 Estudante');
    set('welcome-name', user.name.split(' ')[0]);
    set('dropdown-name',  user.name);
    set('dropdown-email', user.email);

    // Sidebar nav wiring (the 4 sections)
    document.querySelectorAll('.dash-nav-item[data-section]').forEach(item =>
      item.addEventListener('click', () => switchSection(item.dataset.section))
    );

    // Fetch data in parallel
    const [progRes, savedRes] = await Promise.all([
      API.getStudentProgress(),
      API.fetchSavedProjects(),
    ]);

    if (progRes.ok) {
      progressData = progRes.data;
    } else {
      showToast('Erro ao carregar seu progresso.', 'error');
      progressData = {
        saved_count: 0,
        submissions: { pending: 0, approved: 0, rejected: 0, total: 0 },
        projects_in_progress: [], projects_completed: [],
        recent_activity: [], recommended: [],
      };
    }

    if (savedRes.ok) {
      savedCache = savedRes.data.projects || [];
      localStorage.setItem('cl_saved', JSON.stringify(savedCache.map(p => p.id)));
    } else {
      savedCache = [];
    }

    // Initial render (Visão Geral)
    switchSection('overview');
  });
})();
