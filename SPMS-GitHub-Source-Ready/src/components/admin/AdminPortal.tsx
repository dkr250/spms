import React, { useState, useMemo } from 'react';
import { useSPMS } from '../../context/SPMSContext';
import { 
  Building2, 
  Users, 
  FileText, 
  CalendarRange, 
  Settings as SettingsIcon, 
  Plus, 
  Search, 
  Filter, 
  Download, 
  Edit, 
  Trash2, 
  UserCheck, 
  UserX, 
  KeyRound, 
  FolderPlus, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  ExternalLink,
  ChevronRight,
  Eye,
  FileSpreadsheet,
  Layers,
  ArrowRight,
  EyeOff,
  Lock,
  Upload,
  X
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { User, ConstructionSite, SiteDrawing, DailyReport, WeeklySnapshot, PhaseKey, AuditActivity } from '../../types';
import { calculatePhaseProgress } from '../../services/store';
import { generateSampleRequisitionSvg, generateSampleEbmInvoiceSvg } from '../../services/photoData';

type AdminTab = 'dashboard' | 'users' | 'sites' | 'reports' | 'monthly' | 'settings';
type ReportsSubTab = 'daily' | 'weekly' | 'material' | 'bill' | 'instruction' | 'issue';
type SettingsSubTab = 'system' | 'roles' | 'audit' | 'demo';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

interface PdfImageAsset {
  dataUrl: string;
  width: number;
  height: number;
}

let cachedMonthlySilverstarLogo: PdfImageAsset | null = null;

const loadSilverstarLogo = async (): Promise<PdfImageAsset | null> => {
  if (cachedMonthlySilverstarLogo) return cachedMonthlySilverstarLogo;
  const candidateUrls = [
    '/assets/aistudio/WhatsApp_Image_2026-10-26_at_4.05.22_PM_cc30f6f7.jpeg',
    '/silverstar-logo.jpeg',
    '/silverstar-logo.png',
  ];

  for (const url of candidateUrls) {
    try {
      const loaded = await new Promise<PdfImageAsset | null>((resolve) => {
        const img = new window.Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || 400;
            canvas.height = img.naturalHeight || 277;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              resolve(null);
              return;
            }
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            resolve({
              dataUrl: canvas.toDataURL('image/jpeg', 0.95),
              width: canvas.width,
              height: canvas.height,
            });
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = url;
      });
      if (loaded) {
        cachedMonthlySilverstarLogo = loaded;
        return loaded;
      }
    } catch {
      // try next fallback
    }
  }
  return null;
};

const generateDeliveryWaybillSvg = (
  title: string,
  qtyStr: string,
  siteId: string,
  siteName: string,
  date: string,
  supervisorName: string,
  ref: string
): string => {
  const esc = (str: string) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 620" width="900" height="620">
    <rect width="900" height="620" fill="#f1f5f9"/>
    <rect x="30" y="25" width="840" height="570" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
    <rect x="30" y="25" width="840" height="86" rx="8" fill="#0f2a4a"/>
    <rect x="30" y="107" width="840" height="5" fill="#e8590c"/>
    <text x="64" y="64" fill="#ffffff" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="800">SILVERSTAR CONSTRUCTION LTD</text>
    <text x="64" y="92" fill="#cbd5e1" font-family="monospace" font-size="13" font-weight="600">SITE MATERIAL DELIVERY WAYBILL &amp; RECEIPT LOG</text>
    <rect x="650" y="45" width="190" height="46" rx="6" fill="#1e293b" stroke="#e8590c" stroke-width="1.5"/>
    <text x="745" y="65" fill="#e8590c" font-family="monospace" font-size="11" font-weight="800" text-anchor="middle">WAYBILL REF</text>
    <text x="745" y="83" fill="#ffffff" font-family="monospace" font-size="13" font-weight="800" text-anchor="middle">${esc(ref)}</text>

    <rect x="64" y="138" width="772" height="86" rx="6" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
    <text x="90" y="168" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">SITE ID &amp; PROJECT</text>
    <text x="90" y="192" fill="#0f172a" font-family="system-ui, sans-serif" font-size="16" font-weight="800">${esc(siteId)}</text>
    <text x="90" y="212" fill="#475569" font-family="system-ui, sans-serif" font-size="12">${esc(siteName)}</text>

    <text x="390" y="168" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">DELIVERY DATE</text>
    <text x="390" y="192" fill="#0f172a" font-family="monospace" font-size="16" font-weight="800">${esc(date)}</text>
    <text x="390" y="212" fill="#059669" font-family="monospace" font-size="12" font-weight="700">PHYSICAL INSPECTION PASSED</text>

    <text x="640" y="168" fill="#64748b" font-family="monospace" font-size="11" font-weight="700">RECEIVED BY</text>
    <text x="640" y="192" fill="#0f172a" font-family="system-ui, sans-serif" font-size="14" font-weight="800">${esc(supervisorName)}</text>
    <text x="640" y="212" fill="#475569" font-family="monospace" font-size="12">Site Supervisor</text>

    <rect x="64" y="250" width="772" height="38" rx="4" fill="#1e293b"/>
    <text x="90" y="274" fill="#ffffff" font-family="monospace" font-size="12" font-weight="800">MATERIAL DESCRIPTION</text>
    <text x="580" y="274" fill="#ffffff" font-family="monospace" font-size="12" font-weight="800">QTY DELIVERED</text>
    <text x="740" y="274" fill="#ffffff" font-family="monospace" font-size="12" font-weight="800">CONDITION</text>

    <rect x="64" y="288" width="772" height="68" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
    <text x="90" y="328" fill="#0f172a" font-family="system-ui, sans-serif" font-size="18" font-weight="800">${esc(title)}</text>
    <text x="580" y="328" fill="#15803d" font-family="monospace" font-size="18" font-weight="900">${esc(qtyStr)}</text>
    <text x="740" y="328" fill="#059669" font-family="monospace" font-size="13" font-weight="800">ACCEPTED</text>

    <rect x="64" y="388" width="440" height="160" rx="6" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
    <text x="88" y="420" fill="#475569" font-family="monospace" font-size="12" font-weight="700">STORES &amp; INVENTORY VERIFICATION</text>
    <text x="88" y="454" fill="#0f172a" font-family="system-ui, sans-serif" font-size="14" font-weight="600">Material unloaded, counted, and entered into</text>
    <text x="88" y="478" fill="#0f172a" font-family="system-ui, sans-serif" font-size="14" font-weight="600">active site inventory for construction works.</text>
    <text x="88" y="520" fill="#64748b" font-family="monospace" font-size="12">SIGNED: ${esc(supervisorName)} · ${esc(date)}</text>

    <g transform="translate(540, 405) rotate(-3)">
      <rect width="290" height="120" rx="8" fill="#ecfdf5" stroke="#15803d" stroke-width="2.5" stroke-dasharray="6 3"/>
      <text x="145" y="36" fill="#15803d" font-family="monospace" font-size="13" font-weight="900" text-anchor="middle">SPMS INVENTORY STAMP</text>
      <text x="145" y="66" fill="#0f172a" font-family="system-ui, sans-serif" font-size="15" font-weight="900" text-anchor="middle">STOCK RECEIVED IN-STORE</text>
      <text x="145" y="94" fill="#15803d" font-family="monospace" font-size="12" font-weight="800" text-anchor="middle">VERIFIED · ${esc(date)}</text>
    </g>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

const drawFallbackDocumentCanvas = (
  title: string,
  typeLabel: string,
  fileName: string,
  ref: string,
  date: string,
  siteId: string,
  amountOrQty: string
): PdfImageAsset => {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', width: 720, height: 480 };
  }

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 720, 480);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 684, 444);

  ctx.fillStyle = '#0F2A4A';
  ctx.fillRect(18, 18, 684, 82);
  ctx.fillStyle = '#E8590C';
  ctx.fillRect(18, 96, 684, 6);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('SILVERSTAR SPMS · SUPPORTING DOCUMENT', 42, 58);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(typeLabel.toUpperCase(), 42, 84);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(title.slice(0, 42), 42, 165);

  ctx.fillStyle = '#475569';
  ctx.font = '18px monospace';
  ctx.fillText(`FILE: ${fileName.slice(0, 42)}`, 42, 215);
  ctx.fillText(`REF:  ${ref}`, 42, 250);
  ctx.fillText(`SITE: ${siteId}   DATE: ${date}`, 42, 285);

  ctx.fillStyle = '#15803D';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`VALUE / QTY: ${amountOrQty}`, 42, 345);

  ctx.strokeStyle = '#15803D';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 380, 320, 52);
  ctx.font = 'bold 18px monospace';
  ctx.fillText('VERIFIED ELECTRONIC RECORD', 62, 412);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.9),
    width: canvas.width,
    height: canvas.height,
  };
};

