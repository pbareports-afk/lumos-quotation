/**
 * Lumos Solar — ระบบออกใบเสนอราคา (Quotation System)
 * Google Apps Script Backend + Google Sheets Database (100% Free)
 *
 * Roles:
 * - super_admin: Full access, manages admin & sale users, edits Company Settings
 * - admin: Manages sale users, catalog (systems & addons), all customers & quotations
 * - sale: Creates/edits own quotations & customers, views catalog & company info
 */

var SHEETS = {
  USERS: 'Users',
  COMPANY: 'CompanySettings',
  CATALOG: 'Catalog',
  CUSTOMERS: 'Customers',
  QUOTATIONS: 'Quotations'
};

var HEADERS = {
  Users: ['id', 'username', 'passwordHash', 'fullName', 'position', 'phone', 'role', 'active', 'createdBy', 'createdAt'],
  CompanySettings: ['key', 'value'],
  Catalog: ['id', 'category', 'name', 'unit', 'price', 'specs', 'active', 'sortOrder'],
  Customers: ['id', 'fullName', 'phone', 'email', 'taxId', 'address', 'installAddress', 'signatureDataUrl', 'signedAt', 'ownerId', 'ownerName', 'createdAt'],
  Quotations: [
    'id', 'docNo', 'revision', 'issueDate', 'validUntil', 'status',
    'customerId', 'customerName', 'customerAddress', 'customerPhone',
    'installLocation', 'systemTitle', 'itemsJson', 'includeWarranty', 'warrantyText',
    'subtotal', 'discount', 'vatEnabled', 'vatAmount', 'grandTotal',
    'paymentPlanJson', 'preparedById', 'preparedByName', 'preparedByPosition',
    'customerSignature', 'signedDate', 'notes', 'createdAt', 'updatedAt'
  ]
};

