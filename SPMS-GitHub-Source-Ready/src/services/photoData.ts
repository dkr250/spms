import { ReportPhoto } from '../types';

// High-resolution SVG representations of actual construction activities for instant offline clarity
function createConstructionSvgDataUrl(
  title: string,
  siteId: string,
  phase: string,
  accentColor: string,
  details: string[]
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800" width="1200" height="800">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1e293b"/>
        <stop offset="50%" stop-color="#0f172a"/>
        <stop offset="100%" stop-color="#020617"/>
      </linearGradient>
      <linearGradient id="gradBar" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${accentColor}"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
      <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
        <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#334155" stroke-width="0.8" stroke-opacity="0.35"/>
      </pattern>
      <pattern id="rebarGrid" width="60" height="60" patternUnits="userSpaceOnUse">
        <line x1="0" y1="30" x2="60" y2="30" stroke="#94a3b8" stroke-width="4"/>
        <line x1="30" y1="0" x2="30" y2="60" stroke="#94a3b8" stroke-width="4"/>
        <circle cx="30" cy="30" r="5" fill="#f59e0b"/>
      </pattern>
    </defs>
    
    <!-- Background Canvas -->
    <rect width="1200" height="800" fill="url(#bg)"/>
    <rect width="1200" height="800" fill="url(#grid)"/>

    <!-- Site Structural Mock Rendering -->
    <g opacity="0.85">
      <!-- Ground / Trench Horizon -->
      <polygon points="100,680 1100,680 1020,480 180,480" fill="#1e293b" stroke="#475569" stroke-width="2"/>
      <!-- Rebar Cage / Column Visual -->
      <rect x="260" y="240" width="160" height="320" fill="url(#rebarGrid)" stroke="#64748b" stroke-width="3" rx="4"/>
      <rect x="520" y="180" width="180" height="380" fill="url(#rebarGrid)" stroke="#64748b" stroke-width="3" rx="4"/>
      <rect x="780" y="220" width="160" height="340" fill="url(#rebarGrid)" stroke="#64748b" stroke-width="3" rx="4"/>
      
      <!-- Horizontal Formwork Beam -->
      <rect x="200" y="220" width="800" height="48" fill="#334155" stroke="${accentColor}" stroke-width="2" rx="4"/>
      <line x1="200" y1="244" x2="1000" y2="244" stroke="#f8fafc" stroke-width="2" stroke-dasharray="8 8"/>

      <!-- Structural Props / Bracing Lines -->
      <line x1="220" y1="620" x2="340" y2="268" stroke="#f59e0b" stroke-width="6"/>
      <line x1="460" y1="620" x2="340" y2="268" stroke="#f59e0b" stroke-width="6"/>
      <line x1="480" y1="620" x2="610" y2="228" stroke="#f59e0b" stroke-width="6"/>
      <line x1="740" y1="620" x2="610" y2="228" stroke="#f59e0b" stroke-width="6"/>
      <line x1="750" y1="620" x2="860" y2="268" stroke="#f59e0b" stroke-width="6"/>
      <line x1="970" y1="620" x2="860" y2="268" stroke="#f59e0b" stroke-width="6"/>
    </g>

    <!-- Professional HUD Header / Watermark -->
    <rect x="40" y="40" width="1120" height="110" rx="12" fill="#090d16" fill-opacity="0.9" stroke="#334155" stroke-width="1.5"/>
    <circle cx="80" cy="95" r="22" fill="${accentColor}" fill-opacity="0.2"/>
    <circle cx="80" cy="95" r="10" fill="${accentColor}"/>

    <text x="120" y="82" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="800" letter-spacing="0.5">
      ${title.toUpperCase()}
    </text>
    <text x="120" y="112" fill="#94a3b8" font-family="monospace" font-size="14" font-weight="600">
      SITE ID: ${siteId}  ·  PHASE: ${phase.toUpperCase()}  ·  VERIFIED FIELD RECORD
    </text>

    <!-- Top Right Status Badge -->
    <rect x="940" y="65" width="190" height="38" rx="8" fill="#1e293b" stroke="#475569" stroke-width="1.5"/>
    <circle cx="962" cy="84" r="6" fill="#10b981"/>
    <text x="980" y="89" fill="#10b981" font-family="monospace" font-size="12" font-weight="700">ORIGINAL 100%</text>

    <!-- Inspection Details HUD (Lower Left) -->
    <rect x="40" y="600" width="500" height="150" rx="10" fill="#090d16" fill-opacity="0.92" stroke="#334155" stroke-width="1.5"/>
    <text x="65" y="635" fill="#f59e0b" font-family="monospace" font-size="13" font-weight="700">SITE INSPECTION OBSERVATIONS</text>
    ${details.map((d, i) => `
      <text x="65" y="${665 + i * 24}" fill="#e2e8f0" font-family="system-ui, sans-serif" font-size="13">
        • ${d}
      </text>
    `).join('')}

    <!-- Lower Right Engineering Scale & Compass Stamp -->
    <rect x="960" y="640" width="200" height="110" rx="10" fill="#090d16" fill-opacity="0.92" stroke="#334155" stroke-width="1.5"/>
    <text x="980" y="675" fill="#94a3b8" font-family="monospace" font-size="12" font-weight="700">SILVERSTAR SPMS</text>
    <text x="980" y="700" fill="#38bdf8" font-family="monospace" font-size="11">LAT 1°57'S · LON 30°06'E</text>
    <text x="980" y="725" fill="#64748b" font-family="monospace" font-size="10">STORAGE: SUPABASE S3</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateSampleRequisitionSvg(
  ref = 'REQ-2026-09-014',
  siteId = '002026-09-001',
  date = '2026-10-26',
  supervisorName = 'Jean Claude Habimana',
  note = 'Requisition for 120 bags cement & 60 pcs 16mm rebar for Level 2 slab'
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 850" width="1200" height="850">
    <defs>
      <linearGradient id="paperGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="100%" stop-color="#f8fafc"/>
      </linearGradient>
      <filter id="docShadow" x="-2%" y="-2%" width="104%" height="106%">
        <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.15"/>
      </filter>
    </defs>

    <!-- Outer Sheet Background -->
    <rect width="1200" height="850" fill="#f1f5f9"/>
    
    <!-- Printable Sheet Canvas -->
    <rect x="40" y="30" width="1120" height="790" rx="8" fill="url(#paperGrad)" stroke="#cbd5e1" stroke-width="1.5" filter="url(#docShadow)"/>

    <!-- Document Header Banner -->
    <rect x="40" y="30" width="1120" height="110" rx="8" fill="#0f172a"/>
    <rect x="40" y="136" width="1120" height="4" fill="#e8590c"/>

    <text x="80" y="75" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="900" letter-spacing="1">
      SILVERSTAR CONSTRUCTION LTD
    </text>
    <text x="80" y="105" fill="#94a3b8" font-family="monospace" font-size="13" font-weight="600">
      FIELD MATERIAL REQUISITION VOUCHER · OFFICIAL INTERNAL PROCUREMENT
    </text>

    <!-- Header Badge -->
    <rect x="920" y="55" width="200" height="50" rx="6" fill="#1e293b" stroke="#e8590c" stroke-width="1.5"/>
    <text x="1020" y="78" fill="#e8590c" font-family="monospace" font-size="11" font-weight="800" text-anchor="middle">OFFICIAL VOUCHER</text>
    <text x="1020" y="96" fill="#ffffff" font-family="monospace" font-size="14" font-weight="900" text-anchor="middle">${ref}</text>

    <!-- Metadata Grid -->
    <rect x="80" y="170" width="1040" height="100" rx="6" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
    
    <!-- Col 1 -->
    <text x="110" y="202" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">SITE ID &amp; PROJECT</text>
    <text x="110" y="226" fill="#0f172a" font-family="system-ui, sans-serif" font-size="15" font-weight="800">${siteId}</text>
    <text x="110" y="248" fill="#475569" font-family="system-ui, sans-serif" font-size="12">Kimihurura Apartments Block A</text>

    <!-- Col 2 -->
    <text x="440" y="202" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">DATE OF REQUEST</text>
    <text x="440" y="226" fill="#0f172a" font-family="system-ui, sans-serif" font-size="15" font-weight="800">${date}</text>
    <text x="440" y="248" fill="#475569" font-family="monospace" font-size="12">Dispatch Priority: IMMEDIATE</text>

    <!-- Col 3 -->
    <text x="770" y="202" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">REQUESTING SUPERVISOR</text>
    <text x="770" y="226" fill="#0f172a" font-family="system-ui, sans-serif" font-size="15" font-weight="800">${supervisorName}</text>
    <text x="770" y="248" fill="#059669" font-family="monospace" font-size="12" font-weight="700">VERIFIED IN-CHARGE ✓</text>

    <!-- Items Table -->
    <rect x="80" y="300" width="1040" height="38" fill="#1e293b" rx="4"/>
    <text x="110" y="324" fill="#ffffff" font-family="monospace" font-size="12" font-weight="800">ITEM #</text>
    <text x="210" y="324" fill="#ffffff" font-family="monospace" font-size="12" font-weight="800">MATERIAL DESCRIPTION</text>
    <text x="640" y="324" fill="#ffffff" font-family="monospace" font-size="12" font-weight="800">QTY REQUESTED</text>
    <text x="820" y="324" fill="#ffffff" font-family="monospace" font-size="12" font-weight="800">STATUS / TARGET USE</text>

    <!-- Row 1 -->
    <rect x="80" y="338" width="1040" height="48" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/>
    <text x="110" y="368" fill="#0f172a" font-family="monospace" font-size="13" font-weight="800">01</text>
    <text x="210" y="368" fill="#0f172a" font-family="system-ui, sans-serif" font-size="14" font-weight="700">Cimerwa 42.5R Portland Cement (50kg Bags)</text>
    <text x="640" y="368" fill="#0f172a" font-family="monospace" font-size="14" font-weight="800">120 bags</text>
    <text x="820" y="368" fill="#059669" font-family="monospace" font-size="13" font-weight="700">Level 2 Slab Structural Pour</text>

    <!-- Row 2 -->
    <rect x="80" y="386" width="1040" height="48" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1"/>
    <text x="110" y="416" fill="#0f172a" font-family="monospace" font-size="13" font-weight="800">02</text>
    <text x="210" y="416" fill="#0f172a" font-family="system-ui, sans-serif" font-size="14" font-weight="700">High-Yield Deformed Steel Rebar 16mm (12m Bars)</text>
    <text x="640" y="416" fill="#0f172a" font-family="monospace" font-size="14" font-weight="800">60 pcs</text>
    <text x="820" y="416" fill="#059669" font-family="monospace" font-size="13" font-weight="700">Main Beam Tensile Cage</text>

    <!-- Row 3 -->
    <rect x="80" y="434" width="1040" height="48" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/>
    <text x="110" y="464" fill="#0f172a" font-family="monospace" font-size="13" font-weight="800">03</text>
    <text x="210" y="464" fill="#0f172a" font-family="system-ui, sans-serif" font-size="14" font-weight="700">River Sand (Washed Sharp Sand)</text>
    <text x="640" y="464" fill="#0f172a" font-family="monospace" font-size="14" font-weight="800">4 m³</text>
    <text x="820" y="464" fill="#059669" font-family="monospace" font-size="13" font-weight="700">Fine Aggregates Batch</text>

    <!-- Supervisor Note Box -->
    <rect x="80" y="510" width="1040" height="90" rx="6" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="105" y="535" fill="#475569" font-family="monospace" font-size="11" font-weight="700">SUPERVISOR JUSTIFICATION &amp; SITE NOTES</text>
    <text x="105" y="565" fill="#0f172a" font-family="system-ui, sans-serif" font-size="13" font-weight="600">"${note}"</text>

    <!-- Sign-off & Official Stamp section -->
    <rect x="80" y="630" width="500" height="140" rx="6" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="105" y="660" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">SUPERVISOR SIGNATURE &amp; DATE</text>
    <!-- Realistic Blue Pen Signature -->
    <path d="M 120 720 Q 150 675 190 710 T 260 690 T 320 730" fill="none" stroke="#1d4ed8" stroke-width="3" stroke-linecap="round"/>
    <text x="105" y="745" fill="#1e293b" font-family="system-ui, sans-serif" font-size="13" font-weight="800">${supervisorName}</text>
    <text x="350" y="745" fill="#64748b" font-family="monospace" font-size="11">DATE: ${date}</text>

    <!-- Official Stamp on the Document -->
    <g transform="translate(680, 630) rotate(-4)">
      <rect width="420" height="135" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5" stroke-dasharray="6 3"/>
      <rect x="6" y="6" width="408" height="123" rx="4" fill="none" stroke="#2563eb" stroke-width="1.2"/>
      <text x="210" y="36" fill="#1e40af" font-family="monospace" font-size="13" font-weight="900" text-anchor="middle">★ SPMS OFFICIAL DISPATCH STAMP ★</text>
      <text x="210" y="62" fill="#1d4ed8" font-family="system-ui, sans-serif" font-size="15" font-weight="900" text-anchor="middle">MATERIAL REQUISITION VERIFIED</text>
      <text x="210" y="86" fill="#0f172a" font-family="monospace" font-size="11" font-weight="700" text-anchor="middle">REF: ${ref} · SITE: ${siteId}</text>
      <text x="210" y="112" fill="#059669" font-family="monospace" font-size="12" font-weight="900" text-anchor="middle">AUTHORIZED FOR SITE ENTRY ✓</text>
    </g>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateSampleEbmInvoiceSvg(
  title = 'EBM Receipt - Cimerwa Cement Supplier',
  amount = 1920000,
  siteId = '002026-09-001',
  date = '2026-10-26',
  fileName = 'EBM_Receipt_Cimerwa_1920k.pdf'
): string {
  const formattedAmount = (amount || 1920000).toLocaleString();
  const subtotal = Math.round((amount || 1920000) / 1.18).toLocaleString();
  const vat = Math.round((amount || 1920000) - ((amount || 1920000) / 1.18)).toLocaleString();

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1200" width="900" height="1200">
    <defs>
      <filter id="receiptShadow" x="-3%" y="-2%" width="106%" height="104%">
        <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#0f172a" flood-opacity="0.2"/>
      </filter>
    </defs>

    <!-- Outer Sheet Background -->
    <rect width="900" height="1200" fill="#f1f5f9"/>

    <!-- Receipt Canvas -->
    <rect x="50" y="40" width="800" height="1120" rx="4" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5" filter="url(#receiptShadow)"/>

    <!-- Top EBM Header -->
    <rect x="50" y="40" width="800" height="14" fill="#15803d"/>
    <text x="450" y="90" fill="#0f172a" font-family="system-ui, sans-serif" font-size="20" font-weight="900" text-anchor="middle" letter-spacing="1">
      RWANDA REVENUE AUTHORITY (RRA)
    </text>
    <text x="450" y="118" fill="#15803d" font-family="monospace" font-size="14" font-weight="800" text-anchor="middle">
      ELECTRONIC BILLING MACHINE (EBM v2.1)
    </text>
    <text x="450" y="140" fill="#64748b" font-family="monospace" font-size="11" text-anchor="middle">
      TAX INVOICE / FATIRE Y'UBWISHYU
    </text>

    <line x1="90" y1="160" x2="810" y2="160" stroke="#0f172a" stroke-width="1.5" stroke-dasharray="4 4"/>

    <!-- Supplier Details -->
    <text x="90" y="195" fill="#0f172a" font-family="system-ui, sans-serif" font-size="16" font-weight="900">
      CIMERWA PLC - DISTRIBUTOR RWANDA
    </text>
    <text x="90" y="220" fill="#475569" font-family="monospace" font-size="12">
      TIN: 100293847  ·  TEL: +250 788 123 456
    </text>
    <text x="90" y="242" fill="#475569" font-family="monospace" font-size="12">
      Gikondo Industrial Park, Kigali, Rwanda
    </text>

    <!-- Purchaser Details -->
    <rect x="90" y="260" width="720" height="75" rx="4" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1"/>
    <text x="110" y="285" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">CLIENT / TAXPAYER</text>
    <text x="110" y="306" fill="#0f172a" font-family="system-ui, sans-serif" font-size="14" font-weight="800">
      SILVERSTAR CONSTRUCTION LTD (TIN: 101847293)
    </text>
    <text x="110" y="324" fill="#64748b" font-family="monospace" font-size="11">
      SITE DESTINATION: ${siteId}  ·  REF: ${fileName}
    </text>

    <!-- Invoice Details -->
    <text x="90" y="370" fill="#0f172a" font-family="monospace" font-size="12" font-weight="700">
      RECEIPT NO: RRA-EBM-2026-948102
    </text>
    <text x="90" y="392" fill="#64748b" font-family="monospace" font-size="11">
      DATE &amp; TIME: ${date} 11:00:24 AM  ·  SDC ID: SDC0029104
    </text>

    <!-- Line Items Table -->
    <line x1="90" y1="415" x2="810" y2="415" stroke="#0f172a" stroke-width="2"/>
    <text x="90" y="435" fill="#0f172a" font-family="monospace" font-size="12" font-weight="900">ITEM</text>
    <text x="440" y="435" fill="#0f172a" font-family="monospace" font-size="12" font-weight="900" text-anchor="middle">QTY</text>
    <text x="590" y="435" fill="#0f172a" font-family="monospace" font-size="12" font-weight="900" text-anchor="right">UNIT PRICE</text>
    <text x="810" y="435" fill="#0f172a" font-family="monospace" font-size="12" font-weight="900" text-anchor="end">TOTAL (RWF)</text>
    <line x1="90" y1="445" x2="810" y2="445" stroke="#cbd5e1" stroke-width="1"/>

    <!-- Row 1 -->
    <text x="90" y="475" fill="#0f172a" font-family="system-ui, sans-serif" font-size="13" font-weight="700">Cimerwa Cement 42.5R (50kg)</text>
    <text x="440" y="475" fill="#0f172a" font-family="monospace" font-size="13" text-anchor="middle">120 bags</text>
    <text x="590" y="475" fill="#0f172a" font-family="monospace" font-size="13">13,500</text>
    <text x="810" y="475" fill="#0f172a" font-family="monospace" font-size="13" font-weight="800" text-anchor="end">1,620,000</text>

    <!-- Row 2 -->
    <text x="90" y="515" fill="#0f172a" font-family="system-ui, sans-serif" font-size="13" font-weight="700">Deformed Rebar 16mm (BS4449)</text>
    <text x="440" y="515" fill="#0f172a" font-family="monospace" font-size="13" text-anchor="middle">12 pcs</text>
    <text x="590" y="515" fill="#0f172a" font-family="monospace" font-size="13">25,000</text>
    <text x="810" y="515" fill="#0f172a" font-family="monospace" font-size="13" font-weight="800" text-anchor="end">300,000</text>

    <line x1="90" y1="550" x2="810" y2="550" stroke="#0f172a" stroke-width="1.5"/>

    <!-- Totals Summary -->
    <text x="460" y="585" fill="#475569" font-family="monospace" font-size="13">TOTAL EXCL. VAT:</text>
    <text x="810" y="585" fill="#0f172a" font-family="monospace" font-size="14" font-weight="800" text-anchor="end">${subtotal} RWF</text>

    <text x="460" y="615" fill="#475569" font-family="monospace" font-size="13">VAT (18% TAX):</text>
    <text x="810" y="615" fill="#0f172a" font-family="monospace" font-size="14" font-weight="800" text-anchor="end">${vat} RWF</text>

    <rect x="440" y="635" width="370" height="48" rx="4" fill="#0f172a"/>
    <text x="460" y="666" fill="#ffffff" font-family="system-ui, sans-serif" font-size="14" font-weight="900">NET TOTAL PAID:</text>
    <text x="795" y="666" fill="#4ade80" font-family="monospace" font-size="17" font-weight="900" text-anchor="end">${formattedAmount} RWF</text>

    <!-- Payment Mode -->
    <text x="90" y="720" fill="#0f172a" font-family="monospace" font-size="12" font-weight="700">PAYMENT METHOD: BANK TRANSFER / VERIFIED ELECTRONIC PAYMENT</text>
    <text x="90" y="742" fill="#059669" font-family="monospace" font-size="12" font-weight="800">TRANSACTION STATUS: SUCCESS / AUDITED COMPLIANT ✓</text>

    <!-- Official Validation Stamp Seal -->
    <g transform="translate(100, 780) rotate(-3)">
      <rect width="360" height="120" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="6 3"/>
      <rect x="6" y="6" width="348" height="108" rx="4" fill="none" stroke="#dc2626" stroke-width="1"/>
      <text x="180" y="32" fill="#b91c1c" font-family="monospace" font-size="11" font-weight="900" text-anchor="middle">★ OFFICIAL EBM VERIFICATION ★</text>
      <text x="180" y="56" fill="#dc2626" font-family="system-ui, sans-serif" font-size="15" font-weight="900" text-anchor="middle">TAX COMPLIANT &amp; CLEARED</text>
      <text x="180" y="80" fill="#0f172a" font-family="monospace" font-size="10" font-weight="700" text-anchor="middle">RRA FISCAL SIGNATURE ATTACHED</text>
      <text x="180" y="100" fill="#059669" font-family="monospace" font-size="11" font-weight="900" text-anchor="middle">APPROVED FOR PROJECT ACCOUNTING ✓</text>
    </g>

    <!-- Simulated QR Code Graphic -->
    <g transform="translate(560, 770)">
      <rect width="180" height="180" rx="6" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
      <rect x="15" y="15" width="45" height="45" fill="#0f172a"/>
      <rect x="23" y="23" width="29" height="29" fill="#ffffff"/>
      <rect x="29" y="29" width="17" height="17" fill="#0f172a"/>
      
      <rect x="120" y="15" width="45" height="45" fill="#0f172a"/>
      <rect x="128" y="23" width="29" height="29" fill="#ffffff"/>
      <rect x="134" y="29" width="17" height="17" fill="#0f172a"/>

      <rect x="15" y="120" width="45" height="45" fill="#0f172a"/>
      <rect x="23" y="128" width="29" height="29" fill="#ffffff"/>
      <rect x="29" y="134" width="17" height="17" fill="#0f172a"/>

      <!-- QR Pattern Blocks -->
      <rect x="75" y="25" width="18" height="30" fill="#0f172a"/>
      <rect x="30" y="75" width="35" height="18" fill="#0f172a"/>
      <rect x="75" y="75" width="30" height="30" fill="#0f172a"/>
      <rect x="120" y="75" width="25" height="20" fill="#0f172a"/>
      <rect x="80" y="120" width="30" height="30" fill="#0f172a"/>
      <rect x="130" y="120" width="35" height="40" fill="#0f172a"/>

      <text x="90" y="205" fill="#64748b" font-family="monospace" font-size="9" text-anchor="middle">SCAN TO VERIFY WITH RRA</text>
    </g>

    <text x="450" y="1100" fill="#94a3b8" font-family="monospace" font-size="10" text-anchor="middle">
      THANK YOU FOR BUILDING RWANDA · MUKORERE MU MUCO WO GUTANGA INVOISI YA EBM
    </text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function generateSampleDeliverySvg(
  item = 'Cement 42.5R',
  qty: string | number = '120 bags',
  unit = '',
  siteId = '002026-09-001',
  date = '2026-10-26'
): string {
  const isSteel = item.toLowerCase().includes('steel') || item.toLowerCase().includes('rebar');
  const accent = isSteel ? '#2563eb' : '#d97706';

  return createConstructionSvgDataUrl(
    `Field Material Delivery Inspection: ${item}`,
    siteId,
    'Site Receiving & Quality Audit',
    accent,
    [
      `Delivered batch: ${qty} ${unit || ''} verified against waybill`,
      `Quality test cert & supplier packaging intact`,
      `Stocked in secured site compound under supervisor supervision on ${date}`
    ]
  );
}

export const SAMPLE_SITE_PHOTOS: ReportPhoto[] = [
  {
    id: 'photo-001',
    siteId: '002026-09-001',
    reportId: 'rep-1',
    reportDate: '2026-10-26',
    url: createConstructionSvgDataUrl(
      'Level 2 Floor Slab Rebar Placement & Spacers',
      '002026-09-001',
      'Elevation / Structure',
      '#2563eb',
      [
        'Main 16mm rebar bars placed at 150mm c/c spacing',
        'Concrete cover blocks (30mm) verified on all exterior beams',
        'Pre-pour inspection approved by Site Supervisor'
      ]
    ),
    storagePath: 'spms-site-photos/002026-09-001/2026-10-26/1730039535120_rebar_level2_slab.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261026_143215_Level2Rebar.jpg',
    fileSize: 3412580, // ~3.4 MB original uncompressed
    uploadedAt: '2026-10-26T14:32:15.820Z',
    uploadedBy: 'Jean Claude Habimana',
    supervisorId: 'u1',
    caption: 'Rebar placement and alignment on Level 2 floor slab before conduit inspection',
    phase: 'elevation',
    tags: ['rebar', 'elevation', 'concrete-prep'],
  },
  {
    id: 'photo-002',
    siteId: '002026-09-001',
    reportId: 'rep-1',
    reportDate: '2026-10-26',
    url: createConstructionSvgDataUrl(
      'Level 1 Column C3-C7 Formwork Stripping',
      '002026-09-001',
      'Elevation / Structure',
      '#059669',
      [
        'Formwork removed after 48h initial curing',
        'Zero honeycombing observed along column face',
        'Wet burlap curing wrap applied immediately'
      ]
    ),
    storagePath: 'spms-site-photos/002026-09-001/2026-10-26/1730043120400_column_c3_stripping.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261026_154510_ColumnStripping.jpg',
    fileSize: 4182900, // ~4.1 MB
    uploadedAt: '2026-10-26T15:45:10.400Z',
    uploadedBy: 'Jean Claude Habimana',
    supervisorId: 'u1',
    caption: 'Clean stripping of column C3-C7 forms; surface smooth with no voids',
    phase: 'elevation',
    tags: ['stripping', 'curing', 'elevation'],
  },
  {
    id: 'photo-003',
    siteId: '002026-09-001',
    reportId: 'rep-1',
    reportDate: '2026-10-26',
    url: createConstructionSvgDataUrl(
      'Material Receipt: Cimerwa 42.5R Cement Unloading',
      '002026-09-001',
      'Elevation / Structure',
      '#d97706',
      [
        '120 bags delivered by transport truck #RAC-412E',
        'Stored on timber pallets under waterproof tarpaulin',
        'Delivery note REQ-2026-09-014 stamped by supervisor'
      ]
    ),
    storagePath: 'spms-site-photos/002026-09-001/2026-10-26/1730026245000_cement_delivery_cimerwa.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261026_111045_CimerwaDelivery.jpg',
    fileSize: 2894100, // ~2.8 MB
    uploadedAt: '2026-10-26T11:10:45.000Z',
    uploadedBy: 'Jean Claude Habimana',
    supervisorId: 'u1',
    caption: '120 bags Cimerwa 42.5R cement unloaded onto elevated timber pallets',
    phase: 'elevation',
    tags: ['materials', 'receipt', 'cement'],
  },
  {
    id: 'photo-004',
    siteId: '002026-09-001',
    reportId: 'rep-5',
    reportDate: '2026-10-24',
    url: createConstructionSvgDataUrl(
      'Concrete Pouring for Column C3-C7 with Steel Bracing',
      '002026-09-001',
      'Elevation / Structure',
      '#7c3aed',
      [
        'C25 mix discharged with crane bucket',
        'Mechanical poker vibrator operated in 45-second intervals',
        '3 test cubes prepared for crushing laboratory'
      ]
    ),
    storagePath: 'spms-site-photos/002026-09-001/2026-10-24/1729868400000_column_pour_bracing.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261024_163000_ColumnPour.jpg',
    fileSize: 3750000,
    uploadedAt: '2026-10-24T16:30:00.150Z',
    uploadedBy: 'Jean Claude Habimana',
    supervisorId: 'u1',
    caption: 'Pouring C25 ready mix with poker vibration and adjustable steel props',
    phase: 'elevation',
    tags: ['concrete', 'pouring', 'column'],
  },
  {
    id: 'photo-005',
    siteId: '002026-09-002',
    reportId: 'rep-2',
    reportDate: '2026-10-26',
    url: createConstructionSvgDataUrl(
      'Roof Parapet Brickwork Masonry Along Grid Axes 1-4',
      '002026-09-002',
      'Roofing',
      '#dc2626',
      [
        'Double-leaf clay brick wall course aligned with plumb bob',
        'Damp proof membrane (DPC) embedded beneath base course',
        'Masons working under supervised safety harnesses'
      ]
    ),
    storagePath: 'spms-site-photos/002026-09-002/2026-10-26/1730042400000_roof_parapet_brickwork.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261026_152000_ParapetMasonry.jpg',
    fileSize: 3120000,
    uploadedAt: '2026-10-26T15:20:00.220Z',
    uploadedBy: 'Aline Uwimana',
    supervisorId: 'u2',
    caption: 'Roof parapet brickwork along perimeter axes 1 through 4',
    phase: 'roofing',
    tags: ['roofing', 'masonry', 'parapet'],
  },
  {
    id: 'photo-006',
    siteId: '002026-09-002',
    reportId: 'rep-2',
    reportDate: '2026-10-26',
    url: createConstructionSvgDataUrl(
      'Apex Metalworks Steel Roof Truss Welds & Primer',
      '002026-09-002',
      'Roofing',
      '#0284c7',
      [
        'Full fillet weld on structural gusset plates inspected',
        'Red oxide zinc chromate anti-rust primer coat applied',
        'Laser level verification of roof anchor bolts completed'
      ]
    ),
    storagePath: 'spms-site-photos/002026-09-002/2026-10-26/1730045400000_roof_truss_welds.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261026_161000_RoofTrussWelds.jpg',
    fileSize: 4500000,
    uploadedAt: '2026-10-26T16:10:00.600Z',
    uploadedBy: 'Aline Uwimana',
    supervisorId: 'u2',
    caption: 'Welded truss joints and gusset plate connection on wing B roof',
    phase: 'roofing',
    tags: ['truss', 'welding', 'roofing'],
  },
  {
    id: 'photo-007',
    siteId: '002026-10-003',
    reportId: 'rep-3',
    reportDate: '2026-10-26',
    url: createConstructionSvgDataUrl(
      'Foundation Pad P1-P6 Excavation & Blinding Concrete',
      '002026-10-003',
      'Foundation',
      '#ea580c',
      [
        'Mechanical excavation down to firm clay strata (2.2m)',
        '75mm Class 15 blinding concrete poured and tamped',
        'Perimeter dewatering trenches operational'
      ]
    ),
    storagePath: 'spms-site-photos/002026-10-003/2026-10-26/1730037600000_foundation_pad_excavation.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261026_140000_PadExcavation.jpg',
    fileSize: 3890000,
    uploadedAt: '2026-10-26T14:00:00.410Z',
    uploadedBy: 'Eric Mugisha',
    supervisorId: 'u3',
    caption: 'Foundation trench excavation and 75mm blinding concrete for pads P1 to P6',
    phase: 'foundation',
    tags: ['foundation', 'excavation', 'blinding'],
  },
  {
    id: 'photo-008',
    siteId: '002026-08-004',
    reportId: 'rep-6',
    reportDate: '2026-10-20',
    url: createConstructionSvgDataUrl(
      'Maternal Clinic Wing Ceramic Floor Tiling & Grout',
      '002026-08-004',
      'Finishing',
      '#16a34a',
      [
        '600x600mm anti-slip vitrified floor tiles laid',
        'Waterproof epoxy grout in clinical corridors completed',
        'Sanitary ware rough-in lines pressure tested'
      ]
    ),
    storagePath: 'spms-site-photos/002026-08-004/2026-10-20/1729414200000_clinic_floor_tiling.jpg',
    storageBucket: 'spms-site-photos',
    originalName: 'IMG_20261020_085000_ClinicTiling.jpg',
    fileSize: 2950000,
    uploadedAt: '2026-10-20T08:50:00.000Z',
    uploadedBy: 'Chantal Ingabire',
    supervisorId: 'u4',
    caption: 'Vitrified ceramic floor tiling and epoxy grouting in clinical ward 2',
    phase: 'finishing',
    tags: ['finishing', 'tiling', 'clinic'],
  },
];
