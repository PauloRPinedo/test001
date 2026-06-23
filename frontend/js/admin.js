/* ===================================================
   js/admin.js — Lógica do painel administrativo
   CRUD de projetos, usuários, upload de imagem
   =================================================== */
(function () {
  'use strict';

  // ── Estado ────────────────────────────────────────
  let allProjects = [];
  let pendingDeleteId = null;
  const tags = [];
  const concepts = [];

  // ── Navegação entre painéis ───────────────────────
  window.switchPanel = (name) => {
    document.querySelectorAll('.admin-panel').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.admin-nav-item[data-panel]').forEach(n => n.classList.remove('active'));
    const panel = document.getElementById(`panel-${name}`);
    const nav = document.querySelector(`.admin-nav-item[data-panel="${name}"]`);
    if (panel) panel.classList.add('active');
    if (nav) nav.classList.add('active');
    if (name === 'projects') loadProjectsTable();
    if (name === 'users') loadUsersTable();
    if (name === 'submissions') loadSubmissionsTable();
    if (name === 'create') resetForm();
  };

  // ── Carregar estatísticas do dashboard ────────────
  async function loadStats() {
    const [statsRes, projRes, usersRes] = await Promise.all([
      API.getAdminStats(),
      API.getProjects({ limit: 100 }),
      API.getUsers(),
    ]);

    if (statsRes.ok) {
      const s = statsRes.data;
      const fmt = (n) => Number.isFinite(n) ? n.toLocaleString('pt-BR') : '0';
      document.getElementById('stat-total-projects').textContent = fmt(s.projects);
      document.getElementById('stat-total-users').textContent    = fmt(s.students);
      document.getElementById('stat-total-likes').textContent    = fmt(s.likes);
      document.getElementById('stat-total-saves').textContent    = fmt(s.saves);
      document.getElementById('badge-projects').textContent      = s.projects;
      document.getElementById('badge-users').textContent         = s.total_users;
      document.getElementById('badge-submissions').textContent   = s.submissions.pending;
    }

    if (projRes.ok) {
      allProjects = projRes.data.projects;
    }
    if (usersRes.ok) {
      // Reservado para futuras vistas que precisem da lista completa
      window._adminUsers = usersRes.data.users || [];
    }
  }

  // ── Tabela de Projetos ────────────────────────────
  let teacherList = [];
  async function ensureTeacherList() {
    if (teacherList.length) return teacherList;
    const r = await API.getUsers();
    if (r.ok) teacherList = (r.data.users || []).filter(u => u.role === 'teacher' && u.is_active);
    return teacherList;
  }

  async function loadProjectsTable(searchTerm = '', diffFilter = '') {
    const tbody = document.getElementById('projects-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Carregando...</td></tr>`;

    const [projRes] = await Promise.all([
      API.getProjects({ limit: 100 }),
      ensureTeacherList(),
    ]);
    if (!projRes.ok) { showToast('Erro ao carregar projetos.', 'error'); return; }
    allProjects = projRes.data.projects;

    let filtered = allProjects;
    if (searchTerm) filtered = filtered.filter(p => p.title.toLowerCase().includes(searchTerm.toLowerCase()));
    if (diffFilter) filtered = filtered.filter(p => p.difficulty === diffFilter);

    const info = document.getElementById('projects-table-info');
    if (info) info.textContent = `${filtered.length} projeto${filtered.length !== 1 ? 's' : ''}`;

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Nenhum projeto encontrado.</td></tr>`;
      return;
    }

    const diffLabel = (d) => d === 'beginner' ? 'Iniciante' : d === 'intermediate' ? 'Intermediário' : 'Avançado';
    const renderAuthorCell = (p) => {
      const options = teacherList.map(t =>
        `<option value="${t.id}" ${p.author_id === t.id ? 'selected' : ''}>${escHtml(t.name)}</option>`
      ).join('');
      return `
        <select class="form-select author-select" data-project-id="${p.id}" style="padding:6px 10px;font-size:0.82rem;min-width:160px;">
          <option value="">— Sem autor —</option>
          ${options}
        </select>`;
    };

    tbody.innerHTML = filtered.map(p => `
      <tr>
        <td>
          <div class="table-project-cell">
            <div class="table-project-icon">${p.icon}</div>
            <div class="table-project-info">
              <h5>${escHtml(p.title)}</h5>
              <p>${p.language} · ${p.time || '—'}</p>
            </div>
          </div>
        </td>
        <td><span class="badge badge-${p.difficulty}">${diffLabel(p.difficulty)}</span></td>
        <td>${renderAuthorCell(p)}</td>
        <td>
          <button class="btn btn-ghost btn-sm" data-show-enrollments="${p.id}" data-title="${escHtml(p.title)}" style="padding:4px 12px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            ${p.enrolled_count || 0}
          </button>
        </td>
        <td>❤️ ${p.likes}</td>
        <td>
          <div class="table-actions">
            <button class="action-btn edit" title="Editar projeto" onclick="editProject(${p.id})">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
            <a href="project-detail.html?id=${p.id}" target="_blank" class="action-btn" title="Ver projeto">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            </a>
            <button class="action-btn delete" title="Excluir projeto" onclick="confirmDelete(${p.id}, '${escHtml(p.title)}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    // Wire enrollment-count buttons
    tbody.querySelectorAll('[data-show-enrollments]').forEach(btn =>
      btn.addEventListener('click', () => openEnrollmentsModal(Number(btn.dataset.showEnrollments), btn.dataset.title))
    );

    // Wire author-assign selects
    tbody.querySelectorAll('.author-select').forEach(sel => {
      sel.addEventListener('change', async () => {
        const projectId = Number(sel.dataset.projectId);
        const value = sel.value === '' ? null : Number(sel.value);
        sel.disabled = true;
        const r = await API.updateProjectAuthor(projectId, value);
        sel.disabled = false;
        if (!r.ok) { showToast(r.error || 'Erro ao atualizar autor.', 'error'); loadProjectsTable(searchTerm, diffFilter); return; }
        showToast(value === null ? 'Autor removido.' : 'Autor atribuído.', 'success');
      });
    });
  }

  // ── Enrollments modal ─────────────────────────────
  async function openEnrollmentsModal(projectId, title) {
    const modal = document.getElementById('enroll-modal');
    document.getElementById('enroll-modal-title').textContent = `Alunos inscritos — ${title}`;
    const body  = document.getElementById('enroll-modal-body');
    body.innerHTML = '<p style="color:var(--text-muted);">Carregando…</p>';
    modal.classList.add('active');

    const res = await API.getProjectEnrollments(projectId);
    if (!res.ok) {
      body.innerHTML = `<p style="color:var(--danger);">${escHtml(res.error || 'Erro ao carregar.')}</p>`;
      return;
    }
    const list = res.data.enrollments || [];
    if (!list.length) {
      body.innerHTML = '<p style="color:var(--text-muted);">Nenhum aluno inscrito ainda.</p>';
      return;
    }
    body.innerHTML = `
      <table class="data-table" style="width:100%;">
        <thead>
          <tr>
            <th>Aluno</th><th>E-mail</th><th>Envios</th><th>Aprovados</th><th>Inscrito em</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(e => `
            <tr>
              <td>${escHtml(e.name)}</td>
              <td style="font-size:.84rem;color:var(--text-secondary);">${escHtml(e.email)}</td>
              <td>${e.total_submissions}</td>
              <td style="color:var(--success);">${e.approved_submissions}</td>
              <td style="font-size:.82rem;color:var(--text-muted);">${new Date(e.enrolled_at).toLocaleDateString('pt-BR')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>`;
  }
  function closeEnrollmentsModal() {
    document.getElementById('enroll-modal')?.classList.remove('active');
  }

  // ── Tabela de Usuários ────────────────────────────
  const initialsOf = (name) => (name || '?')
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map(s => s[0].toUpperCase()).join('') || '?';

  const ROLE_LABEL = {
    admin:   '<span class="role-badge role-admin">Admin</span>',
    teacher: '<span class="role-badge role-teacher">Professor</span>',
    student: '<span class="role-badge role-student">Estudante</span>',
  };

  async function loadUsersTable(searchTerm = '', roleFilter = '') {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Carregando...</td></tr>`;

    const res = await API.getUsers();
    if (!res.ok) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--danger);">Erro: ${escHtml(res.error || 'falha ao carregar')}</td></tr>`;
      return;
    }
    let users = (res.data && Array.isArray(res.data.users)) ? res.data.users : [];
    const term = (searchTerm || '').toLowerCase().trim();
    if (term) users = users.filter(u => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term));
    if (roleFilter) users = users.filter(u => u.role === roleFilter);

    if (!users.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--text-muted);">Nenhum usuário encontrado.</td></tr>`;
      return;
    }

    const me = API.getMe();
    tbody.innerHTML = users.map(u => {
      const isSelf  = me && u.id === me.id;
      const isAdmin = u.role === 'admin';
      const joined  = u.joined_at ? new Date(u.joined_at).toLocaleDateString('pt-BR') : '—';
      return `
        <tr>
          <td>
            <div class="user-cell">
              <div class="user-avatar-sm">${initialsOf(u.name)}</div>
              <div class="user-info-cell">
                <h5>${escHtml(u.name)}${isSelf ? ' <span style="color:var(--primary);font-weight:600;">(você)</span>' : ''}</h5>
                <p>ID #${u.id}</p>
              </div>
            </div>
          </td>
          <td style="font-size:.84rem;color:var(--text-secondary);">${escHtml(u.email)}</td>
          <td>${ROLE_LABEL[u.role] || u.role}</td>
          <td>
            <span class="status-badge status-${u.is_active ? 'active' : 'inactive'}">
              <span class="status-dot"></span>
              ${u.is_active ? 'Ativo' : 'Inativo'}
            </span>
          </td>
          <td style="font-size:.82rem;color:var(--text-muted);">${joined}</td>
          <td>
            <div class="table-actions">
              ${!isAdmin ? `
                <button class="action-btn edit" title="Editar" data-user-edit="${u.id}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                </button>
                <button class="action-btn" title="${u.is_active ? 'Desativar' : 'Ativar'}" data-user-toggle="${u.id}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/></svg>
                </button>
                <button class="action-btn delete" title="Excluir" data-user-delete="${u.id}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                </button>
              ` : '<span style="font-size:.78rem;color:var(--text-muted);">Imutável</span>'}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Wire up row actions
    tbody.querySelectorAll('[data-user-edit]').forEach(btn => {
      btn.addEventListener('click', () => openUserModal(users.find(x => x.id === Number(btn.dataset.userEdit))));
    });
    tbody.querySelectorAll('[data-user-toggle]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const r = await API.toggleUserStatus(Number(btn.dataset.userToggle));
        if (r.ok) { showToast(r.data.message, 'success'); loadUsersTable(searchTerm, roleFilter); loadStats(); }
        else showToast(r.error, 'error');
      });
    });
    tbody.querySelectorAll('[data-user-delete]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.userDelete);
        const target = users.find(x => x.id === id);
        if (!confirm(`Excluir usuário "${target.name}"? Esta ação não pode ser desfeita.`)) return;
        const r = await API.deleteUser(id);
        if (r.ok) { showToast('Usuário excluído.', 'success'); loadUsersTable(searchTerm, roleFilter); loadStats(); }
        else showToast(r.error, 'error');
      });
    });
  }

  // ── Modal de criar/editar usuário ────────────────
  function openUserModal(existing = null) {
    const modal = document.getElementById('user-modal');
    document.getElementById('user-modal-title').textContent = existing ? 'Editar Usuário' : 'Novo Usuário';
    document.getElementById('user-form-id').value       = existing ? existing.id : '';
    document.getElementById('user-form-name').value     = existing ? existing.name : '';
    document.getElementById('user-form-email').value    = existing ? existing.email : '';
    document.getElementById('user-form-role').value     = existing ? existing.role : 'student';
    document.getElementById('user-form-password').value = '';
    document.getElementById('user-form-password-group').style.display = existing ? 'none' : '';
    modal.classList.add('active');
  }
  function closeUserModal() {
    document.getElementById('user-modal').classList.remove('active');
  }

  async function submitUserForm() {
    const id    = document.getElementById('user-form-id').value;
    const name  = document.getElementById('user-form-name').value.trim();
    const email = document.getElementById('user-form-email').value.trim();
    const role  = document.getElementById('user-form-role').value;
    const password = document.getElementById('user-form-password').value;

    if (!name || !email) { showToast('Nome e e-mail são obrigatórios.', 'error'); return; }

    let res;
    if (id) {
      res = await API.updateUser(Number(id), { name, email, role });
    } else {
      if (password.length < 8) { showToast('Senha precisa ter ao menos 8 caracteres.', 'error'); return; }
      res = await API.createUser({ name, email, password, role });
    }
    if (!res.ok) { showToast(res.error || 'Erro ao salvar.', 'error'); return; }
    showToast(id ? 'Usuário atualizado.' : 'Usuário criado.', 'success');
    closeUserModal();
    loadUsersTable(document.getElementById('user-search')?.value || '', document.getElementById('user-role-filter')?.value || '');
    loadStats();
  }

  // ── Tabela de Submissões ──────────────────────────
  async function loadSubmissionsTable() {
    const tbody = document.getElementById('submissions-table-body');
    if (!tbody) return;
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted);">Carregando...</td></tr>`;
    
    const res = await API.getAllSubmissions();
    if (!res.ok) { showToast('Erro ao carregar submissões.', 'error'); return; }
    
    const subs = res.data.submissions;
    if (!subs.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted);">Nenhuma submissão encontrada.</td></tr>`;
      return;
    }

    const statusBadge = (s) => {
      if (s === 'approved') return '<span class="badge" style="background:#10b98120;color:#10b981;border:1px solid #10b98140">Aprovado</span>';
      if (s === 'rejected') return '<span class="badge" style="background:#ef444420;color:#ef4444;border:1px solid #ef444440">Rejeitado</span>';
      return '<span class="badge" style="background:#f59e0b20;color:#f59e0b;border:1px solid #f59e0b40">Pendente</span>';
    };

    window.updateSubStatus = async (id, status) => {
      const r = await API.updateSubmissionStatus(id, status);
      if (r.ok) {
        showToast('Status atualizado com sucesso!', 'success');
        loadSubmissionsTable();
        loadStats();
      } else {
        showToast(r.error, 'error');
      }
    };

    tbody.innerHTML = subs.map(s => `
      <tr>
        <td>
          <div style="display:flex; flex-direction:column;">
            <strong style="font-size:0.9rem;">${escHtml(s.student_name)}</strong>
            <span style="font-size:0.8rem; color:var(--text-muted);">${escHtml(s.student_email)}</span>
          </div>
        </td>
        <td style="font-size:0.9rem;">${escHtml(s.project_title)}</td>
        <td style="font-size:0.9rem; color:var(--text-secondary);">${escHtml(s.step_title)}</td>
        <td>
          <a href="http://localhost:3001${s.file_url}" target="_blank" class="btn btn-sm btn-ghost" style="padding:4px 8px;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px;margin-right:4px;"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Ver Arquivo
          </a>
        </td>
        <td style="font-size:0.8rem; color:var(--text-muted);">${new Date(s.submitted_at).toLocaleDateString('pt-BR')}</td>
        <td>${statusBadge(s.status)}</td>
        <td>
          <div class="table-actions">
            ${s.status !== 'approved' ? `<button class="action-btn" title="Aprovar" style="color:#10b981;" onclick="updateSubStatus(${s.id}, 'approved')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg></button>` : ''}
            ${s.status !== 'rejected' ? `<button class="action-btn delete" title="Rejeitar" onclick="updateSubStatus(${s.id}, 'rejected')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');
  }

  // ── Editar Projeto ────────────────────────────────
  window.editProject = (id) => {
    const p = allProjects.find(x => x.id === id);
    if (!p) return;
    switchPanel('create');
    document.getElementById('form-panel-title').textContent = 'Editar Projeto';
    document.getElementById('submit-label').textContent = 'Salvar Alterações';
    document.getElementById('edit-project-id').value = id;

    const set = (elId, val) => { const el = document.getElementById(elId); if (el) el.value = val || ''; };
    set('proj-title', p.title);
    set('proj-desc', p.desc);
    set('proj-build', p.build);
    set('proj-icon', p.icon);
    set('proj-time', p.time);
    set('proj-difficulty', p.difficulty);
    set('proj-language', p.language);
    set('proj-category', p.category);
    set('proj-prereqs', p.prereqs);
    const featuredCb = document.getElementById('proj-featured');
    if (featuredCb) featuredCb.checked = !!p.featured;

    // Limpar e repopular tags
    clearTagTokens('tags-wrap', tags);
    (p.tags || []).forEach(t => addTagToken('tags-wrap', tags, t));
    document.getElementById('proj-tags').value = JSON.stringify(tags);

    clearTagTokens('concepts-wrap', concepts);
    (p.concepts || []).forEach(c => addTagToken('concepts-wrap', concepts, c));
    document.getElementById('proj-concepts').value = JSON.stringify(concepts);

    // Preview de imagem se existir
    if (p.image) {
      const preview = document.getElementById('cover-preview');
      preview.src = p.image;
      preview.classList.add('visible');
      document.getElementById('image-drop-zone').style.display = 'none';
    }
  };

  // ── Excluir Projeto ───────────────────────────────
  window.confirmDelete = (id, name) => {
    pendingDeleteId = id;
    document.getElementById('delete-project-name').textContent = name;
    document.getElementById('delete-modal').classList.add('active');
  };
  window.closeDeleteModal = () => {
    pendingDeleteId = null;
    document.getElementById('delete-modal').classList.remove('active');
  };

  // ── Tags helper ───────────────────────────────────
  function addTagToken(wrapId, arr, value) {
    const val = value.trim();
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

  function initTagsInput(inputId, wrapId, hiddenId, arr) {
    const input = document.getElementById(inputId);
    const hidden = document.getElementById(hiddenId);
    if (!input) return;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ',') {
        e.preventDefault();
        addTagToken(wrapId, arr, input.value);
        if (hidden) hidden.value = JSON.stringify(arr);
      }
    });
  }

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

  // ── Image Upload ───────────────────────────────────
  function initImageUpload() {
    const dropZone = document.getElementById('image-drop-zone');
    const fileInput = document.getElementById('cover-upload');
    const preview = document.getElementById('cover-preview');
    const infoEl = document.getElementById('cover-info');
    if (!dropZone || !fileInput) return;

    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) handleImageFile(file);
    });
    fileInput.addEventListener('change', (e) => {
      if (e.target.files[0]) handleImageFile(e.target.files[0]);
    });

    async function handleImageFile(file) {
      showToast('Enviando imagem...', 'info');
      const res = await API.uploadImage(file);
      if (!res.ok) { showToast(res.error, 'error'); return; }
      preview.src = res.data.url;
      preview.classList.add('visible');
      dropZone.style.display = 'none';
      if (infoEl) { infoEl.style.display = 'block'; infoEl.textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`; }
      showToast('Imagem carregada! ✅', 'success');
    }
  }

  // ── Submit Formulário ─────────────────────────────
  async function handleProjectSubmit(e) {
    e.preventDefault();
    const get = (id) => document.getElementById(id)?.value?.trim();
    const title = get('proj-title');
    const desc = get('proj-desc');
    const difficulty = get('proj-difficulty');
    const language = get('proj-language');
    const category = get('proj-category');
    if (!title || !desc || !difficulty || !language || !category) {
      showToast('Preencha todos os campos obrigatórios (*).', 'error');
      return;
    }
    const editId = get('edit-project-id');
    const projectData = {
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

    const submitBtn = document.getElementById('submit-project-btn');
    const submitLabel = document.getElementById('submit-label');
    submitBtn.disabled = true;
    submitLabel.textContent = 'Salvando...';

    let res;
    if (editId) {
      res = await API.updateProject(parseInt(editId), projectData);
    } else {
      res = await API.createProject(projectData);
    }

    submitBtn.disabled = false;
    submitLabel.textContent = editId ? 'Salvar Alterações' : 'Publicar Projeto';

    if (!res.ok) { showToast(`Erro: ${res.error}`, 'error'); return; }
    showToast(editId ? 'Projeto atualizado! ✅' : 'Projeto publicado! 🚀', 'success');
    resetForm();
    switchPanel('projects');
  }

  // ── Init ──────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    // Admin-only dashboard. Teachers have their own at teacher.html.
    const user = API.getMe();
    if (!user || user.role !== 'admin') {
      if (user && user.role === 'teacher') {
        window.location.href = 'teacher.html';
        return;
      }
      showToast('Acesso restrito ao administrador.', 'error', 4000);
      setTimeout(() => { window.location.href = 'login.html'; }, 1500);
      return;
    }
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('user-name-nav', user.name.split(' ')[0]);
    set('user-initials-nav', initialsOf(user.name));

    // Admin does not handle submissions; hide that nav item.
    const navSubmissions = document.getElementById('nav-submissions');
    if (navSubmissions) navSubmissions.style.display = 'none';

    // Carregar stats do dashboard
    loadStats();

    // Nav items
    document.querySelectorAll('.admin-nav-item[data-panel]').forEach(item => {
      item.addEventListener('click', () => switchPanel(item.dataset.panel));
    });

    // Search filtros
    document.getElementById('project-search')?.addEventListener('input', (e) => {
      loadProjectsTable(e.target.value, document.getElementById('diff-filter-admin')?.value);
    });
    document.getElementById('diff-filter-admin')?.addEventListener('change', (e) => {
      loadProjectsTable(document.getElementById('project-search')?.value, e.target.value);
    });
    const userSearchEl = document.getElementById('user-search');
    const userRoleEl   = document.getElementById('user-role-filter');
    const reloadUsers = () => loadUsersTable(userSearchEl?.value || '', userRoleEl?.value || '');
    userSearchEl?.addEventListener('input',  reloadUsers);
    userRoleEl?.addEventListener('change',   reloadUsers);

    // Mobile sidebar drawer
    const sidebar  = document.querySelector('.admin-sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    const toggle   = document.getElementById('sidebar-toggle');
    const openSidebar  = () => { sidebar?.classList.add('open');  backdrop?.classList.add('active'); };
    const closeSidebar = () => { sidebar?.classList.remove('open'); backdrop?.classList.remove('active'); };
    toggle?.addEventListener('click', openSidebar);
    backdrop?.addEventListener('click', closeSidebar);
    document.querySelectorAll('.admin-nav-item[data-panel]').forEach(item =>
      item.addEventListener('click', closeSidebar)
    );

    // Enrollments modal close handlers
    document.getElementById('enroll-modal-close')?.addEventListener('click', closeEnrollmentsModal);
    document.getElementById('enroll-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'enroll-modal') closeEnrollmentsModal();
    });

    // User modal wiring
    document.getElementById('btn-new-user')?.addEventListener('click', () => openUserModal(null));
    document.getElementById('user-modal-close')?.addEventListener('click', closeUserModal);
    document.getElementById('user-modal-cancel')?.addEventListener('click', closeUserModal);
    document.getElementById('user-form-submit')?.addEventListener('click', submitUserForm);
    document.getElementById('user-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'user-modal') closeUserModal();
    });

    // Tags inputs
    initTagsInput('tags-input', 'tags-wrap', 'proj-tags', tags);
    initTagsInput('concepts-input', 'concepts-wrap', 'proj-concepts', concepts);

    // Image upload
    initImageUpload();

    // Form submit
    document.getElementById('project-form')?.addEventListener('submit', handleProjectSubmit);

    // Delete confirm
    document.getElementById('confirm-delete-btn')?.addEventListener('click', async () => {
      if (!pendingDeleteId) return;
      const res = await API.deleteProject(pendingDeleteId);
      closeDeleteModal();
      if (res.ok) {
        showToast('Projeto excluído.', 'success');
        loadProjectsTable();
        loadStats();
      } else {
        showToast(`Erro ao excluir: ${res.error}`, 'error');
      }
    });

    // Logout
    document.getElementById('nav-logout-btn')?.addEventListener('click', () => {
      API.logout();
      showToast('Sessão encerrada.', 'info');
      setTimeout(() => window.location.href = resolvePath('index.html'), 800);
    });

    // Close delete modal on backdrop click
    document.getElementById('delete-modal')?.addEventListener('click', (e) => {
      if (e.target === document.getElementById('delete-modal')) closeDeleteModal();
    });
  });
})();
