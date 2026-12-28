/**
 * Dashboard & Quotations List Renderer
 */
import { state, can, deleteQuotation } from './store.js';
import { formatMoney, formatThaiDate } from './defaults.js';
import { escapeHtml, printQuotationA4 } from './quotationPdf.js';

export function statusBadgeHtml(status) {
  const map = {
    draft: ['แบบร่าง', 'b-draft'],
    sent: ['ส่งลูกค้าแล้ว', 'b-sent'],
    approved: ['อนุมัติแล้ว', 'b-approved'],
    rejected: ['ยกเลิก', 'b-rejected']
  };
  const [label, cls] = map[status] || ['แบบร่าง', 'b-draft'];
  return `<span class="badge ${cls}">${label}</span>`;
}

export function renderDashboard({ onOpenQuote, onPrintQuote }) {
  const quotes = state.quotations || [];
  const totalCount = quotes.length;
  const approved = quotes.filter((q) => q.status === 'approved');
  const sent = quotes.filter((q) => q.status === 'sent');
  const draft = quotes.filter((q) => q.status === 'draft');
  const rejected = quotes.filter((q) => q.status === 'rejected');

  const totalValue = quotes.reduce((s, q) => s + (Number(q.grandTotal) || 0), 0);
  const approvedValue = approved.reduce((s, q) => s + (Number(q.grandTotal) || 0), 0);
  const winRate = totalCount > 0 ? Math.round((approved.length / totalCount) * 100) : 0;

  const kpiEl = document.getElementById('dashboardKpis');
  if (kpiEl) {
    kpiEl.innerHTML = `
      <div class="kpi-tile highlight">
        <div class="kpi-lbl">ใบเสนอราคาทั้งหมด</div>
        <div class="kpi-val">${totalCount.toLocaleString('th-TH')}</div>
        <div class="kpi-sub">ลูกค้าในระบบ ${state.customers.length.toLocaleString('th-TH')} ราย</div>
      </div>
      <div class="kpi-tile">
        <div class="kpi-lbl">มูลค่าเสนอราคารวม</div>
        <div class="kpi-val">${formatMoney(totalValue)}</div>
        <div class="kpi-sub">บาท (ยอดสุทธิทั้งหมด)</div>
      </div>
      <div class="kpi-tile">
        <div class="kpi-lbl">อนุมัติ / ปิดการขาย</div>
        <div class="kpi-val">${approved.length.toLocaleString('th-TH')} ใบ</div>
        <div class="kpi-sub">มูลค่า ${formatMoney(approvedValue)} บาท</div>
      </div>
      <div class="kpi-tile">
        <div class="kpi-lbl">อัตราปิดการขาย</div>
        <div class="kpi-val">${winRate}%</div>
        <div class="kpi-sub">รอผล (ส่งแล้ว) ${sent.length} ใบ</div>
      </div>
    `;
  }

  // Status breakdown bars
  const statusEl = document.getElementById('dashStatusSummary');
  if (statusEl) {
    const groups = [
      { label: 'อนุมัติ / สั่งซื้อแล้ว', count: approved.length, cls: 'green' },
      { label: 'ส่งลูกค้าแล้ว', count: sent.length, cls: 'gold' },
      { label: 'แบบร่าง (Draft)', count: draft.length, cls: '' },
      { label: 'ยกเลิก', count: rejected.length, cls: 'red' }
    ];
    statusEl.innerHTML = groups
      .map((g) => {
        const pct = totalCount > 0 ? Math.round((g.count / totalCount) * 100) : 0;
        return `
          <div class="sbar-row">
            <div class="sbar-top">
              <span>${g.label}</span>
              <strong>${g.count} ใบ (${pct}%)</strong>
            </div>
            <div class="sbar-track"><div class="sbar-fill ${g.cls}" style="width:${pct}%"></div></div>
          </div>
        `;
      })
      .join('');
  }

  // Recent 6 quotations
  const recent = [...quotes]
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')))
    .slice(0, 6);

  const tbody = document.getElementById('dashRecentTbody');
  const cards = document.getElementById('dashRecentCards');

  if (!recent.length) {
    if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="empty-row">ยังไม่มีใบเสนอราคา — กด "+ ออกใบเสนอราคาใหม่" เพื่อเริ่มต้น</td></tr>';
    if (cards) cards.innerHTML = '<div class="empty-row">ยังไม่มีใบเสนอราคา</div>';
    return;
  }

  if (tbody) {
    tbody.innerHTML = recent
      .map(
        (q) => `
        <tr>
          <td><strong>${escapeHtml(q.docNo)} ${escapeHtml(q.revision || '')}</strong></td>
          <td>${escapeHtml(q.customerName || '-')}</td>
          <td>${escapeHtml(q.systemTitle || '-')}</td>
          <td class="t-right"><strong>${formatMoney(q.grandTotal)}</strong></td>
          <td>${statusBadgeHtml(q.status)}</td>
          <td class="t-right">
            <div class="btn-row" style="justify-content:flex-end;">
              <button type="button" class="btn btn-sm btn-outline" data-open-qt="${escapeHtml(q.id)}">เปิด</button>
              <button type="button" class="btn btn-sm btn-outline" data-print-qt="${escapeHtml(q.id)}">PDF</button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  if (cards) {
    cards.innerHTML = recent
      .map(
        (q) => `
        <div class="m-card">
          <div class="m-card-top">
            <div>
              <div class="m-card-title">${escapeHtml(q.docNo)} ${escapeHtml(q.revision || '')}</div>
              <div class="m-card-meta">${escapeHtml(q.customerName || '-')}</div>
            </div>
            ${statusBadgeHtml(q.status)}
          </div>
          <div class="m-card-meta">${escapeHtml(q.systemTitle || '-')}</div>
          <div class="m-card-top">
            <span class="m-card-meta">${formatThaiDate(q.issueDate)}</span>
            <strong>${formatMoney(q.grandTotal)} บาท</strong>
          </div>
          <div class="m-card-actions">
            <button type="button" class="btn btn-sm btn-outline" data-open-qt="${escapeHtml(q.id)}">เปิดแก้ไข</button>
            <button type="button" class="btn btn-sm btn-primary" data-print-qt="${escapeHtml(q.id)}">พิมพ์ PDF</button>
          </div>
        </div>
      `
      )
      .join('');
  }

  bindQuoteButtons([tbody, cards], { onOpenQuote, onPrintQuote });
}

export function renderQuotationsList({ onOpenQuote, onPrintQuote, onChanged, showToast }) {
  const q = (document.getElementById('qtSearchInput')?.value || '').trim().toLowerCase();
  const st = document.getElementById('qtStatusFilter')?.value || '';

  const filtered = [...state.quotations]
    .filter((item) => {
      if (st && item.status !== st) return false;
      if (q) {
        const hay = [item.docNo, item.customerName, item.systemTitle, item.preparedByName].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));

  const tbody = document.getElementById('qtListTbody');
  const cards = document.getElementById('qtListCards');

  if (!filtered.length) {
    if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="empty-row">ไม่พบใบเสนอราคาที่ตรงเงื่อนไข</td></tr>';
    if (cards) cards.innerHTML = '<div class="empty-row">ไม่พบใบเสนอราคา</div>';
    return;
  }

  if (tbody) {
    tbody.innerHTML = filtered
      .map(
        (item) => `
        <tr>
          <td><strong>${escapeHtml(item.docNo)} ${escapeHtml(item.revision || '')}</strong></td>
          <td>${formatThaiDate(item.issueDate)}</td>
          <td>${escapeHtml(item.customerName || '-')}</td>
          <td>${escapeHtml(item.systemTitle || '-')}</td>
          <td class="t-right"><strong>${formatMoney(item.grandTotal)}</strong></td>
          <td>${escapeHtml(item.preparedByName || '-')}</td>
          <td>${statusBadgeHtml(item.status)}</td>
          <td class="t-right">
            <div class="btn-row" style="justify-content:flex-end;">
              <button type="button" class="btn btn-sm btn-outline" data-open-qt="${escapeHtml(item.id)}">แก้ไข</button>
              <button type="button" class="btn btn-sm btn-outline" data-print-qt="${escapeHtml(item.id)}">PDF</button>
              ${
                can.deleteQuotation(item)
                  ? `<button type="button" class="btn btn-sm btn-danger" data-del-qt="${escapeHtml(item.id)}">ลบ</button>`
                  : ''
              }
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  }

  if (cards) {
    cards.innerHTML = filtered
      .map(
        (item) => `
        <div class="m-card">
          <div class="m-card-top">
            <div>
              <div class="m-card-title">${escapeHtml(item.docNo)} ${escapeHtml(item.revision || '')}</div>
              <div class="m-card-meta">${escapeHtml(item.customerName || '-')}</div>
            </div>
            ${statusBadgeHtml(item.status)}
          </div>
          <div class="m-card-meta">${escapeHtml(item.systemTitle || '-')}</div>
          <div class="m-card-top">
            <span class="m-card-meta">${formatThaiDate(item.issueDate)} · ${escapeHtml(item.preparedByName || '-')}</span>
            <strong>${formatMoney(item.grandTotal)} บาท</strong>
          </div>
          <div class="m-card-actions">
            <button type="button" class="btn btn-sm btn-outline" data-open-qt="${escapeHtml(item.id)}">แก้ไข</button>
            <button type="button" class="btn btn-sm btn-primary" data-print-qt="${escapeHtml(item.id)}">พิมพ์ PDF</button>
            ${
              can.deleteQuotation(item)
                ? `<button type="button" class="btn btn-sm btn-danger" data-del-qt="${escapeHtml(item.id)}">ลบ</button>`
                : ''
            }
          </div>
        </div>
      `
      )
      .join('');
  }

  bindQuoteButtons([tbody, cards], { onOpenQuote, onPrintQuote, onChanged, showToast });
}

function bindQuoteButtons(roots, { onOpenQuote, onPrintQuote, onChanged, showToast }) {
  roots.filter(Boolean).forEach((root) => {
    root.querySelectorAll('[data-open-qt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = state.quotations.find((x) => x.id === btn.dataset.openQt);
        if (found && onOpenQuote) onOpenQuote(found);
      });
    });

    root.querySelectorAll('[data-print-qt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = state.quotations.find((x) => x.id === btn.dataset.printQt);
        if (found) {
          if (onPrintQuote) onPrintQuote(found);
          else printQuotationA4(found, state.company);
        }
      });
    });

    root.querySelectorAll('[data-del-qt]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delQt;
        if (!confirm('ยืนยันลบใบเสนอราคานี้?')) return;
        try {
          await deleteQuotation(id);
          if (showToast) showToast('ลบใบเสนอราคาเรียบร้อย', 'ok');
          if (onChanged) onChanged();
        } catch (err) {
          if (showToast) showToast(err.message, 'err');
        }
      });
    });
  });
}

export function exportQuotationsToExcel() {
  if (!window.XLSX || !state.quotations.length) return;
  const rows = state.quotations.map((q, i) => ({
    'ลำดับ': i + 1,
    'เลขที่เอกสาร': `${q.docNo} ${q.revision || ''}`.trim(),
    'วันที่ออก': q.issueDate,
    'ยืนราคาถึง': q.validUntil,
    'ชื่อลูกค้า': q.customerName,
    'เบอร์โทร': q.customerPhone,
    'ระบบ': q.systemTitle,
    'รวมเป็นเงิน': q.subtotal,
    'ส่วนลด': q.discount,
    'VAT 7%': q.vatAmount,
    'ยอดรวมทั้งสิ้น': q.grandTotal,
    'สถานะ': q.status,
    'ผู้เสนอราคา': q.preparedByName
  }));
  const wb = window.XLSX.utils.book_new();
  const ws = window.XLSX.utils.json_to_sheet(rows);
  window.XLSX.utils.book_append_sheet(wb, ws, 'ใบเสนอราคา');
  window.XLSX.writeFile(wb, `Lumos_Quotations_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
