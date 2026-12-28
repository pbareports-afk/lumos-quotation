/**
 * Default Official Lumos Solar Quotation Data (extracted 1:1 from ใบเสนอราคาลูมอส.pdf Page 2)
 * + Thai Baht Text Converter + Thai Buddhist Date Formatter
 */

export const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbxilLCfp7SgJKJfsuHAnP0WvQ_zHDotpXwwUx0yOpvpmOzXb3Cmr_IGYqPcf0mFS0t7/exec';

export const DEFAULT_COMPANY = {
  companyName: 'บริษัท ลูมอส โซลาร์ จำกัด',
  addressLine1: '278/2 ห้องเลขที่ บี 2 ชั้นที่ 2 ซอยพระยามนธาตุราชศรีพิจิตร์',
  addressLine2: 'แขวงคลองบางบอน เขตบางบอน กรุงเทพมหานคร 10150',
  taxId: '0105563094455',
  phone: '091-939-3939',
  lineId: 'LUMOSSOLAR',
  website: 'www.lumossolar.co.th',
  bankName: 'ธนาคารกรุงศรีอยุธยา · กระแสรายวัน',
  bankAccountNo: '532-0-00238-1',
  bankAccountName: 'บริษัท ลูมอส โซลาร์ จำกัด',
  bankNote: '** ชำระตามจำนวนที่ระบุเท่านั้น **',
  validDays: 30,
  defaultWarranty: [
    'การรับประกันระบบโซลาร์เซลล์ เป็นระยะเวลา 3 ปี',
    'การรับประกันแผงโซลาร์เซลล์ ระยะเวลา 15 ปี โดยตรงจากผู้ผลิต',
    'รับประกันประสิทธิภาพในการผลิตไฟฟ้าระยะเวลา 30 ปี โดยคงมีประสิทธิภาพไม่ต่ำกว่า 80%',
    'การรับประกันอินเวอร์เตอร์ (Inverter) ระยะเวลา 10 ปี โดยตรงจากผู้ผลิต',
    'อุปกรณ์เสริม (WiFi Dongle, Smart Sensor, Optimizer) · รับประกัน 2 ปี',
    'การรับประกันแบตเตอรี่, SmartGuard (ถ้ามี) เป็นระยะเวลา 10 ปี โดยตรงจากผู้ผลิต',
    'การตรวจเช็คและทำความสะอาดระบบผลิตไฟฟ้าพลังงานแสงอาทิตย์ 3 ครั้ง ปีละ 1 ครั้ง',
    'ประกันอัคคีภัย ระยะเวลา 3 ปี ความคุ้มครองเป็นไปตามกรมธรรม์'
  ].join('\n'),
  paymentPlans: [
    {
      id: '50-50',
      label: 'แผน 50 / 50',
      steps: [
        { pct: 50, title: 'งวด 1 · ลงนามสัญญา' },
        { pct: 50, title: 'งวด 2 · ก่อนเริ่มติดตั้ง' }
      ]
    },
    {
      id: '30-50-20',
      label: 'แผน 30 / 50 / 20',
      steps: [
        { pct: 30, title: 'งวด 1 · ลงนามสัญญา' },
        { pct: 50, title: 'งวด 2 · ส่งมอบอุปกรณ์หน้างาน' },
        { pct: 20, title: 'งวด 3 · ติดตั้งแล้วเสร็จ' }
      ]
    },
    {
      id: '100',
      label: 'ชำระเต็มจำนวน 100%',
      steps: [{ pct: 100, title: 'งวด 1 · ชำระเต็มจำนวนก่อนติดตั้ง' }]
    }
  ]
};

