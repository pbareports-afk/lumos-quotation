/**
 * Unified State, RBAC Auth (SHA-256), and Google Apps Script / LocalStorage Persistence
 */
import {
  DEFAULT_GAS_URL,
  DEFAULT_COMPANY,
  DEFAULT_CATALOG,
  DEFAULT_DEMO_CUSTOMERS,
  DEFAULT_DEMO_QUOTATIONS
} from './defaults.js';

const KEY_GAS_URL = 'lumos_qt_gas_url';
const KEY_SESSION = 'lumos_qt_session';
const KEY_LOCAL_DB = 'lumos_qt_local_db_v1';

export const state = {
  user: null,
  auth: null, // { username, passwordHash }
  company: { ...DEFAULT_COMPANY },
  catalog: [],
  customers: [],
  quotations: [],
  users: []
};

export function getGasUrl() {
  const saved = localStorage.getItem(KEY_GAS_URL);
  return (saved !== null ? saved : DEFAULT_GAS_URL).trim();
}

export function setGasUrl(url) {
  localStorage.setItem(KEY_GAS_URL, String(url || '').trim());
}

export function isConnectedMode() {
  return Boolean(getGasUrl());
}

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text || ''));
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/* RBAC Permission Helpers */
export const can = {
  manageCompany: () => state.user?.role === 'super_admin',
  manageCatalog: () => state.user?.role === 'super_admin' || state.user?.role === 'admin',
  manageUsers: () => state.user?.role === 'super_admin' || state.user?.role === 'admin',
  createRole: (targetRole) => {
    if (state.user?.role === 'super_admin') return targetRole === 'admin' || targetRole === 'sale';
    if (state.user?.role === 'admin') return targetRole === 'sale';
    return false;
  },
  editQuotation: (q) => {
    if (!state.user) return false;
    if (state.user.role === 'super_admin' || state.user.role === 'admin') return true;
    return q.preparedById === state.user.id;
  },
  deleteQuotation: (q) => {
    if (!state.user) return false;
    if (state.user.role === 'super_admin' || state.user.role === 'admin') return true;
    return q.preparedById === state.user.id && q.status === 'draft';
  }
};

export function roleLabel(role) {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'admin') return 'Admin';
  return 'Sale';
}

/* Local Demo DB Initialization */
async function ensureLocalDb() {
  const raw = localStorage.getItem(KEY_LOCAL_DB);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      // reset if corrupted
    }
  }
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const db = {
    users: [
      {
        id: 'USR-SUPER-01',
        username: 'superadmin',
        passwordHash: await sha256Hex('lumos1234'),
        fullName: 'ผู้ดูแลระบบสูงสุด (Lumos)',
        position: 'Super Admin',
        phone: '091-939-3939',
        role: 'super_admin',
        active: true,
        createdBy: 'system',
        createdAt: now
      },
      {
        id: 'USR-ADMIN-01',
        username: 'admin',
        passwordHash: await sha256Hex('admin1234'),
        fullName: 'ผู้จัดการฝ่ายขาย',
        position: 'Admin',
        phone: '091-939-3939',
        role: 'admin',
        active: true,
        createdBy: 'superadmin',
        createdAt: now
      },
      {
        id: 'USR-SALE-01',
        username: 'sale',
        passwordHash: await sha256Hex('sale1234'),
        fullName: 'นายโกเมศ แนวจำปา',
        position: 'พนักงานขาย',
        phone: '091-939-3939',
        role: 'sale',
        active: true,
        createdBy: 'admin',
        createdAt: now
      }
    ],
    company: { ...DEFAULT_COMPANY },
    catalog: DEFAULT_CATALOG.map((c) => ({ ...c })),
    customers: DEFAULT_DEMO_CUSTOMERS.map((c) => ({ ...c })),
    quotations: DEFAULT_DEMO_QUOTATIONS.map((q) => ({ ...q }))
  };
  localStorage.setItem(KEY_LOCAL_DB, JSON.stringify(db));
  return db;
}

