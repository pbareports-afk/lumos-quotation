/**
 * Management Modules: Customers (+ Online Signature), Catalog (Systems & Add-ons), Company Settings, Users (RBAC)
 */
import {
  state,
  can,
  roleLabel,
  saveCustomer,
  deleteCustomer,
  saveCatalogItem,
  deleteCatalogItem,
  saveCompany,
  saveUserAccount,
  deleteUserAccount
} from './store.js';
import { formatMoney } from './defaults.js';
import { escapeHtml } from './quotationPdf.js';
import { SignaturePad } from './signaturePad.js';

let customerSigPad = null;
let afterCustomerSavedCb = null;
let onGlobalRefreshCb = () => {};
let showToastCb = () => {};

export function initManagementModules({ onRefresh, showToast }) {
  onGlobalRefreshCb = onRefresh;
  showToastCb = showToast;

  // Customer Signature Pad
  const cusCanvas = document.getElementById('customerSigCanvas');
  if (cusCanvas) {
    customerSigPad = new SignaturePad(cusCanvas);
  }

  document.getElementById('cf_clearSigBtn')?.addEventListener('click', () => customerSigPad?.clear());

  // Close modals
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal).hidden = true;
    });
  });

  // Customers search & add
  document.getElementById('cusSearchInput')?.addEventListener('input', renderCustomersView);
  document.getElementById('addCustomerBtn')?.addEventListener('click', () => openCustomerModal(null));
  document.getElementById('customerForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const sigData = customerSigPad ? customerSigPad.toDataURL() : '';
      const saved = await saveCustomer({
        id: document.getElementById('cf_id').value,
        fullName: document.getElementById('cf_fullName').value.trim(),
        phone: document.getElementById('cf_phone').value.trim(),
        email: document.getElementById('cf_email').value.trim(),
        taxId: document.getElementById('cf_taxId').value.trim(),
        address: document.getElementById('cf_address').value.trim(),
        installAddress: document.getElementById('cf_installAddress').value.trim() || 'ที่เดียวกับที่อยู่ลูกค้า',
        signatureDataUrl: sigData,
        signedAt: sigData ? new Date().toISOString().slice(0, 10) : ''
      });
      document.getElementById('customerModal').hidden = true;
      showToastCb('บันทึกข้อมูลลูกค้าเรียบร้อย', 'ok');
      onGlobalRefreshCb();
      if (afterCustomerSavedCb) {
        const cb = afterCustomerSavedCb;
        afterCustomerSavedCb = null;
        cb(saved);
      }
    } catch (err) {
      showToastCb(err.message, 'err');
    }
  });

  // Catalog filter & add
  document.getElementById('catCategoryFilter')?.addEventListener('change', renderCatalogView);
  document.getElementById('addCatalogBtn')?.addEventListener('click', () => openCatalogModal(null));
  document.getElementById('catalogForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await saveCatalogItem({
        id: document.getElementById('catf_id').value,
        category: document.getElementById('catf_category').value,
        name: document.getElementById('catf_name').value.trim(),
        unit: document.getElementById('catf_unit').value.trim() || 'Set',
        price: Number(document.getElementById('catf_price').value) || 0,
        specs: document.getElementById('catf_specs').value.trim(),
        active: true
      });
      document.getElementById('catalogModal').hidden = true;
      showToastCb('บันทึกรายการระบบ/แอดออนเรียบร้อย', 'ok');
      onGlobalRefreshCb();
    } catch (err) {
      showToastCb(err.message, 'err');
    }
  });

  // Company Settings form
  document.getElementById('companyForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await saveCompany({
        ...state.company,
        companyName: document.getElementById('c_companyName').value.trim(),
        taxId: document.getElementById('c_taxId').value.trim(),
        addressLine1: document.getElementById('c_addressLine1').value.trim(),
        addressLine2: document.getElementById('c_addressLine2').value.trim(),
        phone: document.getElementById('c_phone').value.trim(),
        lineId: document.getElementById('c_lineId').value.trim(),
        website: document.getElementById('c_website').value.trim(),
        validDays: parseInt(document.getElementById('c_validDays').value, 10) || 30,
        bankName: document.getElementById('c_bankName').value.trim(),
        bankAccountNo: document.getElementById('c_bankAccountNo').value.trim(),
        bankAccountName: document.getElementById('c_bankAccountName').value.trim(),
        bankNote: document.getElementById('c_bankNote').value.trim(),
        defaultWarranty: document.getElementById('c_defaultWarranty').value.trim()
      });
      showToastCb('บันทึกข้อมูลบริษัทเรียบร้อย', 'ok');
      onGlobalRefreshCb();
    } catch (err) {
      showToastCb(err.message, 'err');
    }
  });

  // Users RBAC form
  document.getElementById('addUserBtn')?.addEventListener('click', () => openUserModal(null));
  document.getElementById('userForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await saveUserAccount({
        id: document.getElementById('uf_id').value,
        username: document.getElementById('uf_username').value.trim(),
        password: document.getElementById('uf_password').value,
        fullName: document.getElementById('uf_fullName').value.trim(),
        position: document.getElementById('uf_position').value.trim(),
        phone: document.getElementById('uf_phone').value.trim(),
        role: document.getElementById('uf_role').value,
        active: document.getElementById('uf_active').value !== 'false'
      });
      document.getElementById('userModal').hidden = true;
      showToastCb('บันทึกข้อมูลผู้ใช้งานเรียบร้อย', 'ok');
      onGlobalRefreshCb();
    } catch (err) {
      showToastCb(err.message, 'err');
    }
  });
}