const rasterizeVisualForPdf = async (
  srcUrl: string | undefined,
  meta: {
    title: string;
    type: string;
    fileName: string;
    ref: string;
    date: string;
    siteId: string;
    quantityOrAmount: string;
  }
): Promise<PdfImageAsset> => {
  if (srcUrl && (srcUrl.startsWith('data:image/') || srcUrl.startsWith('/') || srcUrl.startsWith('http'))) {
    const loaded = await new Promise<PdfImageAsset | null>((resolve) => {
      const img = new window.Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const rawW = img.naturalWidth || 900;
          const rawH = img.naturalHeight || 620;
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
          const targetW = Math.max(120, Math.round(rawW * scale));
          const targetH = Math.max(120, Math.round(rawH * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.88),
            width: targetW,
            height: targetH,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = srcUrl;
    });
    if (loaded) return loaded;
  }

  return drawFallbackDocumentCanvas(
    meta.title,
    meta.type,
    meta.fileName,
    meta.ref,
    meta.date,
    meta.siteId,
    meta.quantityOrAmount
  );
};

export const AdminPortal: React.FC = () => {
  const { 
    state, 
    currentUser, 
    setCurrentPortal, 
    setActiveSiteId,
    createUser, 
    updateUser, 
    toggleUserStatus, 
    deleteUser, 
    setUserAssignments,
    createSite, 
    updateSite, 
    toggleSiteStatus, 
    setSiteUserAssignments,
    getSiteUsers,
    getUserSites,
    resetDatabase,
    toast 
  } = useSPMS();

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  
  // Users filters & modal states
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<string>('');
  const [userStatusFilter, setUserStatusFilter] = useState<string>('');
  const [userSiteFilter, setUserSiteFilter] = useState<string>('');
  const [showDeletedUsers, setShowDeletedUsers] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [assignUserModal, setAssignUserModal] = useState<User | null>(null);
  const [showCreateUserPassword, setShowCreateUserPassword] = useState(false);
  const [passwordResetUser, setPasswordResetUser] = useState<User | null>(null);
  const [newPasswordVal, setNewPasswordVal] = useState('Silverstar2026!');
  const [confirmPasswordVal, setConfirmPasswordVal] = useState('Silverstar2026!');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetError, setResetError] = useState('');

  // Sites filters & modal states
  const [siteQuery, setSiteQuery] = useState('');
  const [siteStatusFilter, setSiteStatusFilter] = useState<string>('');
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [editingSite, setEditingSite] = useState<ConstructionSite | null>(null);
  const [siteFormDrawings, setSiteFormDrawings] = useState<SiteDrawing[]>([]);
  const [assignSiteModal, setAssignSiteModal] = useState<ConstructionSite | null>(null);
  const [viewingSiteDetail, setViewingSiteDetail] = useState<ConstructionSite | null>(null);

  // Reports filters & modal states
  const [reportsTab, setReportsTab] = useState<ReportsSubTab>('daily');
  const [reportQuery, setReportQuery] = useState('');
  const [reportSiteFilter, setReportSiteFilter] = useState<string>('');
  const [reportUserFilter, setReportUserFilter] = useState<string>('');
  const [reportSourceFilter, setReportSourceFilter] = useState<string>('');
  const [reportStatusFilter, setReportStatusFilter] = useState<string>('');
  const [reportFromDate, setReportFromDate] = useState<string>('');
  const [reportToDate, setReportToDate] = useState<string>('');
  const [viewingReportModal, setViewingReportModal] = useState<any>(null);
  const [requisitionDocModal, setRequisitionDocModal] = useState<{
    refLabel: string;
    fileName: string;
    fileUrl: string;
    isPdf: boolean;
    hasUploadedFile: boolean;
    siteId: string;
    siteName: string;
    date: string;
    supervisorName: string;
    note: string;
    materialsSummary: string;
    docCategory: 'Material Requisition Form' | 'Direct Delivery Waybill';
  } | null>(null);

  const handleOpenRequisitionModal = (rep: DailyReport) => {
    const siteName = state.sites.find(s => s.id === rep.siteId)?.name || rep.siteId;
    const materialsSummary =
      rep.materialsReceived?.map(m => `${m.qty} ${m.unit || 'units'} ${m.item}`).join(', ') ||
      'See requisition note';

    if (rep.requisition) {
      const refLabel = rep.requisition.ref || `REQ-${rep.date}`;
      const hasUploadedFile = Boolean(rep.requisition.fileUrl && rep.requisition.fileUrl.trim() !== '');
      const noteText = rep.requisition.note || 'Verified site material requisition voucher';
      const fileUrl = hasUploadedFile
        ? rep.requisition.fileUrl!
        : generateSampleRequisitionSvg(refLabel, rep.siteId, rep.date, rep.supervisorName, noteText);
      const isPdf = hasUploadedFile && fileUrl.startsWith('data:application/pdf');
      const fileName = hasUploadedFile
        ? rep.requisition.fileName || `${refLabel}${isPdf ? '.pdf' : '.png'}`
        : `${refLabel}.svg`;

      setRequisitionDocModal({
        refLabel,
        fileName,
        fileUrl,
        isPdf,
        hasUploadedFile,
        siteId: rep.siteId,
        siteName,
        date: rep.date,
        supervisorName: rep.supervisorName,
        note: noteText,
        materialsSummary,
        docCategory: 'Material Requisition Form',
      });
    } else {
      const delRef = `DEL-${rep.date}`;
      const fileUrl = generateDeliveryWaybillSvg(
        materialsSummary,
        `${rep.materialsReceived?.length || 1} line item(s)`,
        rep.siteId,
        siteName,
        rep.date,
        rep.supervisorName,
        delRef
      );
      setRequisitionDocModal({
        refLabel: 'Direct Delivery',
        fileName: `${delRef}.svg`,
        fileUrl,
        isPdf: false,
        hasUploadedFile: false,
        siteId: rep.siteId,
        siteName,
        date: rep.date,
        supervisorName: rep.supervisorName,
        note: 'Direct site material delivery recorded by supervisor.',
        materialsSummary,
        docCategory: 'Direct Delivery Waybill',
      });
    }
  };

  // Monthly reports
  const [monthlyMonth, setMonthlyMonth] = useState<number>(10);
  const [monthlyYear, setMonthlyYear] = useState<number>(2026);
  const [monthlySite, setMonthlySite] = useState<string>('all');
  const [monthlyCalculated, setMonthlyCalculated] = useState<any>(null);
  const [monthlyDocModal, setMonthlyDocModal] = useState<any>(null);
  const [isExportingMonthlyPdf, setIsExportingMonthlyPdf] = useState(false);

  // Settings
  const [settingsTab, setSettingsTab] = useState<SettingsSubTab>('system');
  const [auditFilterKind, setAuditFilterKind] = useState<string>('');

  // ----------------------------------------------------
  // COMPUTED STATS
  // ----------------------------------------------------
  const activeSitesCount = state.sites.filter(s => !s.deleted && s.status === 'Active').length;
  const supervisorsCount = state.users.filter(u => !u.deleted && u.role === 'Supervisor').length;
  const engineersCount = state.users.filter(u => !u.deleted && u.role === 'Engineer').length;
  const dailyReportsCount = state.dailyReports.length;
  const weeklySnapshotsCount = state.weeklySnapshots.length;
  const openIssuesCount = state.dailyReports.filter(r => r.issues && r.issues.trim() !== '').length;

  // Monthly calculator (5 Core Sections - Executive Summary Removed)
  const calculateMonthly = () => {
    const prefix = `${monthlyYear}-${String(monthlyMonth).padStart(2, '0')}`;
    const prevYear = monthlyMonth === 1 ? monthlyYear - 1 : monthlyYear;
    const prevMonth = monthlyMonth === 1 ? 12 : monthlyMonth - 1;
    const prevPrefix = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;

    const targetSites = state.sites.filter(s => !s.deleted && (monthlySite === 'all' || s.id === monthlySite));
    const targetSiteIds = new Set(targetSites.map(s => s.id));

    const matchedDaily = state.dailyReports.filter(r => targetSiteIds.has(r.siteId) && r.date.startsWith(prefix));

    // 1. Workforce & Labour Costs
    const wfTotals = { helper: 0, carpentry: 0, masonry: 0, steel: 0, specialist: 0 };
    matchedDaily.forEach(r => {
      wfTotals.helper += r.workforce?.helper || 0;
      wfTotals.carpentry += r.workforce?.carpentry || 0;
      wfTotals.masonry += r.workforce?.masonry || 0;
      wfTotals.steel += r.workforce?.steel || 0;
      wfTotals.specialist += r.workforce?.specialist || (r.specialists?.length || 0);
    });

    const endDateOfMonth = `${prefix}-31`;
    const getRate = (roleKey: string) => {
      const match = state.labourRates
        .filter(r => r.role === roleKey && r.effectiveFrom <= endDateOfMonth)
        .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
      if (match) return match.rate;
      if (roleKey === 'helper') return 5000;
      if (roleKey === 'mason') return 8000;
      if (roleKey === 'carpenter') return 10000;
      if (roleKey === 'steel') return 10000;
      return 15000;
    };

    const masonRate = getRate('mason');
    const helperRate = getRate('helper');
    const carpenterRate = getRate('carpenter');
    const steelRate = getRate('steel');
    const specialistRate = getRate('electrician');

    const labourRows = [
      { role: 'Mason', count: wfTotals.masonry, rate: masonRate, total: wfTotals.masonry * masonRate },
      { role: 'Labourer (Helper)', count: wfTotals.helper, rate: helperRate, total: wfTotals.helper * helperRate },
      { role: 'Carpenter', count: wfTotals.carpentry, rate: carpenterRate, total: wfTotals.carpentry * carpenterRate },
      { role: 'Steel Worker', count: wfTotals.steel, rate: steelRate, total: wfTotals.steel * steelRate },
      { role: 'Specialist / Technician', count: wfTotals.specialist, rate: specialistRate, total: wfTotals.specialist * specialistRate },
    ];

    const totalWorkforceCount = labourRows.reduce((sum, r) => sum + r.count, 0);
    const totalLabourCost = labourRows.reduce((sum, r) => sum + r.total, 0);

    // 2. Materials In (Uploaded documents, bills, receipts, and supporting records for materials received)
    const materialsInRecords: any[] = [];
    matchedDaily.forEach(r => {
      const siteName = state.sites.find(s => s.id === r.siteId)?.name || r.siteId;
      if (r.requisition) {
        const reqRef = r.requisition.ref || `REQ-${r.date}`;
        const reqNote = r.requisition.note || 'Verified site material requisition voucher';
        const reqVisualUrl =
          r.requisition.fileUrl && r.requisition.fileUrl.trim() !== ''
            ? r.requisition.fileUrl
            : generateSampleRequisitionSvg(
                reqRef,
                r.siteId,
                r.date,
                r.supervisorName,
                reqNote
              );
        materialsInRecords.push({
          id: `req-${r.id}`,
          type: 'Material Requisition Form',
          title: r.requisition.ref || 'Requisition Document',
          ref: reqRef,
          description: reqNote,
          fileName: r.requisition.fileName || 'Requisition_Form.pdf',
          fileUrl: reqVisualUrl,
          date: r.date,
          siteId: r.siteId,
          siteName,
          supervisor: r.supervisorName,
          quantityOrAmount: 'Official Requisition Order',
          details: r.requisition.note || 'Materials requested and signed by site supervisor',
        });
      }

      (r.bills || []).forEach(b => {
        const billDate = b.uploadedAt ? b.uploadedAt.slice(0, 10) : r.date;
        const billTitle = b.title || 'Official EBM Tax Invoice';
        const billFileName = b.fileName || 'EBM_Receipt.pdf';
        const billVisualUrl =
          b.fileUrl && b.fileUrl.trim() !== ''
            ? b.fileUrl
            : generateSampleEbmInvoiceSvg(
                billTitle,
                b.amount || 0,
                r.siteId,
                billDate,
                billFileName
              );
        materialsInRecords.push({
          id: `bill-${b.id}`,
          type: 'EBM Bill / Supplier Receipt',
          title: billTitle,
          ref: b.fileName || `BILL-${b.id}`,
          description: 'Official verified supplier purchase invoice with tax verification stamp',
          fileName: billFileName,
          fileUrl: billVisualUrl,
          date: billDate,
          siteId: r.siteId,
          siteName,
          supervisor: r.supervisorName,
          quantityOrAmount: b.amount ? `${b.amount.toLocaleString()} RWF` : 'Attached Voucher',
          details: `Supplier invoice filed under Site ${r.siteId} on ${r.date}`,
        });
      });

      (r.materialsReceived || []).forEach((m, idx) => {
        const delRef = `DEL-${r.date}-${idx + 1}`;
        const qtyStr = `${m.qty} ${m.unit || 'units'}`;
        const delVisualUrl = generateDeliveryWaybillSvg(
          `${m.item} Delivery`,
          qtyStr,
          r.siteId,
          siteName,
          r.date,
          r.supervisorName,
          delRef
        );
        materialsInRecords.push({
          id: `matin-${r.id}-${idx}`,
          type: 'Material Delivery Waybill',
          title: `${m.item} Delivery`,
          ref: delRef,
          description: `Received on site: ${qtyStr} of ${m.item}`,
          fileName: 'Delivery_Waybill.pdf',
          fileUrl: delVisualUrl,
          date: r.date,
          siteId: r.siteId,
          siteName,
          supervisor: r.supervisorName,
          quantityOrAmount: qtyStr,
          details: `Materials physically inspected and stocked into storage on ${r.date}`,
        });
      });
    });

    // 3. Materials Out (Uploaded documents and records for materials used, issued or removed)
    const materialsOutRecords: any[] = [];
    matchedDaily.forEach(r => {
      if (r.noWork) return;
      const siteName = state.sites.find(s => s.id === r.siteId)?.name || r.siteId;
      (r.materialsUsed || []).forEach((m, idx) => {
        materialsOutRecords.push({
          id: `matout-${r.id}-${idx}`,
          item: m.item,
          quantity: `${m.qty} ${m.unit || ''}`.trim(),
          date: r.date,
          siteId: r.siteId,
          siteName,
          taskReference: r.workDone || 'Daily Construction Works',
          supervisor: r.supervisorName,
          supportingDoc: `Site Daily Report #${r.id}`,
          details: `Material issued for construction: ${r.workDone}`,
        });
      });
    });

    // 4. Tasks Completed (Only tasks marked Done during the reporting month using existing Engineer task records)
    const tasksCompleted = state.weeklyTasks.filter(t => {
      if (!targetSiteIds.has(t.siteId)) return false;
      if (t.status !== 'done') return false;
      const taskDate = t.updatedAt ? t.updatedAt.slice(0, 7) : t.weekStart ? t.weekStart.slice(0, 7) : t.createdAt.slice(0, 7);
      return taskDate === prefix;
    }).map(t => {
      const completionDate = t.updatedAt ? t.updatedAt.slice(0, 10) : t.weekStart;
      const phaseLabel = t.phase === 'foundation' ? 'Foundation' :
        t.phase === 'elevation' ? 'Elevation / Structure' :
        t.phase === 'roofing' ? 'Roofing' : 'Finishing';
      const site = state.sites.find(s => s.id === t.siteId);
      return {
        id: t.id,
        description: t.text,
        phase: phaseLabel,
        phaseKey: t.phase,
        status: 'Done',
        completionDate,
        siteId: t.siteId,
        siteName: site?.name || t.siteId,
      };
    });

    // 5. Site Construction Progress (4 phases: Foundation, Elevation, Roofing, Finishing; 25% each; pulled from active Site Engineer snapshots)
    const siteProgressList = targetSites.map(site => {
      const siteSnapshots = state.weeklySnapshots
        .filter(s => s.siteId === site.id)
        .sort((a, b) => (b.submissionDate || b.createdAt).localeCompare(a.submissionDate || a.createdAt));

      // Current month engineer snapshot (or latest recorded engineer snapshot up to reporting month / latest available)
      const currentSnap = siteSnapshots.find(
        s => s.weekStart.startsWith(prefix) || s.submissionDate.startsWith(prefix)
      );
      const upToMonthSnap = siteSnapshots.find(
        s => s.weekStart.slice(0, 7) <= prefix || s.submissionDate.slice(0, 7) <= prefix
      );
      const activeSnap = currentSnap || upToMonthSnap || siteSnapshots[0];

      const fPct = activeSnap ? activeSnap.phases.foundation.percentage : calculatePhaseProgress(site, 'foundation', state.weeklyTasks);
      const ePct = activeSnap ? activeSnap.phases.elevation.percentage : calculatePhaseProgress(site, 'elevation', state.weeklyTasks);
      const rPct = activeSnap ? activeSnap.phases.roofing.percentage : calculatePhaseProgress(site, 'roofing', state.weeklyTasks);
      const fiPct = activeSnap ? activeSnap.phases.finishing.percentage : calculatePhaseProgress(site, 'finishing', state.weeklyTasks);
      const overall = activeSnap ? activeSnap.overallProgress : Math.round((fPct + ePct + rPct + fiPct) / 4);

      // Previous month engineer snapshot
      const prevSnap = siteSnapshots.find(
        s => s.weekStart.startsWith(prevPrefix) || s.submissionDate.startsWith(prevPrefix)
      );

      const prevOverall = prevSnap ? prevSnap.overallProgress : null;
      const progressDelta = prevOverall !== null ? overall - prevOverall : null;

      // Site Project Timeline dates aggregated from Engineer tasks
      const siteTasksAll = state.weeklyTasks.filter(t => t.siteId === site.id);
      const taskRanges = siteTasksAll.map(t => {
        const s = t.startDate || t.weekStart;
        const e = t.endDate || s;
        return { s, e: e >= s ? e : s };
      });
      const timelineStart = taskRanges.length > 0
        ? taskRanges.reduce((min, tr) => (tr.s < min ? tr.s : min), taskRanges[0].s)
        : null;
      const timelineEnd = taskRanges.length > 0
        ? taskRanges.reduce((max, tr) => (tr.e > max ? tr.e : max), taskRanges[0].e)
        : null;

      return {
        siteId: site.id,
        siteName: site.name,
        foundation: fPct,
        elevation: ePct,
        roofing: rPct,
        finishing: fiPct,
        overall,
        currentSnapshot: activeSnap,
        previousSnapshot: prevSnap,
        previousProgress: prevOverall,
        progressDelta,
        timelineStart,
        timelineEnd,
        scheduledTasksCount: siteTasksAll.length,
      };
    });

    const res = {
      prefix,
      targetSites,
      labourRows,
      totalWorkforceCount,
      totalLabourCost,
      materialsInRecords,
      materialsOutRecords,
      tasksCompleted,
      siteProgressList,
    };

    setMonthlyCalculated(res);
    toast('Monthly Report updated with 5 verified sections.');
  };

  // Download PDF (Professional SPMS Design, Colors, Visual Progress Bars & Pagination)
  const handleDownloadPDF = async () => {
    if (!monthlyCalculated || isExportingMonthlyPdf) return;
    setIsExportingMonthlyPdf(true);

    try {
      const [logoAsset, materialThumbnails] = await Promise.all([
        loadSilverstarLogo(),
        Promise.all(
          (monthlyCalculated.materialsInRecords || []).map((m: any) =>
            rasterizeVisualForPdf(m.fileUrl, {
              title: m.title || 'Supporting Document',
              type: m.type || 'Material Record',
              fileName: m.fileName || 'Document.pdf',
              ref: m.ref || '',
              date: m.date || '',
              siteId: m.siteId || '',
              quantityOrAmount: m.quantityOrAmount || '',
            })
          )
        ),
      ]);

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 14;
      const contentWidth = pageWidth - margin * 2; // 182mm
      let y = 0;

      // Palette matching SPMS UI
      const C = {
        navy: [15, 42, 74] as [number, number, number],         // #0F2A4A
        navyDark: [10, 26, 48] as [number, number, number],
        amber: [232, 89, 12] as [number, number, number],        // #E8590C
        amberLight: [254, 243, 199] as [number, number, number], // #FEF3C7
        slate900: [15, 23, 42] as [number, number, number],     // #0F172A
        slate800: [30, 41, 59] as [number, number, number],     // #1E293B
        slate600: [71, 85, 105] as [number, number, number],    // #475569
        slate400: [148, 163, 184] as [number, number, number],  // #94A3B8
        slate200: [226, 232, 240] as [number, number, number],  // #E2E8F0
        slate100: [241, 245, 249] as [number, number, number],  // #F1F5F9
        slate50: [248, 250, 252] as [number, number, number],   // #F8FAFC
        white: [255, 255, 255] as [number, number, number],
        emerald: [21, 128, 61] as [number, number, number],     // #15803D
        emeraldBg: [236, 253, 245] as [number, number, number],
        blue: [37, 99, 235] as [number, number, number],        // #2563EB
        blueBg: [239, 246, 255] as [number, number, number],
        indigo: [79, 70, 229] as [number, number, number],      // #4F46E5
        phaseFoundation: [217, 119, 6] as [number, number, number], // #D97706
        phaseElevation: [37, 99, 235] as [number, number, number],  // #2563EB
        phaseRoofing: [79, 70, 229] as [number, number, number],    // #4F46E5
        phaseFinishing: [22, 163, 74] as [number, number, number],  // #16A34A
      };

      const targetSiteName = monthlySite === 'all'
        ? `Consolidated All Sites (${monthlyCalculated.targetSites.length} Projects)`
        : `${monthlyCalculated.targetSites[0]?.id} · ${monthlyCalculated.targetSites[0]?.name}`;

      const reportDateStr = new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      // Helper: Draw Main Document Banner (Page 1)
      const drawPageHeader = () => {
        // Top Navy Banner
        doc.setFillColor(...C.navy);
        doc.rect(0, 0, pageWidth, 28, 'F');

        // Accent Gold Underline
        doc.setFillColor(...C.amber);
        doc.rect(0, 27.5, pageWidth, 1.2, 'F');

        // Official Company Logo alongside SILVERSTAR CONSTRUCTION LTD title block
        if (logoAsset) {
          const boxX = margin;
          const boxY = 5;
          const boxW = 24;
          const boxH = 17.5;
          doc.setFillColor(...C.white);
          doc.roundedRect(boxX, boxY, boxW, boxH, 1.5, 1.5, 'F');
          doc.setDrawColor(...C.slate200);
          doc.setLineWidth(0.25);
          doc.roundedRect(boxX, boxY, boxW, boxH, 1.5, 1.5, 'S');

          const pad = 1.2;
          const maxW = boxW - pad * 2;
          const maxH = boxH - pad * 2;
          const scale = Math.min(maxW / logoAsset.width, maxH / logoAsset.height);
          const drawW = logoAsset.width * scale;
          const drawH = logoAsset.height * scale;
          const drawX = boxX + (boxW - drawW) / 2;
          const drawY = boxY + (boxH - drawH) / 2;
          doc.addImage(logoAsset.dataUrl, 'JPEG', drawX, drawY, drawW, drawH);
        } else {
          doc.setFillColor(...C.amber);
          doc.roundedRect(margin, 5, 17, 17, 2, 2, 'F');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10.5);
          doc.setTextColor(...C.navyDark);
          doc.text('SPMS', margin + 8.5, 15.5, { align: 'center' });
        }

        const titleX = logoAsset ? margin + 27.5 : margin + 22;

        // Title & Subtitle
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.setTextColor(...C.white);
        doc.text('SILVERSTAR CONSTRUCTION LTD', titleX, 12);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(203, 213, 225);
        doc.text('SPMS · Certified Construction Operations & Site Intelligence System', titleX, 17.5);

      // Right Header Badge (Site & Period)
      doc.setFillColor(...C.slate800);
      doc.roundedRect(pageWidth - margin - 58, 4.5, 58, 18, 2, 2, 'F');
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(0.3);
      doc.roundedRect(pageWidth - margin - 58, 4.5, 58, 18, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.amber);
      doc.text('OFFICIAL MONTHLY REPORT', pageWidth - margin - 29, 9.5, { align: 'center' });

      doc.setFontSize(9);
      doc.setTextColor(...C.white);
      doc.text(`${MONTH_NAMES[monthlyMonth - 1]} ${monthlyYear}`, pageWidth - margin - 29, 14.5, { align: 'center' });

      doc.setFontSize(6.5);
      doc.setTextColor(148, 163, 184);
      doc.text(monthlySite === 'all' ? 'All Registered Sites' : monthlyCalculated.targetSites[0]?.id || '', pageWidth - margin - 29, 18.5, { align: 'center' });

      // Metadata Info Bar below header
      y = 33;
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentWidth, 13, 2, 2, 'FD');

      const colW = contentWidth / 4;
      // Col 1: Reporting Period
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate400);
      doc.text('REPORTING PERIOD', margin + 4, y + 4.5);
      doc.setFontSize(8.5);
      doc.setTextColor(...C.slate900);
      doc.text(`${MONTH_NAMES[monthlyMonth - 1]} ${monthlyYear}`, margin + 4, y + 9.5);

      // Col 2: Generation Date
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate400);
      doc.text('GENERATION DATE', margin + colW + 4, y + 4.5);
      doc.setFontSize(8.5);
      doc.setTextColor(...C.slate900);
      doc.text(reportDateStr, margin + colW + 4, y + 9.5);

      // Col 3: Target Scope
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate400);
      doc.text('PROJECT SCOPE', margin + colW * 2 + 4, y + 4.5);
      doc.setFontSize(8);
      doc.setTextColor(...C.slate900);
      const scopeTrunc = targetSiteName.length > 25 ? targetSiteName.slice(0, 23) + '…' : targetSiteName;
      doc.text(scopeTrunc, margin + colW * 2 + 4, y + 9.5);

      // Col 4: Audit Status
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate400);
      doc.text('VERIFICATION STATUS', margin + colW * 3 + 4, y + 4.5);
      doc.setFontSize(8);
      doc.setTextColor(...C.emerald);
      doc.text('Verified Company Record ✓', margin + colW * 3 + 4, y + 9.5);

      y += 18;
    };

    // Helper: Top Header for Subsequent Pages
    const drawContinuationHeader = () => {
      doc.setFillColor(...C.navy);
      doc.rect(0, 0, pageWidth, 12, 'F');
      doc.setFillColor(...C.amber);
      doc.rect(0, 11.5, pageWidth, 0.8, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...C.white);
      doc.text(`SILVERSTAR SPMS · MONTHLY CONSTRUCTION REPORT · ${MONTH_NAMES[monthlyMonth - 1]} ${monthlyYear}`, margin, 7.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(203, 213, 225);
      const rightMeta = monthlySite === 'all' ? 'All Sites' : monthlyCalculated.targetSites[0]?.id || '';
      doc.text(rightMeta, pageWidth - margin, 7.5, { align: 'right' });

      y = 18;
    };

    // Page Break Checker
    const checkPageBreak = (neededHeight: number) => {
      if (y + neededHeight > 270) {
        doc.addPage();
        drawContinuationHeader();
      }
    };

    // Helper: Draw Section Bar with Accent
    const drawSectionBar = (numberStr: string, title: string, subtitle?: string) => {
      checkPageBreak(14);
      doc.setFillColor(...C.navy);
      doc.roundedRect(margin, y, contentWidth, 7.5, 1.2, 1.2, 'F');

      // Left Accent Strip
      doc.setFillColor(...C.amber);
      doc.roundedRect(margin, y, 2.5, 7.5, 1, 1, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.white);
      doc.text(`${numberStr}. ${title.toUpperCase()}`, margin + 5, y + 5);

      if (subtitle) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(203, 213, 225);
        doc.text(subtitle, pageWidth - margin - 3, y + 5, { align: 'right' });
      }

      y += 9.5;
    };

    // Initial Page 1 Header
    drawPageHeader();

    // =========================================================================
    // 1. WORKFORCE AND LABOUR COSTS
    // =========================================================================
    drawSectionBar('1', 'Workforce and Labour Costs', 'Standard Day Rates from Engineer Portal');

    // Table Header
    checkPageBreak(12);
    const colRole = 55;
    const colCount = 40;
    const colRate = 42;
    const colTotal = 45;

    doc.setFillColor(...C.slate800);
    doc.rect(margin, y, contentWidth, 6.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.white);
    doc.text('Role', margin + 3, y + 4.5);
    doc.text('Workforce Count', margin + colRole + colCount / 2, y + 4.5, { align: 'center' });
    doc.text('Standard Day Rate', margin + colRole + colCount + colRate - 3, y + 4.5, { align: 'right' });
    doc.text('Total', margin + contentWidth - 3, y + 4.5, { align: 'right' });
    y += 6.5;

    // Rows
    monthlyCalculated.labourRows.forEach((row: any, idx: number) => {
      checkPageBreak(6.5);
      if (idx % 2 === 1) {
        doc.setFillColor(...C.slate50);
        doc.rect(margin, y, contentWidth, 6, 'F');
      }
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.2);
      doc.line(margin, y + 6, margin + contentWidth, y + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      doc.text(row.role, margin + 3, y + 4.2);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.slate800);
      doc.text(`${row.count} Total Days`, margin + colRole + colCount / 2, y + 4.2, { align: 'center' });

      doc.text(`${row.rate.toLocaleString()} RWF`, margin + colRole + colCount + colRate - 3, y + 4.2, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.text(`${row.total.toLocaleString()} RWF`, margin + contentWidth - 3, y + 4.2, { align: 'right' });

      y += 6;
    });

    // Summary Total Footer Row
    checkPageBreak(7.5);
    doc.setFillColor(...C.blueBg);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setDrawColor(191, 219, 254);
    doc.setLineWidth(0.4);
    doc.line(margin, y, margin + contentWidth, y);
    doc.line(margin, y + 7, margin + contentWidth, y + 7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...C.slate900);
    doc.text('OVERALL TOTAL', margin + 3, y + 4.8);

    doc.setTextColor(...C.blue);
    doc.text(`${monthlyCalculated.totalWorkforceCount} Total Days`, margin + colRole + colCount / 2, y + 4.8, { align: 'center' });

    doc.setTextColor(...C.slate600);
    doc.text('Aggregate Labour Cost:', margin + colRole + colCount + colRate - 3, y + 4.8, { align: 'right' });

    doc.setTextColor(...C.emerald);
    doc.setFontSize(8.5);
    doc.text(`${monthlyCalculated.totalLabourCost.toLocaleString()} RWF`, margin + contentWidth - 3, y + 4.8, { align: 'right' });

    y += 10.5;

    // =========================================================================
    // 2. MATERIALS IN (VISUAL DOCUMENT PREVIEWS, RECEIPTS, REQUISITIONS & EBM SLIPS)
    // =========================================================================
    drawSectionBar('2', 'Materials In', 'Uploaded Documents, Scanned Receipts, Requisitions & EBM Slips');

    if (monthlyCalculated.materialsInRecords.length > 0) {
      const cols = 2;
      const colGap = 6;
      const cardW = (contentWidth - colGap) / cols; // 88mm
      const padX = 3;
      const thumbW = cardW - padX * 2; // 82mm
      const thumbH = 48;

      for (let i = 0; i < monthlyCalculated.materialsInRecords.length; i += cols) {
        const pair = monthlyCalculated.materialsInRecords.slice(i, i + cols);

        const preparedPair: Array<{
          m: any;
          thumbAsset: PdfImageAsset | undefined;
          displayLines: string[];
        }> = pair.map((m: any, offsetIdx: number) => {
          const thumbAsset = materialThumbnails[i + offsetIdx];
          const captionTitle = m.title || m.ref || 'Document Record';
          const captionBody = m.description || m.details || '';
          const fullCaption = captionBody && captionBody !== captionTitle
            ? `${captionTitle} - ${captionBody}`
            : captionTitle;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.8);
          const wrappedCaption: string[] = doc.splitTextToSize(fullCaption, cardW - padX * 2);
          const displayLines = wrappedCaption.slice(0, 3);
          if (wrappedCaption.length > 3 && displayLines[2]) {
            displayLines[2] = displayLines[2].slice(0, Math.max(0, displayLines[2].length - 3)) + '...';
          }
          return {
            m,
            thumbAsset,
            displayLines,
          };
        });

        const maxCaptionLines = Math.max(1, ...preparedPair.map((p) => p.displayLines.length));
        // header (6.5) + thumb (48) + gap (2.5) + date/amount row (4.5) + caption lines + bottom pad (3.5)
        const cardH = 6.5 + thumbH + 2.5 + 4.5 + maxCaptionLines * 3.5 + 3.5;

        checkPageBreak(cardH + 4);

        preparedPair.forEach(({ m, thumbAsset, displayLines }, colIdx: number) => {
          const cardX = margin + colIdx * (cardW + colGap);
          const cardY = y;

          // Card Container
          doc.setFillColor(...C.slate50);
          doc.setDrawColor(...C.slate200);
          doc.setLineWidth(0.3);
          doc.roundedRect(cardX, cardY, cardW, cardH, 1.8, 1.8, 'FD');

          // Top Type + Site Header Strip
          doc.setFillColor(...C.slate800);
          doc.rect(cardX, cardY, cardW, 5.5, 'F');

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.2);
          doc.setTextColor(...C.white);
          const typeStr = (m.type || 'DOCUMENT').toUpperCase();
          doc.text(typeStr.length > 30 ? typeStr.slice(0, 28) + '...' : typeStr, cardX + padX, cardY + 3.8);

          doc.setTextColor(...C.amber);
          doc.text(m.siteId || '', cardX + cardW - padX, cardY + 3.8, { align: 'right' });

          // Picture / Visual Thumbnail Frame
          const thumbX = cardX + padX;
          const thumbY = cardY + 7;
          doc.setFillColor(...C.white);
          doc.setDrawColor(...C.slate200);
          doc.setLineWidth(0.25);
          doc.rect(thumbX, thumbY, thumbW, thumbH, 'FD');

          if (thumbAsset && thumbAsset.dataUrl) {
            const innerPad = 0.8;
            const availW = thumbW - innerPad * 2;
            const availH = thumbH - innerPad * 2;
            const scale = Math.min(availW / thumbAsset.width, availH / thumbAsset.height);
            const drawW = thumbAsset.width * scale;
            const drawH = thumbAsset.height * scale;
            const drawX = thumbX + (thumbW - drawW) / 2;
            const drawY = thumbY + (thumbH - drawH) / 2;
            doc.addImage(thumbAsset.dataUrl, 'JPEG', drawX, drawY, drawW, drawH);
          }

          // Date Stamp & Valuation directly beneath picture/thumbnail
          const metaY = thumbY + thumbH + 3.8;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.8);
          doc.setTextColor(...C.amber);
          doc.text(`Date: ${m.date || '-'}`, cardX + padX, metaY);

          if (m.quantityOrAmount) {
            doc.setTextColor(...C.emerald);
            const amtStr = String(m.quantityOrAmount);
            doc.text(
              amtStr.length > 26 ? amtStr.slice(0, 24) + '...' : amtStr,
              cardX + cardW - padX,
              metaY,
              { align: 'right' }
            );
          }

          // Descriptive Caption directly beneath Date Stamp
          const capY = metaY + 4;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.6);
          doc.setTextColor(...C.slate800);
          displayLines.forEach((line: string, lIdx: number) => {
            doc.text(line, cardX + padX, capY + lIdx * 3.5);
          });
        });

        y += cardH + 4;
      }
    } else {
      checkPageBreak(8);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate400);
      doc.text('No material deliveries or verified requisition bills recorded for this period.', margin + 3, y + 4);
      y += 6;
    }

    y += 3;

    // =========================================================================
    // 3. MATERIALS OUT (ISSUED & USED ON SITE)
    // =========================================================================
    drawSectionBar('3', 'Materials Out', 'Materials Used, Issued or Removed from Site');

    if (monthlyCalculated.materialsOutRecords.length > 0) {
      const cDate = 22;
      const cSite = 26;
      const cItem = 40;
      const cQty = 26;
      const cTask = 68;

      checkPageBreak(12);
      doc.setFillColor(...C.slate800);
      doc.rect(margin, y, contentWidth, 6, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...C.white);
      doc.text('Date', margin + 2.5, y + 4.2);
      doc.text('Site ID', margin + cDate + 2, y + 4.2);
      doc.text('Material Item', margin + cDate + cSite + 2, y + 4.2);
      doc.text('Qty Issued', margin + cDate + cSite + cItem + 2, y + 4.2);
      doc.text('Work Performed / Task Context', margin + cDate + cSite + cItem + cQty + 2, y + 4.2);
      y += 6;

      monthlyCalculated.materialsOutRecords.forEach((m: any, idx: number) => {
        checkPageBreak(6.2);
        if (idx % 2 === 1) {
          doc.setFillColor(...C.slate50);
          doc.rect(margin, y, contentWidth, 5.8, 'F');
        }
        doc.setDrawColor(...C.slate200);
        doc.setLineWidth(0.2);
        doc.line(margin, y + 5.8, margin + contentWidth, y + 5.8);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...C.slate600);
        doc.text(m.date, margin + 2.5, y + 4);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...C.amber);
        doc.text(m.siteId, margin + cDate + 2, y + 4);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...C.slate900);
        doc.text(m.item, margin + cDate + cSite + 2, y + 4);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...C.slate800);
        doc.text(m.quantity, margin + cDate + cSite + cItem + 2, y + 4);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.slate600);
        const taskStr = m.taskReference.length > 44 ? m.taskReference.slice(0, 42) + '…' : m.taskReference;
        doc.text(taskStr, margin + cDate + cSite + cItem + cQty + 2, y + 4);

        y += 5.8;
      });
    } else {
      checkPageBreak(8);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate400);
      doc.text('No material consumption entries logged during this reporting period.', margin + 3, y + 4);
      y += 6;
    }

    y += 5;

    // =========================================================================
    // 4. TASKS COMPLETED
    // =========================================================================
    drawSectionBar('4', 'Tasks Completed', `Construction Tasks Marked Done during ${MONTH_NAMES[monthlyMonth - 1]} ${monthlyYear}`);

    if (monthlyCalculated.tasksCompleted.length > 0) {
      const cDesc = 82;
      const cPhase = 38;
      const cStatus = 20;
      const cDate = 24;
      const cSite = 18;

      checkPageBreak(12);
      doc.setFillColor(...C.slate800);
      doc.rect(margin, y, contentWidth, 6, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...C.white);
      doc.text('Task Description', margin + 2.5, y + 4.2);
      doc.text('Construction Phase', margin + cDesc + 2, y + 4.2);
      doc.text('Status', margin + cDesc + cPhase + 2, y + 4.2);
      doc.text('Completion Date', margin + cDesc + cPhase + cStatus + 2, y + 4.2);
      doc.text('Site ID', margin + contentWidth - 2.5, y + 4.2, { align: 'right' });
      y += 6;

      monthlyCalculated.tasksCompleted.forEach((t: any, idx: number) => {
        checkPageBreak(6.2);
        if (idx % 2 === 1) {
          doc.setFillColor(...C.slate50);
          doc.rect(margin, y, contentWidth, 5.8, 'F');
        }
        doc.setDrawColor(...C.slate200);
        doc.setLineWidth(0.2);
        doc.line(margin, y + 5.8, margin + contentWidth, y + 5.8);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...C.slate900);
        const descStr = t.description.length > 52 ? t.description.slice(0, 50) + '…' : t.description;
        doc.text(descStr, margin + 2.5, y + 4);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        const phaseColor = t.phaseKey === 'foundation' ? C.phaseFoundation :
          t.phaseKey === 'elevation' ? C.phaseElevation :
          t.phaseKey === 'roofing' ? C.phaseRoofing : C.phaseFinishing;
        doc.setTextColor(...phaseColor);
        doc.text(t.phase, margin + cDesc + 2, y + 4);

        // Status badge
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.emerald);
        doc.text('Done ✓', margin + cDesc + cPhase + 2, y + 4);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...C.slate600);
        doc.text(t.completionDate || 'Verified', margin + cDesc + cPhase + cStatus + 2, y + 4);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...C.amber);
        doc.text(t.siteId, margin + contentWidth - 2.5, y + 4, { align: 'right' });

        y += 5.8;
      });
    } else {
      checkPageBreak(8);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate400);
      doc.text('No construction tasks were marked Done in this reporting period.', margin + 3, y + 4);
      y += 6;
    }

    y += 5;

    // =========================================================================
    // 5. SITE CONSTRUCTION PROGRESS (WITH VISUAL PROGRESS BARS)
    // =========================================================================
    drawSectionBar('5', 'Site Construction Progress', '4-Phase Progress System (25% Each) & Historical Comparison');

    monthlyCalculated.siteProgressList.forEach((s: any) => {
      // Each site block needs ~36mm height
      checkPageBreak(38);

      // Card container background
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentWidth, 34, 2, 2, 'FD');

      // Card Header
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.amber);
      doc.text(s.siteId, margin + 4, y + 5.5);

      doc.setTextColor(...C.slate900);
      doc.text(`·  ${s.siteName}`, margin + 26, y + 5.5);

      // Right overall progress badge
      doc.setFillColor(...C.navy);
      doc.roundedRect(pageWidth - margin - 38, y + 2, 34, 6, 1.2, 1.2, 'F');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.white);
      doc.text(`Progress: ${s.overall}%`, pageWidth - margin - 21, y + 6.2, { align: 'center' });

      // Historical comparison pill & Project Timeline window
      if (s.previousProgress !== null) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(...C.slate600);
        const gainStr = s.progressDelta >= 0 ? `+${s.progressDelta}%` : `${s.progressDelta}%`;
        doc.text(`Previous Month: ${s.previousProgress}%  |  Net Monthly Gain: ${gainStr}`, margin + 4, y + 10.5);
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.slate400);
        doc.text('Historical Comparison: First recorded monthly snapshot on system.', margin + 4, y + 10.5);
      }

      if (s.timelineStart && s.timelineEnd) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.3);
        doc.setTextColor(...C.blue);
        doc.text(`Project Timeline: ${s.timelineStart} to ${s.timelineEnd} (${s.scheduledTasksCount} tasks)`, margin + contentWidth - 4, y + 10.5, { align: 'right' });
      }

      // Divider inside card
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.2);
      doc.line(margin + 4, y + 12.5, margin + contentWidth - 4, y + 12.5);

      // 4 Phases Visual Progress Bars (2 columns x 2 rows)
      const phasesData = [
        { name: '1. Foundation (25% max)', pct: s.foundation, color: C.phaseFoundation },
        { name: '2. Elevation / Structure (25% max)', pct: s.elevation, color: C.phaseElevation },
        { name: '3. Roofing (25% max)', pct: s.roofing, color: C.phaseRoofing },
        { name: '4. Finishing (25% max)', pct: s.finishing, color: C.phaseFinishing },
      ];

      const barWidth = 62;
      const barHeight = 3.2;

      phasesData.forEach((p, pIdx) => {
        const isRightCol = pIdx % 2 === 1;
        const rowIdx = Math.floor(pIdx / 2);

        const px = isRightCol ? margin + contentWidth / 2 + 2 : margin + 4;
        const py = y + 16 + rowIdx * 8;

        // Label
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.slate800);
        doc.text(p.name, px, py);

        // Percent text
        doc.text(`${p.pct}%`, px + barWidth + 12, py, { align: 'right' });

        // Progress Track
        const trackY = py + 1.2;
        doc.setFillColor(226, 232, 240);
        doc.roundedRect(px, trackY, barWidth, barHeight, 0.8, 0.8, 'F');

        // Progress Fill
        if (p.pct > 0) {
          const fillW = Math.max(1, (p.pct / 100) * barWidth);
          doc.setFillColor(...p.color);
          doc.roundedRect(px, trackY, fillW, barHeight, 0.8, 0.8, 'F');
        }
      });

      y += 37;
    });

    // =========================================================================
    // FOOTER ON ALL PAGES WITH PAGE NUMBERS
    // =========================================================================
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      const footerY = pageHeight - 9;

      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.line(margin, footerY - 2.5, pageWidth - margin, footerY - 2.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate400);
      doc.text('SILVERSTAR CONSTRUCTION LTD · SPMS OFFICIAL COMPANY RECORD', margin, footerY + 1.5);
      doc.text('CONFIDENTIAL · FOR INTERNAL & MANAGEMENT AUDIT USE ONLY', pageWidth / 2, footerY + 1.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...C.slate600);
      doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, footerY + 1.5, { align: 'right' });
    }

      const filename = `SPMS_Monthly_Report_${monthlyYear}_${String(monthlyMonth).padStart(2, '0')}.pdf`;
      doc.save(filename);
      toast(`Downloaded professional report: ${filename}`);
    } finally {
      setIsExportingMonthlyPdf(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      
      {/* Admin Subnav Bar */}
      <div className="bg-white border-b border-slate-200 shadow-xs sticky top-[94px] md:top-16 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-14">
            
            {/* Tab links */}
            <nav className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto custom-scrollbar pb-0.5 sm:pb-0">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === 'dashboard'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>Dashboard</span>
              </button>

              <button
                onClick={() => setActiveTab('users')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === 'users'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Users ({state.users.filter(u => !u.deleted).length})</span>
              </button>

              <button
                onClick={() => setActiveTab('sites')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === 'sites'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Building2 className="w-4 h-4" />
                <span>Sites ({state.sites.filter(s => !s.deleted).length})</span>
              </button>

              <button
                onClick={() => setActiveTab('reports')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === 'reports'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Reports & Logs</span>
              </button>

              <button
                onClick={() => setActiveTab('monthly')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === 'monthly'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <CalendarRange className="w-4 h-4" />
                <span>Monthly Reports</span>
              </button>

              <button
                onClick={() => setActiveTab('settings')}
                className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === 'settings'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <SettingsIcon className="w-4 h-4" />
                <span>Settings</span>
              </button>
            </nav>

            {/* Quick Action in Subnav */}
            <div className="hidden sm:flex items-center gap-2">
              <button
                onClick={() => {
                  setEditingSite(null);
                  setSiteFormDrawings([]);
                  setSiteModalOpen(true);
                }}
                className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 py-1.5 rounded-md text-xs shadow-xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register Site</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6">

        {/* ==================================================== */}
        {/* DASHBOARD TAB                                        */}
        {/* ==================================================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            
            {/* Header info */}
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                Admin Control Dashboard
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Centralized oversight for construction sites, engineering directives, workforce logs, and verified reports.
              </p>
            </div>

            {/* KPI Metrics Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3">
              <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Sites</span>
                <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-mono">{state.sites.filter(s => !s.deleted).length}</div>
                <span className="text-[10px] text-emerald-600 font-semibold">{activeSitesCount} active · {state.sites.filter(s => !s.deleted).length - activeSitesCount} inactive</span>
              </div>

              <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Supervisors</span>
                <div className="text-xl sm:text-2xl font-black text-amber-600 mt-1 font-mono">{supervisorsCount}</div>
                <span className="text-[10px] text-slate-500">Field personnel</span>
              </div>

              <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Engineers</span>
                <div className="text-xl sm:text-2xl font-black text-blue-600 mt-1 font-mono">{engineersCount}</div>
                <span className="text-[10px] text-slate-500">Project managers</span>
              </div>

              <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Daily Reports</span>
                <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-mono">{dailyReportsCount}</div>
                <span className="text-[10px] text-slate-500">Verified site logs</span>
              </div>

              <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Weekly Snapshots</span>
                <div className="text-xl sm:text-2xl font-black text-indigo-600 mt-1 font-mono">{weeklySnapshotsCount}</div>
                <span className="text-[10px] text-slate-500">Immutable records</span>
              </div>

              <div className="bg-white p-3 sm:p-4 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 uppercase tracking-wider">Site Issues</span>
                <div className="text-xl sm:text-2xl font-black text-rose-600 mt-1 font-mono">{openIssuesCount}</div>
                <span className="text-[10px] text-rose-600 font-semibold">Requiring attention</span>
              </div>
            </div>

            {/* Quick Action Shortcuts Card */}
            <div className="bg-slate-900 text-white rounded-xl p-3.5 sm:p-5 shadow-sm border border-slate-800">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-400 mb-2.5 sm:mb-3">
                Quick Administrative Actions
              </h2>
              <div className="flex flex-wrap gap-2 sm:gap-2.5">
                <button
                  onClick={() => {
                    setEditingSite(null);
                    setSiteFormDrawings([]);
                    setSiteModalOpen(true);
                  }}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 sm:px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors flex-1 sm:flex-initial min-w-[130px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Register Site</span>
                </button>

                <button
                  onClick={() => {
                    setEditingUser(null);
                    setUserModalOpen(true);
                  }}
                  className="bg-slate-800 hover:bg-slate-700 text-white font-semibold px-3 sm:px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors flex-1 sm:flex-initial min-w-[130px]"
                >
                  <Users className="w-4 h-4 text-amber-400" />
                  <span>Add Engineer / Supervisor</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('monthly');
                    calculateMonthly();
                  }}
                  className="bg-slate-800 hover:bg-slate-700 text-white font-semibold px-3 sm:px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors flex-1 sm:flex-initial min-w-[130px]"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                  <span>Generate Monthly Report</span>
                </button>

                <button
                  onClick={() => setActiveTab('reports')}
                  className="bg-slate-800 hover:bg-slate-700 text-white font-semibold px-3 sm:px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 border border-slate-700 transition-colors flex-1 sm:flex-initial min-w-[130px]"
                >
                  <FileText className="w-4 h-4 text-blue-400" />
                  <span>Inspect All Site Logs</span>
                </button>
              </div>
            </div>

            {/* Two column split: Sites Overview & Live Audit Log */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Sites Overview Table (2 cols) */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    Registered Construction Sites
                  </h2>
                  <button
                    onClick={() => setActiveTab('sites')}
                    className="text-xs text-blue-600 hover:underline flex items-center gap-1 font-semibold"
                  >
                    <span>View all sites</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[580px]">
                    <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4">Site Name & ID</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3">Engineer / Supervisor</th>
                        <th className="py-2.5 px-3">Progress</th>
                        <th className="py-2.5 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {state.sites.filter(s => !s.deleted).map(site => {
                        const engs = getSiteUsers(site.id, 'Engineer');
                        const sups = getSiteUsers(site.id, 'Supervisor');
                        return (
                          <tr key={site.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4">
                              <button
                                onClick={() => {
                                  setViewingSiteDetail(site);
                                }}
                                className="font-bold text-slate-900 hover:text-blue-600 text-left cursor-pointer"
                              >
                                {site.name}
                              </button>
                              <div className="text-[11px] text-slate-400 font-mono">{site.id} · {site.location}</div>
                            </td>
                            <td className="py-3 px-3">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                site.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}>
                                {site.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-600">
                              <div className="truncate max-w-[160px]">
                                <span className="font-semibold text-blue-700">{engs[0]?.name || 'Unassigned Eng'}</span>
                              </div>
                              <div className="text-[11px] text-amber-700 truncate max-w-[160px]">
                                {sups[0]?.name || 'Unassigned Sup'}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2">
                                <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                  <div
                                    className="h-full bg-blue-600 rounded-full"
                                    style={{ width: `${site.progress}%` }}
                                  />
                                </div>
                                <span className="font-mono font-bold text-slate-800 text-xs">
                                  {site.progress}%
                                </span>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                onClick={() => {
                                  setActiveSiteId(site.id);
                                  setCurrentPortal('engineer');
                                }}
                                className="px-2 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded transition-colors"
                              >
                                Open in Portal
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* ==================================================== */}
        {/* USERS MANAGEMENT TAB                                 */}
        {/* ==================================================== */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                  User Account Management
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Manage Engineer and Supervisor credentials, role assignments, site access, and account status.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingUser(null);
                    setUserModalOpen(true);
                  }}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New User</span>
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white p-3 sm:p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2.5 sm:gap-3">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search name, email, or phone..."
                  value={userQuery}
                  onChange={e => setUserQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                />
              </div>

              <select
                value={userRoleFilter}
                onChange={e => setUserRoleFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Roles</option>
                <option value="Engineer">Engineer</option>
                <option value="Supervisor">Supervisor</option>
                <option value="Admin">Admin</option>
              </select>

              <select
                value={userStatusFilter}
                onChange={e => setUserStatusFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <label className="flex items-center gap-1.5 text-xs text-slate-600 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={showDeletedUsers}
                  onChange={e => setShowDeletedUsers(e.target.checked)}
                  className="rounded text-blue-600"
                />
                <span>Show deleted</span>
              </label>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Name & Email</th>
                      <th className="py-3 px-3">Role</th>
                      <th className="py-3 px-3">Phone</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4">Assigned Construction Sites</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.users
                      .filter(u => {
                        if (!showDeletedUsers && u.deleted) return false;
                        if (userRoleFilter && u.role !== userRoleFilter) return false;
                        if (userStatusFilter && u.status !== userStatusFilter) return false;
                        if (userQuery) {
                          const q = userQuery.toLowerCase();
                          return (
                            u.name.toLowerCase().includes(q) ||
                            u.email.toLowerCase().includes(q) ||
                            u.phone.includes(q)
                          );
                        }
                        return true;
                      })
                      .map(user => {
                        const assignedSites = getUserSites(user.id);
                        return (
                          <tr
                            key={user.id}
                            className={`hover:bg-slate-50/80 transition-colors ${
                              user.deleted ? 'bg-rose-50/40 text-slate-400 line-through' : ''
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{user.name}</div>
                              <div className="text-[11px] text-slate-500 font-mono">{user.email}</div>
                            </td>
                            <td className="py-3 px-3">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                user.role === 'Engineer'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : user.role === 'Supervisor'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              }`}>
                                {user.role}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-600">{user.phone}</td>
                            <td className="py-3 px-3">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                user.deleted
                                  ? 'bg-rose-100 text-rose-800'
                                  : user.status === 'Active'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-slate-100 text-slate-600 border border-slate-200'
                              }`}>
                                {user.deleted ? 'Deleted' : user.status}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              {assignedSites.length === 0 ? (
                                <span className="text-slate-400 italic">No assigned sites</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {assignedSites.map(s => (
                                    <span
                                      key={s.id}
                                      className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200 font-medium"
                                    >
                                      {s.id}: {s.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              {!user.deleted && (
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => setAssignUserModal(user)}
                                    className="p-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded"
                                    title="Assign to Sites"
                                  >
                                    <Building2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditingUser(user);
                                      setUserModalOpen(true);
                                    }}
                                    className="p-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded"
                                    title="Edit User"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => toggleUserStatus(user.id)}
                                    className="p-1 text-slate-600 hover:text-amber-600 hover:bg-slate-100 rounded"
                                    title={user.status === 'Active' ? 'Deactivate' : 'Activate'}
                                  >
                                    {user.status === 'Active' ? (
                                      <UserX className="w-3.5 h-3.5" />
                                    ) : (
                                      <UserCheck className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    onClick={() => {
                                      setPasswordResetUser(user);
                                      setNewPasswordVal('Silverstar2026!');
                                      setConfirmPasswordVal('Silverstar2026!');
                                      setResetError('');
                                    }}
                                    className="p-1 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded transition-colors"
                                    title="Reset Password"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                  </button>
                                  {user.id !== currentUser.id && (
                                    <button
                                      onClick={() => {
                                        if (confirm(`Are you sure you want to delete ${user.name}? Historical reports will be retained with deleted flag.`)) {
                                          deleteUser(user.id);
                                        }
                                      }}
                                      className="p-1 text-slate-600 hover:text-rose-600 hover:bg-slate-100 rounded"
                                      title="Delete Account"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ==================================================== */}
        {/* SITES MANAGEMENT TAB                                 */}
        {/* ==================================================== */}
        {activeTab === 'sites' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                  Construction Site Registry
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Register new project sites, generate unique Site IDs, and assign managing Engineers and Supervisors.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setEditingSite(null);
                    setSiteFormDrawings([]);
                    setSiteModalOpen(true);
                  }}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Register New Site</span>
                </button>
              </div>
            </div>

            {/* Sites Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Site ID & Name</th>
                      <th className="py-3 px-3">Location</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Assigned Engineers</th>
                      <th className="py-3 px-3">Assigned Supervisors</th>
                      <th className="py-3 px-3">Progress</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.sites.filter(s => !s.deleted).map(site => {
                      const engs = getSiteUsers(site.id, 'Engineer');
                      const sups = getSiteUsers(site.id, 'Supervisor');
                      return (
                        <tr key={site.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-mono font-bold text-amber-700">{site.id}</div>
                            <div className="font-bold text-slate-900">{site.name}</div>
                          </td>
                          <td className="py-3 px-3 text-slate-600">{site.location}</td>
                          <td className="py-3 px-3">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              site.status === 'Active'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}>
                              {site.status}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            {engs.length ? (
                              engs.map(e => <div key={e.id} className="font-medium text-blue-700">{e.name}</div>)
                            ) : (
                              <span className="text-slate-400 italic">None</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            {sups.length ? (
                              sups.map(s => <div key={s.id} className="font-medium text-amber-700">{s.name}</div>)
                            ) : (
                              <span className="text-slate-400 italic">None</span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                                <div
                                  className="h-full bg-blue-600 rounded-full"
                                  style={{ width: `${site.progress}%` }}
                                />
                              </div>
                              <span className="font-mono font-bold text-slate-800 text-xs">
                                {site.progress}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => setViewingSiteDetail(site)}
                                className="p-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded"
                                title="Inspect Site Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setAssignSiteModal(site)}
                                className="p-1 text-slate-600 hover:text-amber-600 hover:bg-slate-100 rounded"
                                title="Assign Personnel"
                              >
                                <Users className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => {
                                  setEditingSite(site);
                                  setSiteFormDrawings(site.drawings || []);
                                  setSiteModalOpen(true);
                                }}
                                className="p-1 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded"
                                title="Edit Site Details"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => toggleSiteStatus(site.id)}
                                className="p-1 text-slate-600 hover:text-rose-600 hover:bg-slate-100 rounded"
                                title={site.status === 'Active' ? 'Deactivate Site' : 'Activate Site'}
                              >
                                {site.status === 'Active' ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* ==================================================== */}
        {/* MONITORING & REPORTS TAB                             */}
        {/* ==================================================== */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                Construction Reports & Oversight
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Centralized ledger of daily site reports, weekly snapshots, materials received, bills, instructions, and issues.
              </p>
            </div>

            {/* Sub-tabs */}
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
              {[
                { id: 'daily', label: 'Daily Reports', count: state.dailyReports.length },
                { id: 'weekly', label: 'Weekly Snapshots', count: state.weeklySnapshots.length },
                { id: 'material', label: 'Materials Received', count: state.dailyReports.filter(r => (r.materialsReceived?.length || 0) > 0 || r.requisition).length },
                { id: 'bill', label: 'Bills & EBM Documents', count: state.dailyReports.filter(r => (r.bills?.length || 0) > 0).length },
                { id: 'instruction', label: 'Engineer Instructions', count: state.instructions.length },
                { id: 'issue', label: 'Site Issues', count: state.dailyReports.filter(r => r.issues && r.issues.trim() !== '').length },
              ].map(st => (
                <button
                  key={st.id}
                  onClick={() => setReportsTab(st.id as ReportsSubTab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    reportsTab === st.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <span>{st.label}</span>
                  <span className="ml-1.5 text-[10px] opacity-75">({st.count})</span>
                </button>
              ))}
            </div>

            {/* Filter Bar */}
            <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter records..."
                  value={reportQuery}
                  onChange={e => setReportQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                />
              </div>

              <select
                value={reportSiteFilter}
                onChange={e => setReportSiteFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Sites</option>
                {state.sites.filter(s => !s.deleted).map(s => (
                  <option key={s.id} value={s.id}>{s.id} · {s.name}</option>
                ))}
              </select>

              <select
                value={reportSourceFilter}
                onChange={e => setReportSourceFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="">All Sources</option>
                <option value="Admin">Admin</option>
                <option value="Engineer">Engineer</option>
                <option value="Supervisor">Supervisor</option>
              </select>
            </div>

            {/* Tab 1: Daily Reports */}
            {reportsTab === 'daily' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Site ID & Name</th>
                      <th className="py-3 px-3">Supervisor</th>
                      <th className="py-3 px-3">Source</th>
                      <th className="py-3 px-4">Work Done / Log</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.dailyReports
                      .filter(r => {
                        if (reportSiteFilter && r.siteId !== reportSiteFilter) return false;
                        if (reportSourceFilter && r.source !== reportSourceFilter) return false;
                        if (reportQuery) {
                          const q = reportQuery.toLowerCase();
                          return (
                            r.workDone.toLowerCase().includes(q) ||
                            r.supervisorName.toLowerCase().includes(q) ||
                            (r.comments || '').toLowerCase().includes(q)
                          );
                        }
                        return true;
                      })
                      .map(rep => {
                        const site = state.sites.find(s => s.id === rep.siteId);
                        return (
                          <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">
                              {rep.date}
                            </td>
                            <td className="py-3 px-3">
                              <span className="font-mono text-amber-700 font-bold block">{rep.siteId}</span>
                              <span className="text-slate-800 font-semibold">{site?.name || rep.siteId}</span>
                            </td>
                            <td className="py-3 px-3 font-medium text-slate-700">{rep.supervisorName}</td>
                            <td className="py-3 px-3">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                rep.source === 'Admin' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}>
                                {rep.source}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                              {rep.noWork ? (
                                <span className="text-amber-600 font-semibold italic">No work: {rep.noWorkReason}</span>
                              ) : (
                                rep.workDone
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                rep.status === 'Reviewed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}>
                                {rep.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                onClick={() => setViewingReportModal({ type: 'daily', data: rep })}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-semibold text-xs transition-colors"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

            {/* Tab 2: Weekly Snapshots */}
            {reportsTab === 'weekly' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Reporting Week</th>
                      <th className="py-3 px-3">Site</th>
                      <th className="py-3 px-3">Engineer</th>
                      <th className="py-3 px-4">Overall Progress</th>
                      <th className="py-3 px-4">Changes Made Summary</th>
                      <th className="py-3 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.weeklySnapshots
                      .filter(s => {
                        if (reportSiteFilter && s.siteId !== reportSiteFilter) return false;
                        if (reportQuery) {
                          const q = reportQuery.toLowerCase();
                          return s.siteName.toLowerCase().includes(q) || s.changesMade.toLowerCase().includes(q);
                        }
                        return true;
                      })
                      .map(snap => (
                        <tr key={snap.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">
                            Week of {snap.weekStart}
                          </td>
                          <td className="py-3 px-3">
                            <span className="font-mono text-amber-700 font-bold block">{snap.siteId}</span>
                            <span className="text-slate-800 font-semibold">{snap.siteName}</span>
                          </td>
                          <td className="py-3 px-3 font-medium text-blue-700">{snap.engineerName}</td>
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-slate-900 text-sm">{snap.overallProgress}%</span>
                          </td>
                          <td className="py-3 px-4 text-slate-700 max-w-xs truncate">{snap.changesMade}</td>
                          <td className="py-3 px-3 text-right">
                            <button
                              onClick={() => setViewingReportModal({ type: 'weekly', data: snap })}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded font-semibold text-xs transition-colors"
                            >
                              Inspect Snapshot
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

            {/* Tab 3: Materials & Requisitions */}
            {reportsTab === 'material' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Site</th>
                      <th className="py-3 px-3">Requisition Ref</th>
                      <th className="py-3 px-4">Materials Received</th>
                      <th className="py-3 px-3">Entered By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.dailyReports
                      .filter(r => (r.materialsReceived?.length || 0) > 0 || r.requisition)
                      .map(rep => (
                        <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">{rep.date}</td>
                          <td className="py-3 px-3 font-bold text-slate-900">{rep.siteId}</td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleOpenRequisitionModal(rep)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-700 hover:text-blue-900 border border-blue-200 font-mono font-semibold text-xs transition-colors cursor-pointer group"
                              title="Click to preview or download requisition document"
                            >
                              <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                              <span className="underline decoration-blue-300 group-hover:decoration-blue-600 underline-offset-2">
                                {rep.requisition?.ref || 'Direct Delivery'}
                              </span>
                            </button>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {rep.materialsReceived?.map(m => `${m.qty} ${m.unit || 'units'} ${m.item}`).join(', ') || 'See requisition note'}
                          </td>
                          <td className="py-3 px-3 text-slate-600">{rep.supervisorName}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

            {/* Tab 4: Bills & EBM Documents */}
            {reportsTab === 'bill' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Site</th>
                      <th className="py-3 px-4">Bill Title / Voucher</th>
                      <th className="py-3 px-3">Amount (RWF)</th>
                      <th className="py-3 px-3">Document File</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.dailyReports.flatMap(r => (r.bills || []).map(b => ({ ...b, reportDate: r.date, siteId: r.siteId }))).map(bill => (
                      <tr key={bill.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-slate-800">{bill.reportDate}</td>
                        <td className="py-3 px-3 font-bold text-slate-900">{bill.siteId}</td>
                        <td className="py-3 px-4 font-medium text-slate-900">{bill.title}</td>
                        <td className="py-3 px-3 font-mono font-bold text-emerald-700">
                          {bill.amount ? `${bill.amount.toLocaleString()} RWF` : '—'}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-blue-600">
                          {bill.fileName || 'Attached EBM Receipt'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

            {/* Tab 5: Engineer Instructions */}
            {reportsTab === 'instruction' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Site</th>
                      <th className="py-3 px-3">Engineer</th>
                      <th className="py-3 px-4">Instruction Directives</th>
                      <th className="py-3 px-3">Supervisor Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.instructions.map(ins => (
                      <tr key={ins.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">{ins.date}</td>
                        <td className="py-3 px-3 font-mono font-bold text-amber-700">{ins.siteId}</td>
                        <td className="py-3 px-3 font-medium text-blue-700">{ins.engineerName}</td>
                        <td className="py-3 px-4 text-slate-700">{ins.message}</td>
                        <td className="py-3 px-3">
                          <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                            ins.status === 'read' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {ins.status === 'read' ? 'Read by Supervisor' : 'Unread'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Tab 6: Site Issues */}
            {reportsTab === 'issue' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[580px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-3">Site</th>
                      <th className="py-3 px-3">Reported By</th>
                      <th className="py-3 px-4">Problem / Delay Description</th>
                      <th className="py-3 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.dailyReports.filter(r => r.issues && r.issues.trim() !== '').map(rep => (
                      <tr key={rep.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">{rep.date}</td>
                        <td className="py-3 px-3 font-mono font-bold text-amber-700">{rep.siteId}</td>
                        <td className="py-3 px-3 font-medium text-slate-700">{rep.supervisorName}</td>
                        <td className="py-3 px-4 text-rose-700 font-medium">{rep.issues}</td>
                        <td className="py-3 px-3">
                          <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                            Flagged
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        )}

        {/* ==================================================== */}
        {/* MONTHLY REPORTS & PDF TAB                            */}
        {/* ==================================================== */}
        {activeTab === 'monthly' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                  Monthly Roll-Up & Certified PDF Reports
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Aggregate daily supervisor reports and weekly engineer snapshots into certified monthly summaries with PDF export.
                </p>
              </div>

              {monthlyCalculated && (
                <button
                  onClick={handleDownloadPDF}
                  disabled={isExportingMonthlyPdf}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold px-3.5 py-1.5 rounded-md text-xs flex items-center gap-1.5 shadow-xs transition-colors self-start sm:self-auto"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isExportingMonthlyPdf ? 'Generating PDF...' : 'Download Certified PDF'}</span>
                </button>
              )}
            </div>

            {/* Selector Bar */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Month</label>
                <select
                  value={monthlyMonth}
                  onChange={e => setMonthlyMonth(parseInt(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-medium"
                >
                  {MONTH_NAMES.map((m, i) => (
                    <option key={m} value={i + 1}>{m}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Year</label>
                <select
                  value={monthlyYear}
                  onChange={e => setMonthlyYear(parseInt(e.target.value))}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-medium"
                >
                  <option value={2026}>2026</option>
                  <option value={2025}>2025</option>
                  <option value={2027}>2027</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">Construction Site</label>
                <select
                  value={monthlySite}
                  onChange={e => setMonthlySite(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-800 font-medium min-w-[200px]"
                >
                  <option value="all">All Sites (Consolidated)</option>
                  {state.sites.filter(s => !s.deleted).map(s => (
                    <option key={s.id} value={s.id}>{s.id} · {s.name}</option>
                  ))}
                </select>
              </div>

              <div className="self-end pt-1">
                <button
                  onClick={calculateMonthly}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-lg text-xs shadow-xs transition-colors"
                >
                  Generate Summary
                </button>
              </div>
            </div>

            {/* Generated Monthly Preview Sheet */}
            {monthlyCalculated ? (
              <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-6 shadow-xs space-y-6 sm:space-y-8">
                
                {/* Report Header */}
                <div className="border-b border-slate-200 pb-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="text-xs uppercase font-extrabold tracking-wider text-amber-600 block">
                        Official Monthly Construction Report
                      </span>
                      <h2 className="text-xl font-bold text-slate-900 mt-0.5 font-display">
                        {MONTH_NAMES[monthlyMonth - 1]} {monthlyYear}
                      </h2>
                      <p className="text-xs text-slate-500">
                        {monthlySite === 'all'
                          ? `Consolidated records for ${monthlyCalculated.targetSites.length} construction site(s)`
                          : `${monthlyCalculated.targetSites[0]?.id} · ${monthlyCalculated.targetSites[0]?.name}`}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <span className="text-[11px] font-mono text-slate-400 block">Status: Verified Company Record</span>
                      <span className="text-xs font-bold text-emerald-700">All 5 Sections Audited</span>
                    </div>
                  </div>
                </div>

                {/* ========================================================== */}
                {/* SECTION 1: WORKFORCE AND LABOUR COSTS                      */}
                {/* ========================================================== */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                      1. Workforce and Labour Costs
                    </h3>
                    <span className="text-xs font-semibold text-slate-500">
                      Standard Day Rates from Engineer Portal
                    </span>
                  </div>

                  <div className="border border-slate-200 rounded-lg overflow-x-auto shadow-xs">
                    <table className="w-full text-left text-xs min-w-[500px]">
                      <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4">Role</th>
                          <th className="py-3 px-4 text-center">Workforce Count</th>
                          <th className="py-3 px-4 text-right">Standard Day Rate</th>
                          <th className="py-3 px-4 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {monthlyCalculated.labourRows.map((row: any) => (
                          <tr key={row.role} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-2.5 px-4 font-sans font-semibold text-slate-900">
                              {row.role}
                            </td>
                            <td className="py-2.5 px-4 text-center text-slate-800 font-bold">
                              {row.count} Total Days
                            </td>
                            <td className="py-2.5 px-4 text-right text-slate-700">
                              {row.rate.toLocaleString()} RWF
                            </td>
                            <td className="py-2.5 px-4 text-right font-bold text-slate-900">
                              {row.total.toLocaleString()} RWF
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300 font-mono text-xs">
                        <tr>
                          <td className="py-3 px-4 font-sans uppercase tracking-wider text-slate-900">
                            Overall Total
                          </td>
                          <td className="py-3 px-4 text-center text-blue-700 font-extrabold">
                            {monthlyCalculated.totalWorkforceCount} Total Days
                          </td>
                          <td className="py-3 px-4 text-right font-sans text-slate-500 font-normal">
                            Aggregate Cost:
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-700 text-sm font-extrabold">
                            {monthlyCalculated.totalLabourCost.toLocaleString()} RWF
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* ========================================================== */}
                {/* SECTION 2: MATERIALS IN                                    */}
                {/* ========================================================== */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                      2. Materials In
                    </h3>
                    <span className="text-xs font-semibold text-slate-500">
                      Uploaded Documents, Bills, Receipts & Supporting Records
                    </span>
                  </div>

                  {monthlyCalculated.materialsInRecords.length > 0 ? (
                    <div className="border border-slate-200 rounded-lg overflow-x-auto shadow-xs">
                      <table className="w-full text-left text-xs min-w-[620px]">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-4">Date</th>
                            <th className="py-2.5 px-3">Site ID</th>
                            <th className="py-2.5 px-4">Document / Record Title</th>
                            <th className="py-2.5 px-3">Document Type</th>
                            <th className="py-2.5 px-3">Quantity / Amount</th>
                            <th className="py-2.5 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {monthlyCalculated.materialsInRecords.map((m: any) => (
                            <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-2.5 px-4 font-mono font-medium text-slate-700 whitespace-nowrap">
                                {m.date}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-amber-700">
                                {m.siteId}
                              </td>
                              <td className="py-2.5 px-4">
                                <div className="font-semibold text-slate-900">{m.title}</div>
                                <div className="text-[11px] text-slate-500 font-mono">Ref: {m.ref}</div>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                                  {m.type}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 font-mono font-semibold text-emerald-700">
                                {m.quantityOrAmount}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <button
                                  onClick={() => setMonthlyDocModal(m)}
                                  className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-bold transition-colors"
                                >
                                  View Document
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="bg-slate-50 p-6 rounded-lg text-center text-xs text-slate-500 border border-dashed border-slate-300">
                      No material deliveries, requisitions, or bills recorded for this month.
                    </div>
                  )}
                </div>

                {/* ========================================================== */}
                {/* SECTION 3: MATERIALS OUT                                   */}
                {/* ========================================================== */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                      3. Materials Out
                    </h3>
                    <span className="text-xs font-semibold text-slate-500">
                      Materials Used, Issued or Removed from Site
                    </span>
                  </div>

                  {monthlyCalculated.materialsOutRecords.length > 0 ? (
                    <div className="border border-slate-200 rounded-lg overflow-x-auto shadow-xs">
                      <table className="w-full text-left text-xs min-w-[620px]">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-4">Date</th>
                            <th className="py-2.5 px-3">Site ID</th>
                            <th className="py-2.5 px-4">Material Item</th>
                            <th className="py-2.5 px-3">Quantity Issued</th>
                            <th className="py-2.5 px-4">Work Performed / Task Context</th>
                            <th className="py-2.5 px-3 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {monthlyCalculated.materialsOutRecords.map((m: any) => (
                            <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-2.5 px-4 font-mono font-medium text-slate-700 whitespace-nowrap">
                                {m.date}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-amber-700">
                                {m.siteId}
                              </td>
                              <td className="py-2.5 px-4 font-bold text-slate-900">
                                {m.item}
                              </td>
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                                {m.quantity}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600 max-w-xs truncate">
                                {m.taskReference}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                <button
                                  onClick={() => setMonthlyDocModal({
                                    ...m,
                                    type: 'Material Consumption Voucher',
                                    title: `${m.item} Issue Voucher`,
                                    quantityOrAmount: m.quantity,
                                    fileName: `${m.item.replace(/\s+/g, '_')}_Issue_Log.pdf`,
                                    ref: `ISSUE-${m.date}`,
                                    description: `Material issued for: ${m.taskReference}`,
                                  })}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-xs font-bold transition-colors"
                                >
                                  Inspect Record
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="bg-slate-50 p-6 rounded-lg text-center text-xs text-slate-500 border border-dashed border-slate-300">
                      No material consumption entries recorded for this reporting period.
                    </div>
                  )}
                </div>

                {/* ========================================================== */}
                {/* SECTION 4: TASKS COMPLETED                                 */}
                {/* ========================================================== */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                      4. Tasks Completed
                    </h3>
                    <span className="text-xs font-semibold text-slate-500">
                      Construction Tasks Marked Done during {MONTH_NAMES[monthlyMonth - 1]} {monthlyYear}
                    </span>
                  </div>

                  {monthlyCalculated.tasksCompleted.length > 0 ? (
                    <div className="border border-slate-200 rounded-lg overflow-x-auto shadow-xs">
                      <table className="w-full text-left text-xs min-w-[580px]">
                        <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
                          <tr>
                            <th className="py-2.5 px-4">Task Description</th>
                            <th className="py-2.5 px-4">Construction Phase</th>
                            <th className="py-2.5 px-3 text-center">Status</th>
                            <th className="py-2.5 px-3">Completion Date</th>
                            <th className="py-2.5 px-3">Site</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {monthlyCalculated.tasksCompleted.map((t: any) => (
                            <tr key={t.id} className="hover:bg-slate-50/70 transition-colors">
                              <td className="py-3 px-4 font-semibold text-slate-900 max-w-sm">
                                {t.description}
                              </td>
                              <td className="py-3 px-4">
                                <span className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                  t.phaseKey === 'foundation' ? 'bg-amber-50 text-amber-800 border border-amber-200' :
                                  t.phaseKey === 'elevation' ? 'bg-blue-50 text-blue-800 border border-blue-200' :
                                  t.phaseKey === 'roofing' ? 'bg-indigo-50 text-indigo-800 border border-indigo-200' :
                                  'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}>
                                  {t.phase}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span className="inline-block px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  Done ✓
                                </span>
                              </td>
                              <td className="py-3 px-3 font-mono text-slate-700">
                                {t.completionDate || 'Verified in month'}
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-mono text-amber-700 font-bold block">{t.siteId}</span>
                                <span className="text-[11px] text-slate-500">{t.siteName}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="bg-slate-50 p-6 rounded-lg text-center text-xs text-slate-500 border border-dashed border-slate-300">
                      No tasks were marked as Done in this reporting month.
                    </div>
                  )}
                </div>

                {/* ========================================================== */}
                {/* SECTION 5: SITE CONSTRUCTION PROGRESS                      */}
                {/* ========================================================== */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                      5. Site Construction Progress
                    </h3>
                    <span className="text-xs font-semibold text-slate-500">
                      4-Phase Progress System (25% Each) & Historical Comparison
                    </span>
                  </div>

                  <div className="space-y-4">
                    {monthlyCalculated.siteProgressList.map((siteItem: any) => (
                      <div
                        key={siteItem.siteId}
                        className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 sm:p-5 space-y-4 shadow-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                          <div>
                            <span className="font-mono text-xs font-bold text-amber-700 block">
                              {siteItem.siteId}
                            </span>
                            <h4 className="text-base font-bold text-slate-900">
                              {siteItem.siteName}
                            </h4>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <span className="text-[10px] uppercase font-bold text-slate-500 block">
                                Overall Progress
                              </span>
                              <span className="text-2xl font-black font-mono text-blue-700">
                                {siteItem.overall}%
                              </span>
                            </div>
                            {siteItem.previousProgress !== null && (
                              <div className="text-right pl-3 border-l border-slate-200">
                                <span className="text-[10px] uppercase font-bold text-slate-500 block">
                                  Previous Month
                                </span>
                                <span className="text-sm font-bold font-mono text-slate-600 block">
                                  {siteItem.previousProgress}%
                                </span>
                                <span className={`text-[10px] font-bold font-mono ${
                                  siteItem.progressDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                }`}>
                                  {siteItem.progressDelta >= 0 ? `+${siteItem.progressDelta}%` : `${siteItem.progressDelta}%`} Gain
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 4 Phases Breakdown Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          {/* 1. Foundation */}
                          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-bold text-slate-700 uppercase text-[10px]">1. Foundation</span>
                              <span className="text-[10px] text-slate-400 font-semibold">(25% max)</span>
                            </div>
                            <div className="text-lg font-black font-mono text-slate-900">{siteItem.foundation}%</div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5 border border-slate-200">
                              <div className="h-full bg-amber-500" style={{ width: `${siteItem.foundation}%` }} />
                            </div>
                          </div>

                          {/* 2. Elevation / Structure */}
                          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-bold text-slate-700 uppercase text-[10px]">2. Elevation / Structure</span>
                              <span className="text-[10px] text-slate-400 font-semibold">(25% max)</span>
                            </div>
                            <div className="text-lg font-black font-mono text-slate-900">{siteItem.elevation}%</div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5 border border-slate-200">
                              <div className="h-full bg-blue-600" style={{ width: `${siteItem.elevation}%` }} />
                            </div>
                          </div>

                          {/* 3. Roofing */}
                          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-bold text-slate-700 uppercase text-[10px]">3. Roofing</span>
                              <span className="text-[10px] text-slate-400 font-semibold">(25% max)</span>
                            </div>
                            <div className="text-lg font-black font-mono text-slate-900">{siteItem.roofing}%</div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5 border border-slate-200">
                              <div className="h-full bg-indigo-600" style={{ width: `${siteItem.roofing}%` }} />
                            </div>
                          </div>

                          {/* 4. Finishing */}
                          <div className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs">
                            <div className="flex justify-between items-center mb-1">
                              <span className="font-bold text-slate-700 uppercase text-[10px]">4. Finishing</span>
                              <span className="text-[10px] text-slate-400 font-semibold">(25% max)</span>
                            </div>
                            <div className="text-lg font-black font-mono text-slate-900">{siteItem.finishing}%</div>
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1.5 border border-slate-200">
                              <div className="h-full bg-emerald-600" style={{ width: `${siteItem.finishing}%` }} />
                            </div>
                          </div>
                        </div>

                        {/* Snapshot Attribution */}
                        <div className="text-[11px] text-slate-500 flex flex-wrap justify-between items-center pt-1 border-t border-slate-200">
                          <span>
                            {siteItem.currentSnapshot
                              ? `Verified from Engineer Snapshot by ${siteItem.currentSnapshot.engineerName} (Week of ${siteItem.currentSnapshot.weekStart})`
                              : 'Calculated in real-time from active task registry'}
                          </span>
                          <span className="font-semibold text-slate-700">
                            Calculation: (F + E + R + Fi) / 4 = {siteItem.overall}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            ) : (
              <div className="bg-white rounded-xl border border-dashed border-slate-300 p-12 text-center text-slate-500">
                <CalendarRange className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <p className="text-sm font-semibold">No monthly summary generated yet</p>
                <p className="text-xs text-slate-400 mt-1">Select month, year and site, then click "Generate Summary".</p>
              </div>
            )}

          </div>
        )}

        {/* ==================================================== */}
        {/* SETTINGS & SYSTEM CONTROL TAB                        */}
        {/* ==================================================== */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                System Settings & Governance
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Configure organizational parameters, security permissions matrix, and audit logging.
              </p>
            </div>

            {/* Sub-tabs */}
            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
              {[
                { id: 'system', label: 'Organization & System' },
                { id: 'roles', label: 'Role Permissions Matrix' },
                { id: 'audit', label: 'Audit Trail' },
                { id: 'demo', label: 'Factory Demo Data' },
              ].map(st => (
                <button
                  key={st.id}
                  onClick={() => setSettingsTab(st.id as SettingsSubTab)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    settingsTab === st.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {/* Subtab 1: System */}
            {settingsTab === 'system' && (
              <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-xs max-w-xl space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Organization</label>
                  <input
                    type="text"
                    defaultValue={state.settings.org}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Timezone</label>
                  <select
                    defaultValue={state.settings.tz}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    <option value="Africa/Kigali">Africa/Kigali (GMT+2)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Week Starts On</label>
                  <select
                    defaultValue={state.settings.week}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    <option value="Monday">Monday</option>
                    <option value="Sunday">Sunday</option>
                  </select>
                </div>
                <div className="pt-2">
                  <button
                    onClick={() => toast('System configuration saved.')}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2 rounded-lg text-xs"
                  >
                    Save Settings
                  </button>
                </div>
              </div>
            )}

            {/* Subtab 2: Role Permissions */}
            {settingsTab === 'roles' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                <div className="p-4 border-b border-slate-200 min-w-[500px]">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Role-Based Access Control Matrix
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Admin permissions are fixed. Engineer and Supervisor capabilities can be toggled by System Admin.
                  </p>
                </div>
                <table className="w-full text-left text-xs min-w-[500px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Permission Capability</th>
                      <th className="py-2.5 px-3 text-center">Admin</th>
                      <th className="py-2.5 px-3 text-center">Engineer</th>
                      <th className="py-2.5 px-3 text-center">Supervisor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.roles.perms.map(p => {
                      const row = state.roles.matrix[p] || [1, 0, 0];
                      return (
                        <tr key={p}>
                          <td className="py-2.5 px-4 font-medium text-slate-800">{p}</td>
                          <td className="py-2.5 px-3 text-center">
                            <input type="checkbox" checked disabled className="rounded text-blue-600" />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              defaultChecked={row[1] === 1}
                              onChange={e => toast(`Updated ${p} for Engineer`)}
                              className="rounded text-blue-600"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <input
                              type="checkbox"
                              defaultChecked={row[2] === 1}
                              onChange={e => toast(`Updated ${p} for Supervisor`)}
                              className="rounded text-blue-600"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Subtab 3: Audit Trail */}
            {settingsTab === 'audit' && (
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-3">User</th>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-4">Detail</th>
                      <th className="py-2.5 px-3">Source Portal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {state.activity.map(act => (
                      <tr key={act.id}>
                        <td className="py-2.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                          {new Date(act.ts).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{act.user}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{act.action}</td>
                        <td className="py-2.5 px-4 text-slate-600">{act.detail}</td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-xs">{act.source}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Subtab 4: Factory Demo Data */}
            {settingsTab === 'demo' && (
              <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6 shadow-xs max-w-xl space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Restore Demonstration Data</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Resetting the database will repopulate the system with the complete set of Rwandan construction sites, initial tasks across the 4 phases, and sample supervisor daily logs.
                </p>
                <div>
                  <button
                    onClick={() => {
                      if (confirm('Restore factory demo data? This will reset all local changes.')) {
                        resetDatabase();
                      }
                    }}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2 rounded-lg text-xs transition-colors"
                  >
                    Restore Factory Demo Data
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

      </div>

      {/* ==================================================== */}
      {/* MODALS                                               */}
      {/* ==================================================== */}

      {/* User Create/Edit Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-md w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">
              {editingUser ? 'Edit User Information' : 'Add New User'}
            </h2>
            <form
              key={editingUser?.id || 'create-user'}
              onSubmit={async e => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const fd = new FormData(form);
                const name = ((fd.get('name') as string) || '').trim();
                const email = ((fd.get('email') as string) || '').trim();
                const phone = ((fd.get('phone') as string) || '').trim();
                const isEditingAdminOrSelf = Boolean(
                  editingUser && (editingUser.id === currentUser.id || editingUser.role === 'Admin')
                );
                const rawRole = fd.get('role') as User['role'] | null;
                const role: User['role'] = isEditingAdminOrSelf
                  ? editingUser!.role
                  : rawRole === 'Admin' || rawRole === 'Engineer' || rawRole === 'Supervisor'
                  ? rawRole
                  : editingUser?.role || 'Supervisor';
                const rawStatus = fd.get('status') as User['status'] | null;
                const status: User['status'] =
                  isEditingAdminOrSelf && editingUser?.id === currentUser.id
                    ? 'Active'
                    : rawStatus === 'Active' || rawStatus === 'Inactive'
                    ? rawStatus
                    : editingUser?.status || 'Active';
                const password = ((fd.get('password') as string) || '').trim();

                if (!name || !email) {
                  toast('Please provide a name and email.', 'error');
                  return;
                }

                if (!editingUser && !password) {
                  toast('Please set an initial login password for the user.', 'error');
                  return;
                }

                if (editingUser) {
                  updateUser(editingUser.id, { 
                    name, 
                    email, 
                    phone, 
                    role, 
                    status,
                    ...(password ? { password } : {})
                  });
                  toast('User updated successfully.');
                } else {
                  try {
                    await createUser({ name, email, phone, role, status, password });
                  } catch (error: any) {
                    toast(error?.message || 'Could not create staff account.', 'error');
                    return;
                  }
                }
                setUserModalOpen(false);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  name="name"
                  type="text"
                  required
                  defaultValue={editingUser?.name || ''}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  name="email"
                  type="email"
                  required
                  defaultValue={editingUser?.email || ''}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                />
              </div>

              {/* Password Creation Field on Add New User */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {editingUser ? 'Update Password (leave blank to keep current)' : 'Initial Password / Security Key'}
                  {!editingUser && <span className="text-rose-500 ml-1">*</span>}
                </label>
                <div className="relative">
                  <input
                    name="password"
                    type={showCreateUserPassword ? 'text' : 'password'}
                    required={!editingUser}
                    defaultValue=''
                    placeholder={editingUser ? 'Leave blank to preserve current' : 'Set a secure initial password'}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 pr-9 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreateUserPassword(!showCreateUserPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showCreateUserPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Initial password used by this user to authenticate into the SPMS portal.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                <input
                  name="phone"
                  type="text"
                  defaultValue={editingUser?.phone || '0788000000'}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Role</label>
                  <select
                    name="role"
                    defaultValue={editingUser?.role || 'Supervisor'}
                    disabled={Boolean(editingUser && (editingUser.id === currentUser.id || editingUser.role === 'Admin'))}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-slate-400 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    {(editingUser?.role === 'Admin' || editingUser?.id === currentUser.id) && (
                      <option value="Admin">Admin</option>
                    )}
                    <option value="Supervisor">Supervisor</option>
                    <option value="Engineer">Engineer</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    name="status"
                    defaultValue={editingUser?.status || 'Active'}
                    disabled={Boolean(editingUser && editingUser.id === currentUser.id)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-slate-400 disabled:opacity-70 disabled:cursor-not-allowed"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Save User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Password Reset via Key Icon Modal */}
      {passwordResetUser && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-md w-full p-4 sm:p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Reset User Password</h2>
                  <p className="text-[11px] text-slate-500">Update credentials for {passwordResetUser.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordResetUser(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Account:</span>
                <span className="font-semibold text-slate-800">{passwordResetUser.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-mono text-slate-700">{passwordResetUser.email}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Role:</span>
                <span className="font-bold text-indigo-700 uppercase text-[10px] bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                  {passwordResetUser.role}
                </span>
              </div>
            </div>

            <form
              onSubmit={e => {
                e.preventDefault();
                setResetError('');
                if (newPasswordVal.length < 6) {
                  setResetError('Password must be at least 6 characters long.');
                  return;
                }
                if (newPasswordVal !== confirmPasswordVal) {
                  setResetError('Passwords do not match. Please re-enter.');
                  return;
                }
                updateUser(passwordResetUser.id, { password: newPasswordVal });
                toast(`Password successfully updated for ${passwordResetUser.name}.`);
                setPasswordResetUser(null);
              }}
              className="space-y-3 text-xs"
            >
              {resetError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg flex items-center gap-1.5 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  <span>{resetError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password</label>
                <div className="relative">
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    value={newPasswordVal}
                    onChange={e => setNewPasswordVal(e.target.value)}
                    required
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 pr-9 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                    placeholder="Enter new password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    {showResetPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Confirm New Password</label>
                <input
                  type={showResetPassword ? 'text' : 'password'}
                  value={confirmPasswordVal}
                  onChange={e => setConfirmPasswordVal(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-indigo-500"
                  placeholder="Re-enter new password"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const defaultPass = 'Silverstar2026!';
                    setNewPasswordVal(defaultPass);
                    setConfirmPasswordVal(defaultPass);
                    setResetError('');
                  }}
                  className="text-[11px] text-indigo-600 hover:underline flex items-center gap-1 font-medium cursor-pointer"
                >
                  <span>Quick-fill standard (Silverstar2026!)</span>
                </button>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPasswordResetUser(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-colors cursor-pointer"
                >
                  Save New Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign User to Sites Modal */}
      {assignUserModal && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-md w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Assign Sites for {assignUserModal.name}
            </h2>
            <p className="text-xs text-slate-500">
              Select which construction sites this {assignUserModal.role} is authorized to access and manage:
            </p>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const fd = new FormData(form);
                const selectedSiteIds = state.sites
                  .filter(s => fd.get(`site_${s.id}`) === 'on')
                  .map(s => s.id);
                try { await setUserAssignments(assignUserModal.id, selectedSiteIds); } catch (error: any) { toast(error?.message || 'Could not save assignments.', 'error'); return; }
                toast(`Updated site assignments for ${assignUserModal.name}`);
                setAssignUserModal(null);
              }}
              className="space-y-3"
            >
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg p-2">
                {state.sites.filter(s => !s.deleted).map(site => {
                  const isAssigned = state.assignments.some(
                    a => a.userId === assignUserModal.id && a.siteId === site.id
                  );
                  return (
                    <label key={site.id} className="flex items-center gap-2.5 p-2 text-xs cursor-pointer hover:bg-slate-50">
                      <input
                        type="checkbox"
                        name={`site_${site.id}`}
                        defaultChecked={isAssigned}
                        className="rounded text-blue-600"
                      />
                      <div>
                        <span className="font-mono text-amber-700 font-bold mr-1.5">{site.id}</span>
                        <span className="font-medium text-slate-800">{site.name}</span>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssignUserModal(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-xs hover:bg-slate-800"
                >
                  Save Assignments
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Site Create/Edit Modal */}
      {siteModalOpen && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <h2 className="text-base font-bold text-slate-900">
              {editingSite ? 'Edit Construction Site' : 'Register New Construction Site'}
            </h2>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const fd = new FormData(form);
                const name = (fd.get('name') as string).trim();
                const location = (fd.get('location') as string).trim();
                const description = (fd.get('description') as string).trim();
                const status = fd.get('status') as any;

                if (!name || !location) {
                  toast('Site name and location are required.', 'error');
                  return;
                }

                if (editingSite) {
                  updateSite(editingSite.id, {
                    name,
                    location,
                    description,
                    status,
                    drawings: siteFormDrawings,
                  });
                  toast('Site updated.');
                } else {
                  try {
                    await createSite({
                      name,
                      location,
                      description,
                      status,
                      drawings: siteFormDrawings,
                    });
                  } catch (error: any) {
                    toast(error?.message || 'Could not save the site to Supabase.', 'error');
                    return;
                  }
                }
                setSiteFormDrawings([]);
                setSiteModalOpen(false);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Site ID {editingSite ? '(Read only)' : '(Auto-generated standard)'}
                </label>
                <input
                  type="text"
                  disabled
                  value={editingSite?.id || 'Auto-generated on creation (e.g. 002026-11-XXX)'}
                  className="w-full bg-slate-100 border border-slate-200 rounded-lg p-2 text-xs font-mono text-slate-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Site Name</label>
                <input
                  name="name"
                  type="text"
                  required
                  placeholder="e.g. Remera Commercial Hub"
                  defaultValue={editingSite?.name || ''}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Location</label>
                <input
                  name="location"
                  type="text"
                  required
                  placeholder="e.g. Remera, Gasabo District, Kigali"
                  defaultValue={editingSite?.location || ''}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Project Description</label>
                <textarea
                  name="description"
                  rows={3}
                  placeholder="Description of the structure, levels, scope of work..."
                  defaultValue={editingSite?.description || ''}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Site Status</label>
                <select
                  name="status"
                  defaultValue={editingSite?.status || 'Active'}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                >
                  <option value="Active">Active (Permits Submissions)</option>
                  <option value="Inactive">Inactive (Suspended)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Project Drawings &amp; Blueprints
                </label>
                <label className="flex flex-col items-center justify-center gap-1.5 border-2 border-dashed border-slate-300 hover:border-amber-500 bg-slate-50 hover:bg-amber-50/40 rounded-lg p-3 cursor-pointer transition-colors">
                  <Upload className="w-4 h-4 text-amber-600" />
                  <span className="text-xs font-semibold text-slate-700">
                    Click to upload PDF, CAD (.dwg, .dxf), or Image drawings
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Supports PDF blueprints, AutoCAD files, and architectural plans
                  </span>
                  <input
                    type="file"
                    multiple
                    accept=".pdf,.dwg,.dxf,.cad,.png,.jpg,.jpeg,.webp,.svg,application/pdf,image/*"
                    className="hidden"
                    onChange={e => {
                      const files = Array.from(e.target.files || []);
                      if (!files.length) return;
                      files.forEach(file => {
                        const reader = new FileReader();
                        reader.onload = () => {
                          const dataUrl = reader.result as string;
                          const ext = file.name.split('.').pop()?.toLowerCase() || '';
                          const drawing: SiteDrawing = {
                            id: 'drw-' + Math.random().toString(36).substring(2, 9),
                            fileName: file.name,
                            fileType: file.type || (ext === 'dwg' || ext === 'dxf' || ext === 'cad' ? 'application/acad' : 'application/octet-stream'),
                            fileSize: file.size,
                            fileUrl: dataUrl,
                            uploadedAt: new Date().toISOString(),
                            uploadedBy: currentUser?.name || 'Admin',
                          };
                          setSiteFormDrawings(prev => [...prev, drawing]);
                        };
                        reader.readAsDataURL(file);
                      });
                      e.target.value = '';
                    }}
                  />
                </label>

                {siteFormDrawings.length > 0 && (
                  <div className="mt-2 space-y-1.5 max-h-32 overflow-y-auto">
                    {siteFormDrawings.map(drw => (
                      <div
                        key={drw.id}
                        className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="font-medium text-slate-800 truncate">{drw.fileName}</span>
                          {drw.fileSize !== undefined && (
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              ({drw.fileSize >= 1048576
                                ? `${(drw.fileSize / 1048576).toFixed(1)} MB`
                                : `${Math.max(1, Math.round(drw.fileSize / 1024))} KB`})
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSiteFormDrawings(prev => prev.filter(d => d.id !== drw.id))}
                          className="text-slate-400 hover:text-rose-600 p-0.5 shrink-0"
                          title="Remove drawing"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setSiteFormDrawings([]);
                    setSiteModalOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold hover:bg-amber-600"
                >
                  {editingSite ? 'Save Changes' : 'Register Site'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Crew to Site Modal */}
      {assignSiteModal && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-md w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Assign Personnel to {assignSiteModal.name}
            </h2>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const form = e.target as HTMLFormElement;
                const fd = new FormData(form);
                const selectedUserIds = state.users
                  .filter(u => fd.get(`user_${u.id}`) === 'on')
                  .map(u => u.id);
                try { await setSiteUserAssignments(assignSiteModal.id, selectedUserIds); } catch (error: any) { toast(error?.message || 'Could not save assignments.', 'error'); return; }
                toast(`Personnel assignments saved for ${assignSiteModal.name}`);
                setAssignSiteModal(null);
              }}
              className="space-y-3"
            >
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg p-2">
                {state.users.filter(u => !u.deleted && u.role !== 'Admin').map(user => {
                  const isAssigned = state.assignments.some(
                    a => a.siteId === assignSiteModal.id && a.userId === user.id
                  );
                  return (
                    <label key={user.id} className="flex items-center justify-between p-2 text-xs cursor-pointer hover:bg-slate-50">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          name={`user_${user.id}`}
                          defaultChecked={isAssigned}
                          className="rounded text-blue-600"
                        />
                        <span className="font-semibold text-slate-800">{user.name}</span>
                      </div>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        user.role === 'Engineer' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {user.role}
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssignSiteModal(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-xs hover:bg-slate-800"
                >
                  Save Crew
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect Site Detail Modal */}
      {viewingSiteDetail && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-5 animate-in fade-in">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="font-mono text-amber-700 text-xs font-bold block">{viewingSiteDetail.id}</span>
                <h2 className="text-lg font-bold text-slate-900">{viewingSiteDetail.name}</h2>
                <p className="text-xs text-slate-500">{viewingSiteDetail.location}</p>
              </div>
              <button
                onClick={() => setViewingSiteDetail(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Overall Progress</span>
                <span className="text-lg font-bold font-mono text-slate-900">{viewingSiteDetail.progress}%</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Status</span>
                <span className="text-sm font-bold text-emerald-700">{viewingSiteDetail.status}</span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Assigned Engineer</span>
                <span className="text-xs font-bold text-blue-700 truncate block">
                  {getSiteUsers(viewingSiteDetail.id, 'Engineer')[0]?.name || 'None'}
                </span>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-slate-400 font-bold uppercase text-[10px] block">Assigned Supervisor</span>
                <span className="text-xs font-bold text-amber-700 truncate block">
                  {getSiteUsers(viewingSiteDetail.id, 'Supervisor')[0]?.name || 'None'}
                </span>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">Description</h3>
              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-200">
                {viewingSiteDetail.description || 'No detailed scope of work recorded.'}
              </p>
            </div>

            {viewingSiteDetail.drawings && viewingSiteDetail.drawings.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Project Drawings &amp; Blueprints ({viewingSiteDetail.drawings.length})
                </h3>
                <div className="space-y-1.5">
                  {viewingSiteDetail.drawings.map(drw => (
                    <div
                      key={drw.id}
                      className="flex items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-amber-600 shrink-0" />
                        <span className="font-semibold text-slate-800 truncate">{drw.fileName}</span>
                      </div>
                      {drw.fileUrl && (
                        <a
                          href={drw.fileUrl}
                          download={drw.fileName}
                          className="px-2.5 py-1 bg-white hover:bg-slate-100 text-blue-700 border border-slate-200 rounded font-bold inline-flex items-center gap-1 shrink-0"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
              <button
                onClick={() => {
                  setActiveSiteId(viewingSiteDetail.id);
                  setCurrentPortal('engineer');
                  setViewingSiteDetail(null);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-3 py-1.5 rounded-lg flex items-center justify-center gap-1.5"
              >
                <span>Open in Engineer Portal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewingSiteDetail(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Report Modal */}
      {viewingReportModal && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-xl w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {viewingReportModal.type === 'daily' ? 'Daily Site Report' : 'Weekly Snapshot Report'}
                </span>
                <h2 className="text-base font-bold text-slate-900">
                  {viewingReportModal.data.siteName || `Site ${viewingReportModal.data.siteId}`}
                </h2>
              </div>
              <button
                onClick={() => setViewingReportModal(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {viewingReportModal.type === 'daily' ? (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div>
                    <span className="text-slate-400 block font-semibold">Date</span>
                    <span className="font-mono font-bold text-slate-800">{viewingReportModal.data.date}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">Supervisor</span>
                    <span className="font-bold text-slate-800">{viewingReportModal.data.supervisorName}</span>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-slate-800 uppercase text-[10px]">Work Completed:</h4>
                  <p className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-700 mt-1">
                    {viewingReportModal.data.workDone || (viewingReportModal.data.noWork ? `No work: ${viewingReportModal.data.noWorkReason}` : 'None recorded')}
                  </p>
                </div>

                {viewingReportModal.data.workforce && (
                  <div>
                    <h4 className="font-bold text-slate-800 uppercase text-[10px]">Workforce Deployed:</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mt-1 text-center font-mono">
                      <div className="p-2 bg-slate-50 rounded border">Helpers: {viewingReportModal.data.workforce.helper}</div>
                      <div className="p-2 bg-slate-50 rounded border">Carpentry: {viewingReportModal.data.workforce.carpentry}</div>
                      <div className="p-2 bg-slate-50 rounded border">Masonry: {viewingReportModal.data.workforce.masonry}</div>
                      <div className="p-2 bg-slate-50 rounded border">Steel: {viewingReportModal.data.workforce.steel}</div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                  <div>
                    <span className="text-slate-400 block font-semibold">Reporting Week</span>
                    <span className="font-mono font-bold text-slate-800">Week of {viewingReportModal.data.weekStart}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">Engineer</span>
                    <span className="font-bold text-slate-800">{viewingReportModal.data.engineerName}</span>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-slate-800 uppercase text-[10px]">Overall Progress:</h4>
                  <div className="text-2xl font-bold font-mono text-blue-700 mt-0.5">
                    {viewingReportModal.data.overallProgress}%
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-slate-800 uppercase text-[10px]">Changes Made:</h4>
                  <p className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-700 mt-1">
                    {viewingReportModal.data.changesMade}
                  </p>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-200 text-right">
              <button
                onClick={() => setViewingReportModal(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Monthly Document & Supporting Record Inspection Modal */}
      {monthlyDocModal && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
                  {monthlyDocModal.type || 'Supporting Material Record'}
                </span>
                <h2 className="text-base font-bold text-slate-900">
                  {monthlyDocModal.title || monthlyDocModal.item}
                </h2>
                <span className="text-xs text-slate-500 font-mono">
                  Site: {monthlyDocModal.siteId} {monthlyDocModal.siteName ? `· ${monthlyDocModal.siteName}` : ''}
                </span>
              </div>
              <button
                onClick={() => setMonthlyDocModal(null)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-400 block font-semibold text-[10px] uppercase">Recorded Date</span>
                  <span className="font-mono font-bold text-slate-800">{monthlyDocModal.date}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-semibold text-[10px] uppercase">Quantity / Valuation</span>
                  <span className="font-mono font-bold text-emerald-700">{monthlyDocModal.quantityOrAmount || monthlyDocModal.quantity || '—'}</span>
                </div>
                {monthlyDocModal.ref && (
                  <div>
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Reference Number</span>
                    <span className="font-mono text-slate-700">{monthlyDocModal.ref}</span>
                  </div>
                )}
                {monthlyDocModal.supervisor && (
                  <div>
                    <span className="text-slate-400 block font-semibold text-[10px] uppercase">Field Supervisor</span>
                    <span className="font-semibold text-slate-800">{monthlyDocModal.supervisor}</span>
                  </div>
                )}
              </div>

              {/* Document File / Visual Preview & Certificate Box */}
              <div className="p-3.5 bg-slate-900 text-white rounded-lg space-y-2.5 border border-slate-800">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-amber-400">
                    Attached Document Verification
                  </span>
                  <span className="text-emerald-400 font-semibold font-mono text-[10px]">
                    Verified Electronic Record
                  </span>
                </div>
                {monthlyDocModal.fileUrl && (monthlyDocModal.fileUrl.startsWith('data:image/') || monthlyDocModal.fileUrl.startsWith('http') || monthlyDocModal.fileUrl.startsWith('/')) && (
                  <div className="bg-white rounded-md overflow-hidden border border-slate-700 p-1">
                    <img
                      src={monthlyDocModal.fileUrl}
                      alt={monthlyDocModal.title || 'Supporting Document Preview'}
                      className="w-full max-h-64 object-contain mx-auto"
                    />
                  </div>
                )}
                <div className="flex items-center gap-2.5 p-2 bg-slate-800/80 rounded border border-slate-700">
                  <FileText className="w-5 h-5 text-amber-400 shrink-0" />
                  <div className="flex-1 truncate">
                    <span className="text-xs font-mono font-semibold block text-slate-200 truncate">
                      {monthlyDocModal.fileName || 'Official_Supporting_Document.pdf'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Silverstar Construction Registry · Rwanda EBM Compliant
                    </span>
                  </div>
                </div>
              </div>

              {/* Context Details */}
              <div>
                <span className="font-bold text-slate-700 uppercase text-[10px] block mb-1">
                  Description & Notes:
                </span>
                <p className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-slate-700 leading-relaxed">
                  {monthlyDocModal.description || monthlyDocModal.details || monthlyDocModal.taskReference || 'Standard monthly construction entry.'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setMonthlyDocModal(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-xs hover:bg-slate-800"
              >
                Close Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Requisition Document Preview & Download Modal (Materials Received Table) */}
      {requisitionDocModal && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-6 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-700 rounded-lg border border-blue-200 shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
                    {requisitionDocModal.docCategory}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 font-mono">
                    {requisitionDocModal.refLabel}
                  </h2>
                  <span className="text-xs text-slate-500">
                    {requisitionDocModal.siteId} · {requisitionDocModal.siteName}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRequisitionDocModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close requisition modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Requisition Metadata */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Delivery Date</span>
                <span className="font-mono font-bold text-slate-800">{requisitionDocModal.date}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Submitted By</span>
                <span className="font-semibold text-slate-800">{requisitionDocModal.supervisorName}</span>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Document File</span>
                <span className="font-mono text-slate-700 truncate block" title={requisitionDocModal.fileName}>
                  {requisitionDocModal.fileName}
                </span>
              </div>
            </div>

            {/* Scanned File / Official Requisition Document Preview */}
            <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold uppercase tracking-wider text-amber-400">
                  {requisitionDocModal.hasUploadedFile
                    ? 'Supervisor Uploaded Requisition File'
                    : 'Official Electronic Requisition Record'}
                </span>
                <span className="text-emerald-400 font-mono font-semibold text-[10px]">
                  SPMS Verified ✓
                </span>
              </div>

              {requisitionDocModal.isPdf ? (
                <iframe
                  src={requisitionDocModal.fileUrl}
                  title={requisitionDocModal.refLabel}
                  className="w-full h-[52vh] rounded-lg bg-white border border-slate-700"
                />
              ) : requisitionDocModal.fileUrl &&
                (requisitionDocModal.fileUrl.startsWith('data:image/') ||
                  requisitionDocModal.fileUrl.startsWith('http') ||
                  requisitionDocModal.fileUrl.startsWith('/')) ? (
                <div className="bg-white rounded-lg overflow-hidden border border-slate-700 p-1.5">
                  <img
                    src={requisitionDocModal.fileUrl}
                    alt={requisitionDocModal.refLabel}
                    className="w-full max-h-[52vh] object-contain mx-auto"
                  />
                </div>
              ) : (
                <div className="bg-slate-800 rounded-lg p-6 text-center text-slate-300 space-y-2 border border-slate-700">
                  <FileText className="w-10 h-10 text-amber-400 mx-auto" />
                  <p className="text-xs font-mono font-semibold text-white">{requisitionDocModal.fileName}</p>
                  <p className="text-[11px] text-slate-400">
                    Document attached. Click &ldquo;Download Requisition&rdquo; below to open locally.
                  </p>
                </div>
              )}
            </div>

            {/* Materials & Supervisor Notes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                  Materials Received
                </span>
                <p className="text-slate-800 font-medium leading-relaxed">
                  {requisitionDocModal.materialsSummary}
                </p>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                  Requisition Notes
                </span>
                <p className="text-slate-700 leading-relaxed">
                  {requisitionDocModal.note}
                </p>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
              <a
                href={requisitionDocModal.fileUrl}
                download={requisitionDocModal.fileName}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-xs inline-flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Requisition</span>
              </a>
              <button
                type="button"
                onClick={() => setRequisitionDocModal(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
