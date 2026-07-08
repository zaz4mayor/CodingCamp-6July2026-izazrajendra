/* ═══════════════════════════════════════════
   STORAGE KEYS
═══════════════════════════════════════════ */
const STORAGE_KEY    = 'expense_tracker_v1';
const CATEGORIES_KEY = 'expense_categories_v1';
const BUDGETS_KEY    = 'expense_budgets_v1';
const THEME_KEY      = 'expense_theme_v1';

/* ═══════════════════════════════════════════
   DEFAULT CATEGORIES
═══════════════════════════════════════════ */
const DEFAULT_CATEGORIES = [
  { name: 'Food',      color: '#ff7f7f', emoji: '🍔' },
  { name: 'Transport', color: '#7fb3ff', emoji: '🚌' },
  { name: 'Fun',       color: '#a0e57a', emoji: '🎉' },
];

/* ═══════════════════════════════════════════
   STATE
═══════════════════════════════════════════ */
let transactions = loadTransactions();
let categories   = loadCategories();
let budgets      = loadBudgets();

/* ═══════════════════════════════════════════
   PERSISTENCE HELPERS
═══════════════════════════════════════════ */
function loadTransactions() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveTransactions(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function loadCategories() {
  try {
    const stored = JSON.parse(localStorage.getItem(CATEGORIES_KEY));
    return Array.isArray(stored) && stored.length ? stored : [...DEFAULT_CATEGORIES];
  } catch { return [...DEFAULT_CATEGORIES]; }
}
function saveCategories() {
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
}

function loadBudgets() {
  try { return JSON.parse(localStorage.getItem(BUDGETS_KEY)) || {}; }
  catch { return {}; }
}
function saveBudgets() {
  localStorage.setItem(BUDGETS_KEY, JSON.stringify(budgets));
}

/* ═══════════════════════════════════════════
   DARK / LIGHT MODE
═══════════════════════════════════════════ */
const btnTheme = document.getElementById('btn-theme');
const htmlEl   = document.documentElement;

function applyTheme(theme) {
  htmlEl.setAttribute('data-theme', theme);
  btnTheme.textContent = theme === 'dark' ? '☀️ Light' : '🌙 Dark';
  localStorage.setItem(THEME_KEY, theme);

  // Update Chart.js legend/tooltip colours to match theme
  const labelColor = theme === 'dark' ? '#e8eaf0' : '#1e2a38';
  pieChart.options.plugins.legend.labels.color = labelColor;
  pieChart.update();
}

function loadTheme() {
  // Honour saved preference, otherwise use OS preference
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

btnTheme.addEventListener('click', () => {
  const current = htmlEl.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
});

/* ═══════════════════════════════════════════
   CATEGORY COLOR HELPER
═══════════════════════════════════════════ */
function getCategoryColor(name) {
  const cat = categories.find(c => c.name === name);
  return cat ? cat.color : '#cccccc';
}

/* ═══════════════════════════════════════════
   DOM REFS
═══════════════════════════════════════════ */
const form          = document.getElementById('tx-form');
const nameInput     = document.getElementById('item-name');
const amountInput   = document.getElementById('amount');
const catSelect     = document.getElementById('category');
const totalEl       = document.getElementById('total-balance');
const txList        = document.getElementById('tx-list');
const emptyState    = document.getElementById('empty-state');
const chartEmpty    = document.getElementById('chart-empty');
const chartCanvas   = document.getElementById('spending-chart');

const errName       = document.getElementById('err-name');
const errAmount     = document.getElementById('err-amount');
const errCat        = document.getElementById('err-category');

const catForm       = document.getElementById('cat-form');
const catNameInput  = document.getElementById('cat-name');
const catColorInput = document.getElementById('cat-color');
const errCatName    = document.getElementById('err-cat-name');
const categoryListEl= document.getElementById('category-list');

const btnCsv        = document.getElementById('btn-csv');
const btnJson       = document.getElementById('btn-json');

/* ═══════════════════════════════════════════
   CHART
═══════════════════════════════════════════ */
let pieChart = new Chart(chartCanvas, {
  type: 'doughnut',
  data: {
    labels: [],
    datasets: [{
      data: [],
      backgroundColor: [],
      borderWidth: 2,
      borderColor: 'transparent',
      hoverOffset: 8,
    }]
  },
  options: {
    responsive: true,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          padding: 16,
          font: { size: 13 },
          usePointStyle: true,
          color: '#1e2a38',
        }
      },
      tooltip: {
        callbacks: { label: ctx => ` $${ctx.parsed.toFixed(2)}` }
      }
    },
    cutout: '58%',
  }
});

/* ═══════════════════════════════════════════
   VALIDATION
═══════════════════════════════════════════ */
function setError(input, errEl, message) {
  input.classList.add('invalid');
  errEl.textContent = message;
  errEl.classList.add('visible');
}
function clearError(input, errEl) {
  input.classList.remove('invalid');
  errEl.classList.remove('visible');
}

