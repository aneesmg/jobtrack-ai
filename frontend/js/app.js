// ============================================
// Firebase Config — REPLACE with your project values
// ============================================
const FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const BACKEND_URL = window.location.hostname === 'localhost'
  ? 'http://localhost:3001'
  : 'https://your-backend.onrender.com';

// ============================================
// Firebase SDK (v10 modular)
// ============================================
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

const firebaseApp = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(firebaseApp);
const googleProvider = new GoogleAuthProvider();

// ============================================
// DOM References
// ============================================
const $ = id => document.getElementById(id);
const authScreen = $('auth-screen');
const appScreen = $('app');
const authForm = $('auth-form');
const authEmail = $('auth-email');
const authPassword = $('auth-password');
const authSubmitBtn = $('auth-submit-btn');
const authToggle = $('auth-toggle');
const authError = $('auth-error');
const btnGoogle = $('btn-google');
const btnLogout = $('btn-logout');
const userAvatar = $('user-avatar');
const btnAdd = $('btn-add');
const modalOverlay = $('modal-overlay');
const modalTitle = $('modal-title');
const modalClose = $('modal-close');
const btnCancel = $('btn-cancel');
const appForm = $('app-form');
const editId = $('edit-id');
const aiOverlay = $('ai-overlay');
const aiClose = $('ai-close');
const aiContext = $('ai-context');
const aiQuestion = $('ai-question');
const btnAiSend = $('btn-ai-send');
const aiResponse = $('ai-response');

let isSignUp = false;
let currentUser = null;
let userToken = '';
let apps = [];

// ============================================
// Auth Logic
// ============================================
authToggle.addEventListener('click', () => {
  isSignUp = !isSignUp;
  authSubmitBtn.textContent = isSignUp ? 'Create Account' : 'Sign In';
  authToggle.innerHTML = isSignUp
    ? 'Already have an account? <span>Sign In</span>'
    : "Don't have an account? <span>Sign Up</span>";
  authError.textContent = '';
});

authForm.addEventListener('submit', async e => {
  e.preventDefault();
  authError.textContent = '';
  const email = authEmail.value.trim();
  const pass = authPassword.value;
  try {
    if (isSignUp) {
      await createUserWithEmailAndPassword(auth, email, pass);
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
  } catch (err) {
    authError.textContent = err.message.replace('Firebase: ', '');
  }
});

btnGoogle.addEventListener('click', async () => {
  authError.textContent = '';
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    authError.textContent = err.message.replace('Firebase: ', '');
  }
});

btnLogout.addEventListener('click', () => signOut(auth));

onAuthStateChanged(auth, async user => {
  if (user) {
    currentUser = user;
    userToken = await user.getIdToken();
    userAvatar.textContent = (user.displayName || user.email || '?')[0].toUpperCase();
    authScreen.classList.add('hidden');
    appScreen.classList.remove('hidden');
    await fetchApps();
  } else {
    currentUser = null;
    userToken = '';
    apps = [];
    authScreen.classList.remove('hidden');
    appScreen.classList.add('hidden');
  }
});

// ============================================
// API Helpers
// ============================================
async function api(method, path, body) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${userToken}` }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BACKEND_URL}${path}`, opts);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// ============================================
// CRUD
// ============================================
async function fetchApps() {
  try {
    apps = await api('GET', '/api/applications');
    renderAll();
  } catch (err) {
    console.error('Failed to fetch:', err);
  }
}

function renderAll() {
  const statuses = ['applied', 'interview', 'offer', 'rejected'];
  let total = 0;
  const counts = { applied: 0, interview: 0, offer: 0, rejected: 0 };

  statuses.forEach(status => {
    const col = $(`col-${status}`);
    const filtered = apps.filter(a => a.status === status);
    counts[status] = filtered.length;
    total += filtered.length;
    col.innerHTML = filtered.length === 0
      ? '<div class="empty-state">No applications here</div>'
      : filtered.map(cardHTML).join('');
  });

  $('count-applied').textContent = counts.applied;
  $('count-interview').textContent = counts.interview;
  $('count-offer').textContent = counts.offer;
  $('count-rejected').textContent = counts.rejected;
  $('stat-total').textContent = total;
  $('stat-applied').textContent = counts.applied;
  $('stat-interview').textContent = counts.interview;
  $('stat-offer').textContent = counts.offer;

  attachDragListeners();
}

function cardHTML(app) {
  const date = app.dateApplied
    ? new Date(app.dateApplied + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : '';
  const notes = app.notes
    ? `<div class="card-notes">${esc(app.notes)}</div>`
    : '';
  return `
    <div class="card" draggable="true" data-id="${app.id}">
      <div class="card-company">${esc(app.company)}</div>
      <div class="card-role">${esc(app.role)}</div>
      ${notes}
      <div class="card-meta">
        <span class="card-date">${date}</span>
        <div class="card-actions">
          <button class="card-btn edit" data-id="${app.id}" title="Edit">&#9998;</button>
          <button class="card-btn del" data-id="${app.id}" title="Delete">&times;</button>
        </div>
      </div>
      <button class="btn-ask-ai" data-ai="${app.id}">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
        Ask AI
      </button>
    </div>`;
}

function esc(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

// ============================================
// Drag & Drop
// ============================================
function attachDragListeners() {
  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('dragstart', e => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', card.dataset.id);
      e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      document.querySelectorAll('.column').forEach(c => c.classList.remove('drag-over'));
    });
  });

  document.querySelectorAll('.card-btn.edit').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openEdit(btn.dataset.id);
    });
  });

  document.querySelectorAll('.card-btn.del').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      deleteApp(btn.dataset.id);
    });
  });

  document.querySelectorAll('.btn-ask-ai').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openAI(btn.dataset.ai);
    });
  });
}