function doGet(e) {
  try {
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';
    if (action === 'ping') {
      ensureAllSheets_();
      return jsonOut_({ ok: true, service: 'Lumos Quotation API', timestamp: new Date().toISOString() });
    }
    return jsonOut_({ ok: false, error: 'Unsupported GET action' });
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonOut_({ ok: false, error: 'Empty body' });
    }
    var body = JSON.parse(e.postData.contents);
    var action = body.action || '';

    ensureAllSheets_();

    if (action === 'login') {
      return handleLogin_(body);
    }

    // All other actions require authenticated user credentials/session check
    var actor = authenticateActor_(body.auth);
    if (!actor) {
      return jsonOut_({ ok: false, error: 'Unauthorized: กรุณาเข้าสู่ระบบใหม่' });
    }

    switch (action) {
      case 'bootstrap':
        return handleBootstrap_(actor);
      case 'saveCompany':
        if (actor.role !== 'super_admin') return jsonOut_({ ok: false, error: 'เฉพาะ Super Admin เท่านั้นที่แก้ไขข้อมูลบริษัทได้' });
        return handleSaveCompany_(body.company);
      case 'saveUser':
        return handleSaveUser_(actor, body.user);
      case 'deleteUser':
        return handleDeleteUser_(actor, body.id);
      case 'saveCatalog':
        if (actor.role === 'sale') return jsonOut_({ ok: false, error: 'ไม่มีสิทธิ์แก้ไขรายการสินค้า/ระบบ' });
        return handleUpsertRow_(SHEETS.CATALOG, body.item);
      case 'deleteCatalog':
        if (actor.role === 'sale') return jsonOut_({ ok: false, error: 'ไม่มีสิทธิ์ลบรายการสินค้า/ระบบ' });
        return handleDeleteRow_(SHEETS.CATALOG, body.id);
      case 'saveCustomer':
        return handleSaveCustomer_(actor, body.customer);
      case 'deleteCustomer':
        return handleDeleteCustomer_(actor, body.id);
      case 'saveQuotation':
        return handleSaveQuotation_(actor, body.quotation);
      case 'deleteQuotation':
        return handleDeleteQuotation_(actor, body.id);
      default:
        return jsonOut_({ ok: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    return jsonOut_({ ok: false, error: err.message || String(err) });
  }
}

function handleLogin_(body) {
  var username = String(body.username || '').trim().toLowerCase();
  var passwordHash = String(body.passwordHash || '').trim();
  var users = readSheetObjects_(SHEETS.USERS);

  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (String(u.username || '').trim().toLowerCase() === username && String(u.passwordHash || '') === passwordHash) {
      if (String(u.active) === 'false') {
        return jsonOut_({ ok: false, error: 'บัญชีนี้ถูกปิดการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
      }
      return jsonOut_({
        ok: true,
        user: sanitizeUser_(u)
      });
    }
  }
  return jsonOut_({ ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
}

function authenticateActor_(auth) {
  if (!auth || !auth.username || !auth.passwordHash) return null;
  var users = readSheetObjects_(SHEETS.USERS);
  var uname = String(auth.username).trim().toLowerCase();
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (String(u.username || '').trim().toLowerCase() === uname && String(u.passwordHash || '') === String(auth.passwordHash)) {
      if (String(u.active) === 'false') return null;
      return u;
    }
  }
  return null;
}

function handleBootstrap_(actor) {
  var companyRows = readSheetObjects_(SHEETS.COMPANY);
  var company = {};
  for (var i = 0; i < companyRows.length; i++) {
    company[companyRows[i].key] = companyRows[i].value;
  }

  var catalog = readSheetObjects_(SHEETS.CATALOG);
  var allCustomers = readSheetObjects_(SHEETS.CUSTOMERS);
  var allQuotations = readSheetObjects_(SHEETS.QUOTATIONS);
  var allUsers = readSheetObjects_(SHEETS.USERS).map(sanitizeUser_);

  // RBAC scoping: sale sees only own customers & quotations; admin/super_admin see all
  var customers = actor.role === 'sale'
    ? allCustomers.filter(function (c) { return c.ownerId === actor.id; })
    : allCustomers;

  var quotations = actor.role === 'sale'
    ? allQuotations.filter(function (q) { return q.preparedById === actor.id; })
    : allQuotations;

  var users = [];
  if (actor.role === 'super_admin') {
    users = allUsers;
  } else if (actor.role === 'admin') {
    users = allUsers.filter(function (u) { return u.role === 'sale' || u.id === actor.id; });
  } else {
    users = [sanitizeUser_(actor)];
  }

  return jsonOut_({
    ok: true,
    user: sanitizeUser_(actor),
    company: company,
    catalog: catalog,
    customers: customers,
    quotations: quotations,
    users: users
  });
}

function handleSaveCompany_(companyObj) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSheet_(SHEETS.COMPANY);
    var keys = Object.keys(companyObj || {});
    var rows = keys.map(function (k) {
      var val = companyObj[k];
      return [k, typeof val === 'object' ? JSON.stringify(val) : String(val === undefined || val === null ? '' : val)];
    });
    sheet.clearContents();
    sheet.getRange(1, 1, 1, 2).setValues([HEADERS.CompanySettings]);
    if (rows.length > 0) {
      sheet.getRange(2, 1, rows.length, 2).setValues(rows);
    }
    return jsonOut_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function handleSaveUser_(actor, userObj) {
  if (!userObj || !userObj.username) return jsonOut_({ ok: false, error: 'กรุณาระบุชื่อผู้ใช้' });
  var targetRole = String(userObj.role || 'sale');

  // Strict RBAC rules
  if (actor.role === 'sale') {
    return jsonOut_({ ok: false, error: 'Sale ไม่มีสิทธิ์จัดการผู้ใช้งาน' });
  }
  if (actor.role === 'admin' && targetRole !== 'sale') {
    return jsonOut_({ ok: false, error: 'Admin สามารถเพิ่ม/แก้ไขได้เฉพาะบัญชี Sale เท่านั้น' });
  }
  if (targetRole === 'super_admin' && actor.role !== 'super_admin') {
    return jsonOut_({ ok: false, error: 'ไม่มีสิทธิ์สร้างบัญชี Super Admin' });
  }

  var existing = readSheetObjects_(SHEETS.USERS);
  var unameLower = String(userObj.username).trim().toLowerCase();
  for (var i = 0; i < existing.length; i++) {
    if (String(existing[i].username).trim().toLowerCase() === unameLower && existing[i].id !== userObj.id) {
      return jsonOut_({ ok: false, error: 'ชื่อผู้ใช้ "' + userObj.username + '" มีอยู่ในระบบแล้ว' });
    }
    if (existing[i].id === userObj.id && !userObj.passwordHash) {
      userObj.passwordHash = existing[i].passwordHash; // preserve password when editing profile
    }
  }

  userObj.id = userObj.id || ('USR-' + Date.now());
  userObj.createdBy = userObj.createdBy || actor.username;
  userObj.createdAt = userObj.createdAt || formatNow_();
  return handleUpsertRow_(SHEETS.USERS, userObj);
}

function handleDeleteUser_(actor, id) {
  if (actor.role === 'sale') return jsonOut_({ ok: false, error: 'ไม่มีสิทธิ์ลบบัญชีผู้ใช้' });
  if (actor.id === id) return jsonOut_({ ok: false, error: 'ไม่สามารถลบบัญชีของตัวเองได้' });
  var users = readSheetObjects_(SHEETS.USERS);
  for (var i = 0; i < users.length; i++) {
    if (users[i].id === id) {
      if (actor.role === 'admin' && users[i].role !== 'sale') {
        return jsonOut_({ ok: false, error: 'Admin ลบได้เฉพาะบัญชี Sale เท่านั้น' });
      }
      if (users[i].role === 'super_admin') {
        return jsonOut_({ ok: false, error: 'ไม่สามารถลบบัญชี Super Admin หลักได้' });
      }
    }
  }
  return handleDeleteRow_(SHEETS.USERS, id);
}

function handleSaveCustomer_(actor, customer) {
  if (!customer || !customer.fullName) return jsonOut_({ ok: false, error: 'กรุณาระบุชื่อลูกค้า' });
  customer.id = customer.id || ('CUS-' + Date.now());
  if (actor.role === 'sale') {
    customer.ownerId = actor.id;
    customer.ownerName = actor.fullName;
  } else {
    customer.ownerId = customer.ownerId || actor.id;
    customer.ownerName = customer.ownerName || actor.fullName;
  }
  customer.createdAt = customer.createdAt || formatNow_();
  return handleUpsertRow_(SHEETS.CUSTOMERS, customer);
}

function handleDeleteCustomer_(actor, id) {
  if (actor.role === 'sale') {
    var rows = readSheetObjects_(SHEETS.CUSTOMERS);
    var target = rows.filter(function (r) { return r.id === id; })[0];
    if (target && target.ownerId !== actor.id) {
      return jsonOut_({ ok: false, error: 'ไม่มีสิทธิ์ลบลูกค้าของพนักงานขายท่านอื่น' });
    }
  }
  return handleDeleteRow_(SHEETS.CUSTOMERS, id);
}

function handleSaveQuotation_(actor, q) {
  if (!q || !q.docNo) return jsonOut_({ ok: false, error: 'กรุณาระบุเลขที่ใบเสนอราคา' });
  q.id = q.id || ('QT-' + Date.now());
  q.preparedById = q.preparedById || actor.id;
  q.preparedByName = q.preparedByName || actor.fullName;
  q.preparedByPosition = q.preparedByPosition || actor.position || 'พนักงานขาย';
  q.createdAt = q.createdAt || formatNow_();
  q.updatedAt = formatNow_();

  if (actor.role === 'sale') {
    var all = readSheetObjects_(SHEETS.QUOTATIONS);
    var prev = all.filter(function (r) { return r.id === q.id; })[0];
    if (prev && prev.preparedById !== actor.id) {
      return jsonOut_({ ok: false, error: 'ไม่มีสิทธิ์แก้ไขใบเสนอราคาของผู้อื่น' });
    }
  }
  return handleUpsertRow_(SHEETS.QUOTATIONS, q);
}

function handleDeleteQuotation_(actor, id) {
  if (actor.role === 'sale') {
    var all = readSheetObjects_(SHEETS.QUOTATIONS);
    var prev = all.filter(function (r) { return r.id === id; })[0];
    if (prev && prev.preparedById !== actor.id) {
      return jsonOut_({ ok: false, error: 'ไม่มีสิทธิ์ลบใบเสนอราคาของผู้อื่น' });
    }
  }
  return handleDeleteRow_(SHEETS.QUOTATIONS, id);
}

function handleUpsertRow_(sheetName, obj) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSheet_(sheetName);
    var cols = HEADERS[sheetName];
    var id = String(obj.id || '').trim();
    var rowValues = cols.map(function (c) {
      var v = obj[c];
      if (v === undefined || v === null) return '';
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });

    var lastRow = sheet.getLastRow();
    if (lastRow > 1 && id) {
      var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === id) {
          sheet.getRange(i + 2, 1, 1, cols.length).setValues([rowValues]);
          return jsonOut_({ ok: true, id: id, updated: true });
        }
      }
    }

    sheet.appendRow(rowValues);
    return jsonOut_({ ok: true, id: id, inserted: true });
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteRow_(sheetName, id) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getSheet_(sheetName);
    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) return jsonOut_({ ok: false, error: 'ไม่พบข้อมูล' });
    var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === String(id)) {
        sheet.deleteRow(i + 2);
        return jsonOut_({ ok: true, deleted: id });
      }
    }
    return jsonOut_({ ok: false, error: 'ไม่พบข้อมูลที่ต้องการลบ' });
  } finally {
    lock.releaseLock();
  }
}