/* ---------------- CUSTOMERS ---------------- */
export function openCustomerModal(customer = null, onSavedCallback = null) {
  afterCustomerSavedCb = onSavedCallback;
  document.getElementById('customerModalTitle').textContent = customer ? 'แก้ไขข้อมูลลูกค้า' : 'เพิ่มข้อมูลลูกค้าใหม่';
  document.getElementById('cf_id').value = customer?.id || '';
  document.getElementById('cf_fullName').value = customer?.fullName || '';
  document.getElementById('cf_phone').value = customer?.phone || '';
  document.getElementById('cf_email').value = customer?.email || '';
  document.getElementById('cf_taxId').value = customer?.taxId || '';
  document.getElementById('cf_address').value = customer?.address || '';
  document.getElementById('cf_installAddress').value = customer?.installAddress || 'ที่เดียวกับที่อยู่ลูกค้า';
  document.getElementById('customerModal').hidden = false;

  setTimeout(() => {
    customerSigPad?.refreshSize();
    if (customer?.signatureDataUrl) {
      customerSigPad?.fromDataURL(customer.signatureDataUrl);
    } else {
      customerSigPad?.clear();
    }
  }, 50);
}

export function renderCustomersView() {
  const q = (document.getElementById('cusSearchInput')?.value || '').trim().toLowerCase();
  const list = state.customers.filter((c) => {
    if (!q) return true;
    return [c.fullName, c.phone, c.email, c.address, c.installAddress].join(' ').toLowerCase().includes(q);
  });

  const tbody = document.getElementById('cusTbody');
  const cards = document.getElementById('cusCards');

  if (!list.length) {
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="empty-row">ยังไม่มีข้อมูลลูกค้า</td></tr>';
    if (cards) cards.innerHTML = '<div class="empty-row">ยังไม่มีข้อมูลลูกค้า</div>';
    return;
  }

  if (tbody) {
    tbody.innerHTML = list
      .map(
        (c) => `
        <tr>
          <td><strong>${escapeHtml(c.fullName)}</strong></td>
          <td>${escapeHtml(c.phone || '-')}${c.email ? `<div class="help-text">${escapeHtml(c.email)}</div>` : ''}</td>
          <td>${escapeHtml(c.address || 'ไม่ได้ระบุที่อยู่')}<div class="help-text">${escapeHtml(c.installAddress || '')}</div></td>
          <td>${c.signatureDataUrl ? `<img src="${c.signatureDataUrl}" class="sig-thumb" alt="ลายเซ็น" />` : '<span class="badge b-draft">ยังไม่เซ็น</span>'}</td>
          <td>${escapeHtml(c.ownerName || '-')}</td>
          <td class="t-right">
            <div class="btn-row" style="justify-content:flex-end;">
              <button type="button" class="btn btn-sm btn-outline" data-edit-cus="${escapeHtml(c.id)}">แก้ไข / เซ็นชื่อ</button>
              <button type="button" class="btn btn-sm btn-danger" data-del-cus="${escapeHtml(c.id)}">ลบ</button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  if (cards) {
    cards.innerHTML = list
      .map(
        (c) => `
        <div class="m-card">
          <div class="m-card-top">
            <div class="m-card-title">${escapeHtml(c.fullName)}</div>
            ${c.signatureDataUrl ? '<span class="badge b-approved">มีลายเซ็นแล้ว</span>' : '<span class="badge b-draft">ยังไม่เซ็น</span>'}
          </div>
          <div class="m-card-meta">${escapeHtml(c.phone || '-')} ${c.email ? '· ' + escapeHtml(c.email) : ''}</div>
          <div class="m-card-meta">${escapeHtml(c.address || 'ไม่ได้ระบุที่อยู่')}</div>
          <div class="m-card-actions">
            <button type="button" class="btn btn-sm btn-outline" data-edit-cus="${escapeHtml(c.id)}">แก้ไข / เซ็นชื่อ</button>
            <button type="button" class="btn btn-sm btn-danger" data-del-cus="${escapeHtml(c.id)}">ลบ</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  [tbody, cards].filter(Boolean).forEach((root) => {
    root.querySelectorAll('[data-edit-cus]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = state.customers.find((c) => c.id === btn.dataset.editCus);
        if (found) openCustomerModal(found);
      });
    });
    root.querySelectorAll('[data-del-cus]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('ยืนยันลบข้อมูลลูกค้านี้?')) return;
        try {
          await deleteCustomer(btn.dataset.delCus);
          showToastCb('ลบข้อมูลลูกค้าเรียบร้อย', 'ok');
          onGlobalRefreshCb();
        } catch (err) {
          showToastCb(err.message, 'err');
        }
      });
    });
  });
}

