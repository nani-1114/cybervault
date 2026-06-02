/* ==========================================================================
   CYBERVAULT - FRONTEND SINGLE PAGE LOGIC
   ========================================================================== */

// --- STATE MANAGEMENT ---
const state = {
  currentUser: null,
  activeView: 'login', // login, register, dashboard
  activeTab: 'dashboard', // dashboard, admin
  sessionTimer: null,
  sessionTimeRemaining: 3600 // 1 hour in seconds
};

// --- DOM ELEMENTS ---
const elements = {
  appShell: document.getElementById('app-shell'),
  portalCard: document.getElementById('portal-card'),
  spinner: document.getElementById('global-spinner'),
  toastContainer: document.getElementById('toast-container'),
  
  // Views
  viewLogin: document.getElementById('view-login'),
  viewRegister: document.getElementById('view-register'),
  viewDashboard: document.getElementById('view-dashboard'),
  
  // Forms
  formLogin: document.getElementById('form-login'),
  formRegister: document.getElementById('form-register'),
  
  // Login Inputs
  loginUsername: document.getElementById('login-username'),
  loginPassword: document.getElementById('login-password'),
  
  // Register Inputs
  registerFullname: document.getElementById('register-fullname'),
  registerUsername: document.getElementById('register-username'),
  registerEmail: document.getElementById('register-email'),
  registerPassword: document.getElementById('register-password'),
  registerConfirmPassword: document.getElementById('register-confirm-password'),
  strengthFill: document.getElementById('strength-fill'),
  strengthText: document.getElementById('strength-text'),
  
  // View Toggle Buttons
  switchToRegister: document.getElementById('switch-to-register'),
  switchToLogin: document.getElementById('switch-to-login'),
  
  // Dashboard & Profile UI
  userDisplayName: document.getElementById('user-display-name'),
  userDisplayRole: document.getElementById('user-display-role'),
  userAvatarInitials: document.getElementById('user-avatar-initials'),
  btnLogout: document.getElementById('btn-logout'),
  vaultSessionId: document.getElementById('vault-session-id'),
  vaultRolePerms: document.getElementById('vault-role-perms'),
  btnVaultPing: document.getElementById('btn-vault-ping'),
  sessionTimeText: document.getElementById('dashboard-session-time'),
  
  // Admin UI Tabs & Subviews
  adminTabNav: document.getElementById('admin-tab-nav'),
  tabBtnDashboard: document.getElementById('tab-btn-dashboard'),
  tabBtnAdmin: document.getElementById('tab-btn-admin'),
  subviewDashboard: document.getElementById('subview-dashboard'),
  subviewAdmin: document.getElementById('subview-admin'),
  usersTableBody: document.getElementById('users-table-body'),
  adminUserCount: document.getElementById('admin-user-count')
};

// --- INITIALIZE APPLICATION ---
document.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  checkExistingSession();
  
  // Trigger ready animation once assets are parsed
  setTimeout(() => {
    elements.appShell.classList.remove('loading');
    elements.appShell.classList.add('ready');
  }, 100);
});

// --- SESSON RESTORATION CHECK ---
async function checkExistingSession() {
  showSpinner();
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    
    if (res.ok && data.success) {
      state.currentUser = data.user;
      navigateTo('dashboard');
      showToast('Authenticated', `Session restored for Agent ${data.user.username}`, 'info');
    } else {
      navigateTo('login');
    }
  } catch (error) {
    console.error('Session restoration failed:', error);
    navigateTo('login');
  } finally {
    hideSpinner();
  }
}

// --- SETUP EVENT LISTENERS ---
function setupEventListeners() {
  // View Toggles
  elements.switchToRegister.addEventListener('click', () => navigateTo('register'));
  elements.switchToLogin.addEventListener('click', () => navigateTo('login'));
  
  // Password Visibility Toggle Buttons
  document.querySelectorAll('.btn-toggle-password').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const input = e.currentTarget.closest('.input-group').querySelector('input');
      const icon = e.currentTarget.querySelector('i');
      
      if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-regular fa-eye-slash';
      } else {
        input.type = 'password';
        icon.className = 'fa-regular fa-eye';
      }
    });
  });

  // Password Strength Checker during typing
  elements.registerPassword.addEventListener('input', () => {
    const score = checkPasswordStrength(elements.registerPassword.value);
    updateStrengthMeter(score);
  });
  
  // Form submissions
  elements.formLogin.addEventListener('submit', handleLogin);
  elements.formRegister.addEventListener('submit', handleRegister);
  
  // Logout
  elements.btnLogout.addEventListener('click', handleLogout);
  
  // Vault Simulator Ping
  elements.btnVaultPing.addEventListener('click', handleVaultPing);
  
  // Admin Tabs
  elements.tabBtnDashboard.addEventListener('click', () => switchTab('dashboard'));
  elements.tabBtnAdmin.addEventListener('click', () => switchTab('admin'));
}

