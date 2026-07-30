// ===== State =====
let snippets = [];
let dragSrcIndex = null;
let editingId = null;
let currentTheme = 'device'; // 'light' | 'dark' | 'device'

// ===== DOM References =====
const toggleFormBtn = document.getElementById('toggleFormBtn');
const toggleBtnText = document.getElementById('toggleBtnText');
const addForm = document.getElementById('addForm');
const snippetTitle = document.getElementById('snippetTitle');
const snippetText = document.getElementById('snippetText');
const addBtn = document.getElementById('addBtn');
const snippetsList = document.getElementById('snippetsList');
const snippetCount = document.getElementById('snippetCount');
const emptyState = document.getElementById('emptyState');
const toast = document.getElementById('toast');
const modalOverlay = document.getElementById('modalOverlay');
const editTitle = document.getElementById('editTitle');
const editText = document.getElementById('editText');
const saveEditBtn = document.getElementById('saveEditBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const themeToggle = document.getElementById('themeToggle');
const themeMenu = document.getElementById('themeMenu');

// ===== Theme =====
const THEME_ICONS = {
  light: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="2"/>
    <line x1="12" y1="2" x2="12" y2="4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="12" y1="20" x2="12" y2="22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="2" y1="12" x2="4" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="20" y1="12" x2="22" y2="12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  dark: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  device: `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="2" y="3" width="20" height="14" rx="2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="8" y1="21" x2="16" y2="21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <line x1="12" y1="17" x2="12" y2="21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
};

function applyTheme(theme) {
  currentTheme = theme;
  document.body.classList.remove('theme-light', 'theme-dark');
  if (theme === 'light') document.body.classList.add('theme-light');
  if (theme === 'dark') document.body.classList.add('theme-dark');

  // Update toggle icon
  themeToggle.innerHTML = THEME_ICONS[theme];

  // Update active state on menu options
  document.querySelectorAll('.theme-option').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });

  // Persist
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.local.set({ theme });
  } else {
    localStorage.setItem('lc_theme', theme);
  }
}

function loadTheme() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get(['theme'], (result) => {
        resolve(result.theme || 'device');
      });
    } else {
      resolve(localStorage.getItem('lc_theme') || 'device');
    }
  });
}

// Theme toggle button — open/close menu
themeToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  themeMenu.classList.toggle('open');
});

// Theme option selection
themeMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('.theme-option');
  if (!btn) return;
  applyTheme(btn.dataset.theme);
  themeMenu.classList.remove('open');
});

// Close theme menu when clicking outside
document.addEventListener('click', (e) => {
  if (!themeMenu.contains(e.target) && !themeToggle.contains(e.target)) {
    themeMenu.classList.remove('open');
  }
});

// ===== Storage =====
function loadSnippets() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage) {
      chrome.storage.local.get(['snippets'], (result) => {
        resolve(result.snippets || []);
      });
    } else {
      // Fallback for testing outside extension context
      const stored = localStorage.getItem('lc_snippets');
      resolve(stored ? JSON.parse(stored) : []);
    }
  });
}

function saveSnippets() {
  if (typeof chrome !== 'undefined' && chrome.storage) {
    chrome.storage.local.set({ snippets });
  } else {
    localStorage.setItem('lc_snippets', JSON.stringify(snippets));
  }
}

// ===== Helpers =====
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function getDisplayTitle(snippet) {
  if (snippet.title && snippet.title.trim()) {
    return snippet.title.trim();
  }
  const text = snippet.text || '';
  return text.length > 28 ? text.slice(0, 28) + '…' : text || 'Untitled';
}

function showToast(message = 'Copied to clipboard!') {
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard!');
  } catch {
    // Fallback
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('Copied to clipboard!');
  }
}

// ===== Render =====
function renderSnippets() {
  snippetsList.innerHTML = '';
  snippetCount.textContent = snippets.length;

  if (snippets.length === 0) {
    emptyState.style.display = 'flex';
    return;
  }
  emptyState.style.display = 'none';

  snippets.forEach((snippet, index) => {
    const card = createSnippetCard(snippet, index);
    snippetsList.appendChild(card);
  });
}