/* ---------------- CATALOG (SYSTEMS & ADD-ONS) ---------------- */
function openCatalogModal(item = null) {
  document.getElementById('catalogModalTitle').textContent = item ? 'แก้ไขรายการ' : 'เพิ่มระบบ / แอดออนใหม่';
  document.getElementById('catf_id').value = item?.id || '';
  document.getElementById('catf_category').value = item?.category || 'system';
  document.getElementById('catf_name').value = item?.name || '';
  document.getElementById('catf_unit').value = item?.unit || 'Set';
  document.getElementById('catf_price').value = item?.price ?? 0;
  document.getElementById('catf_specs').value = item?.specs || '';
  document.getElementById('catalogModal').hidden = false;
}

export function renderCatalogView() {
  const canEdit = can.manageCatalog();
  const addBtn = document.getElementById('addCatalogBtn');
  if (addBtn) addBtn.hidden = !canEdit;

  const filterCat = document.getElementById('catCategoryFilter')?.value || '';
  const items = state.catalog.filter((c) => (!filterCat ? true : c.category === filterCat));
  const grid = document.getElementById('catalogGrid');
  if (!grid) return;

  if (!items.length) {
    grid.innerHTML = '<div class="empty-row">ไม่พบรายการ</div>';
    return;
  }

  grid.innerHTML = items
    .map(
      (it) => `
      <div class="cat-card">
        <div class="cat-card-head">
          <div>
            <span class="badge ${it.category === 'system' ? 'b-gold' : 'b-sent'}">${it.category === 'system' ? 'ชุดระบบโซลาร์' : 'แอดออนเสริม'}</span>
            <div class="m-card-title" style="margin-top:6px;">${escapeHtml(it.name)}</div>
          </div>
          <div class="cat-price">${formatMoney(it.price)} / ${escapeHtml(it.unit)}</div>
        </div>
        ${it.specs ? `<div class="cat-specs">${escapeHtml(it.specs)}</div>` : '<div class="help-text">ไม่มีรายละเอียดย่อย</div>'}
        ${
          canEdit
            ? `
          <div class="m-card-actions">
            <button type="button" class="btn btn-sm btn-outline" data-edit-cat="${escapeHtml(it.id)}">แก้ไข</button>
            <button type="button" class="btn btn-sm btn-danger" data-del-cat="${escapeHtml(it.id)}">ลบ</button>
          </div>
        `
            : ''
        }
      </div>
    `
    )
    .join('');

  grid.querySelectorAll('[data-edit-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const found = state.catalog.find((c) => c.id === btn.dataset.editCat);
      if (found) openCatalogModal(found);
    });
  });
  grid.querySelectorAll('[data-del-cat]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm('ยืนยันลบรายการนี้?')) return;
      try {
        await deleteCatalogItem(btn.dataset.delCat);
        showToastCb('ลบรายการเรียบร้อย', 'ok');
        onGlobalRefreshCb();
      } catch (err) {
        showToastCb(err.message, 'err');
      }
    });
  });
}

