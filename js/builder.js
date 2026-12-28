/**
 * Quotation Builder — Clean Form + Live 1:1 A4 PDF Preview + Online Customer Signature
 */
import { state, generateNextDocNo, saveQuotation } from './store.js';
import { formatMoney, numberToThaiBahtText } from './defaults.js';
import { renderQuotationA4Html, printQuotationA4, escapeHtml } from './quotationPdf.js';
import { SignaturePad } from './signaturePad.js';

let currentQuote = null;
let currentItems = [];
let builderSigPad = null;
let onSavedCb = () => {};
let onBackCb = () => {};
let onQuickAddCustomerCb = () => {};
let showToastCb = () => {};

export function initBuilderModule({ onSaved, onBack, onQuickAddCustomer, showToast }) {
  onSavedCb = onSaved;
  onBackCb = onBack;
  onQuickAddCustomerCb = onQuickAddCustomer;
  showToastCb = showToast;

  const canvas = document.getElementById('builderSigCanvas');
  if (canvas) {
    builderSigPad = new SignaturePad(canvas, {
      onChange: (dataUrl) => {
        if (!currentQuote) return;
        currentQuote.customerSignature = dataUrl;
        if (dataUrl && !document.getElementById('b_signedDate').value) {
          document.getElementById('b_signedDate').value = new Date().toISOString().slice(0, 10);
        }
        syncPreview();
      }
    });
  }

  document.getElementById('builderBackBtn')?.addEventListener('click', () => onBackCb());
  document.getElementById('b_quickAddCustomerBtn')?.addEventListener('click', () => onQuickAddCustomerCb());
  document.getElementById('b_clearSigBtn')?.addEventListener('click', () => {
    builderSigPad?.clear();
    if (currentQuote) currentQuote.customerSignature = '';
    syncPreview();
  });

  // Mobile/iPad switch between Form and A4 Preview
  const formCol = document.getElementById('builderFormCol');
  const prevCol = document.getElementById('builderPreviewCol');
  const tabForm = document.getElementById('tabBuilderFormBtn');
  const tabPrev = document.getElementById('tabBuilderPreviewBtn');

  tabForm?.addEventListener('click', () => {
    formCol.classList.remove('hide-form');
    prevCol.classList.remove('show-preview');
    tabForm.classList.add('active');
    tabPrev.classList.remove('active');
    builderSigPad?.refreshSize();
  });

  tabPrev?.addEventListener('click', () => {
    formCol.classList.add('hide-form');
    prevCol.classList.add('show-preview');
    tabPrev.classList.add('active');
    tabForm.classList.remove('active');
    syncPreview();
  });

  // Customer select -> auto-fill name, phone, address, installLocation, AND saved signature!
  document.getElementById('b_customerSelect')?.addEventListener('change', (e) => {
    const cus = state.customers.find((c) => c.id === e.target.value);
    if (!cus) return;
    document.getElementById('b_customerName').value = cus.fullName || '';
    document.getElementById('b_customerPhone').value = cus.phone || '';
    document.getElementById('b_customerAddress').value = cus.address || '';
    document.getElementById('b_installLocation').value = cus.installAddress || 'ที่เดียวกับที่อยู่ลูกค้า';
    if (cus.signatureDataUrl) {
      currentQuote.customerSignature = cus.signatureDataUrl;
      builderSigPad?.fromDataURL(cus.signatureDataUrl);
      if (!document.getElementById('b_signedDate').value) {
        document.getElementById('b_signedDate').value = new Date().toISOString().slice(0, 10);
      }
    }
    syncPreview();
  });

  // Catalog picker -> append system or addon item
  document.getElementById('b_catalogPicker')?.addEventListener('change', (e) => {
    const item = state.catalog.find((c) => c.id === e.target.value);
    if (!item) return;
    currentItems.push({
      name: item.name,
      specs: item.specs || '',
      qty: 1,
      unit: item.unit || 'Set',
      price: Number(item.price) || 0
    });
    e.target.value = '';
    renderItemsEditor();
    syncPreview();
  });

  document.getElementById('b_addCustomItemBtn')?.addEventListener('click', () => {
    currentItems.push({ name: '', specs: '', qty: 1, unit: 'Set', price: 0 });
    renderItemsEditor();
    syncPreview();
  });

  // Live preview triggers
  const liveInputs = [
    'b_docNo', 'b_revision', 'b_status', 'b_issueDate', 'b_validUntil',
    'b_customerName', 'b_customerPhone', 'b_customerAddress', 'b_installLocation',
    'b_includeWarranty', 'b_warrantyText', 'b_discount', 'b_paymentPlan', 'b_vatEnabled',
    'b_signedDate', 'b_preparedByName'
  ];
  liveInputs.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', syncPreview);
      el.addEventListener('change', syncPreview);
    }
  });

  // Save Quotation
  document.getElementById('builderSaveBtn')?.addEventListener('click', async () => {
    const payload = collectFormToQuotation();
    if (!payload.customerName) {
      showToastCb('กรุณากรอกชื่อลูกค้าก่อนบันทึก', 'err');
      return;
    }
    const btn = document.getElementById('builderSaveBtn');
    btn.disabled = true;
    try {
      const saved = await saveQuotation(payload);
      currentQuote = saved;
      document.getElementById('builderRevisionBtn').hidden = false;
      showToastCb(`บันทึกใบเสนอราคา ${saved.docNo} ${saved.revision} เรียบร้อย`, 'ok');
      onSavedCb();
    } catch (err) {
      showToastCb(`บันทึกไม่สำเร็จ: ${err.message}`, 'err');
    } finally {
      btn.disabled = false;
    }
  });

  // Create Next Revision (R1 -> R2)
  document.getElementById('builderRevisionBtn')?.addEventListener('click', () => {
    if (!currentQuote) return;
    const revNum = parseInt(String(currentQuote.revision || 'R1').replace(/\D/g, ''), 10) || 1;
    currentQuote.id = ''; // save as new record
    currentQuote.revision = `R${revNum + 1}`;
    document.getElementById('b_revision').value = currentQuote.revision;
    document.getElementById('b_status').value = 'draft';
    syncPreview();
    showToastCb(`สร้าง Revision ใหม่ (${currentQuote.revision}) แล้ว — กด "บันทึกใบเสนอราคา" เพื่อจัดเก็บ`, 'ok');
  });

  // Print / Save PDF
  document.getElementById('builderPrintBtn')?.addEventListener('click', () => {
    const payload = collectFormToQuotation();
    printQuotationA4(payload, state.company);
  });
}

