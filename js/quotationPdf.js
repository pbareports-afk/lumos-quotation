/**
 * Exact 1:1 A4 Quotation Paper Renderer matching Page 2 of ใบเสนอราคาลูมอส.pdf
 */
import { formatThaiDate, formatMoney, numberToThaiBahtText } from './defaults.js';

export function escapeHtml(str) {
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderQuotationA4Html(q, company) {
  const items = safeParseJson(q.itemsJson, []);
  const plan = safeParseJson(q.paymentPlanJson, company.paymentPlans?.[0] || { label: 'แผน 50 / 50', steps: [] });

  const subtotal = Number(q.subtotal) || 0;
  const discount = Number(q.discount) || 0;
  const afterDiscount = Math.max(0, subtotal - discount);
  const vatEnabled = Boolean(q.vatEnabled);
  const vatAmount = vatEnabled ? Number(q.vatAmount) || afterDiscount * 0.07 : 0;
  const grandTotal = Number(q.grandTotal) || afterDiscount + vatAmount;
  const fullDocNo = `${q.docNo || 'QT-XXXX-0001'}${q.revision ? ' ' + q.revision : ''}`;

  const warrantyLines = String(q.warrantyText || company.defaultWarranty || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Build item rows
  let rowNo = 0;
  const rowsHtml = items
    .map((it) => {
      rowNo++;
      const qty = Number(it.qty) || 1;
      const price = Number(it.price) || 0;
      const lineTotal = qty * price;
      const specLines = String(it.specs || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      return `
        <tr>
          <td class="qt-c">${rowNo}</td>
          <td class="qt-desc">
            <div class="qt-item-title">${escapeHtml(it.name || '')}</div>
            ${
              specLines.length
                ? `<div class="qt-item-specs">${specLines.map((s) => `<div>– ${escapeHtml(s.replace(/^[–\-•]\s*/, ''))}</div>`).join('')}</div>`
                : ''
            }
          </td>
          <td class="qt-c">${qty}</td>
          <td class="qt-c">${escapeHtml(it.unit || 'Set')}</td>
          <td class="qt-r">${formatMoney(price)}</td>
          <td class="qt-r">${formatMoney(lineTotal)}</td>
        </tr>
      `;
    })
    .join('');

  const warrantyRowHtml =
    q.includeWarranty !== false && warrantyLines.length
      ? `
        <tr>
          <td class="qt-c">${rowNo + 1}</td>
          <td class="qt-desc">
            <div class="qt-item-title">การรับประกัน</div>
            <div class="qt-item-specs">${warrantyLines.map((s) => `<div>– ${escapeHtml(s.replace(/^[–\-•]\s*/, ''))}</div>`).join('')}</div>
          </td>
          <td class="qt-c">1</td>
          <td class="qt-c">Set</td>
          <td class="qt-r">0.00</td>
          <td class="qt-r">0.00</td>
        </tr>
      `
      : '';

  const stepsHtml = (plan.steps || [])
    .map((st) => {
      const amt = (grandTotal * (Number(st.pct) || 0)) / 100;
      return `
        <div class="qt-pay-pill">
          <div class="qt-pay-pill-left">
            <span class="qt-pay-pct">${st.pct}%</span>
            <span class="qt-pay-step">${escapeHtml(st.title)}</span>
          </div>
          <div class="qt-pay-amt">${formatMoney(amt)}.-</div>
        </div>
      `;
    })
    .join('');

  const qrVerifyText = encodeURIComponent(`LUMOS|${fullDocNo}|${q.customerName || ''}|${grandTotal.toFixed(2)}`);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&margin=2&data=${qrVerifyText}`;

  const signedDateStr = q.signedDate ? formatThaiDate(q.signedDate) : '';

  return `
    <div class="qt-paper" id="printableQuotationA4">
      <!-- TOP HEADER -->
      <div class="qt-header">
        <div class="qt-company-block">
          <div class="qt-company-name">${escapeHtml(company.companyName)}</div>
          <div>${escapeHtml(company.addressLine1)}</div>
          <div>${escapeHtml(company.addressLine2)}</div>
          <div>เลขประจำตัวผู้เสียภาษี ${escapeHtml(company.taxId)}</div>
          <div>โทร ${escapeHtml(company.phone)} · LINE: ${escapeHtml(company.lineId)}</div>
          <div>${escapeHtml(company.website)}</div>
        </div>

        <div class="qt-brand-right">
          <div class="qt-logo" aria-label="LUMOS SOLAR">
            <svg width="168" height="36" viewBox="0 0 210 44" fill="none" xmlns="http://www.w3.org/2000/svg">
              <text x="2" y="25" font-family="IBM Plex Sans Thai, sans-serif" font-size="24" font-weight="500" letter-spacing="4" fill="#1F2937">LUM</text>
              <circle cx="136" cy="17" r="10.5" stroke="#EAB308" stroke-width="2.4" fill="none"/>
              <circle cx="136" cy="17" r="7.2" stroke="#FDE047" stroke-width="1" fill="none" opacity="0.65"/>
              <text x="154" y="25" font-family="IBM Plex Sans Thai, sans-serif" font-size="24" font-weight="500" letter-spacing="4" fill="#1F2937">S</text>
              <text x="72" y="40" font-family="IBM Plex Sans Thai, sans-serif" font-size="10.5" font-weight="600" letter-spacing="5" fill="#D4A017">SOLAR</text>
            </svg>
          </div>
          <div class="qt-doc-title">ใบเสนอราคา</div>
          <table class="qt-meta-table">
            <tr><td class="qt-meta-lbl">เลขที่เอกสาร</td><td class="qt-meta-val">${escapeHtml(fullDocNo)}</td></tr>
            <tr><td class="qt-meta-lbl">วันที่ออกเอกสาร</td><td class="qt-meta-val">${formatThaiDate(q.issueDate)}</td></tr>
            <tr><td class="qt-meta-lbl">ยืนราคาถึง</td><td class="qt-meta-val">${formatThaiDate(q.validUntil)}</td></tr>
          </table>
        </div>
      </div>

      <div class="qt-divider-bar"></div>

      <!-- CUSTOMER & INSTALL LOCATION BOXES -->
      <div class="qt-info-grid">
        <div class="qt-info-box">
          <div class="qt-info-lbl">ลูกค้า / ที่อยู่ออกใบกำกับภาษี</div>
          <div class="qt-info-main">${escapeHtml(q.customerName || 'ไม่ระบุชื่อลูกค้า')}</div>
          <div class="qt-info-sub">${escapeHtml(q.customerAddress || 'ไม่ได้ระบุที่อยู่')}</div>
          ${q.customerPhone ? `<div class="qt-info-sub">โทร ${escapeHtml(q.customerPhone)}</div>` : ''}
        </div>
        <div class="qt-info-box">
          <div class="qt-info-lbl">สถานที่ติดตั้ง / ระบบ</div>
          <div class="qt-info-main">${escapeHtml(q.systemTitle || items[0]?.name || '-')}</div>
          <div class="qt-info-sub">${escapeHtml(q.installLocation || 'ที่เดียวกับที่อยู่ลูกค้า')}</div>
        </div>
      </div>

      <!-- ITEMS TABLE -->
      <table class="qt-table">
        <thead>
          <tr>
            <th style="width: 44px;" class="qt-c">ลำดับ</th>
            <th>รายการ / Description</th>
            <th style="width: 52px;" class="qt-c">จำนวน</th>
            <th style="width: 54px;" class="qt-c">หน่วย</th>
            <th style="width: 92px;" class="qt-r">ราคา/หน่วย</th>
            <th style="width: 96px;" class="qt-r">รวม (บาท)</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          ${warrantyRowHtml}
        </tbody>
      </table>

      <!-- BANK INFO (LEFT) & TOTALS (RIGHT) -->
      <div class="qt-summary-grid">
        <div class="qt-bank-section">
          <div class="qt-bank-heading">ชำระเงินโดยโอนเข้าบัญชี</div>
          <div class="qt-bank-box">
            <div>${escapeHtml(company.bankName)}</div>
            <div>เลขที่บัญชี <strong>${escapeHtml(company.bankAccountNo)}</strong></div>
            <div>ชื่อบัญชี ${escapeHtml(company.bankAccountName)}</div>
            <div class="qt-bank-note">${escapeHtml(company.bankNote)}</div>
          </div>
        </div>

        <div class="qt-totals-section">
          <div class="qt-total-row">
            <span>รวมเป็นเงิน / Subtotal</span>
            <span>${formatMoney(subtotal)}</span>
          </div>
          ${
            discount > 0
              ? `
            <div class="qt-total-row">
              <span>ส่วนลด / Discount</span>
              <span>– ${formatMoney(discount)}</span>
            </div>
            <div class="qt-total-row">
              <span>มูลค่าหลังหักส่วนลด</span>
              <span>${formatMoney(afterDiscount)}</span>
            </div>
          `
              : ''
          }
          ${
            vatEnabled
              ? `
            <div class="qt-total-row">
              <span>ภาษีมูลค่าเพิ่ม 7% / VAT</span>
              <span>${formatMoney(vatAmount)}</span>
            </div>
          `
              : ''
          }
          <div class="qt-grand-box">
            <span>จำนวนเงินรวมทั้งสิ้น</span>
            <span class="qt-grand-val">${formatMoney(grandTotal)}</span>
          </div>
          <div class="qt-baht-text">( ${numberToThaiBahtText(grandTotal)} )</div>
        </div>
      </div>

      <!-- PAYMENT SCHEDULE -->
      ${
        plan.steps && plan.steps.length
          ? `
        <div class="qt-payment-schedule">
          <div class="qt-schedule-title">เงื่อนไขการชำระเงิน — ${escapeHtml(plan.label || '')}</div>
          <div class="qt-pay-pills">${stepsHtml}</div>
        </div>
      `
          : ''
      }

      <!-- SIGNATURE BOXES -->
      <div class="qt-sig-grid">
        <div class="qt-sig-box">
          <div class="qt-sig-head">ผู้เสนอราคา / PREPARED BY</div>
          <div class="qt-sig-body center">
            <div class="qt-preparer-name">${escapeHtml(q.preparedByName || '-')}</div>
            <div class="qt-sig-sub">${escapeHtml(q.preparedByPosition || 'พนักงานขาย')}</div>
            <div class="qt-sig-sub">${formatThaiDate(q.issueDate)}</div>
          </div>
        </div>

        <div class="qt-sig-box">
          <div class="qt-sig-head">ผู้ยืนยันการสั่งซื้อ / ACCEPTED BY</div>
          <div class="qt-sig-body center">
            <div class="qt-sig-img-slot">
              ${
                q.customerSignature
                  ? `<img src="${q.customerSignature}" alt="ลายเซ็นลูกค้า" class="qt-sig-img" />`
                  : ''
              }
            </div>
            <div class="qt-sig-line"></div>
            <div class="qt-sig-paren">( ${q.customerSignature && q.customerName ? escapeHtml(q.customerName) : '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'} )</div>
            <div class="qt-sig-sub">ข้าพเจ้าตกลงสั่งซื้อตามรายการและเงื่อนไขทั้งหมด</div>
            <div class="qt-sig-date">วันที่ ${signedDateStr ? `<strong>${escapeHtml(signedDateStr)}</strong>` : '_______ / _______ / ___________'}</div>
          </div>
        </div>
      </div>

      <!-- AUDIT TRAIL & QR -->
      <div class="qt-audit-row">
        <div class="qt-audit-text">
          ออกโดย ${escapeHtml(q.preparedByName || '-')} · ${escapeHtml(q.preparedByPosition || 'พนักงานขาย')} ผ่านระบบ Lumos เมื่อ ${formatThaiDate(q.issueDate)} · ตรวจสอบเอกสารฉบับจริงได้ที่ QR
        </div>
        <img class="qt-qr" src="${qrUrl}" alt="QR Code" crossorigin="anonymous" />
      </div>

      <!-- BOTTOM FOOTER -->
      <div class="qt-bottom-bar">
        <span>${escapeHtml(company.companyName)} · ${escapeHtml(company.website)}</span>
        <span>${escapeHtml(fullDocNo)}</span>
      </div>
    </div>
  `;
}

export function printQuotationA4(q, company) {
  const printHost = document.getElementById('printOnlyContainer');
  if (!printHost) return;
  printHost.innerHTML = renderQuotationA4Html(q, company);
  const oldTitle = document.title;
  document.title = `${q.docNo || 'Quotation'}_${q.customerName || 'Lumos'}`;
  setTimeout(() => {
    window.print();
    document.title = oldTitle;
  }, 220);
}

function safeParseJson(str, fallback) {
  if (!str) return fallback;
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}