function validateTxForm() {
  let valid = true;
  if (!nameInput.value.trim()) {
    setError(nameInput, errName, 'Please enter an item name.');
    valid = false;
  } else { clearError(nameInput, errName); }

  const amount = parseFloat(amountInput.value);
  if (!amountInput.value || isNaN(amount) || amount <= 0) {
    setError(amountInput, errAmount, 'Please enter a valid amount greater than 0.');
    valid = false;
  } else { clearError(amountInput, errAmount); }

  if (!catSelect.value) {
    setError(catSelect, errCat, 'Please select a category.');
    valid = false;
  } else { clearError(catSelect, errCat); }

  return valid;
}

nameInput.addEventListener('input',  () => clearError(nameInput,   errName));
amountInput.addEventListener('input', () => clearError(amountInput, errAmount));
catSelect.addEventListener('change', () => clearError(catSelect,   errCat));

/* ═══════════════════════════════════════════
   TRANSACTION FORM SUBMIT
═══════════════════════════════════════════ */
form.addEventListener('submit', e => {
  e.preventDefault();
  if (!validateTxForm()) return;

  const tx = {
    id:       Date.now(),
    name:     nameInput.value.trim(),
    amount:   parseFloat(parseFloat(amountInput.value).toFixed(2)),
    category: catSelect.value,
    date:     new Date().toISOString(),
  };

  transactions.unshift(tx);
  saveTransactions(transactions);

  nameInput.value   = '';
  amountInput.value = '';
  catSelect.value   = '';

  render();
});

/* ═══════════════════════════════════════════
   DELETE TRANSACTION
═══════════════════════════════════════════ */
function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveTransactions(transactions);
  render();
}

/* ═══════════════════════════════════════════
   CATEGORY FORM SUBMIT
═══════════════════════════════════════════ */
catForm.addEventListener('submit', e => {
  e.preventDefault();
  const name = catNameInput.value.trim();

  if (!name) {
    catNameInput.classList.add('invalid');
    errCatName.textContent = 'Please enter a category name.';
    errCatName.classList.add('visible');
    return;
  }
  if (categories.find(c => c.name.toLowerCase() === name.toLowerCase())) {
    catNameInput.classList.add('invalid');
    errCatName.textContent = 'That category already exists.';
    errCatName.classList.add('visible');
    return;
  }

  catNameInput.classList.remove('invalid');
  errCatName.classList.remove('visible');

  categories.push({ name, color: catColorInput.value, emoji: '🏷️' });
  saveCategories();
  catNameInput.value  = '';
  catColorInput.value = '#a78bfa';

  render();
});

catNameInput.addEventListener('input', () => {
  catNameInput.classList.remove('invalid');
  errCatName.classList.remove('visible');
});

/* ═══════════════════════════════════════════
   DELETE CATEGORY
═══════════════════════════════════════════ */
function deleteCategory(name) {
  if (transactions.find(t => t.category === name)) {
    alert(`Cannot delete "${name}" — it has transactions. Delete those first.`);
    return;
  }
  categories = categories.filter(c => c.name !== name);
  delete budgets[name];
  saveCategories();
  saveBudgets();
  render();
}

/* ═══════════════════════════════════════════
   BUDGET LIMIT UPDATE
═══════════════════════════════════════════ */
function updateBudget(catName, value) {
  const val = parseFloat(value);
  if (!isNaN(val) && val > 0) {
    budgets[catName] = val;
  } else {
    delete budgets[catName];
  }
  saveBudgets();
  render();
}

/* ═══════════════════════════════════════════
   DOWNLOAD / EXPORT
═══════════════════════════════════════════ */
btnCsv.addEventListener('click',  downloadCSV);
btnJson.addEventListener('click', downloadJSON);

function downloadCSV() {
  if (transactions.length === 0) { alert('No transactions to export.'); return; }
  const header = ['Date', 'Item Name', 'Category', 'Amount'];
  const rows = transactions.map(t => [
    new Date(t.date).toLocaleDateString(),
    `"${t.name.replace(/"/g, '""')}"`,
    t.category,
    t.amount.toFixed(2),
  ]);
  const csv = [header, ...rows].map(r => r.join(',')).join('\n');
  triggerDownload(csv, 'expenses.csv', 'text/csv');
}

function downloadJSON() {
  if (transactions.length === 0) { alert('No transactions to export.'); return; }
  triggerDownload(JSON.stringify(transactions, null, 2), 'expenses.json', 'application/json');
}

function triggerDownload(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ═══════════════════════════════════════════
   UTILITY
═══════════════════════════════════════════ */
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ═══════════════════════════════════════════
   RENDER — category <select> options
═══════════════════════════════════════════ */
function renderCategorySelect() {
  const current = catSelect.value;
  catSelect.innerHTML = '<option value="">-- Select category --</option>';
  categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value       = cat.name;
    opt.textContent = `${cat.emoji} ${cat.name}`;
    if (cat.name === current) opt.selected = true;
    catSelect.appendChild(opt);
  });
}