export function refreshBuilderDropdowns(selectCustomerId = '') {
  const cusSel = document.getElementById('b_customerSelect');
  if (cusSel) {
    const cur = selectCustomerId || cusSel.value;
    cusSel.innerHTML =
      '<option value="">-- เลือกลูกค้าจากระบบ --</option>' +
      state.customers
        .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.fullName)}${c.phone ? ` (${escapeHtml(c.phone)})` : ''}</option>`)
        .join('');
    cusSel.value = cur;
    if (selectCustomerId) {
      cusSel.dispatchEvent(new Event('change'));
    }
  }

  const catSel = document.getElementById('b_catalogPicker');
  if (catSel) {
    const systems = state.catalog.filter((c) => c.category === 'system' && c.active !== false);
    const addons = state.catalog.filter((c) => c.category === 'addon' && c.active !== false);
    catSel.innerHTML = `
      <option value="">+ เพิ่มจากแคตตาล็อก...</option>
      <optgroup label="ชุดระบบโซลาร์เซลล์">
        ${systems.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${formatMoney(s.price)})</option>`).join('')}
      </optgroup>
      <optgroup label="แอดออนเสริม">
        ${addons.map((a) => `<option value="${escapeHtml(a.id)}">${escapeHtml(a.name)} (${formatMoney(a.price)})</option>`).join('')}
      </optgroup>
    `;
  }

  const planSel = document.getElementById('b_paymentPlan');
  if (planSel) {
    const plans = state.company.paymentPlans || [];
    const cur = planSel.value;
    planSel.innerHTML = plans
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.label)}</option>`)
      .join('');
    if (cur && plans.some((p) => p.id === cur)) planSel.value = cur;
  }
}

export function openQuotationInBuilder(existingQuote = null) {
  refreshBuilderDropdowns();

  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const validDate = new Date(today.getTime() + (Number(state.company.validDays) || 30) * 86400000)
    .toISOString()
    .slice(0, 10);

  if (existingQuote) {
    currentQuote = { ...existingQuote };
    try {
      currentItems = JSON.parse(existingQuote.itemsJson || '[]');
    } catch {
      currentItems = [];
    }
    document.getElementById('builderRevisionBtn').hidden = false;
  } else {
    const defaultSys = state.catalog.find((c) => c.category === 'system');
    currentQuote = {
      id: '',
      docNo: generateNextDocNo(),
      revision: 'R1',
      issueDate: todayIso,
      validUntil: validDate,
      status: 'draft',
      customerId: '',
      customerName: '',
      customerAddress: '',
      customerPhone: '',
      installLocation: 'ที่เดียวกับที่อยู่ลูกค้า',
      includeWarranty: true,
      warrantyText: state.company.defaultWarranty,
      discount: 0,
      vatEnabled: false,
      preparedById: state.user?.id || '',
      preparedByName: state.user?.fullName || '',
      preparedByPosition: state.user?.position || 'พนักงานขาย',
      customerSignature: '',
      signedDate: ''
    };
    currentItems = defaultSys
      ? [{ name: defaultSys.name, specs: defaultSys.specs || '', qty: 1, unit: defaultSys.unit || 'Set', price: defaultSys.price }]
      : [];
    document.getElementById('builderRevisionBtn').hidden = true;
  }

  // Populate form inputs
  document.getElementById('b_docNo').value = currentQuote.docNo || '';
  document.getElementById('b_revision').value = currentQuote.revision || 'R1';
  document.getElementById('b_status').value = currentQuote.status || 'draft';
  document.getElementById('b_issueDate').value = currentQuote.issueDate || todayIso;
  document.getElementById('b_validUntil').value = currentQuote.validUntil || validDate;
  document.getElementById('b_customerSelect').value = currentQuote.customerId || '';
  document.getElementById('b_customerName').value = currentQuote.customerName || '';
  document.getElementById('b_customerPhone').value = currentQuote.customerPhone || '';
  document.getElementById('b_customerAddress').value = currentQuote.customerAddress || '';
  document.getElementById('b_installLocation').value = currentQuote.installLocation || 'ที่เดียวกับที่อยู่ลูกค้า';
  document.getElementById('b_includeWarranty').checked = currentQuote.includeWarranty !== false;
  document.getElementById('b_warrantyText').value = currentQuote.warrantyText || state.company.defaultWarranty;
  document.getElementById('b_discount').value = Number(currentQuote.discount) || 0;
  document.getElementById('b_vatEnabled').checked = Boolean(currentQuote.vatEnabled);
  document.getElementById('b_signedDate').value = currentQuote.signedDate || '';
  document.getElementById('b_preparedByName').value = currentQuote.preparedByName || state.user?.fullName || '';

  // Match payment plan
  try {
    const savedPlan = JSON.parse(currentQuote.paymentPlanJson || '{}');
    if (savedPlan.id) document.getElementById('b_paymentPlan').value = savedPlan.id;
  } catch {
    // default first plan
  }

  renderItemsEditor();

  // Reset mobile tab to form
  document.getElementById('builderFormCol')?.classList.remove('hide-form');
  document.getElementById('builderPreviewCol')?.classList.remove('show-preview');
  document.getElementById('tabBuilderFormBtn')?.classList.add('active');
  document.getElementById('tabBuilderPreviewBtn')?.classList.remove('active');

  setTimeout(() => {
    builderSigPad?.refreshSize();
    if (currentQuote.customerSignature) {
      builderSigPad?.fromDataURL(currentQuote.customerSignature);
    } else {
      builderSigPad?.clear();
    }
    syncPreview();
  }, 60);
}

function renderItemsEditor() {
  const container = document.getElementById('b_itemsContainer');
  if (!container) return;

  if (!currentItems.length) {
    container.innerHTML = '<div class="empty-row">ยังไม่มีรายการ — เลือกจากแคตตาล็อกด้านบนเพื่อเพิ่มระบบหรือแอดออน</div>';
    return;
  }

  container.innerHTML = currentItems
    .map(
      (it, idx) => `
      <div class="item-editor-card">
        <div class="item-editor-top">
          <input type="text" class="input" data-it-idx="${idx}" data-it-field="name" value="${escapeHtml(it.name)}" placeholder="ชื่อระบบ / แอดออน" />
          <input type="number" class="input" data-it-idx="${idx}" data-it-field="qty" value="${it.qty}" min="1" title="จำนวน" />
          <input type="text" class="input" data-it-idx="${idx}" data-it-field="unit" value="${escapeHtml(it.unit)}" placeholder="หน่วย" />
          <input type="number" class="input" data-it-idx="${idx}" data-it-field="price" value="${it.price}" min="0" step="100" title="ราคา/หน่วย" />
          <button type="button" class="btn btn-sm btn-danger" data-rm-it="${idx}" title="ลบรายการ">✕</button>
        </div>
        <textarea class="input textarea" rows="${it.specs ? 4 : 2}" data-it-idx="${idx}" data-it-field="specs" placeholder="รายละเอียดอุปกรณ์ (บรรทัดละ 1 ข้อ — เว้นว่างได้)">${escapeHtml(it.specs || '')}</textarea>
      </div>
    `
    )
    .join('');

  container.querySelectorAll('[data-it-idx]').forEach((el) => {
    el.addEventListener('input', () => {
      const idx = Number(el.dataset.itIdx);
      const field = el.dataset.itField;
      if (!currentItems[idx]) return;
      currentItems[idx][field] = field === 'qty' || field === 'price' ? Number(el.value) || 0 : el.value;
      syncPreview();
    });
  });

  container.querySelectorAll('[data-rm-it]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentItems.splice(Number(btn.dataset.rmIt), 1);
      renderItemsEditor();
      syncPreview();
    });
  });
}

function collectFormToQuotation() {
  const subtotal = currentItems.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.price) || 0), 0);
  const discount = Math.max(0, Number(document.getElementById('b_discount')?.value) || 0);
  const afterDiscount = Math.max(0, subtotal - discount);
  const vatEnabled = Boolean(document.getElementById('b_vatEnabled')?.checked);
  const vatAmount = vatEnabled ? Number((afterDiscount * 0.07).toFixed(2)) : 0;
  const grandTotal = Number((afterDiscount + vatAmount).toFixed(2));

  const planId = document.getElementById('b_paymentPlan')?.value;
  const selectedPlan =
    (state.company.paymentPlans || []).find((p) => p.id === planId) || state.company.paymentPlans?.[0] || {};

  return {
    ...currentQuote,
    docNo: document.getElementById('b_docNo').value.trim(),
    revision: document.getElementById('b_revision').value.trim() || 'R1',
    status: document.getElementById('b_status').value,
    issueDate: document.getElementById('b_issueDate').value,
    validUntil: document.getElementById('b_validUntil').value,
    customerId: document.getElementById('b_customerSelect').value,
    customerName: document.getElementById('b_customerName').value.trim(),
    customerPhone: document.getElementById('b_customerPhone').value.trim(),
    customerAddress: document.getElementById('b_customerAddress').value.trim(),
    installLocation: document.getElementById('b_installLocation').value.trim() || 'ที่เดียวกับที่อยู่ลูกค้า',
    systemTitle: currentItems[0]?.name || '',
    itemsJson: JSON.stringify(currentItems),
    includeWarranty: Boolean(document.getElementById('b_includeWarranty').checked),
    warrantyText: document.getElementById('b_warrantyText').value,
    subtotal,
    discount,
    vatEnabled,
    vatAmount,
    grandTotal,
    paymentPlanJson: JSON.stringify(selectedPlan),
    preparedById: currentQuote?.preparedById || state.user?.id || '',
    preparedByName: document.getElementById('b_preparedByName').value.trim() || state.user?.fullName || '',
    preparedByPosition: currentQuote?.preparedByPosition || state.user?.position || 'พนักงานขาย',
    customerSignature: currentQuote?.customerSignature || '',
    signedDate: document.getElementById('b_signedDate').value
  };
}

function syncPreview() {
  if (!currentQuote) return;
  const q = collectFormToQuotation();

  const bar = document.getElementById('b_priceSummaryBar');
  if (bar) {
    bar.innerHTML = `
      <span>รวมสุทธิ: ${formatMoney(q.grandTotal)} บาท</span>
      <span class="help-text">(${numberToThaiBahtText(q.grandTotal)})</span>
    `;
  }

  const host = document.getElementById('builderA4Preview');
  if (host) {
    host.innerHTML = renderQuotationA4Html(q, state.company);
  }
}