/* ---------------- COMPANY SETTINGS ---------------- */
export function renderCompanyView() {
  const editable = can.manageCompany();
  const c = state.company;
  const map = {
    c_companyName: c.companyName,
    c_taxId: c.taxId,
    c_addressLine1: c.addressLine1,
    c_addressLine2: c.addressLine2,
    c_phone: c.phone,
    c_lineId: c.lineId,
    c_website: c.website,
    c_validDays: c.validDays || 30,
    c_bankName: c.bankName,
    c_bankAccountNo: c.bankAccountNo,
    c_bankAccountName: c.bankAccountName,
    c_bankNote: c.bankNote,
    c_defaultWarranty: c.defaultWarranty
  };
  Object.entries(map).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) {
      el.value = val ?? '';
      el.readOnly = !editable;
    }
  });
  document.getElementById('saveCompanyBtn').hidden = !editable;
  document.getElementById('companyRoleHint').textContent = editable
    ? 'คุณอยู่ในสิทธิ์ Super Admin — สามารถแก้ไขข้อมูลบริษัท บัญชีธนาคาร และการรับประกันได้'
    : 'คุณสามารถดูข้อมูลบริษัทได้เท่านั้น (เฉพาะ Super Admin ที่แก้ไขได้)';
}

/* ---------------- USERS & RBAC ---------------- */
function openUserModal(u = null) {
  document.getElementById('userModalTitle').textContent = u ? 'แก้ไขผู้ใช้งาน' : 'เพิ่มผู้ใช้งานใหม่';
  document.getElementById('uf_id').value = u?.id || '';
  document.getElementById('uf_username').value = u?.username || '';
  document.getElementById('uf_username').readOnly = Boolean(u);
  document.getElementById('uf_password').value = '';
  document.getElementById('uf_passHint').textContent = u ? '(เว้นว่างหากไม่เปลี่ยนรหัสผ่าน)' : '(จำเป็นสำหรับผู้ใช้ใหม่)';
  document.getElementById('uf_fullName').value = u?.fullName || '';
  document.getElementById('uf_position').value = u?.position || 'พนักงานขาย';
  document.getElementById('uf_phone').value = u?.phone || '';
  document.getElementById('uf_active').value = u?.active === false ? 'false' : 'true';

  const roleSel = document.getElementById('uf_role');
  if (state.user.role === 'super_admin') {
    roleSel.innerHTML = '<option value="admin">Admin (เพิ่ม Sale & จัดการแคตตาล็อกได้)</option><option value="sale">Sale (พนักงานขาย)</option>';
  } else {
    roleSel.innerHTML = '<option value="sale">Sale (พนักงานขาย)</option>';
  }
  if (u?.role && (u.role === 'admin' || u.role === 'sale')) {
    roleSel.value = u.role;
  }

  document.getElementById('userModal').hidden = false;
}