document.querySelectorAll('.column-cards').forEach(col => {
  col.addEventListener('dragover', e => {
    e.preventDefault();
    col.closest('.column').classList.add('drag-over');
  });
  col.addEventListener('dragleave', () => {
    col.closest('.column').classList.remove('drag-over');
  });
  col.addEventListener('drop', async e => {
    e.preventDefault();
    col.closest('.column').classList.remove('drag-over');
    const id = e.dataTransfer.getData('text/plain');
    const newStatus = col.closest('.column').dataset.status;
    if (!id || !newStatus) return;
    try {
      await api('PATCH', `/api/applications/${id}/status`, { status: newStatus });
      const app = apps.find(a => a.id === id);
      if (app) app.status = newStatus;
      renderAll();
    } catch (err) {
      console.error('Status update failed:', err);
    }
  });
});

// ============================================
// Form / Modal
// ============================================
btnAdd.addEventListener('click', () => {
  modalTitle.textContent = 'New Application';
  editId.value = '';
  appForm.reset();
  $('inp-date').value = new Date().toISOString().split('T')[0];
  modalOverlay.classList.add('active');
  setTimeout(() => $('inp-company').focus(), 100);
});

function openEdit(id) {
  const app = apps.find(a => a.id === id);
  if (!app) return;
  modalTitle.textContent = 'Edit Application';
  editId.value = app.id;
  $('inp-company').value = app.company;
  $('inp-role').value = app.role;
  $('inp-date').value = app.dateApplied || '';
  $('inp-status').value = app.status;
  $('inp-notes').value = app.notes || '';
  modalOverlay.classList.add('active');
}

modalClose.addEventListener('click', () => modalOverlay.classList.remove('active'));
btnCancel.addEventListener('click', () => modalOverlay.classList.remove('active'));
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) modalOverlay.classList.remove('active'); });

appForm.addEventListener('submit', async e => {
  e.preventDefault();
  const data = {
    company: $('inp-company').value.trim(),
    role: $('inp-role').value.trim(),
    dateApplied: $('inp-date').value,
    status: $('inp-status').value,
    notes: $('inp-notes').value.trim()
  };
  try {
    if (editId.value) {
      await api('PUT', `/api/applications/${editId.value}`, data);
    } else {
      await api('POST', '/api/applications', data);
    }
    modalOverlay.classList.remove('active');
    await fetchApps();
  } catch (err) {
    console.error('Save failed:', err);
  }
});

async function deleteApp(id) {
  if (!confirm('Delete this application?')) return;
  try {
    await api('DELETE', `/api/applications/${id}`);
    apps = apps.filter(a => a.id !== id);
    renderAll();
  } catch (err) {
    console.error('Delete failed:', err);
  }
}

// ============================================
// AI
// ============================================
function openAI(id) {
  const app = apps.find(a => a.id === id);
  if (!app) return;
  window._aiTarget = app;
  aiContext.innerHTML = `<strong>${esc(app.company)}</strong> — ${esc(app.role)}` +
    (app.notes ? `<br><span style="color:var(--text-muted)">${esc(app.notes)}</span>` : '');
  aiQuestion.value = '';
  aiResponse.innerHTML = '<p class="ai-placeholder">Click a suggestion or type your own question.</p>';
  aiOverlay.classList.add('active');
}

aiClose.addEventListener('click', () => aiOverlay.classList.remove('active'));
aiOverlay.addEventListener('click', e => { if (e.target === aiOverlay) aiOverlay.classList.remove('active'); });

document.querySelectorAll('.ai-chip').forEach(chip => {
  chip.addEventListener('click', () => {
    aiQuestion.value = chip.dataset.q;
    sendAI();
  });
});

btnAiSend.addEventListener('click', sendAI);
aiQuestion.addEventListener('keydown', e => { if (e.key === 'Enter') sendAI(); });

async function sendAI() {
  const target = window._aiTarget;
  if (!target) return;
  const question = aiQuestion.value.trim();
  if (!question) return;

  aiResponse.innerHTML = '<div class="ai-loading">Thinking <span class="ai-dots"><span></span><span></span><span></span></span></div>';
  btnAiSend.disabled = true;

  try {
    const data = await api('POST', '/api/ai-feedback', {
      company: target.company,
      role: target.role,
      notes: target.notes,
      question
    });
    aiResponse.textContent = data.feedback;
  } catch (err) {
    aiResponse.innerHTML = '<p class="ai-placeholder">Failed to get AI response. Please try again.</p>';
  } finally {
    btnAiSend.disabled = false;
  }
}

// ============================================
// Keyboard Shortcuts
// ============================================
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    modalOverlay.classList.remove('active');
    aiOverlay.classList.remove('active');
  }
});