export const DEFAULT_CATALOG = [
  {
    id: 'SYS-3KW-1P',
    category: 'system',
    name: 'Solar Rooftop On-Grid System 3 kW 1 Phase',
    unit: 'Set',
    price: 90000,
    specs: [
      'แผงโซลาร์เซลล์ Tier 1 ยี่ห้อ Trina 625W จำนวน 5 แผง',
      'อินเวอร์เตอร์ Huawei - 1 Phase รุ่น SUN2000-3K-LB0 จำนวน 1 เครื่อง',
      'สมาร์ทมิเตอร์ Huawei รุ่น DDSU666-H แถม CT กันย้อน',
      'โครงสร้างอลูมิเนียม Mounting System Anodized Aluminium Rail + Stainless Hook จำนวน 1 ชุด',
      'ระบบสายไฟ DC/AC MC4 Connector DC Fuse DC Surge Protector AC Surge Protector',
      'ตู้ควบคุมระบบ AC/DC Combiner Box RCBO Protection จำนวน 1 ชุด',
      'งานติดตั้งระบบสายดิน Grounding System สายไฟ IEC01 แท่งกราวด์ 5/8" 2.4 เมตร',
      'บริการขออนุญาตเชื่อมขนานกับระบบโครงข่ายไฟฟ้า กฟน./กฟภ. พร้อม Single-Line Diagram',
      'การติดตั้งและ Commissioning ทดสอบระบบ ตั้งค่า FusionSolar App'
    ].join('\n'),
    active: true,
    sortOrder: 1
  },
  {
    id: 'SYS-5KW-1P',
    category: 'system',
    name: 'Solar Rooftop On-Grid System 5 kW 1 Phase',
    unit: 'Set',
    price: 135000,
    specs: [
      'แผงโซลาร์เซลล์ Tier 1 ยี่ห้อ Trina 625W จำนวน 8 แผง',
      'อินเวอร์เตอร์ Huawei - 1 Phase รุ่น SUN2000-5KTL-L1 จำนวน 1 เครื่อง',
      'สมาร์ทมิเตอร์ Huawei รุ่น DDSU666-H แถม CT กันย้อน',
      'โครงสร้างอลูมิเนียม Mounting System Anodized Aluminium Rail + Stainless Hook จำนวน 1 ชุด',
      'ระบบสายไฟ DC/AC MC4 Connector DC Fuse DC Surge Protector AC Surge Protector',
      'ตู้ควบคุมระบบ AC/DC Combiner Box RCBO Protection จำนวน 1 ชุด',
      'งานติดตั้งระบบสายดิน Grounding System สายไฟ IEC01 แท่งกราวด์ 5/8" 2.4 เมตร',
      'บริการขออนุญาตเชื่อมขนานกับระบบโครงข่ายไฟฟ้า กฟน./กฟภ. พร้อม Single-Line Diagram',
      'การติดตั้งและ Commissioning ทดสอบระบบ ตั้งค่า FusionSolar App'
    ].join('\n'),
    active: true,
    sortOrder: 2
  },
  {
    id: 'SYS-10KW-3P',
    category: 'system',
    name: 'Solar Rooftop On-Grid System 10 kW 3 Phase',
    unit: 'Set',
    price: 245000,
    specs: [
      'แผงโซลาร์เซลล์ Tier 1 ยี่ห้อ Trina 625W จำนวน 16 แผง',
      'อินเวอร์เตอร์ Huawei - 3 Phase รุ่น SUN2000-10KTL-M1 จำนวน 1 เครื่อง',
      'สมาร์ทมิเตอร์ Huawei รุ่น DTSU666-H แถม CT กันย้อน 3 เฟส',
      'โครงสร้างอลูมิเนียม Mounting System Anodized Aluminium Rail + Stainless Hook จำนวน 1 ชุด',
      'ระบบสายไฟ DC/AC MC4 Connector DC Fuse DC Surge Protector AC Surge Protector',
      'ตู้ควบคุมระบบ AC/DC Combiner Box RCBO Protection จำนวน 1 ชุด',
      'งานติดตั้งระบบสายดิน Grounding System สายไฟ IEC01 แท่งกราวด์ 5/8" 2.4 เมตร',
      'บริการขออนุญาตเชื่อมขนานกับระบบโครงข่ายไฟฟ้า กฟน./กฟภ. พร้อม Single-Line Diagram',
      'การติดตั้งและ Commissioning ทดสอบระบบ ตั้งค่า FusionSolar App'
    ].join('\n'),
    active: true,
    sortOrder: 3
  },
  {
    id: 'ADD-BIRD-NET',
    category: 'addon',
    name: 'ตาข่ายกันนกโซลาร์เซลล์',
    unit: 'Set',
    price: 1000,
    specs: '',
    active: true,
    sortOrder: 10
  },
  {
    id: 'ADD-CLEANING',
    category: 'addon',
    name: 'บริการล้างแผงและตรวจเช็คระบบเพิ่มเติม',
    unit: 'ครั้ง',
    price: 1500,
    specs: '',
    active: true,
    sortOrder: 11
  },
  {
    id: 'ADD-ROOF-KIT',
    category: 'addon',
    name: 'อุปกรณ์เสริมโครงสร้างหลังคาพิเศษ / ยกสูง',
    unit: 'Set',
    price: 5000,
    specs: '',
    active: true,
    sortOrder: 12
  }
];

