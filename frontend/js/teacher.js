/* ===================================================
   js/teacher.js — Painel do Professor
   Stats, meus projetos (CRUD), meus alunos, submissões
   =================================================== */
(function () {
  'use strict';

  let pendingDeleteId = null;
  const tags = [];
  const concepts = [];

  // ── Utilidades ──────────────────────────────────
  const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
  const fmtDate = (iso) => iso ? new Date(iso).toLocaleDateString('pt-BR') : '—';
  const initialsOf = (name) => (name || '?').split(/\s+/).filter(Boolean).slice(0, 2)
    .map(s => s[0].toUpperCase()).join('') || '?';

  // ── Navegação entre painéis ─────────────────────
  window.switchPanel = (name) => {
    document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.admin-nav-item[data-panel]').forEach(n => n.classList.remove('active'));
    document.getElementById(`panel-${name}`)?.classList.add('active');
    document.querySelector(`.admin-nav-item[data-panel="${name}"]`)?.classList.add('active');
    if (name === 'projects')    loadProjects();
    if (name === 'students')    loadStudents();
    if (name === 'submissions') loadSubmissions();
    if (name === 'create')      resetForm();
  };

  // ── Stats ────────────────────────────────────────
  async function loadStats() {
    const res = await API.getTeacherStats();
    if (!res.ok) return;
    const s = res.data;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('stat-projects', s.projects);
    set('stat-students', s.students);
    set('stat-pending',  s.submissions.pending);
    set('stat-approved', s.submissions.approved);
    set('badge-projects',    s.projects);
    set('badge-students',    s.students);
    set('badge-submissions', s.submissions.pending);
  }

  // ── Meus Projetos ────────────────────────────────
  const DIFF_LABEL = { beginner: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado' };

  async function loadProjects() {
    const tbody = document.getElementById('projects-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Carregando...</td></tr>`;
    const res = await API.getTeacherProjects();
    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--danger);">Erro: ${escHtml(res.error)}</td></tr>`;
      return;
    }
    const projects = res.data.projects || [];
    if (!projects.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Você ainda não publicou projetos. <a href="#" id="lnk-new-proj" style="color:var(--primary);font-weight:600;">Criar o primeiro</a>.</td></tr>`;
      document.getElementById('lnk-new-proj')?.addEventListener('click', (e) => { e.preventDefault(); switchPanel('create'); });
      return;
    }

    tbody.innerHTML = projects.map(p => `
      <tr>
        <td>
          <div class="table-project-cell">
            <div class="table-project-icon">${escHtml(p.icon || '📁')}</div>
            <div class="table-project-info">
              <h5>${escHtml(p.title)}</h5>
              <p>ID #${p.id} · ${escHtml(p.category || '')}</p>
            </div>
          </div>
        </td>
        <td><span class="badge badge-${p.difficulty}">${escHtml(DIFF_LABEL[p.difficulty] || p.difficulty)}</span></td>
        <td style="font-size:.84rem;color:var(--text-secondary);">${escHtml(p.language)}</td>
        <td style="font-size:.82rem;">
          <span style="color:var(--warning);">⏳ ${p.pending}</span>
          &nbsp;·&nbsp;
          <span style="color:var(--success);">✓ ${p.approved}</span>
          &nbsp;·&nbsp;
          <span style="color:var(--danger);">✕ ${p.rejected}</span>
        </td>
        <td style="font-size:.82rem;color:var(--text-muted);">${fmtDate(p.created_at)}</td>
        <td>
          <div class="table-actions">
            <button class="action-btn edit" title="Editar" data-edit-project="${p.id}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <button class="action-btn" title="Liberar (remover da minha lista)" data-release-project="${p.id}" data-release-title="${escHtml(p.title)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 8l4 4-4 4"/><line x1="21" y1="12" x2="9" y2="12"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/></svg>
            </button>
            <button class="action-btn delete" title="Excluir" data-del-project="${p.id}" data-del-title="${escHtml(p.title)}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit-project]').forEach(b =>
      b.addEventListener('click', () => editProject(Number(b.dataset.editProject)))
    );
    tbody.querySelectorAll('[data-del-project]').forEach(b =>
      b.addEventListener('click', () => confirmDelete(Number(b.dataset.delProject), b.dataset.delTitle))
    );
    tbody.querySelectorAll('[data-release-project]').forEach(b =>
      b.addEventListener('click', async () => {
        if (!confirm(`Liberar "${b.dataset.releaseTitle}"? Ele ficará sem autor e poderá ser adotado por outro professor.`)) return;
        const r = await API.releaseProject(Number(b.dataset.releaseProject));
        if (r.ok) { showToast('Projeto liberado.', 'success'); loadProjects(); loadStats(); }
        else showToast(r.error, 'error');
      })
    );
  }

  // ── Adopt existing project ─────────────────────────
  async function loadAvailableProjects() {
    const tbody = document.getElementById('adopt-table-body');
    const countEl = document.getElementById('adopt-count');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Carregando...</td></tr>`;
    const res = await API.getTeacherAvailableProjects();
    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--danger);">Erro: ${escHtml(res.error)}</td></tr>`;
      return;
    }
    const projects = res.data.projects || [];
    if (countEl) countEl.textContent = `${projects.length} projeto${projects.length === 1 ? '' : 's'}`;
    if (!projects.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Não há projetos sem autor no momento.</td></tr>`;
      return;
    }
    tbody.innerHTML = projects.map(p => `
      <tr>
        <td>
          <div class="table-project-cell">
            <div class="table-project-icon">${escHtml(p.icon || '📁')}</div>
            <div class="table-project-info">
              <h5>${escHtml(p.title)}</h5>
              <p>ID #${p.id}</p>
            </div>
          </div>
        </td>
        <td><span class="badge badge-${p.difficulty}">${escHtml(DIFF_LABEL[p.difficulty] || p.difficulty)}</span></td>
        <td style="font-size:.84rem;">${escHtml(p.language)}</td>
        <td style="font-size:.84rem;">${escHtml(p.category)}</td>
        <td style="font-size:.82rem;color:var(--text-muted);">${fmtDate(p.created_at)}</td>
        <td>
          <button class="btn btn-primary btn-sm" data-adopt-project="${p.id}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="btn-icon"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Adicionar
          </button>
        </td>
      </tr>
    `).join('');
    tbody.querySelectorAll('[data-adopt-project]').forEach(btn =>
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        const r = await API.claimProject(Number(btn.dataset.adoptProject));
        if (r.ok) {
          showToast('Projeto adicionado à sua lista.', 'success');
          loadAvailableProjects();
          loadStats();
        } else {
          btn.disabled = false;
          showToast(r.error || 'Erro ao adicionar.', 'error');
        }
      })
    );
  }

  function switchCreateTab(tab) {
    document.querySelectorAll('#create-tabs .tab-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.createTab === tab)
    );
    document.getElementById('create-tab-new').style.display    = tab === 'new'   ? 'block' : 'none';
    document.getElementById('create-tab-adopt').style.display  = tab === 'adopt' ? 'block' : 'none';
    if (tab === 'adopt') loadAvailableProjects();
  }

  async function editProject(id) {
    const res = await API.getProject(id);
    if (!res.ok) { showToast('Erro ao carregar projeto.', 'error'); return; }
    const p = res.data;
    document.getElementById('form-panel-title').textContent = 'Editar Projeto';
    document.getElementById('submit-label').textContent = 'Salvar Alterações';
    document.getElementById('edit-project-id').value = p.id;
    document.getElementById('proj-title').value       = p.title || '';
    document.getElementById('proj-desc').value        = p.desc || p.description || '';
    document.getElementById('proj-build').value       = p.build || p.build_desc || '';
    document.getElementById('proj-icon').value        = p.icon || '';
    document.getElementById('proj-time').value        = p.time || p.time_est || '';
    document.getElementById('proj-difficulty').value  = p.difficulty || '';
    document.getElementById('proj-language').value    = p.language || '';
    document.getElementById('proj-category').value    = p.category || '';
    document.getElementById('proj-prereqs').value     = p.prereqs || '';
    document.getElementById('proj-featured').checked  = !!(p.featured || p.is_featured);

    clearTagTokens('tags-wrap', tags);
    clearTagTokens('concepts-wrap', concepts);
    (p.tags     || []).forEach(t => addTagToken('tags-wrap',     tags,     t));
    (p.concepts || []).forEach(c => addTagToken('concepts-wrap', concepts, c));

    const preview = document.getElementById('cover-preview');
    const dropZone = document.getElementById('image-drop-zone');
    if (p.image_url) {
      preview.src = p.image_url;
      preview.classList.add('visible');
      if (dropZone) dropZone.style.display = 'none';
    } else {
      preview.src = ''; preview.classList.remove('visible');
      if (dropZone) dropZone.style.display = 'block';
    }
    switchCreateTab('new');
    switchPanel('create');
  }

  function confirmDelete(id, title) {
    pendingDeleteId = id;
    document.getElementById('delete-project-name').textContent = title;
    document.getElementById('delete-modal').classList.add('active');
  }
  window.closeDeleteModal = () => {
    pendingDeleteId = null;
    document.getElementById('delete-modal').classList.remove('active');
  };

  // ── Meus Alunos ──────────────────────────────────
  async function loadStudents(filter = '') {
    const tbody = document.getElementById('students-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text-muted);">Carregando...</td></tr>`;
    const res = await API.getTeacherStudents();
    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--danger);">Erro: ${escHtml(res.error)}</td></tr>`;
      return;
    }
    let students = res.data.students || [];
    const term = filter.toLowerCase().trim();
    if (term) students = students.filter(s => s.name.toLowerCase().includes(term) || s.email.toLowerCase().includes(term));

    if (!students.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:32px;color:var(--text-muted);">Nenhum aluno enviou trabalhos ainda.</td></tr>`;
      return;
    }
    tbody.innerHTML = students.map(s => {
      const noActivity = (s.total_submissions || 0) === 0;
      return `
      <tr>
        <td>
          <div class="user-cell">
            <div class="user-avatar-sm">${initialsOf(s.name)}</div>
            <div class="user-info-cell">
              <h5>${escHtml(s.name)} ${s.is_enrolled ? '<span class="badge badge-primary" style="margin-left:6px;">Inscrito</span>' : ''}</h5>
              <p>ID #${s.id}</p>
            </div>
          </div>
        </td>
        <td style="font-size:.84rem;color:var(--text-secondary);">${escHtml(s.email)}</td>
        <td style="font-size:.84rem;">
          ${s.enrolled_in ? `<span style="color:var(--primary);">${s.enrolled_in} inscrito${s.enrolled_in===1?'':'s'}</span>` : ''}
          ${s.enrolled_in && s.projects_involved ? ' · ' : ''}
          ${s.projects_involved ? `<span style="color:var(--text-secondary);">${s.projects_involved} c/ envio${s.projects_involved===1?'':'s'}</span>` : ''}
        </td>
        <td style="font-size:.82rem;">
          ${noActivity
            ? '<span style="color:var(--text-muted);">Sem envios ainda</span>'
            : `<span style="color:var(--warning);">⏳ ${s.pending}</span>
               &nbsp;·&nbsp;
               <span style="color:var(--success);">✓ ${s.approved}</span>
               &nbsp;·&nbsp;
               <span style="color:var(--danger);">✕ ${s.rejected}</span>`
          }
        </td>
        <td style="font-size:.82rem;color:var(--text-muted);">${fmtDate(s.last_activity_at)}</td>
      </tr>`;
    }).join('');
  }

  // ── Submissões ───────────────────────────────────
  async function loadSubmissions() {
    const tbody = document.getElementById('submissions-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted);">Carregando...</td></tr>`;

    const status = document.getElementById('sub-status-filter')?.value || '';
    const res = await API.getTeacherSubmissions(status ? { status } : {});
    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--danger);">Erro: ${escHtml(res.error)}</td></tr>`;
      return;
    }
    const subs = res.data.submissions || [];
    if (!subs.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted);">Nenhuma submissão encontrada.</td></tr>`;
      return;
    }
    const statusBadge = (st) => {
      if (st === 'approved') return '<span class="badge" style="background:rgba(16,185,129,.15);color:#10b981;">Aprovado</span>';
      if (st === 'rejected') return '<span class="badge" style="background:rgba(239,68,68,.15);color:#ef4444;">Rejeitado</span>';
      return '<span class="badge" style="background:rgba(245,158,11,.15);color:#f59e0b;">Pendente</span>';
    };

    tbody.innerHTML = subs.map(s => `
      <tr>
        <td>
          <div class="user-cell">
            <div class="user-avatar-sm">${initialsOf(s.student_name)}</div>
            <div class="user-info-cell">
              <h5>${escHtml(s.student_name)}</h5>
              <p>${escHtml(s.student_email)}</p>
            </div>
          </div>
        </td>
        <td style="font-size:.88rem;">${escHtml(s.project_icon || '📁')} ${escHtml(s.project_title)}</td>
        <td style="font-size:.84rem;color:var(--text-secondary);">Passo ${s.step_order}: ${escHtml(s.step_title)}</td>
        <td><a href="${escHtml(API.apiBase ? API.apiBase + s.file_url : s.file_url)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">Abrir</a></td>
        <td>${statusBadge(s.status)}</td>
        <td style="font-size:.82rem;color:var(--text-muted);">${fmtDate(s.submitted_at)}</td>
        <td>
          <div class="table-actions">
            ${s.status !== 'approved' ? `<button class="action-btn" title="Aprovar" data-set-status="${s.id}" data-new-status="approved" style="color:var(--success);">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
            </button>` : ''}
            ${s.status !== 'rejected' ? `<button class="action-btn" title="Rejeitar" data-set-status="${s.id}" data-new-status="rejected" style="color:var(--danger);">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>` : ''}
            ${s.status !== 'pending' ? `<button class="action-btn" title="Voltar a pendente" data-set-status="${s.id}" data-new-status="pending" style="color:var(--warning);">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-set-status]').forEach(btn =>
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.setStatus);
        const newStatus = btn.dataset.newStatus;
        const r = await API.updateTeacherSubmissionStatus(id, newStatus);
        if (r.ok) { showToast('Status atualizado.', 'success'); loadSubmissions(); loadStats(); }
        else      showToast(r.error, 'error');
      })
    );
  }

  // ── Tag tokens ────────────────────────────────────
  function addTagToken(wrapId, arr, val) {
    val = (val || '').trim();
    if (!val || arr.includes(val)) return;
    arr.push(val);
    const wrap = document.getElementById(wrapId);
    const input = wrap.querySelector('.tags-input-field');
    const token = document.createElement('div');
    token.className = 'tag-item';
    token.innerHTML = `${escHtml(val)} <span class="tag-remove">×</span>`;
    token.querySelector('.tag-remove').addEventListener('click', () => {
      const idx = arr.indexOf(val);
      if (idx !== -1) arr.splice(idx, 1);
      token.remove();
    });
    wrap.insertBefore(token, input);
    input.value = '';
  }
  function clearTagTokens(wrapId, arr) {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;
    wrap.querySelectorAll('.tag-item').forEach(t => t.remove());
    arr.length = 0;
  }
  function initTagsInput(inputId, wrapId, arr) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addTagToken(wrapId, arr, input.value);
      }
    });
  }

  // ── Form reset / submit ──────────────────────────
  function resetForm() {
    document.getElementById('form-panel-title').textContent = 'Novo Projeto';
    document.getElementById('submit-label').textContent = 'Publicar Projeto';
    document.getElementById('project-form').reset();
    document.getElementById('edit-project-id').value = '';
    clearTagTokens('tags-wrap', tags);
    clearTagTokens('concepts-wrap', concepts);
    const preview = document.getElementById('cover-preview');
    if (preview) { preview.src = ''; preview.classList.remove('visible'); }
    const dropZone = document.getElementById('image-drop-zone');
    if (dropZone) dropZone.style.display = 'block';
  }

  function initImageUpload() {
    const dropZone = document.getElementById('image-drop-zone');
    const fileInput = document.getElementById('cover-upload');
    const preview = document.getElementById('cover-preview');
    if (!dropZone || !fileInput) return;
    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault(); dropZone.classList.remove('dragover');
      const f = e.dataTransfer.files[0]; if (f) handleFile(f);
    });
    fileInput.addEventListener('change', (e) => { if (e.target.files[0]) handleFile(e.target.files[0]); });
    async function handleFile(file) {
      showToast('Enviando imagem...', 'info');
      const res = await API.uploadImage(file);
      if (!res.ok) { showToast(res.error, 'error'); return; }
      preview.src = res.data.url;
      preview.classList.add('visible');
      dropZone.style.display = 'none';
      showToast('Imagem carregada.', 'success');
    }
  }

  async function handleProjectSubmit(e) {
    e.preventDefault();
    const get = (id) => document.getElementById(id)?.value?.trim();
    const title = get('proj-title');
    const desc  = get('proj-desc');
    const difficulty = get('proj-difficulty');
    const language   = get('proj-language');
    const category   = get('proj-category');
    if (!title || !desc || !difficulty || !language || !category) {
      showToast('Preencha todos os campos obrigatórios (*).', 'error');
      return;
    }
    const editId = get('edit-project-id');
    const data = {
      title, desc,
      build: get('proj-build'),
      icon: get('proj-icon') || '📁',
      time: get('proj-time') || '—',
      difficulty, language, category,
      prereqs: get('proj-prereqs') || '—',
      tags: [...tags],
      concepts: [...concepts],
      featured: document.getElementById('proj-featured')?.checked || false,
      image: document.getElementById('cover-preview')?.src || null,
      guide: [], code: [], challenges: [],
    };
    const btn = document.getElementById('submit-project-btn');
    const lbl = document.getElementById('submit-label');
    btn.disabled = true; lbl.textContent = 'Salvando...';
    const res = editId
      ? await API.updateProject(parseInt(editId), data)
      : await API.createProject(data);
    btn.disabled = false;
    lbl.textContent = editId ? 'Salvar Alterações' : 'Publicar Projeto';
    if (!res.ok) { showToast(`Erro: ${res.error}`, 'error'); return; }
    showToast(editId ? 'Projeto atualizado.' : 'Projeto publicado.', 'success');
    resetForm();
    loadStats();
    switchPanel('projects');
  }

  // ── Init ────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    const user = API.getMe();
    if (!user || user.role !== 'teacher') {
      showToast('Acesso restrito a professores.', 'error', 4000);
      setTimeout(() => { window.location.href = 'login.html'; }, 1200);
      return;
    }

    const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('user-name-nav',      user.name.split(' ')[0]);
    setText('user-initials-nav',  initialsOf(user.name));
    setText('dropdown-name',      user.name);
    setText('dropdown-email',     user.email);
    setText('teacher-firstname',  user.name.split(' ')[0]);

    document.querySelectorAll('.admin-nav-item[data-panel]').forEach(item =>
      item.addEventListener('click', () => switchPanel(item.dataset.panel))
    );

    // Mobile sidebar drawer
    const sidebar  = document.querySelector('.admin-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const toggle   = document.getElementById('sidebar-toggle');
    const closeSidebar = () => { sidebar?.classList.remove('open'); backdrop?.classList.remove('active'); };
    toggle?.addEventListener('click',  () => { sidebar?.classList.add('open');  backdrop?.classList.add('active'); });
    backdrop?.addEventListener('click', closeSidebar);
    document.querySelectorAll('.admin-nav-item[data-panel]').forEach(item =>
      item.addEventListener('click', closeSidebar)
    );

    document.getElementById('student-search')?.addEventListener('input', (e) => loadStudents(e.target.value));
    document.getElementById('sub-status-filter')?.addEventListener('change', loadSubmissions);

    document.querySelectorAll('#create-tabs .tab-btn').forEach(btn =>
      btn.addEventListener('click', () => switchCreateTab(btn.dataset.createTab))
    );

    initTagsInput('tags-input', 'tags-wrap', tags);
    initTagsInput('concepts-input', 'concepts-wrap', concepts);
    initImageUpload();
    document.getElementById('project-form')?.addEventListener('submit', handleProjectSubmit);

    document.getElementById('confirm-delete-btn')?.addEventListener('click', async () => {
      if (!pendingDeleteId) return;
      const res = await API.deleteProject(pendingDeleteId);
      closeDeleteModal();
      if (res.ok) {
        showToast('Projeto excluído.', 'success');
        loadProjects(); loadStats();
      } else {
        showToast(res.error, 'error');
      }
    });

    // core.js binds the navbar user-menu dropdown + #nav-logout-btn already.
    // We add a visible sidebar logout as a redundant, always-discoverable affordance.
    document.getElementById('sidebar-logout')?.addEventListener('click', (e) => {
      e.preventDefault();
      API.logout();
      window.location.href = 'login.html';
    });

    loadStats();
  });
})();
