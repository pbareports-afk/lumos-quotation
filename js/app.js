/**
 * Main App Entrypoint — Auth Flow, RBAC Navigation, and View Routing
 */
import {
  state,
  can,
  roleLabel,
  getGasUrl,
  setGasUrl,
  isConnectedMode,
  pingGas,
  login,
  restoreSession,
  logout
} from './store.js';
import { renderDashboard, renderQuotationsList, exportQuotationsToExcel } from './dashboard.js';
import { initBuilderModule, openQuotationInBuilder, refreshBuilderDropdowns } from './builder.js';
import {
  initManagementModules,
  openCustomerModal,
  renderCustomersView,
  renderCatalogView,
  renderCompanyView,
  renderUsersView
} from './modules.js';

const VIEW_HEADERS = {
  dashboard: ['แดชบอร์ด', 'ภาพรวมใบเสนอราคาและยอดปิดการขาย'],
  quotations: ['รายการใบเสนอราคา', 'ค้นหา แก้ไข สร้าง Revision และพิมพ์ PDF'],
  builder: ['ออกใบเสนอราคา', 'กรอกข้อมูลพร้อมดูตัวอย่างหน้ากระดาษ A4 แบบเรียลไทม์'],
  customers: ['ลูกค้า & ลายเซ็นออนไลน์', 'จัดการรายชื่อลูกค้าและช่องเซ็นชื่อออนไลน์'],
  catalog: ['ระบบ & แอดออนเสริม', 'จัดการชุดระบบโซลาร์เซลล์และอุปกรณ์เสริม เช่น ตาข่ายกันนก'],
  company: ['ข้อมูลบริษัท', 'ที่อยู่ เลขผู้เสียภาษี บัญชีธนาคาร และการรับประกัน'],
  users: ['ผู้ใช้งานและสิทธิ์ (RBAC)', 'จัดการบัญชี Super Admin, Admin และ Sale']
};

async function init() {
  bindLoginScreen();
  bindNavigation();

  initBuilderModule({
    onSaved: () => renderAllViews(),
    onBack: () => switchView('quotations'),
    onQuickAddCustomer: () => {
      openCustomerModal(null, (newCus) => {
        refreshBuilderDropdowns(newCus.id);
      });
    },
    showToast
  });

  initManagementModules({
    onRefresh: () => {
      renderAllViews();
      refreshBuilderDropdowns();
    },
    showToast
  });

  document.getElementById('qtSearchInput')?.addEventListener('input', () =>
    renderQuotationsList(quoteListHandlers())
  );
  document.getElementById('qtStatusFilter')?.addEventListener('change', () =>
    renderQuotationsList(quoteListHandlers())
  );
  document.getElementById('exportQuotesExcelBtn')?.addEventListener('click', exportQuotationsToExcel);

  const restored = await restoreSession();
  if (restored) {
    enterApp();
  } else {
    showLogin();
  }
}

function bindLoginScreen() {
  const gasInput = document.getElementById('loginGasUrl');
  const statusEl = document.getElementById('loginGasStatus');
  gasInput.value = getGasUrl();
  updateDemoBoxVisibility();

  document.getElementById('saveLoginGasBtn')?.addEventListener('click', () => {
    setGasUrl(gasInput.value);
    updateDemoBoxVisibility();
    statusEl.textContent = isConnectedMode()
      ? 'บันทึก URL แล้ว — ระบบจะเชื่อมต่อกับ Google Sheet จริงเมื่อเข้าสู่ระบบ'
      : 'สลับกลับเป็นโหมดทดลอง (Demo Mode)';
  });

  document.getElementById('testLoginGasBtn')?.addEventListener('click', async () => {
    setGasUrl(gasInput.value);
    statusEl.textContent = 'กำลังทดสอบการเชื่อมต่อ...';
    try {
      await pingGas();
      statusEl.textContent = 'เชื่อมต่อ Google Apps Script สำเร็จ!';
    } catch (err) {
      statusEl.textContent = `เชื่อมต่อไม่สำเร็จ: ${err.message}`;
    }
  });

  // Quick demo fill buttons
  document.querySelectorAll('[data-demo-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('loginUsername').value = btn.dataset.demoUser;
      document.getElementById('loginPassword').value = btn.dataset.demoPass;
      document.getElementById('loginForm').requestSubmit();
    });
  });

  document.getElementById('loginForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    const submitBtn = document.getElementById('loginSubmitBtn');
    errEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'กำลังเข้าสู่ระบบ...';

    try {
      await login(
        document.getElementById('loginUsername').value,
        document.getElementById('loginPassword').value
      );
      enterApp();
    } catch (err) {
      errEl.textContent = err.message || 'เข้าสู่ระบบไม่สำเร็จ';
      errEl.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'เข้าสู่ระบบ';
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    logout();
    showLogin();
  });
}

