import { api } from './api.js';

const workspace = document.querySelector('#workspace');
const status = document.querySelector('#status');
const logout = document.querySelector('#logout');

async function checkSession() {
  try {
    const user = await api('/api/auth/me');
    if (!workspace) {
      location.replace('/app');
      return;
    }
    document.querySelector('#username').textContent = user.username;
    workspace.hidden = false;
    status.textContent = '';
  } catch (error) {
    if (error.status === 401) location.replace('/login');
    else status.textContent = '⚠ Could not check your session. Reload to try again.';
  }
}

logout?.addEventListener('click', async () => {
  logout.disabled = true;
  try {
    await api('/api/auth/logout', { method: 'POST' });
    location.replace('/login');
  } catch {
    status.textContent = '⚠ Logout failed. Try again.';
    logout.disabled = false;
  }
});

window.addEventListener('pagehide', () => {
  if (workspace) workspace.hidden = true;
});
window.addEventListener('pageshow', () => {
  if (logout) logout.disabled = false;
  checkSession();
});