function saveLocalDb(db) {
  localStorage.setItem(KEY_LOCAL_DB, JSON.stringify(db));
}

async function gasPost(payload) {
  const url = getGasUrl();
  if (!url) throw new Error('ยังไม่ได้เชื่อมต่อ Google Apps Script');
  const res = await fetch(url, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} จาก Google Apps Script`);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'เกิดข้อผิดพลาดจากเซิร์ฟเวอร์');
  return data;
}

export async function pingGas() {
  const url = getGasUrl();
  if (!url) throw new Error('กรุณากรอก Web App URL ก่อนทดสอบ');
  const res = await fetch(`${url}${url.includes('?') ? '&' : '?'}action=ping`, { redirect: 'follow' });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'เชื่อมต่อไม่สำเร็จ');
  return data;
}

/* Auth Actions */
export async function login(username, password) {
  const uname = String(username || '').trim().toLowerCase();
  const passwordHash = await sha256Hex(password);

  if (isConnectedMode()) {
    const res = await gasPost({ action: 'login', username: uname, passwordHash });
    state.user = res.user;
    state.auth = { username: uname, passwordHash };
    sessionStorage.setItem(KEY_SESSION, JSON.stringify({ user: state.user, auth: state.auth }));
    await bootstrapData();
    return state.user;
  }

  const db = await ensureLocalDb();
  const found = db.users.find((u) => u.username.toLowerCase() === uname && u.passwordHash === passwordHash);
  if (!found) throw new Error('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  if (found.active === false) throw new Error('บัญชีนี้ถูกปิดการใช้งาน');

  const safeUser = { ...found };
  delete safeUser.passwordHash;
  state.user = safeUser;
  state.auth = { username: uname, passwordHash };
  sessionStorage.setItem(KEY_SESSION, JSON.stringify({ user: state.user, auth: state.auth }));
  await bootstrapData();
  return state.user;
}

export async function restoreSession() {
  try {
    const raw = sessionStorage.getItem(KEY_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.auth?.username || !parsed?.auth?.passwordHash) return null;
    state.user = parsed.user;
    state.auth = parsed.auth;
    await bootstrapData();
    return state.user;
  } catch {
    logout();
    return null;
  }
}

export function logout() {
  state.user = null;
  state.auth = null;
  sessionStorage.removeItem(KEY_SESSION);
}

/* Load all data scoped by role */
export async function bootstrapData() {
  if (!state.auth) return;

  if (isConnectedMode()) {
    const res = await gasPost({ action: 'bootstrap', auth: state.auth });
    state.user = res.user;

    // Merge saved company settings with defaults so blank sheet starts with Lumos official info
    const comp = { ...DEFAULT_COMPANY };
    Object.entries(res.company || {}).forEach(([k, v]) => {
      if (k === 'paymentPlans') {
        try {
          comp.paymentPlans = JSON.parse(v);
        } catch {
          // keep default
        }
      } else if (k === 'validDays') {
        comp.validDays = parseInt(v, 10) || 30;
      } else if (v !== '') {
        comp[k] = v;
      }
    });
    state.company = comp;
    state.catalog = (res.catalog && res.catalog.length > 0 ? res.catalog : DEFAULT_CATALOG).map(normalizeCatalogItem);
    state.customers = res.customers || [];
    state.quotations = (res.quotations || []).map(normalizeQuotationRow);
    state.users = res.users || [];
    return;
  }

  const db = await ensureLocalDb();
  state.company = { ...DEFAULT_COMPANY, ...(db.company || {}) };
  state.catalog = (db.catalog || DEFAULT_CATALOG).map(normalizeCatalogItem);

  const role = state.user.role;
  state.customers = role === 'sale' ? db.customers.filter((c) => c.ownerId === state.user.id) : db.customers;
  state.quotations = (role === 'sale' ? db.quotations.filter((q) => q.preparedById === state.user.id) : db.quotations).map(
    normalizeQuotationRow
  );

  const safeUsers = db.users.map(({ passwordHash, ...rest }) => rest);
  if (role === 'super_admin') {
    state.users = safeUsers;
  } else if (role === 'admin') {
    state.users = safeUsers.filter((u) => u.role === 'sale' || u.id === state.user.id);
  } else {
    state.users = [state.user];
  }
}

function normalizeCatalogItem(item) {
  return {
    ...item,
    price: Number(item.price) || 0,
    sortOrder: Number(item.sortOrder) || 0,
    active: String(item.active) !== 'false'
  };
}

function normalizeQuotationRow(q) {
  return {
    ...q,
    subtotal: Number(q.subtotal) || 0,
    discount: Number(q.discount) || 0,
    vatEnabled: String(q.vatEnabled) === 'true' || q.vatEnabled === true,
    vatAmount: Number(q.vatAmount) || 0,
    grandTotal: Number(q.grandTotal) || 0,
    includeWarranty: String(q.includeWarranty) !== 'false'
  };
}

/* CRUD Operations */
export async function saveCompany(companyObj) {
  if (!can.manageCompany()) throw new Error('เฉพาะ Super Admin เท่านั้นที่แก้ไขข้อมูลบริษัทได้');
  if (isConnectedMode()) {
    await gasPost({ action: 'saveCompany', auth: state.auth, company: companyObj });
  } else {
    const db = await ensureLocalDb();
    db.company = { ...companyObj };
    saveLocalDb(db);
  }
  await bootstrapData();
}

export async function saveCatalogItem(item) {
  if (!can.manageCatalog()) throw new Error('ไม่มีสิทธิ์แก้ไขรายการสินค้า');
  const record = {
    ...item,
    id: item.id || `${item.category === 'addon' ? 'ADD' : 'SYS'}-${Date.now()}`,
    price: Number(item.price) || 0,
    active: item.active !== false
  };
  if (isConnectedMode()) {
    await gasPost({ action: 'saveCatalog', auth: state.auth, item: record });
  } else {
    const db = await ensureLocalDb();
    const idx = db.catalog.findIndex((c) => c.id === record.id);
    if (idx >= 0) db.catalog[idx] = record;
    else db.catalog.push(record);
    saveLocalDb(db);
  }
  await bootstrapData();
}

export async function deleteCatalogItem(id) {
  if (!can.manageCatalog()) throw new Error('ไม่มีสิทธิ์ลบรายการสินค้า');
  if (isConnectedMode()) {
    await gasPost({ action: 'deleteCatalog', auth: state.auth, id });
  } else {
    const db = await ensureLocalDb();
    db.catalog = db.catalog.filter((c) => c.id !== id);
    saveLocalDb(db);
  }
  await bootstrapData();
}

export async function saveCustomer(customer) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const record = {
    ...customer,
    id: customer.id || `CUS-${Date.now()}`,
    ownerId: customer.ownerId || state.user.id,
    ownerName: customer.ownerName || state.user.fullName,
    createdAt: customer.createdAt || now
  };
  if (isConnectedMode()) {
    await gasPost({ action: 'saveCustomer', auth: state.auth, customer: record });
  } else {
    const db = await ensureLocalDb();
    const idx = db.customers.findIndex((c) => c.id === record.id);
    if (idx >= 0) db.customers[idx] = record;
    else db.customers.push(record);
    saveLocalDb(db);
  }
  await bootstrapData();
  return record;
}

export async function deleteCustomer(id) {
  if (isConnectedMode()) {
    await gasPost({ action: 'deleteCustomer', auth: state.auth, id });
  } else {
    const db = await ensureLocalDb();
    db.customers = db.customers.filter((c) => c.id !== id);
    saveLocalDb(db);
  }
  await bootstrapData();
}

export async function saveQuotation(q) {
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const record = {
    ...q,
    id: q.id || `QT-${Date.now()}`,
    preparedById: q.preparedById || state.user.id,
    preparedByName: q.preparedByName || state.user.fullName,
    preparedByPosition: q.preparedByPosition || state.user.position || 'พนักงานขาย',
    createdAt: q.createdAt || now,
    updatedAt: now
  };
  if (isConnectedMode()) {
    await gasPost({ action: 'saveQuotation', auth: state.auth, quotation: record });
  } else {
    const db = await ensureLocalDb();
    const idx = db.quotations.findIndex((x) => x.id === record.id);
    if (idx >= 0) db.quotations[idx] = record;
    else db.quotations.push(record);
    saveLocalDb(db);
  }
  await bootstrapData();
  return record;
}

export async function deleteQuotation(id) {
  if (isConnectedMode()) {
    await gasPost({ action: 'deleteQuotation', auth: state.auth, id });
  } else {
    const db = await ensureLocalDb();
    db.quotations = db.quotations.filter((x) => x.id !== id);
    saveLocalDb(db);
  }
  await bootstrapData();
}

export async function saveUserAccount(userForm) {
  if (!can.createRole(userForm.role) && !(state.user.role === 'super_admin' && userForm.id === state.user.id)) {
    throw new Error('คุณไม่มีสิทธิ์สร้างหรือแก้ไขบัญชีระดับนี้');
  }
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const payload = {
    id: userForm.id || `USR-${Date.now()}`,
    username: String(userForm.username || '').trim().toLowerCase(),
    fullName: String(userForm.fullName || '').trim(),
    position: String(userForm.position || '').trim() || roleLabel(userForm.role),
    phone: String(userForm.phone || '').trim(),
    role: userForm.role,
    active: userForm.active !== false,
    createdBy: userForm.createdBy || state.user.username,
    createdAt: userForm.createdAt || now
  };
  if (userForm.password) {
    payload.passwordHash = await sha256Hex(userForm.password);
  }

  if (isConnectedMode()) {
    await gasPost({ action: 'saveUser', auth: state.auth, user: payload });
  } else {
    const db = await ensureLocalDb();
    const dup = db.users.find((u) => u.username.toLowerCase() === payload.username && u.id !== payload.id);
    if (dup) throw new Error(`ชื่อผู้ใช้ "${payload.username}" มีอยู่ในระบบแล้ว`);
    const idx = db.users.findIndex((u) => u.id === payload.id);
    if (idx >= 0) {
      payload.passwordHash = payload.passwordHash || db.users[idx].passwordHash;
      db.users[idx] = payload;
    } else {
      if (!payload.passwordHash) throw new Error('กรุณากำหนดรหัสผ่านสำหรับผู้ใช้ใหม่');
      db.users.push(payload);
    }
    saveLocalDb(db);
  }
  await bootstrapData();
}

export async function deleteUserAccount(id) {
  if (isConnectedMode()) {
    await gasPost({ action: 'deleteUser', auth: state.auth, id });
  } else {
    const db = await ensureLocalDb();
    const target = db.users.find((u) => u.id === id);
    if (target?.role === 'super_admin') throw new Error('ไม่สามารถลบบัญชี Super Admin ได้');
    if (state.user.role === 'admin' && target?.role !== 'sale') throw new Error('Admin ลบได้เฉพาะ Sale เท่านั้น');
    db.users = db.users.filter((u) => u.id !== id);
    saveLocalDb(db);
  }
  await bootstrapData();
}

/**
 * Generate next official Lumos doc number: QT-YYMM-XXXX (YY = 2-digit Buddhist year)
 */
export function generateNextDocNo() {
  const now = new Date();
  const beYear2 = String(now.getFullYear() + 543).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = `QT-${beYear2}${mm}-`;

  let maxSeq = 0;
  for (const q of state.quotations) {
    const d = String(q.docNo || '');
    if (d.startsWith(prefix)) {
      const seq = parseInt(d.slice(prefix.length), 10);
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}