export const DEFAULT_DEMO_CUSTOMERS = [
  {
    id: 'CUS-DEMO-01',
    fullName: 'รัชดาทิพย์ ตั้งวิเศษไพบูลย์',
    phone: '089-123-4567',
    email: '',
    taxId: '',
    address: '',
    installAddress: 'ที่เดียวกับที่อยู่ลูกค้า',
    signatureDataUrl: '',
    signedAt: '',
    ownerId: 'USR-SALE-01',
    ownerName: 'นายโกเมศ แนวจำปา',
    createdAt: '2026-12-25 10:00:00'
  }
];

export const DEFAULT_DEMO_QUOTATIONS = [
  {
    id: 'QT-DEMO-01',
    docNo: 'QT-6912-0181',
    revision: 'R1',
    issueDate: '2026-12-25',
    validUntil: '2027-01-24',
    status: 'sent',
    customerId: 'CUS-DEMO-01',
    customerName: 'รัชดาทิพย์ ตั้งวิเศษไพบูลย์',
    customerAddress: '',
    customerPhone: '089-123-4567',
    installLocation: 'ที่เดียวกับที่อยู่ลูกค้า',
    systemTitle: 'Solar Rooftop On-Grid System 3 kW 1 Phase',
    itemsJson: JSON.stringify([
      {
        name: DEFAULT_CATALOG[0].name,
        specs: DEFAULT_CATALOG[0].specs,
        qty: 1,
        unit: 'Set',
        price: 90000
      },
      {
        name: 'ตาข่ายกันนกโซลาร์เซลล์',
        specs: '',
        qty: 1,
        unit: 'Set',
        price: 1000
      }
    ]),
    includeWarranty: true,
    warrantyText: DEFAULT_COMPANY.defaultWarranty,
    subtotal: 91000,
    discount: 75000,
    vatEnabled: false,
    vatAmount: 0,
    grandTotal: 16000,
    paymentPlanJson: JSON.stringify(DEFAULT_COMPANY.paymentPlans[0]),
    preparedById: 'USR-SALE-01',
    preparedByName: 'นายโกเมศ แนวจำปา',
    preparedByPosition: 'พนักงานขาย',
    customerSignature: '',
    signedDate: '',
    notes: '',
    createdAt: '2026-12-25 10:30:00',
    updatedAt: '2026-12-25 10:30:00'
  }
];

const THAI_MONTHS_SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export function formatThaiDate(isoDate) {
  if (!isoDate) return '-';
  const parts = String(isoDate).slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d) || m < 0 || m > 11) return isoDate;
  return `${d} ${THAI_MONTHS_SHORT[m]} ${y + 543}`;
}

export function formatMoney(n) {
  return Number(n || 0).toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

/**
 * Convert a number to official Thai Baht wording, e.g. 16000 -> "หนึ่งหมื่นหกพันบาทถ้วน"
 */
export function numberToThaiBahtText(amount) {
  const num = Number(amount || 0);
  if (isNaN(num) || num === 0) return 'ศูนย์บาทถ้วน';

  const digits = ['', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
  const positions = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

  const readInt = (intStr) => {
    let result = '';
    const len = intStr.length;
    for (let i = 0; i < len; i++) {
      const d = parseInt(intStr[i], 10);
      const pos = (len - i - 1) % 6;
      const isMillionMark = (len - i - 1) > 0 && pos === 0;

      if (d !== 0) {
        if (pos === 0 && d === 1 && result.length > 0) {
          result += 'เอ็ด';
        } else if (pos === 1 && d === 2) {
          result += 'ยี่';
        } else if (pos === 1 && d === 1) {
          // omit "หนึ่ง" before "สิบ"
        } else {
          result += digits[d];
        }
        result += positions[pos];
      }
      if (isMillionMark) {
        result += 'ล้าน';
      }
    }
    return result;
  };

  const fixed = Math.abs(num).toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const bahtText = intPart === '0' ? '' : `${readInt(intPart)}บาท`;
  const satangText = decPart === '00' ? 'ถ้วน' : `${readInt(decPart)}สตางค์`;
  const prefix = num < 0 ? 'ลบ' : '';
  return `${prefix}${bahtText || 'ศูนย์บาท'}${satangText}`;
}