function createSnippetCard(snippet, index) {
  const card = document.createElement('div');
  card.className = 'snippet-card';
  card.dataset.id = snippet.id;
  card.dataset.index = index;
  card.draggable = true;

  const displayTitle = getDisplayTitle(snippet);

  card.innerHTML = `
    <div class="snippet-header">
      <span class="drag-handle" title="Drag to reorder">⠿</span>
      <svg class="snippet-copy-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <button class="snippet-title-btn" title="Click to copy" data-action="copy">
        ${escapeHtml(displayTitle)}
      </button>
      <div class="snippet-actions">
        <button class="btn-expand" title="Show/hide full text" data-action="expand">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <polyline points="18 15 12 9 6 15" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="btn-icon" title="Edit" data-action="edit">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
        <button class="btn-icon" title="Delete" data-action="delete" style="color: #6a7a8a;">
          <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <polyline points="3 6 5 6 21 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M10 11v6M14 11v6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </button>
      </div>
    </div>
    <div class="snippet-body" data-body="${snippet.id}">
      <div class="snippet-content" data-action="copy-body" title="Click to copy">
        ${escapeHtml(snippet.text)}
      </div>
    </div>
  `;

  // Restore expanded state
  if (snippet.expanded) {
    const body = card.querySelector('.snippet-body');
    const expandBtn = card.querySelector('.btn-expand');
    body.classList.add('open');
    expandBtn.classList.add('expanded');
  }

  // Event delegation on card
  card.addEventListener('click', (e) => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (!action) return;

    if (action === 'copy' || action === 'copy-body') {
      copyToClipboard(snippet.text);
    } else if (action === 'expand') {
      toggleExpand(snippet.id, card);
    } else if (action === 'edit') {
      openEditModal(snippet.id);
    } else if (action === 'delete') {
      deleteSnippet(snippet.id);
    }
  });

  // Drag events
  card.addEventListener('dragstart', (e) => {
    dragSrcIndex = index;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  });

  card.addEventListener('dragend', () => {
    card.classList.remove('dragging');
    document.querySelectorAll('.snippet-card').forEach(c => c.classList.remove('drag-over'));
  });

  card.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    document.querySelectorAll('.snippet-card').forEach(c => c.classList.remove('drag-over'));
    card.classList.add('drag-over');
  });

  card.addEventListener('dragleave', () => {
    card.classList.remove('drag-over');
  });

  card.addEventListener('drop', (e) => {
    e.preventDefault();
    card.classList.remove('drag-over');
    const targetIndex = parseInt(card.dataset.index);
    if (dragSrcIndex !== null && dragSrcIndex !== targetIndex) {
      reorderSnippets(dragSrcIndex, targetIndex);
    }
    dragSrcIndex = null;
  });

  return card;
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ===== Toggle Expand =====
function toggleExpand(id, card) {
  const snippet = snippets.find(s => s.id === id);
  if (!snippet) return;

  snippet.expanded = !snippet.expanded;
  saveSnippets();

  const body = card.querySelector('.snippet-body');
  const expandBtn = card.querySelector('.btn-expand');

  body.classList.toggle('open', snippet.expanded);
  expandBtn.classList.toggle('expanded', snippet.expanded);
}

// ===== Add Snippet =====
function addSnippet() {
  const text = snippetText.value.trim();
  if (!text) {
    snippetText.focus();
    snippetText.style.borderColor = '#ff6b6b';
    setTimeout(() => { snippetText.style.borderColor = ''; }, 1200);
    return;
  }

  const snippet = {
    id: generateId(),
    title: snippetTitle.value.trim(),
    text,
    expanded: false,
    createdAt: Date.now(),
  };

  snippets.unshift(snippet);
  saveSnippets();
  renderSnippets();

  // Reset form
  snippetTitle.value = '';
  snippetText.value = '';

  // Close form
  addForm.classList.remove('open');
  toggleFormBtn.classList.remove('open');
  toggleBtnText.textContent = 'New snippet';
}

// ===== Delete Snippet =====
function deleteSnippet(id) {
  snippets = snippets.filter(s => s.id !== id);
  saveSnippets();
  renderSnippets();
}

// ===== Reorder =====
function reorderSnippets(fromIndex, toIndex) {
  const moved = snippets.splice(fromIndex, 1)[0];
  snippets.splice(toIndex, 0, moved);
  saveSnippets();
  renderSnippets();
}

// ===== Edit Modal =====
function openEditModal(id) {
  const snippet = snippets.find(s => s.id === id);
  if (!snippet) return;

  editingId = id;
  editTitle.value = snippet.title || '';
  editText.value = snippet.text || '';
  modalOverlay.classList.add('open');
  setTimeout(() => editText.focus(), 100);
}

function closeEditModal() {
  modalOverlay.classList.remove('open');
  editingId = null;
}

function saveEdit() {
  const text = editText.value.trim();
  if (!text) {
    editText.focus();
    editText.style.borderColor = '#ff6b6b';
    setTimeout(() => { editText.style.borderColor = ''; }, 1200);
    return;
  }

  const snippet = snippets.find(s => s.id === editingId);
  if (snippet) {
    snippet.title = editTitle.value.trim();
    snippet.text = text;
    saveSnippets();
    renderSnippets();
  }
  closeEditModal();
}

// ===== Event Listeners =====

// Toggle form
toggleFormBtn.addEventListener('click', () => {
  const isOpen = addForm.classList.toggle('open');
  toggleFormBtn.classList.toggle('open', isOpen);
  toggleBtnText.textContent = isOpen ? 'Cancel' : 'New snippet';
  if (isOpen) {
    setTimeout(() => snippetTitle.focus(), 50);
  }
});

// Add button
addBtn.addEventListener('click', addSnippet);

// Ctrl+Enter to add
snippetText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    addSnippet();
  }
});

// Edit modal
saveEditBtn.addEventListener('click', saveEdit);
cancelEditBtn.addEventListener('click', closeEditModal);

// Close modal on overlay click
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeEditModal();
});

// Ctrl+Enter in edit modal
editText.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    saveEdit();
  }
});

// Escape to close modal
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modalOverlay.classList.contains('open')) {
    closeEditModal();
  }
});

// ===== Init =====
async function init() {
  const [loadedSnippets, savedTheme] = await Promise.all([loadSnippets(), loadTheme()]);
  snippets = loadedSnippets;
  applyTheme(savedTheme);
  renderSnippets();
}

init();