// --- VIEW SPA ROUTER ---
function navigateTo(viewName) {
  state.activeView = viewName;
  
  // Hide all main views
  elements.viewLogin.classList.add('hidden');
  elements.viewRegister.classList.add('hidden');
  elements.viewDashboard.classList.add('hidden');
  
  // Remove active tags
  elements.viewLogin.classList.remove('active');
  elements.viewRegister.classList.remove('active');
  elements.viewDashboard.classList.remove('active');
  
  if (viewName === 'login') {
    elements.viewLogin.classList.remove('hidden');
    elements.viewLogin.classList.add('active');
    elements.formLogin.reset();
    resetPasswordVisibilities();
  } else if (viewName === 'register') {
    elements.viewRegister.classList.remove('hidden');
    elements.viewRegister.classList.add('active');
    elements.formRegister.reset();
    updateStrengthMeter(0);
    resetPasswordVisibilities();
  } else if (viewName === 'dashboard') {
    elements.viewDashboard.classList.remove('hidden');
    elements.viewDashboard.classList.add('active');
    renderDashboard();
    startSessionTimer();
  }
}

function resetPasswordVisibilities() {
  document.querySelectorAll('.input-group input').forEach(input => {
    if (input.id.includes('password') || input.id.includes('confirm')) {
      input.type = 'password';
    }
  });
  document.querySelectorAll('.btn-toggle-password i').forEach(icon => {
    icon.className = 'fa-regular fa-eye';
  });
}

// --- SUB-TABS (ADMIN VS USER VIEWPORT) ---
function switchTab(tabName) {
  state.activeTab = tabName;
  
  elements.tabBtnDashboard.classList.remove('active');
  elements.tabBtnAdmin.classList.remove('active');
  elements.subviewDashboard.classList.remove('active');
  elements.subviewAdmin.classList.remove('active');
  
  if (tabName === 'dashboard') {
    elements.tabBtnDashboard.classList.add('active');
    elements.subviewDashboard.classList.add('active');
  } else if (tabName === 'admin') {
    elements.tabBtnAdmin.classList.add('active');
    elements.subviewAdmin.classList.add('active');
    loadAdminUsers();
  }
}

// --- RENDER SECURE USER DASHBOARD ---
function renderDashboard() {
  const user = state.currentUser;
  if (!user) return;
  
  // Personal Welcome Card
  elements.userDisplayName.textContent = user.fullName;
  elements.userAvatarInitials.textContent = user.fullName
    .split(' ')
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  
  // Set Role Styles
  elements.userDisplayRole.textContent = user.role;
  if (user.role === 'admin') {
    elements.userDisplayRole.className = 'user-role-tag admin';
    elements.adminTabNav.classList.remove('hidden');
  } else if (user.role === 'moderator') {
    elements.userDisplayRole.className = 'user-role-tag moderator';
    elements.adminTabNav.classList.remove('hidden');
  } else {
    elements.userDisplayRole.className = 'user-role-tag';
    elements.adminTabNav.classList.add('hidden');
    switchTab('dashboard'); // Fallback in case tab was left on admin
  }
  
  // Render Encrypted Data Block
  elements.vaultSessionId.textContent = `SES_${btoa(user.id).substring(0, 16)}`;
  elements.vaultRolePerms.textContent = user.role === 'admin' 
    ? 'GRANT_ALL::READ,WRITE,ELEVATE,TERMINATE' 
    : user.role === 'moderator'
      ? 'GRANT_STAFF::READ,VAULT_PING'
      : 'GRANT_DEFAULT::READ,VAULT_PING';
}

// --- LOGIN CONTROLLER ---
async function handleLogin(e) {
  e.preventDefault();
  
  const usernameOrEmail = elements.loginUsername.value.trim();
  const password = elements.loginPassword.value;
  
  if (!usernameOrEmail || !password) {
    showToast('Validation Error', 'Please supply both username/email and password.', 'error');
    return;
  }
  
  showSpinner();
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernameOrEmail, password })
    });
    
    const data = await res.json();
    
    if (res.ok && data.success) {
      state.currentUser = data.user;
      showToast('Access Approved', `Welcome back, Agent ${data.user.username}!`, 'success');
      navigateTo('dashboard');
    } else {
      showToast('Access Denied', data.message || 'Verification mismatch.', 'error');
    }
  } catch (error) {
    console.error('Login error:', error);
    showToast('System Malfunction', 'Unable to establish secure tunnel to authenticating node.', 'error');
  } finally {
    hideSpinner();
  }
}