export function renderUsersView() {
  if (!can.manageUsers()) return;

  const hint = document.getElementById('usersRoleHint');
  if (hint) {
    hint.textContent =
      state.user.role === 'super_admin'
        ? 'สิทธิ์ Super Admin: เพิ่ม/แก้ไข/ปิดใช้งานบัญชี Admin และ Sale ได้ทั้งหมด'
        : 'สิทธิ์ Admin: เพิ่ม/แก้ไข/ปิดใช้งานได้เฉพาะบัญชี Sale';
  }

  const tbody = document.getElementById('usersTbody');
  const cards = document.getElementById('usersCards');
  const list = state.users || [];

  if (tbody) {
    tbody.innerHTML = list
      .map((u) => {
        const editable = can.createRole(u.role) && u.id !== state.user.id;
        return `
          <tr>
            <td><strong>${escapeHtml(u.username)}</strong></td>
            <td>${escapeHtml(u.fullName)}</td>
            <td>${escapeHtml(u.position || '-')}</td>
            <td>${escapeHtml(u.phone || '-')}</td>
            <td><span class="badge ${u.role === 'super_admin' ? 'b-gold' : u.role === 'admin' ? 'b-sent' : 'b-draft'}">${roleLabel(u.role)}</span></td>
            <td><span class="badge ${u.active !== false ? 'b-approved' : 'b-rejected'}">${u.active !== false ? 'ใช้งาน' : 'ปิดใช้งาน'}</span></td>
            <td class="t-right">
              ${
                editable
                  ? `
                <div class="btn-row" style="justify-content:flex-end;">
                  <button type="button" class="btn btn-sm btn-outline" data-edit-usr="${escapeHtml(u.id)}">แก้ไข</button>
                  <button type="button" class="btn btn-sm btn-danger" data-del-usr="${escapeHtml(u.id)}">ลบ</button>
                </div>
              `
                  : '<span class="help-text">-</span>'
              }
            </td>
          </tr>
        `;
      })
      .join('');
  }

  if (cards) {
    cards.innerHTML = list
      .map((u) => {
        const editable = can.createRole(u.role) && u.id !== state.user.id;
        return `
          <div class="m-card">
            <div class="m-card-top">
              <div>
                <div class="m-card-title">${escapeHtml(u.fullName)}</div>
                <div class="m-card-meta">@${escapeHtml(u.username)} · ${escapeHtml(u.position || '-')}</div>
              </div>
              <span class="badge ${u.role === 'super_admin' ? 'b-gold' : u.role === 'admin' ? 'b-sent' : 'b-draft'}">${roleLabel(u.role)}</span>
            </div>
            ${
              editable
                ? `
              <div class="m-card-actions">
                <button type="button" class="btn btn-sm btn-outline" data-edit-usr="${escapeHtml(u.id)}">แก้ไข</button>
                <button type="button" class="btn btn-sm btn-danger" data-del-usr="${escapeHtml(u.id)}">ลบ</button>
              </div>
            `
                : ''
            }
          </div>
        `;
      })
      .join('');
  }

  [tbody, cards].filter(Boolean).forEach((root) => {
    root.querySelectorAll('[data-edit-usr]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = state.users.find((u) => u.id === btn.dataset.editUsr);
        if (found) openUserModal(found);
      });
    });
    root.querySelectorAll('[data-del-usr]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('ยืนยันลบบัญชีผู้ใช้งานนี้?')) return;
        try {
          await deleteUserAccount(btn.dataset.delUsr);
          showToastCb('ลบบัญชีผู้ใช้งานเรียบร้อย', 'ok');
          onGlobalRefreshCb();
        } catch (err) {
          showToastCb(err.message, 'err');
        }
      });
    });
  });
}