/* ═══════════════════════════════════════════
   RENDER — category manager list
═══════════════════════════════════════════ */
function renderCategoryList() {
  categoryListEl.innerHTML = '';

  const totals = {};
  transactions.forEach(t => {
    totals[t.category] = (totals[t.category] || 0) + t.amount;
  });

  categories.forEach(cat => {
    const spent  = totals[cat.name] || 0;
    const budget = budgets[cat.name] || 0;
    const over   = budget > 0 && spent > budget;

    const row = document.createElement('div');
    row.className = 'cat-row' + (over ? ' over-limit' : '');

    row.innerHTML = `
      <span class="cat-swatch" style="background:${cat.color}"></span>
      <span class="cat-row-name">${escapeHtml(cat.emoji)} ${escapeHtml(cat.name)}</span>
      <span class="cat-row-spent ${over ? 'over-limit-text' : ''}">$${spent.toFixed(2)}</span>
      <div class="cat-budget-wrap">
        <span class="cat-budget-label">Limit $</span>
        <input
          type="number"
          class="cat-budget-input"
          placeholder="none"
          min="0"
          step="0.01"
          value="${budget > 0 ? budget : ''}"
          data-cat="${escapeHtml(cat.name)}"
        />
      </div>
      ${over ? '<span class="over-badge">Over!</span>' : ''}
      <button class="btn-delete-cat" data-cat="${escapeHtml(cat.name)}" aria-label="Delete ${escapeHtml(cat.name)}">&#x2715;</button>
    `;

    row.querySelector('.cat-budget-input').addEventListener('change', function () {
      updateBudget(this.dataset.cat, this.value);
    });
    row.querySelector('.btn-delete-cat').addEventListener('click', function () {
      deleteCategory(this.dataset.cat);
    });

    categoryListEl.appendChild(row);
  });
}

/* ═══════════════════════════════════════════
   RENDER — total balance
═══════════════════════════════════════════ */
function renderTotal() {
  const total = transactions.reduce((sum, t) => sum + t.amount, 0);
  totalEl.textContent = '$' + total.toFixed(2);
}

/* ═══════════════════════════════════════════
   RENDER — transaction list
═══════════════════════════════════════════ */
function renderList() {
  Array.from(txList.querySelectorAll('.tx-item')).forEach(el => el.remove());

  if (transactions.length === 0) {
    emptyState.style.display = 'block';
    return;
  }
  emptyState.style.display = 'none';

  const catTotals = {};
  transactions.forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
  });

  transactions.forEach(tx => {
    const color  = getCategoryColor(tx.category);
    const budget = budgets[tx.category] || 0;
    const over   = budget > 0 && catTotals[tx.category] > budget;

    const item = document.createElement('div');
    item.className  = 'tx-item' + (over ? ' tx-over-limit' : '');
    item.dataset.id = tx.id;

    const dateStr = tx.date
      ? new Date(tx.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      : '';

    item.innerHTML = `
      <span class="tx-dot" style="background:${color}"></span>
      <div class="tx-info">
        <div class="tx-name">${escapeHtml(tx.name)}</div>
        <div class="tx-category">${tx.category}${dateStr ? ' · ' + dateStr : ''}</div>
      </div>
      <span class="tx-amount ${over ? 'over-limit-text' : ''}">-$${tx.amount.toFixed(2)}</span>
      <button class="btn-delete" aria-label="Delete ${escapeHtml(tx.name)}">&#x2715;</button>
    `;

    item.querySelector('.btn-delete').addEventListener('click', () => deleteTransaction(tx.id));
    txList.appendChild(item);
  });
}

/* ═══════════════════════════════════════════
   RENDER — chart
═══════════════════════════════════════════ */
function renderChart() {
  const totals = {};
  transactions.forEach(tx => {
    totals[tx.category] = (totals[tx.category] || 0) + tx.amount;
  });

  const cats   = Object.keys(totals);
  const values = cats.map(c => totals[c]);
  const colors = cats.map(c => getCategoryColor(c));

  if (cats.length === 0) {
    chartCanvas.style.display = 'none';
    chartEmpty.style.display  = 'block';
  } else {
    chartCanvas.style.display = '';
    chartEmpty.style.display  = 'none';
  }

  pieChart.data.labels                      = cats;
  pieChart.data.datasets[0].data            = values;
  pieChart.data.datasets[0].backgroundColor = colors;
  pieChart.update();
}

/* ═══════════════════════════════════════════
   MASTER RENDER
═══════════════════════════════════════════ */
function render() {
  renderCategorySelect();
  renderCategoryList();
  renderTotal();
  renderList();
  renderChart();
}

/* ═══════════════════════════════════════════
   BOOT
═══════════════════════════════════════════ */
applyTheme(loadTheme());
render();