function updateDemoBoxVisibility() {
  const demoBox = document.getElementById('demoAccountsBox');
  if (demoBox) demoBox.hidden = isConnectedMode();
}

function bindNavigation() {
  const shell = document.getElementById('appShell');
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');

  const closeDrawer = () => {
    sidebar.classList.remove('open');
    backdrop.classList.remove('show');
  };

  document.getElementById('openSidebarBtn')?.addEventListener('click', () => {
    sidebar.classList.add('open');
    backdrop.classList.add('show');
  });
  document.getElementById('closeSidebarBtn')?.addEventListener('click', closeDrawer);
  backdrop?.addEventListener('click', closeDrawer);

  document.getElementById('toggleSidebarBtn')?.addEventListener('click', () => {
    shell.classList.toggle('collapsed');
  });

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchView(btn.dataset.view);
      closeDrawer();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  const openNewQuote = () => {
    openQuotationInBuilder(null);
    switchView('builder');
    closeDrawer();
  };
  document.getElementById('sidebarNewQuoteBtn')?.addEventListener('click', openNewQuote);
  document.getElementById('topbarNewQuoteBtn')?.addEventListener('click', openNewQuote);
  document.getElementById('dashViewAllBtn')?.addEventListener('click', () => switchView('quotations'));
}

function showLogin() {
  document.getElementById('loginScreen').hidden = false;
  document.getElementById('appShell').hidden = true;
}

function enterApp() {
  document.getElementById('loginScreen').hidden = true;
  document.getElementById('appShell').hidden = false;

  document.getElementById('sidebarUserName').textContent = state.user.fullName;
  document.getElementById('sidebarUserRole').textContent = roleLabel(state.user.role);
  document.getElementById('navUsersLink').hidden = !can.manageUsers();

  const modeTag = document.getElementById('modeTag');
  if (modeTag) {
    modeTag.textContent = isConnectedMode() ? 'Google Sheet (Live)' : 'โหมดทดลอง (Demo)';
    modeTag.className = `mode-tag ${isConnectedMode() ? 'live' : ''}`;
  }

  renderAllViews();
  switchView('dashboard');
}

function quoteListHandlers() {
  return {
    onOpenQuote: (q) => {
      openQuotationInBuilder(q);
      switchView('builder');
    },
    onChanged: () => renderAllViews(),
    showToast
  };
}

function renderAllViews() {
  document.getElementById('navQuoteCount').textContent = state.quotations.length;
  renderDashboard(quoteListHandlers());
  renderQuotationsList(quoteListHandlers());
  renderCustomersView();
  renderCatalogView();
  renderCompanyView();
  renderUsersView();
}

function switchView(viewName) {
  if (viewName === 'users' && !can.manageUsers()) viewName = 'dashboard';

  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
  document.querySelectorAll('.nav-link[data-view], .bnav-item[data-view]').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === viewName);
  });

  const [title, sub] = VIEW_HEADERS[viewName] || VIEW_HEADERS.dashboard;
  document.getElementById('topbarTitle').textContent = title;
  document.getElementById('topbarSub').textContent = sub;
}

export function showToast(msg, type = 'ok') {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

init();