function readSheetObjects_(sheetName) {
  var sheet = getSheet_(sheetName);
  var cols = HEADERS[sheetName];
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, cols.length).getDisplayValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    if (!values[i][0]) continue;
    var obj = {};
    for (var c = 0; c < cols.length; c++) {
      obj[cols[c]] = values[i][c];
    }
    out.push(obj);
  }
  return out;
}

function ensureAllSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HEADERS).forEach(function (name) {
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    if (sheet.getLastRow() === 0) {
      var h = HEADERS[name];
      sheet.getRange(1, 1, 1, h.length).setValues([h]);
      sheet.getRange(1, 1, 1, h.length).setBackground('#0D1B2A').setFontColor('#FFFFFF').setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });

  // Seed default Super Admin if Users sheet is empty
  var userSheet = ss.getSheetByName(SHEETS.USERS);
  if (userSheet.getLastRow() <= 1) {
    var now = formatNow_();
    // Default passwords: superadmin / lumos1234, admin / admin1234, sale / sale1234
    userSheet.getRange(2, 1, 3, HEADERS.Users.length).setValues([
      ['USR-SUPER-01', 'superadmin', sha256_('lumos1234'), 'ผู้ดูแลระบบสูงสุด (Lumos)', 'Super Admin', '091-939-3939', 'super_admin', 'true', 'system', now],
      ['USR-ADMIN-01', 'admin', sha256_('admin1234'), 'ผู้จัดการฝ่ายขาย', 'Admin', '091-939-3939', 'admin', 'true', 'superadmin', now],
      ['USR-SALE-01', 'sale', sha256_('sale1234'), 'นายโกเมศ แนวจำปา', 'พนักงานขาย', '091-939-3939', 'sale', 'true', 'admin', now]
    ]);
  }
}

function getSheet_(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}

function sanitizeUser_(u) {
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    position: u.position,
    phone: u.phone,
    role: u.role,
    active: String(u.active) !== 'false',
    createdBy: u.createdBy,
    createdAt: u.createdAt
  };
}

function sha256_(str) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8);
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function formatNow_() {
  return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