// --- REGISTRATION CONTROLLER ---
async function handleRegister(e) {
  e.preventDefault();
  
  const fullName = elements.registerFullname.value.trim();
  const username = elements.registerUsername.value.trim();
  const email = elements.registerEmail.value.trim();
  const password = elements.registerPassword.value;
  const confirmPassword = elements.registerConfirmPassword.value;
  
  // Validation
  if (!fullName || !username || !email || !password || !confirmPassword) {
    showToast('Registry Error', 'All fields are mandatory to build new credentials.', 'error');
    return;
  }
  
  if (password !== confirmPassword) {
    showToast('Registry Error', 'Secured passwords do not match.', 'error');
    return;
  }
  
  if (password.length < 6) {
    showToast('Registry Error', 'Password strength is insufficient (min 6 characters).', 'error');
    return;
  }
  
  showSpinner();
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fullName, username, email, password })
    });
    
    const data = await res.json();
    
    if (res.ok && data.success) {
      showToast('Credentials Created', data.message, 'success');
      navigateTo('login');
      // Autofill the login input to make user experience ultra-fluid
      elements.loginUsername.value = username;
    } else {
      showToast('Registry Refused', data.message || 'Unique requirement violation.', 'error');
    }
  } catch (error) {
    console.error('Registration error:', error);
    showToast('Registry Error', 'Server interface unavailable to create credentials.', 'error');
  } finally {
    hideSpinner();
  }
}

// --- LOGOUT CONTROLLER ---
async function handleLogout() {
  showSpinner();
  try {
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    const data = await res.json();
    
    if (res.ok) {
      state.currentUser = null;
      clearInterval(state.sessionTimer);
      showToast('Session Closed', 'Credentials retracted. Gateway secured.', 'info');
      navigateTo('login');
    } else {
      showToast('Logout Warning', 'Secure cookie retraction encountered issues.', 'error');
    }
  } catch (error) {
    console.error('Logout error:', error);
    showToast('Communication Failure', 'Retraction offline. Cleared client cache.', 'info');
    state.currentUser = null;
    navigateTo('login');
  } finally {
    hideSpinner();
  }
}

// --- SECURE VAULT PING ---
async function handleVaultPing() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    
    if (res.ok && data.success) {
      showToast('Vault Verification', `Authentic handshake active. Role permissions: ${data.user.role.toUpperCase()}`, 'success');
    } else {
      showToast('Security Alert', 'Verification signature rejected! Terminating session.', 'error');
      handleLogout();
    }
  } catch (error) {
    showToast('Network Alert', 'Handshake failed to reach security hub.', 'error');
  }
}

// --- ADMIN LAYER: USER DIRECTORY CRUDS ---
async function loadAdminUsers() {
  try {
    const res = await fetch('/api/admin/users');
    const data = await res.json();
    
    if (res.ok && data.success) {
      elements.adminUserCount.textContent = `${data.users.length} Agent${data.users.length === 1 ? '' : 's'}`;
      renderUsersTable(data.users);
    } else {
      showToast('Unauthorized Request', data.message || 'Access blocked for your credentials.', 'error');
      switchTab('dashboard');
    }
  } catch (error) {
    console.error('Admin user fetch failed:', error);
    showToast('Database Offline', 'Failed to retrieve agent records.', 'error');
  }
}

function renderUsersTable(users) {
  elements.usersTableBody.innerHTML = '';
  
  users.forEach(user => {
    const tr = document.createElement('tr');
    
    // Prevent actions on the self-authenticated user or the root seed admin
    const isSelf = state.currentUser && state.currentUser.id === user.id;
    const isBootstrapAdmin = user.username === 'admin';
    const isCurrentUserAdmin = state.currentUser && state.currentUser.role === 'admin';
    
    // Disable inputs/buttons if the logged-in user is a Moderator (not Admin), or if it is self/bootstrap admin
    const selectDisabled = isSelf || isBootstrapAdmin || !isCurrentUserAdmin;
    const deleteDisabled = isSelf || isBootstrapAdmin || !isCurrentUserAdmin;

    tr.innerHTML = `
      <td>
        <div class="user-cell-meta">
          <span class="user-cell-name">${escapeHtml(user.fullName)} ${isSelf ? '<span style="color: var(--secondary); font-size:10px;">(You)</span>' : ''}</span>
          <span class="user-cell-username">@${escapeHtml(user.username)}</span>
        </div>
      </td>
      <td>${escapeHtml(user.email)}</td>
      <td>
        <select class="role-select" 
          onchange="updateUserRole('${user.id}', this.value)"
          ${selectDisabled ? 'disabled' : ''}>
          <option value="user" ${user.role === 'user' ? 'selected' : ''}>User</option>
          <option value="moderator" ${user.role === 'moderator' ? 'selected' : ''}>Moderator</option>
          <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
        </select>
      </td>
      <td style="text-align: right;">
        <div class="admin-actions">
          <button class="btn-action delete" title="Terminate Credentials" 
            onclick="deleteUser('${user.id}')"
            ${deleteDisabled ? 'disabled' : ''}>
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </div>
      </td>
    `;
    
    elements.usersTableBody.appendChild(tr);
  });
}

