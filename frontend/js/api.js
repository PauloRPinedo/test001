/* ===================================================
   CodeLab Explorer — js/api.js
   Integração com o Backend Real (PostgreSQL + Express)
   =================================================== */

const API = (() => {
  'use strict';

  // ── Configuração ─────────────────────────────────
  const BASE_URL = 'http://localhost:3001/api';

  // ── Helper de Autenticação ────────────────────────
  function getAuthHeader() {
    const token = localStorage.getItem('cl_token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  }

  // ── Helper Base Fetch ─────────────────────────────
  async function _fetch(endpoint, options = {}) {
    const isFormData = options.body instanceof FormData;
    const headers = {
      ...getAuthHeader(),
      ...options.headers,
    };
    
    // Se for FormData, o fetch ajusta o Content-Type automaticamente com o boundary
    if (!isFormData && !headers['Content-Type'] && options.method !== 'GET' && options.method !== 'DELETE') {
      headers['Content-Type'] = 'application/json';
    }

    try {
      const res = await fetch(`${BASE_URL}${endpoint}`, {
        ...options,
        headers,
      });
      const data = await res.json();
      if (!res.ok) {
        return { ok: false, error: data.error || data.errors?.[0]?.msg || 'Erro na requisição' };
      }
      return { ok: true, data };
    } catch (err) {
      console.error('API Error:', err);
      return { ok: false, error: 'Erro de conexão com o servidor' };
    }
  }

  // ══════════════════════════════════════════════════
  //   PROJECTS — CRUD
  // ══════════════════════════════════════════════════

  /**
   * GET /api/projects
   * @param {Object} filters - { difficulty[], language[], category[], search, sort, page, limit }
   */
  async function getProjects(filters = {}) {
    const params = new URLSearchParams();
    if (filters.difficulty?.length) params.append('difficulty', filters.difficulty.join(','));
    if (filters.language?.length)   params.append('language', filters.language.join(','));
    if (filters.category?.length)   params.append('category', filters.category.join(','));
    if (filters.search)             params.append('search', filters.search);
    if (filters.sort)               params.append('sort', filters.sort);
    if (filters.page)               params.append('page', filters.page);
    if (filters.limit)              params.append('limit', filters.limit);
    if (filters.featured)           params.append('featured', 'true');

    return await _fetch(`/projects?${params.toString()}`);
  }

  /**
   * GET /api/projects/:id
   */
  async function getProject(id) {
    return await _fetch(`/projects/${id}`);
  }

  /**
   * POST /api/projects  (admin)
   */
  async function createProject(data) {
    // Caso seja JSON
    return await _fetch(`/projects`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  /**
   * PUT /api/projects/:id  (admin)
   */
  async function updateProject(id, data) {
    return await _fetch(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  /**
   * DELETE /api/projects/:id  (admin)
   */
  async function deleteProject(id) {
    return await _fetch(`/projects/${id}`, { method: 'DELETE' });
  }

  // ══════════════════════════════════════════════════
  //   AUTENTICAÇÃO
  // ══════════════════════════════════════════════════

  /**
   * POST /api/auth/login
   */
  async function login({ email, password }) {
    const res = await _fetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    if (res.ok) {
      localStorage.setItem('cl_token', res.data.token);
      localStorage.setItem('cl_user', JSON.stringify(res.data.user));
    }
    return res;
  }

  /**
   * POST /api/auth/register
   */
  async function register({ name, email, password, role, invitation_code }) {
    const body = { name, email, password, role: role || 'student' };
    if (invitation_code) body.invitation_code = invitation_code;
    const res = await _fetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    if (res.ok) {
      localStorage.setItem('cl_token', res.data.token);
      localStorage.setItem('cl_user', JSON.stringify(res.data.user));
    }
    return res;
  }

  /**
   * POST /api/auth/forgot-password
   */
  async function forgotPassword({ email }) {
    return _fetch('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }

  /**
   * POST /api/auth/reset-password
   */
  async function resetPassword({ token, password }) {
    return _fetch('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password })
    });
  }

  /**
   * Logout local
   */
  function logout() {
    localStorage.removeItem('cl_token');
    localStorage.removeItem('cl_user');
    localStorage.removeItem('cl_saved'); // cache local
    return { ok: true, loggedOut: true };
  }

  /**
   * GET /api/auth/me  — Atualiza user no localStorage e retorna
   */
  async function fetchMe() {
    const res = await _fetch('/auth/me');
    if (res.ok) {
      localStorage.setItem('cl_user', JSON.stringify(res.data.user));
      return res.data.user;
    }
    return null;
  }

  function getMe() {
    const raw = localStorage.getItem('cl_user');
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  }

  function isLoggedIn() { return !!localStorage.getItem('cl_token'); }
  function isAdmin() { const u = getMe(); return u?.role === 'admin'; }

  // ══════════════════════════════════════════════════
  //   PROJETOS SALVOS E LIKES DO USUÁRIO
  // ══════════════════════════════════════════════════

  async function toggleSaveProject(projectId) {
    const res = await _fetch(`/projects/${projectId}/save`, { method: 'POST' });
    if (res.ok) {
      // Atualizar cache local
      let saved = getSavedProjectsIds();
      if (res.data.saved) saved.push(projectId);
      else saved = saved.filter(id => id !== projectId);
      localStorage.setItem('cl_saved', JSON.stringify(saved));
      return res.data.saved; // booleano
    }
    return null;
  }

  /**
   * POST /api/projects/:id/like — toggles like and returns { liked, likes }
   */
  async function toggleLikeProject(projectId) {
    return await _fetch(`/projects/${projectId}/like`, { method: 'POST' });
  }

  /**
   * Enrollment endpoints
   */
  async function enrollProject(projectId) {
    return await _fetch(`/projects/${projectId}/enroll`, { method: 'POST' });
  }
  async function unenrollProject(projectId) {
    return await _fetch(`/projects/${projectId}/enroll`, { method: 'DELETE' });
  }
  async function getProjectEnrollments(projectId) {
    return await _fetch(`/projects/${projectId}/enrollments`);
  }

  // Apenas para renderização instantânea (cache)
  function getSavedProjectsIds() {
    const raw = localStorage.getItem('cl_saved') || '[]';
    try { return JSON.parse(raw); } catch { return []; }
  }
  function isProjectSaved(projectId) { 
    return getSavedProjectsIds().includes(projectId); 
  }

  // Busca lista detalhada do backend
  async function fetchSavedProjects() {
    return await _fetch('/projects/saved');
  }

  // ══════════════════════════════════════════════════
  //   USERS (admin)
  // ══════════════════════════════════════════════════

  async function getUsers() {
    return await _fetch('/users');
  }

  async function createUser({ name, email, password, role }) {
    return await _fetch('/users', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role })
    });
  }

  async function updateUser(id, patch) {
    return await _fetch(`/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch)
    });
  }

  async function deleteUser(id) {
    return await _fetch(`/users/${id}`, { method: 'DELETE' });
  }

  async function toggleUserStatus(id) {
    return await _fetch(`/users/${id}/status`, { method: 'PATCH' });
  }

  async function updateUserRole(id, role) {
    return await _fetch(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role })
    });
  }

  /**
   * GET /api/admin/stats — admin dashboard aggregates
   */
  async function getAdminStats() {
    return await _fetch('/admin/stats');
  }

  /**
   * PATCH /api/projects/:id/author — admin assigns or clears author
   */
  async function updateProjectAuthor(projectId, authorId) {
    return await _fetch(`/projects/${projectId}/author`, {
      method: 'PATCH',
      body: JSON.stringify({ author_id: authorId === null ? null : Number(authorId) })
    });
  }

  // ══════════════════════════════════════════════════
  //   TEACHER DASHBOARD
  // ══════════════════════════════════════════════════
  // ══════════════════════════════════════════════════
  //   STUDENT DASHBOARD
  // ══════════════════════════════════════════════════
  async function getStudentProgress() { return _fetch('/student/progress'); }

  async function getTeacherStats()              { return _fetch('/teacher/stats'); }
  async function getTeacherProjects()           { return _fetch('/teacher/projects'); }
  async function getTeacherAvailableProjects()  { return _fetch('/teacher/available-projects'); }
  async function claimProject(id)               { return _fetch(`/teacher/projects/${id}/claim`,   { method: 'POST' }); }
  async function releaseProject(id)             { return _fetch(`/teacher/projects/${id}/release`, { method: 'POST' }); }
  async function getTeacherStudents()           { return _fetch('/teacher/students'); }
  async function getTeacherSubmissions(params = {}) {
    const qs = new URLSearchParams(params).toString();
    return _fetch(`/teacher/submissions${qs ? '?' + qs : ''}`);
  }
  async function updateTeacherSubmissionStatus(id, status) {
    return _fetch(`/teacher/submissions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
  }

  // ══════════════════════════════════════════════════
  //   UPLOAD DE IMAGEM
  // ══════════════════════════════════════════════════

  /**
   * Enviar imagem multipart/form-data
   * @param {File} file
   */
  async function uploadImage(file) {
    const fd = new FormData();
    fd.append('avatar', file);
    return await _fetch('/auth/me/avatar', {
      method: 'POST',
      body: fd
    });
  }

  // ══════════════════════════════════════════════════
  //   SEARCH GLOBAL (Simples - chama o getProjects)
  // ══════════════════════════════════════════════════
  async function searchAll(query) {
    if (!query.trim()) return [];
    const res = await getProjects({ search: query, limit: 5 });
    if (res.ok) {
      return res.data.projects.map(p => ({
        id: p.id,
        title: p.title,
        type: 'Projeto',
        icon: p.icon || '📁'
      }));
    }
    return [];
  }

  // ── Submissions ───────────────────────────────────
  async function submitProjectStep(projectId, stepId, file) {
    const formData = new FormData();
    formData.append('file', file);
    return _fetch(`/projects/${projectId}/submissions/steps/${stepId}/submit`, {
      method: 'POST',
      body: formData,
    }, true); // isFormData = true
  }

  async function getProjectSubmissions(projectId) {
    return _fetch(`/projects/${projectId}/submissions`);
  }

  async function getAllSubmissions() {
    return _fetch(`/admin/submissions/all`);
  }

  async function updateSubmissionStatus(subId, status) {
    return _fetch(`/admin/submissions/${subId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  }

  // ── Exportar API pública ──────────────────────────
  return {
    getProjects,
    getProject,
    createProject,
    updateProject,
    deleteProject,
    
    login,
    register,
    forgotPassword,
    resetPassword,
    logout,
    fetchMe,
    getMe,
    isLoggedIn,
    isAdmin,
    
    uploadImage,
    
    fetchSavedProjects,
    toggleSaveProject,
    isProjectSaved,
    toggleLikeProject,
    enrollProject,
    unenrollProject,
    getProjectEnrollments,
    
    getUsers,
    createUser,
    updateUser,
    deleteUser,
    toggleUserStatus,
    updateUserRole,
    getAdminStats,
    updateProjectAuthor,
    getStudentProgress,
    getTeacherStats,
    getTeacherProjects,
    getTeacherAvailableProjects,
    claimProject,
    releaseProject,
    getTeacherStudents,
    getTeacherSubmissions,
    updateTeacherSubmissionStatus,
    searchAll,

    submitProjectStep,
    getProjectSubmissions,
    getAllSubmissions,
    updateSubmissionStatus
  };
})();