// Global scope bindings for inline action click events
window.updateUserRole = async (userId, newRole) => {
  try {
    const res = await fetch('/api/admin/users/role', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, newRole })
    });
    
    const data = await res.json();
    
    if (res.ok && data.success) {
      showToast('Registry Updated', `Agent role changed to ${newRole.toUpperCase()}`, 'success');
      loadAdminUsers();
    } else {
      showToast('Update Blocked', data.message || 'Action refused by security system.', 'error');
    }
  } catch (error) {
    showToast('Registry Error', 'Unable to transmit registry change.', 'error');
  }
};

window.deleteUser = async (userId) => {
  if (!confirm('Are you absolutely certain you want to terminate these user credentials permanently?')) {
    return;
  }
  
  try {
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: 'DELETE'
    });
    
    const data = await res.json();
    
    if (res.ok && data.success) {
      showToast('Credentials Terminated', 'Agent credentials permanently deleted.', 'success');
      loadAdminUsers();
    } else {
      showToast('Termination Blocked', data.message || 'Action refused by security system.', 'error');
    }
  } catch (error) {
    showToast('Registry Error', 'Unable to transmit registry deletion.', 'error');
  }
};

// --- PASSWORD STRENGTH UTILS ---
function checkPasswordStrength(password) {
  let score = 0;
  if (!password) return score;
  
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  
  return score;
}

function updateStrengthMeter(score) {
  let width = '0%';
  let color = 'var(--danger)';
  let label = 'Password Strength';
  
  if (score > 0) {
    if (score <= 2) {
      width = '33%';
      color = 'var(--danger)';
      label = 'Weak';
    } else if (score <= 4) {
      width = '66%';
      color = 'var(--warning)';
      label = 'Moderate';
    } else {
      width = '100%';
      color = 'var(--success)';
      label = 'Strong';
    }
  }
  
  elements.strengthFill.style.width = width;
  elements.strengthFill.style.backgroundColor = color;
  elements.strengthText.textContent = `Strength: ${label}`;
  elements.strengthText.style.color = score === 0 ? 'var(--text-muted)' : color;
}

// --- SESSION EXPIRATION TIMER SIMULATOR ---
function startSessionTimer() {
  clearInterval(state.sessionTimer);
  state.sessionTimeRemaining = 3600; // Reset timer to 1 hr
  
  elements.sessionTimeText.textContent = '1h 00m';
  
  state.sessionTimer = setInterval(() => {
    state.sessionTimeRemaining--;
    
    if (state.sessionTimeRemaining <= 0) {
      clearInterval(state.sessionTimer);
      showToast('Session Expired', 'Authentication credentials expired. Terminating connection.', 'warning');
      handleLogout();
      return;
    }
    
    const minutes = Math.floor(state.sessionTimeRemaining / 60);
    const seconds = state.sessionTimeRemaining % 60;
    
    elements.sessionTimeText.textContent = `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
  }, 1000);
}

// --- SEED ACC PRE-FILL HELPER ---
window.fillCredentials = (username, password) => {
  elements.loginUsername.value = username;
  elements.loginPassword.value = password;
  
  // Force floating label update in inputs
  elements.loginUsername.dispatchEvent(new Event('input'));
  elements.loginPassword.dispatchEvent(new Event('input'));
  
  showToast('Autofill Active', `Loaded seed credentials for @${username}`, 'info');
};

// --- CUSTOM FLOATING NOTIFICATIONS (TOASTS) ---
function showToast(title, message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let iconClass = 'fa-solid fa-circle-info';
  if (type === 'success') iconClass = 'fa-solid fa-circle-check';
  if (type === 'error') iconClass = 'fa-solid fa-triangle-exclamation';
  if (type === 'warning') iconClass = 'fa-solid fa-shield-halved';
  
  toast.innerHTML = `
    <div class="toast-icon"><i class="${iconClass}"></i></div>
    <div class="toast-body">
      <span class="toast-title">${escapeHtml(title)}</span>
      <span class="toast-message">${escapeHtml(message)}</span>
    </div>
    <button class="toast-close" onclick="this.closest('.toast').remove()"><i class="fa-solid fa-xmark"></i></button>
  `;
  
  elements.toastContainer.appendChild(toast);
  
  // Automatically discard toast after 4.5 seconds
  setTimeout(() => {
    toast.classList.add('removing');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 4500);
}

// --- UTILS ---
function showSpinner() {
  elements.spinner.classList.remove('hidden');
}

function hideSpinner() {
  elements.spinner.classList.add('hidden');
}

function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
