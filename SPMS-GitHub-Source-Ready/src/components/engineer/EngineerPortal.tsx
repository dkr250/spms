import React, { useState, useMemo } from 'react';
import { useSPMS } from '../../context/SPMSContext';
import { 
  PHASES_CONFIG, 
  ROLE_LABELS, 
  calculatePhaseProgress, 
  calculateOverallProgress 
} from '../../services/store';
import {
  generateSampleRequisitionSvg,
  generateSampleEbmInvoiceSvg
} from '../../services/photoData';
import { 
  PhaseKey, 
  TaskStatus, 
  PhaseState, 
  WeeklyTask, 
  DailyReport, 
  LabourRate,
  ConstructionSite,
  SiteDrawing,
  ReportPhoto,
  WeeklySnapshot
} from '../../types';
import { formatFileSize } from '../../services/supabaseStorage';
import { 
  Building2, 
  Compass, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  CheckCircle2, 
  Clock, 
  PauseCircle, 
  Send, 
  Calendar, 
  DollarSign, 
  History, 
  Check, 
  ArrowLeft,
  FileCheck,
  FileText,
  Edit2,
  Trash2,
  AlertCircle,
  Download,
  ShieldCheck,
  Camera,
  Image,
  Layers,
  Package,
  FileSpreadsheet,
  Eye,
  CalendarRange,
  Printer,
  Award,
  Lock,
  X
} from 'lucide-react';
import { jsPDF } from 'jspdf';

type EngineerViewMode = 'dashboard' | 'site' | 'report' | 'rates' | 'snapshots';

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

let cachedSilverstarLogo: { dataUrl: string; width: number; height: number } | null = null;

const loadSilverstarLogo = async (): Promise<{ dataUrl: string; width: number; height: number } | null> => {
  if (cachedSilverstarLogo) return cachedSilverstarLogo;
  const candidateUrls = [
    '/assets/aistudio/WhatsApp_Image_2026-10-26_at_4.05.22_PM_cc30f6f7.jpeg',
    '/silverstar-logo.jpeg',
    '/silverstar-logo.png',
  ];

  for (const url of candidateUrls) {
    try {
      const loaded = await new Promise<{ dataUrl: string; width: number; height: number } | null>((resolve) => {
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
        cachedSilverstarLogo = loaded;
        return loaded;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
};

const getTodayLocalIso = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const addIsoDays = (iso: string, days: number): string => {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return iso;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
};

const diffIsoDays = (fromIso: string, toIso: string): number => {
  const a = fromIso.split('-').map(Number);
  const b = toIso.split('-').map(Number);
  if (a.length !== 3 || b.length !== 3 || a.some(isNaN) || b.some(isNaN)) return 0;
  const aMs = Date.UTC(a[0], a[1] - 1, a[2]);
  const bMs = Date.UTC(b[0], b[1] - 1, b[2]);
  return Math.round((bMs - aMs) / 86400000);
};

const getTaskDeadlineBadge = (
  task: WeeklyTask
): { label: string; className: string; dateLabel: string; daysLeft: number } | null => {
  if (!task.startDate || !task.endDate) return null;
  const fmtShort = (ymd: string) => {
    const [y, m, d] = ymd.split('-').map(Number);
    if (!y || !m || !d) return ymd;
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  };
  const dateLabel = `${fmtShort(task.startDate)} – ${fmtShort(task.endDate)}`;
  const todayIso = getTodayLocalIso();
  const daysLeft = diffIsoDays(todayIso, task.endDate);

  if (task.status === 'done') {
    return {
      label: 'Completed',
      className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      dateLabel,
      daysLeft,
    };
  }
  if (daysLeft === 0) {
    return {
      label: 'Due today',
      className: 'bg-amber-100 text-amber-800 border-amber-300',
      dateLabel,
      daysLeft,
    };
  }
  if (daysLeft === 1) {
    return {
      label: '1 day left',
      className: 'bg-amber-50 text-amber-700 border-amber-200',
      dateLabel,
      daysLeft,
    };
  }
  if (daysLeft > 1) {
    return {
      label: `${daysLeft} days left`,
      className:
        daysLeft <= 3
          ? 'bg-amber-50 text-amber-700 border-amber-200'
          : 'bg-blue-50 text-blue-700 border-blue-200',
      dateLabel,
      daysLeft,
    };
  }
  const overdue = Math.abs(daysLeft);
  return {
    label: overdue === 1 ? '1 day overdue' : `${overdue} days overdue`,
    className: 'bg-rose-100 text-rose-800 border-rose-200',
    dateLabel,
    daysLeft,
  };
};

export const EngineerPortal: React.FC = () => {
  const {
    state,
    currentUser,
    setCurrentPortal,
    activeSiteId,
    setActiveSiteId,
    selectedDate,
    setSelectedDate,
    authorizedSites,
    activeSite,
    getSiteUsers,
    getSiteTasks,
    getSiteReports,
    getSiteInstructions,
    addWeeklyTask,
    updateTaskStatus,
    updateTaskTitle,
    updateTaskDates,
    updateTaskDetails,
    deleteTask,
    setPhaseState,
    submitWeeklySnapshot,
    reviewDailyReport,
    addInstruction,
    updateLabourRate,
    toast,
  } = useSPMS();

  const [viewMode, setViewMode] = useState<EngineerViewMode>('site');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  // Task editing
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTaskText, setEditingTaskText] = useState<string>('');

  // Engineer instruction input
  const [instructionText, setInstructionText] = useState('');
  const [instructionOpen, setInstructionOpen] = useState(false);

  // Weekly snapshot modal
  const [snapshotModalOpen, setSnapshotModalOpen] = useState(false);
  const [changesMadeText, setChangesMadeText] = useState('');
  const [snapshotNotes, setSnapshotNotes] = useState('');

  // Labour rate editing
  const [editingRateRole, setEditingRateRole] = useState<LabourRate['role'] | null>(null);
  const [editingRateValue, setEditingRateValue] = useState<number>(0);

  // Material photo inspection modal state
  const [selectedMaterialPhoto, setSelectedMaterialPhoto] = useState<{
    id: string;
    title: string;
    category: string;
    ref?: string;
    fileName?: string;
    fileUrl?: string;
    siteId: string;
    siteName: string;
    date: string;
    supervisorName: string;
    amount?: number;
    description: string;
    previewType?: string;
    isPdf?: boolean;
    type?: string;
  } | null>(null);

  // Site issue photo full-size inspection modal state
  const [selectedSiteIssuePhoto, setSelectedSiteIssuePhoto] = useState<ReportPhoto | null>(null);

  // Site drawings & blueprints preview/download modal state
  const [drawingModalSite, setDrawingModalSite] = useState<ConstructionSite | null>(null);
  const [selectedDrawingIdx, setSelectedDrawingIdx] = useState<number>(0);

  // PDF download progress state
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Project Timeline (Calendar / Gantt) modal & PDF state
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [timelineViewTab, setTimelineViewTab] = useState<'calendar' | 'gantt'>('calendar');
  const [timelineScale, setTimelineScale] = useState<'weeks' | 'months'>('weeks');
  const [isDownloadingTimelinePdf, setIsDownloadingTimelinePdf] = useState(false);

  // Schedule Calendar interactive date & task entry state
  const [calendarMonthIso, setCalendarMonthIso] = useState<string>(() => getTodayLocalIso().slice(0, 7));
  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string>(() => getTodayLocalIso());
  const [calendarEditingTaskId, setCalendarEditingTaskId] = useState<string | null>(null);
  const [calendarFormPhase, setCalendarFormPhase] = useState<PhaseKey>('foundation');
  const [calendarFormText, setCalendarFormText] = useState<string>('');
  const [calendarFormStart, setCalendarFormStart] = useState<string>(() => getTodayLocalIso());
  const [calendarFormEnd, setCalendarFormEnd] = useState<string>(() => addIsoDays(getTodayLocalIso(), 6));

  // Fallback if no active site
  const currentSite = activeSite || authorizedSites[0] || state.sites[0];

  // Helper date calculations
  const getMonday = (dStr: string) => {
    const d = new Date(dStr);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    return monday.toISOString().slice(0, 10);
  };

  const currentMonday = useMemo(() => getMonday(selectedDate), [selectedDate]);

  const weekDays = useMemo(() => {
    const start = new Date(currentMonday);
    const list: { iso: string; dayName: string; dayNum: number; dateObj: Date }[] = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(start);
      cur.setDate(start.getDate() + i);
      const iso = cur.toISOString().slice(0, 10);
      list.push({
        iso,
        dayName: DAYS_OF_WEEK[i],
        dayNum: cur.getDate(),
        dateObj: cur,
      });
    }
    return list;
  }, [currentMonday]);

  // Tasks for current site
  const siteTasks = useMemo(() => {
    if (!currentSite) return [];
    return state.weeklyTasks.filter(t => t.siteId === currentSite.id);
  }, [state.weeklyTasks, currentSite]);

  // Reports for current site
  const siteReports = useMemo(() => {
    if (!currentSite) return [];
    return state.dailyReports.filter(r => r.siteId === currentSite.id);
  }, [state.dailyReports, currentSite]);

  // Instructions for current site
  const siteInstructions = useMemo(() => {
    if (!currentSite) return [];
    return state.instructions.filter(i => i.siteId === currentSite.id);
  }, [state.instructions, currentSite]);

  // Selected report
  const activeReport = useMemo(() => {
    if (selectedReportId) {
      return state.dailyReports.find(r => r.id === selectedReportId);
    }
    return state.dailyReports.find(
      r => r.siteId === currentSite?.id && r.date === selectedDate
    );
  }, [state.dailyReports, selectedReportId, currentSite, selectedDate]);

  // Persistent locked daily records (keyed by siteId_date)
  const [lockedDailyRecords, setLockedDailyRecords] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('spms_locked_daily_records_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Supplied materials valuation by site and date
  const [suppliedMaterialsByDate, setSuppliedMaterialsByDate] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('spms_supplied_materials_daily_v2');
      if (saved) return JSON.parse(saved);
      // Backward compatibility: load legacy weekly entries
      const legacyWeekly = localStorage.getItem('spms_supplied_materials_v1');
      if (legacyWeekly) {
        return JSON.parse(legacyWeekly);
      }
      return {};
    } catch {
      return {};
    }
  });

  // Miscellaneous expenses by site and date
  const [miscExpensesByDate, setMiscExpensesByDate] = useState<Record<string, { id: string; description: string; amount: number }[]>>(() => {
    try {
      const saved = localStorage.getItem('spms_misc_expenses_daily_v2');
      if (saved) return JSON.parse(saved);
      // Backward compatibility: load legacy weekly entries
      const legacyWeekly = localStorage.getItem('spms_misc_expenses_v1');
      if (legacyWeekly) {
        return JSON.parse(legacyWeekly);
      }
      return {};
    } catch {
      return {};
    }
  });

  const dayKey = `${currentSite?.id || 'site'}_${selectedDate}`;
  const weekKey = `${currentSite?.id || 'site'}_${currentMonday}`;

  // Check if active day is locked (either reviewed or explicitly marked locked)
  const isDayLocked = useMemo(() => {
    if (!currentSite) return false;
    return activeReport?.status === 'Reviewed' || !!lockedDailyRecords[dayKey];
  }, [currentSite, activeReport?.status, lockedDailyRecords, dayKey]);

  // Active day's supplied materials cost
  const activeDaySuppliedMaterialsCost = useMemo(() => {
    if (suppliedMaterialsByDate[dayKey] !== undefined) {
      return suppliedMaterialsByDate[dayKey];
    }
    // Fallback to weekKey if selected date is Monday
    if (selectedDate === currentMonday && suppliedMaterialsByDate[weekKey] !== undefined) {
      return suppliedMaterialsByDate[weekKey];
    }
    return 0;
  }, [suppliedMaterialsByDate, dayKey, weekKey, selectedDate, currentMonday]);

  // Active day's miscellaneous expenses
  const currentDayMiscExpenses = useMemo(() => {
    if (miscExpensesByDate[dayKey] !== undefined) {
      return miscExpensesByDate[dayKey];
    }
    // Fallback to weekKey if selected date is Monday
    if (selectedDate === currentMonday && miscExpensesByDate[weekKey] !== undefined) {
      return miscExpensesByDate[weekKey];
    }
    return [];
  }, [miscExpensesByDate, dayKey, weekKey, selectedDate, currentMonday]);

  const activeDayMiscExpensesTotal = useMemo(() => {
    return currentDayMiscExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [currentDayMiscExpenses]);

  // Weekly aggregated Supplied Materials (sum of 7 days in selected week)
  const weeklySuppliedMaterialsCost = useMemo(() => {
    const daySum = weekDays.reduce((sum, d) => {
      const k = `${currentSite?.id || 'site'}_${d.iso}`;
      return sum + (suppliedMaterialsByDate[k] || 0);
    }, 0);
    const legacyWeekVal = suppliedMaterialsByDate[weekKey] || 0;
    const hasMondayExplicit = suppliedMaterialsByDate[`${currentSite?.id || 'site'}_${currentMonday}`] !== undefined;
    return hasMondayExplicit ? daySum : daySum + legacyWeekVal;
  }, [weekDays, currentSite?.id, suppliedMaterialsByDate, weekKey, currentMonday]);

  // Weekly aggregated Expenses (all items across 7 days in selected week)
  const weeklyMiscExpensesList = useMemo(() => {
    const list: { id: string; description: string; amount: number }[] = [];
    weekDays.forEach(d => {
      const k = `${currentSite?.id || 'site'}_${d.iso}`;
      if (miscExpensesByDate[k]) {
        list.push(...miscExpensesByDate[k]);
      }
    });
    if (list.length === 0 && miscExpensesByDate[weekKey]) {
      list.push(...miscExpensesByDate[weekKey]);
    }
    return list;
  }, [weekDays, currentSite?.id, miscExpensesByDate, weekKey]);

  const weeklyMiscExpensesTotal = useMemo(() => {
    return weeklyMiscExpensesList.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  }, [weeklyMiscExpensesList]);

  // Handlers with strict daily record locking
  const handleSuppliedMaterialsChange = (val: number) => {
    if (isDayLocked) return; // Strict lock against further edits!
    setSuppliedMaterialsByDate(prev => {
      const updated = { ...prev, [dayKey]: val };
      try {
        localStorage.setItem('spms_supplied_materials_daily_v2', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleAddMiscExpense = () => {
    if (isDayLocked) return; // Strict lock against further edits!
    const newItem = {
      id: 'exp-' + Math.random().toString(36).substring(2, 9),
      description: '',
      amount: 0,
    };
    setMiscExpensesByDate(prev => {
      const existing = prev[dayKey] ?? (selectedDate === currentMonday ? (prev[weekKey] || []) : []);
      const updated = { ...prev, [dayKey]: [...existing, newItem] };
      try {
        localStorage.setItem('spms_misc_expenses_daily_v2', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleUpdateMiscExpense = (id: string, field: 'description' | 'amount', value: string | number) => {
    if (isDayLocked) return; // Strict lock against further edits!
    setMiscExpensesByDate(prev => {
      const existing = prev[dayKey] ?? (selectedDate === currentMonday ? (prev[weekKey] || []) : []);
      const updatedList = existing.map(item => {
        if (item.id === id) {
          return {
            ...item,
            [field]: field === 'amount' ? Math.max(0, Number(value) || 0) : String(value),
          };
        }
        return item;
      });
      const updated = { ...prev, [dayKey]: updatedList };
      try {
        localStorage.setItem('spms_misc_expenses_daily_v2', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleDeleteMiscExpense = (id: string) => {
    if (isDayLocked) return; // Strict lock against further edits!
    setMiscExpensesByDate(prev => {
      const existing = prev[dayKey] ?? (selectedDate === currentMonday ? (prev[weekKey] || []) : []);
      const updatedList = existing.filter(item => item.id !== id);
      const updated = { ...prev, [dayKey]: updatedList };
      try {
        localStorage.setItem('spms_misc_expenses_daily_v2', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleReviewDailyReport = (reportId: string) => {
    reviewDailyReport(reportId);
    if (currentSite) {
      setLockedDailyRecords(prev => {
        const updated = { ...prev, [dayKey]: true };
        try {
          localStorage.setItem('spms_locked_daily_records_v1', JSON.stringify(updated));
        } catch {}
        return updated;
      });
    }
  };

  // Standard Labour Rate lookup
  const getLabourRate = (roleKey: LabourRate['role'], dateStr?: string): number => {
    const targetDate = dateStr || selectedDate;
    const match = state.labourRates
      .filter(r => r.role === roleKey && r.effectiveFrom <= targetDate)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
    if (match) return match.rate;

    const fallback = state.labourRates
      .filter(r => r.role === roleKey)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];
    if (fallback) return fallback.rate;

    if (roleKey === 'helper') return 5000;
    if (roleKey === 'mason') return 8000;
    if (roleKey === 'carpenter') return 10000;
    if (roleKey === 'steel') return 10000;
    return 15000;
  };

  // Daily workforce cost calculations for active report
  const activeReportLabourData = useMemo(() => {
    if (!activeReport || !activeReport.workforce) return null;
    const repDate = activeReport.date;
    const helperRate = getLabourRate('helper', repDate);
    const carpenterRate = getLabourRate('carpenter', repDate);
    const masonRate = getLabourRate('mason', repDate);
    const steelRate = getLabourRate('steel', repDate);
    const specialistRate = getLabourRate('electrician', repDate);

    const helperCount = Number(activeReport.workforce.helper) || 0;
    const carpenterCount = Number(activeReport.workforce.carpentry) || 0;
    const masonCount = Number(activeReport.workforce.masonry) || 0;
    const steelCount = Number(activeReport.workforce.steel) || 0;
    const specialistCount = Number(
      activeReport.workforce.specialist ??
      (activeReport.specialists ? activeReport.specialists.length : 0)
    ) || 0;

    const rows = [
      {
        role: 'Helpers',
        count: helperCount,
        rate: helperRate,
        total: helperCount * helperRate,
      },
      {
        role: 'Carpenters',
        count: carpenterCount,
        rate: carpenterRate,
        total: carpenterCount * carpenterRate,
      },
      {
        role: 'Masons',
        count: masonCount,
        rate: masonRate,
        total: masonCount * masonRate,
      },
      {
        role: 'Steel Workers',
        count: steelCount,
        rate: steelRate,
        total: steelCount * steelRate,
      },
    ];

    if (specialistCount > 0) {
      rows.push({
        role: 'Specialists / Technicians',
        count: specialistCount,
        rate: specialistRate,
        total: specialistCount * specialistRate,
      });
    }

    const totalWorkerCount = rows.reduce((sum, r) => sum + r.count, 0);
    const overallTotalCost = rows.reduce((sum, r) => sum + r.total, 0);

    return {
      rows,
      totalWorkerCount,
      overallTotalCost,
    };
  }, [activeReport, state.labourRates, selectedDate]);

  // Selected week's daily reports for current site
  const weekDailyReports = useMemo(() => {
    if (!currentSite) return [];
    const weekIsoDates = weekDays.map(w => w.iso);
    return state.dailyReports.filter(
      r => r.siteId === currentSite.id && weekIsoDates.includes(r.date)
    );
  }, [state.dailyReports, currentSite, weekDays]);

  // Aggregate weekly review data for selected week
  const weeklyReviewData = useMemo(() => {
    if (!currentSite) return null;

    // 1. Progress metrics
    const overallProgress = currentSite.progress;
    const foundationProgress = calculatePhaseProgress(currentSite, 'foundation', siteTasks);
    const elevationProgress = calculatePhaseProgress(currentSite, 'elevation', siteTasks);
    const roofingProgress = calculatePhaseProgress(currentSite, 'roofing', siteTasks);
    const finishingProgress = calculatePhaseProgress(currentSite, 'finishing', siteTasks);

    // 2. Workforce totals across the week
    let totalHelper = 0;
    let totalCarpentry = 0;
    let totalMasonry = 0;
    let totalSteel = 0;
    let totalSpecialist = 0;

    let totalLabourFinancialSum = 0;
    let totalBillsFinancialSum = 0;

    // 3. Complete summary of materials used
    const materialsMap: Record<string, { qty: number; unit: string; count: number }> = {};

    weekDailyReports.forEach(rep => {
      if (rep.noWork) return;

      const rDate = rep.date;
      const hRate = getLabourRate('helper', rDate);
      const cRate = getLabourRate('carpenter', rDate);
      const mRate = getLabourRate('mason', rDate);
      const sRate = getLabourRate('steel', rDate);
      const spRate = getLabourRate('electrician', rDate);

      const h = Number(rep.workforce?.helper) || 0;
      const c = Number(rep.workforce?.carpentry) || 0;
      const m = Number(rep.workforce?.masonry) || 0;
      const st = Number(rep.workforce?.steel) || 0;
      const sp = Number(
        rep.workforce?.specialist ??
        (rep.specialists ? rep.specialists.length : 0)
      ) || 0;

      totalHelper += h;
      totalCarpentry += c;
      totalMasonry += m;
      totalSteel += st;
      totalSpecialist += sp;

      totalLabourFinancialSum += (h * hRate) + (c * cRate) + (m * mRate) + (st * sRate) + (sp * spRate);

      (rep.bills || []).forEach(b => {
        totalBillsFinancialSum += Number(b.amount) || 0;
      });

      (rep.materialsUsed || []).forEach(mat => {
        const itemKey = mat.item.trim();
        if (!itemKey) return;
        const numQty = parseFloat(String(mat.qty)) || 0;
        const unit = mat.unit || '';
        if (!materialsMap[itemKey]) {
          materialsMap[itemKey] = { qty: numQty, unit, count: 1 };
        } else {
          materialsMap[itemKey].qty += numQty;
          materialsMap[itemKey].count += 1;
          if (!materialsMap[itemKey].unit && unit) {
            materialsMap[itemKey].unit = unit;
          }
        }
      });
    });

    const totalCombinedWorkforceCount = totalHelper + totalCarpentry + totalMasonry + totalSteel + totalSpecialist;
    const totalFinancialSum = totalLabourFinancialSum + totalBillsFinancialSum + weeklySuppliedMaterialsCost + weeklyMiscExpensesTotal;

    // Cumulative Workforce & Financial Totals across site inception
    let cumHelper = 0;
    let cumCarpentry = 0;
    let cumMasonry = 0;
    let cumSteel = 0;
    let cumSpecialist = 0;
    let cumLabourCost = 0;
    let cumBillsCost = 0;

    siteReports.forEach(rep => {
      if (rep.noWork) return;

      const rDate = rep.date;
      const hRate = getLabourRate('helper', rDate);
      const cRate = getLabourRate('carpenter', rDate);
      const mRate = getLabourRate('mason', rDate);
      const sRate = getLabourRate('steel', rDate);
      const spRate = getLabourRate('electrician', rDate);

      const h = Number(rep.workforce?.helper) || 0;
      const c = Number(rep.workforce?.carpentry) || 0;
      const m = Number(rep.workforce?.masonry) || 0;
      const st = Number(rep.workforce?.steel) || 0;
      const sp = Number(
        rep.workforce?.specialist ??
        (rep.specialists ? rep.specialists.length : 0)
      ) || 0;

      cumHelper += h;
      cumCarpentry += c;
      cumMasonry += m;
      cumSteel += st;
      cumSpecialist += sp;

      cumLabourCost += (h * hRate) + (c * cRate) + (m * mRate) + (st * sRate) + (sp * spRate);

      (rep.bills || []).forEach(b => {
        cumBillsCost += Number(b.amount) || 0;
      });
    });

    const cumTotalCombined = cumHelper + cumCarpentry + cumMasonry + cumSteel + cumSpecialist;

    // Cumulative Supplied Materials from site inception
    let cumSuppliedMaterialsCost = 0;
    const sitePrefix = `${currentSite.id}_`;
    Object.entries(suppliedMaterialsByDate).forEach(([k, val]) => {
      if (k.startsWith(sitePrefix)) {
        cumSuppliedMaterialsCost += (Number(val) || 0);
      }
    });

    // Cumulative Expenses from site inception
    let cumMiscExpensesTotal = 0;
    Object.entries(miscExpensesByDate).forEach(([k, list]) => {
      if (k.startsWith(sitePrefix) && Array.isArray(list)) {
        list.forEach(item => {
          cumMiscExpensesTotal += (Number(item.amount) || 0);
        });
      }
    });

    const cumTotalFinancialSum = cumLabourCost + cumBillsCost + cumSuppliedMaterialsCost + cumMiscExpensesTotal;

    const materialsSummary = Object.entries(materialsMap).map(([item, data]) => ({
      item,
      qty: data.qty,
      unit: data.unit,
      timesLogged: data.count,
    }));

    const daysReportedCount = weekDailyReports.filter(r => !r.noWork).length;
    const daysNoWorkCount = weekDailyReports.filter(r => r.noWork).length;
    const daysReviewedCount = weekDailyReports.filter(r => r.status === 'Reviewed').length;

    return {
      overallProgress,
      phases: {
        foundation: foundationProgress,
        elevation: elevationProgress,
        roofing: roofingProgress,
        finishing: finishingProgress,
      },
      workforceTotals: {
        helper: totalHelper,
        carpentry: totalCarpentry,
        masonry: totalMasonry,
        steel: totalSteel,
        specialist: totalSpecialist,
        totalCombined: totalCombinedWorkforceCount,
        cumulativeHelper: cumHelper,
        cumulativeCarpentry: cumCarpentry,
        cumulativeMasonry: cumMasonry,
        cumulativeSteel: cumSteel,
        cumulativeSpecialist: cumSpecialist,
        cumulativeTotalCombined: cumTotalCombined,
      },
      financialTotals: {
        labourCost: totalLabourFinancialSum,
        billsCost: totalBillsFinancialSum,
        suppliedMaterialsCost: weeklySuppliedMaterialsCost,
        miscExpensesTotal: weeklyMiscExpensesTotal,
        miscExpensesList: weeklyMiscExpensesList,
        totalFinancialSum,
        cumulativeLabourCost: cumLabourCost,
        cumulativeBillsCost: cumBillsCost,
        cumulativeSuppliedMaterialsCost: cumSuppliedMaterialsCost,
        cumulativeMiscExpensesTotal: cumMiscExpensesTotal,
        cumulativeTotalFinancialSum: cumTotalFinancialSum,
      },
      materialsSummary,
      daysReportedCount,
      daysNoWorkCount,
      daysReviewedCount,
      reportsCount: weekDailyReports.length,
    };
  }, [currentSite, weekDailyReports, siteReports, siteTasks, state.labourRates, weeklySuppliedMaterialsCost, weeklyMiscExpensesTotal, weeklyMiscExpensesList, suppliedMaterialsByDate, miscExpensesByDate]);

  // Material photo attachments for active report with official validation stamp
  const activeReportAttachments = useMemo(() => {
    if (!activeReport) return [];
    const list: {
      id: string;
      title: string;
      category: string;
      ref?: string;
      fileName: string;
      fileUrl: string;
      type: 'requisition' | 'ebm';
      amount?: number;
      description: string;
      previewType: string;
      isPdf?: boolean;
    }[] = [];

    // Requisition form
    if (activeReport.requisition) {
      const isPdf = (activeReport.requisition.fileName || '').toLowerCase().endsWith('.pdf');
      const fileUrl = activeReport.requisition.fileUrl || generateSampleRequisitionSvg(
        activeReport.requisition.ref,
        activeReport.siteId,
        activeReport.date,
        activeReport.supervisorName,
        activeReport.requisition.note
      );

      list.push({
        id: `req-${activeReport.id}`,
        title: activeReport.requisition.ref || 'Material Requisition Voucher',
        category: 'Official Site Requisition',
        ref: activeReport.requisition.ref || `REQ-${activeReport.date}`,
        fileName: activeReport.requisition.fileName || 'Requisition_Form.pdf',
        fileUrl,
        type: 'requisition',
        description: activeReport.requisition.note || 'Signed supervisor material requisition order',
        previewType: 'uploaded',
        isPdf: isPdf && fileUrl.startsWith('data:application/pdf'),
      });
    }

    // Bills / EBM Tax Invoices
    (activeReport.bills || []).forEach(b => {
      const isPdf = (b.fileName || '').toLowerCase().endsWith('.pdf');
      const fileUrl = b.fileUrl || generateSampleEbmInvoiceSvg(
        b.title,
        b.amount,
        activeReport.siteId,
        activeReport.date,
        b.fileName
      );

      list.push({
        id: `bill-${b.id}`,
        title: b.title || 'Official EBM Tax Invoice & Receipt',
        category: 'EBM Verified Supplier Bill',
        ref: b.fileName || `BILL-${b.id}`,
        fileName: b.fileName || 'EBM_Receipt.pdf',
        fileUrl,
        type: 'ebm',
        amount: b.amount,
        description: b.amount ? `Verified tax invoice: ${b.amount.toLocaleString()} RWF` : 'Supplier purchase delivery bill',
        previewType: 'uploaded',
        isPdf: isPdf && fileUrl.startsWith('data:application/pdf'),
      });
    });

    return list;
  }, [activeReport]);

  // Executive A4 PDF Download for Weekly Review Summary
  const handleDownloadWeeklyPDF = async () => {
    if (!currentSite || !weeklyReviewData) return;
    setIsDownloadingPdf(true);

    try {
      const logoAsset = await loadSilverstarLogo();

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 14;
      const contentWidth = pageWidth - margin * 2; // 182mm

      // SPMS Palette
      const C = {
        navy: [15, 42, 74] as [number, number, number],
        amber: [232, 89, 12] as [number, number, number],
        slate900: [15, 23, 42] as [number, number, number],
        slate800: [30, 41, 59] as [number, number, number],
        slate700: [51, 65, 85] as [number, number, number],
        slate600: [71, 85, 105] as [number, number, number],
        slate400: [148, 163, 184] as [number, number, number],
        slate200: [226, 232, 240] as [number, number, number],
        slate100: [241, 245, 249] as [number, number, number],
        slate50: [248, 250, 252] as [number, number, number],
        white: [255, 255, 255] as [number, number, number],
        emerald: [21, 128, 61] as [number, number, number],
        emeraldBg: [236, 253, 245] as [number, number, number],
        blue: [37, 99, 235] as [number, number, number],
        blueBg: [239, 246, 255] as [number, number, number],
        red: [185, 28, 28] as [number, number, number],
        redBg: [254, 242, 242] as [number, number, number],
      };

      // 1. Header Banner
      doc.setFillColor(...C.navy);
      doc.rect(0, 0, pageWidth, 26, 'F');

      // Accent gold line
      doc.setFillColor(...C.amber);
      doc.rect(0, 25.5, pageWidth, 1.2, 'F');

      // Company Logo container alongside title block
      if (logoAsset) {
        const boxX = margin;
        const boxY = 4.5;
        const boxW = 24;
        const boxH = 17;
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
        doc.roundedRect(margin, 5, 16, 16, 2, 2, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(...C.navy);
        doc.text('SPMS', margin + 8, 15, { align: 'center' });
      }

      // Brand Title
      const titleX = logoAsset ? margin + 27.5 : margin + 20;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...C.white);
      doc.text('SILVERSTAR CONSTRUCTION LTD', titleX, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(203, 213, 225);
      doc.text('SPMS · Certified Construction Operations & Site Intelligence System', titleX, 16);

      // Right Header Badge
      doc.setFillColor(...C.slate800);
      doc.roundedRect(pageWidth - margin - 58, 4.5, 58, 17, 1.5, 1.5, 'F');
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(0.3);
      doc.roundedRect(pageWidth - margin - 58, 4.5, 58, 17, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...C.amber);
      doc.text('WEEKLY EXECUTIVE REVIEW', pageWidth - margin - 29, 9, { align: 'center' });

      doc.setFontSize(8.5);
      doc.setTextColor(...C.white);
      doc.text(`Week of ${currentMonday}`, pageWidth - margin - 29, 13.5, { align: 'center' });

      doc.setFontSize(6.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`Site: ${currentSite.id}`, pageWidth - margin - 29, 18, { align: 'center' });

      // 2. Metadata Bar
      let y = 31;
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentWidth, 13, 1.5, 1.5, 'FD');

      const colW = contentWidth / 4;
      // Col 1: Project
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('PROJECT NAME & ID', margin + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      const projText = doc.splitTextToSize(`${currentSite.name} (${currentSite.id})`, colW - 6);
      doc.text(projText[0] || '', margin + 3.5, y + 9.5);

      // Col 2: Location
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('SITE LOCATION', margin + colW + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      const locText = doc.splitTextToSize(currentSite.location, colW - 6);
      doc.text(locText[0] || '', margin + colW + 3.5, y + 9.5);

      // Col 3: Managing Engineer
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('MANAGING ENGINEER', margin + colW * 2 + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.blue);
      doc.text(currentUser.name, margin + colW * 2 + 3.5, y + 9.5);

      // Col 4: Issue Date & Audit
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('GENERATION TIMESTAMP', margin + colW * 3 + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      doc.text(new Date().toISOString().slice(0, 16).replace('T', ' '), margin + colW * 3 + 3.5, y + 9.5);

      // 3. Section 1: Progress Metrics & Visual Progress Bar
      y = 48;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.slate900);
      doc.text('1. PROJECT OVERALL PROGRESS & PHASE STATUS', margin, y);

      y += 4;
      doc.setFillColor(...C.white);
      doc.setDrawColor(...C.slate200);
      doc.roundedRect(margin, y, contentWidth, 18, 1.5, 1.5, 'FD');

      // Progress bar track
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate800);
      doc.text('Overall Site Completion:', margin + 4, y + 5.5);

      doc.setFontSize(9);
      doc.setTextColor(...C.blue);
      doc.text(`${weeklyReviewData.overallProgress}%`, margin + 46, y + 5.5);

      // Bar
      doc.setFillColor(...C.slate200);
      doc.roundedRect(margin + 60, y + 2, 85, 4.5, 1, 1, 'F');
      const barFillW = (85 * Math.min(100, weeklyReviewData.overallProgress)) / 100;
      if (barFillW > 0) {
        doc.setFillColor(...C.blue);
        doc.roundedRect(margin + 60, y + 2, barFillW, 4.5, 1, 1, 'F');
      }

      // 4 Phase Blocks
      const phaseW = (contentWidth - 8) / 4;
      const phasesList = [
        { label: 'Foundation', val: weeklyReviewData.phases.foundation },
        { label: 'Elevation', val: weeklyReviewData.phases.elevation },
        { label: 'Roofing', val: weeklyReviewData.phases.roofing },
        { label: 'Finishing', val: weeklyReviewData.phases.finishing },
      ];

      phasesList.forEach((p, idx) => {
        const px = margin + 4 + idx * phaseW;
        doc.setFillColor(...C.slate50);
        doc.setDrawColor(...C.slate200);
        doc.roundedRect(px, y + 8.5, phaseW - 2, 7.5, 1, 1, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6);
        doc.setTextColor(...C.slate600);
        doc.text(p.label, px + 2.5, y + 12);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...C.slate900);
        doc.text(`${p.val}%`, px + phaseW - 7, y + 12, { align: 'right' });
      });

      // 4. Section 2: Workforce Deployment & Financial Sum Table
      y = 70;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.slate900);
      doc.text('2. WEEKLY WORKFORCE DEPLOYMENT & FINANCIAL VALUATION', margin, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate400);
      doc.text('(Total Cost = Workers × Standard Day Rate in RWF)', margin + 105, y);

      y += 3.5;
      // Table Header (5 Columns with dedicated TOTAL DAYS column)
      doc.setFillColor(...C.navy);
      doc.rect(margin, y, contentWidth, 5.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.white);
      doc.text('WORKFORCE TRADE / ROLE', margin + 3, y + 3.8);
      doc.text('WORKERS', margin + 62, y + 3.8, { align: 'center' });
      doc.text('TOTAL DAYS', margin + 92, y + 3.8, { align: 'center' });
      doc.text('STANDARD DAY RATE (RWF)', margin + 138, y + 3.8, { align: 'right' });
      doc.text('WEEKLY TOTAL COST (RWF)', margin + contentWidth - 3, y + 3.8, { align: 'right' });

      y += 5.5;

      const wfRows = [
        {
          role: 'Helpers (General Labourers)',
          count: weeklyReviewData.workforceTotals.helper,
          cumCount: weeklyReviewData.workforceTotals.cumulativeHelper,
          rate: getLabourRate('helper'),
        },
        {
          role: 'Carpenters (Formwork & Joinery)',
          count: weeklyReviewData.workforceTotals.carpentry,
          cumCount: weeklyReviewData.workforceTotals.cumulativeCarpentry,
          rate: getLabourRate('carpenter'),
        },
        {
          role: 'Masons (Blockwork & Mortar)',
          count: weeklyReviewData.workforceTotals.masonry,
          cumCount: weeklyReviewData.workforceTotals.cumulativeMasonry,
          rate: getLabourRate('mason'),
        },
        {
          role: 'Steel Workers (Rebar & Tying)',
          count: weeklyReviewData.workforceTotals.steel,
          cumCount: weeklyReviewData.workforceTotals.cumulativeSteel,
          rate: getLabourRate('steel'),
        },
      ];

      if (weeklyReviewData.workforceTotals.specialist > 0 || weeklyReviewData.workforceTotals.cumulativeSpecialist > 0) {
        wfRows.push({
          role: 'Specialists / Technicians',
          count: weeklyReviewData.workforceTotals.specialist,
          cumCount: weeklyReviewData.workforceTotals.cumulativeSpecialist,
          rate: getLabourRate('electrician'),
        });
      }

      wfRows.forEach((r, idx) => {
        const bg = idx % 2 === 0 ? C.white : C.slate50;
        doc.setFillColor(...bg);
        doc.rect(margin, y, contentWidth, 5, 'F');
        doc.setDrawColor(...C.slate200);
        doc.setLineWidth(0.2);
        doc.line(margin, y + 5, margin + contentWidth, y + 5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.slate800);
        doc.text(r.role, margin + 3, y + 3.5);

        doc.setFont('helvetica', 'bold');
        doc.text(String(r.count), margin + 62, y + 3.5, { align: 'center' });

        // Dedicated cumulative worker-days column aggregated from site inception
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...C.blue);
        doc.text(String(r.cumCount), margin + 92, y + 3.5, { align: 'center' });

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...C.slate800);
        doc.text(`${r.rate.toLocaleString()} RWF`, margin + 138, y + 3.5, { align: 'right' });

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...C.slate900);
        doc.text(`${(r.count * r.rate).toLocaleString()} RWF`, margin + contentWidth - 3, y + 3.5, { align: 'right' });

        y += 5;
      });

      // Supplied Materials Row in Workforce Deployment & Financial Valuation Table
      doc.setFillColor(...(weeklyReviewData.financialTotals.suppliedMaterialsCost > 0 ? C.blueBg : C.white));
      doc.rect(margin, y, contentWidth, 5.5, 'F');
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.2);
      doc.line(margin, y + 5.5, margin + contentWidth, y + 5.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate900);
      doc.text('Supplied Materials', margin + 3, y + 3.8);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...C.slate600);
      doc.text('Materials Cost', margin + 62, y + 3.8, { align: 'center' });
      doc.text('—', margin + 92, y + 3.8, { align: 'center' });
      doc.text('Procured Materials', margin + 138, y + 3.8, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...(weeklyReviewData.financialTotals.suppliedMaterialsCost > 0 ? C.blue : C.slate900));
      doc.text(`${weeklyReviewData.financialTotals.suppliedMaterialsCost.toLocaleString()} RWF`, margin + contentWidth - 3, y + 3.8, { align: 'right' });

      y += 5.5;

      // Expenses Row in Workforce Deployment & Financial Valuation Table (Clean single-line format matching Supplied Materials)
      doc.setFillColor(...(weeklyReviewData.financialTotals.miscExpensesTotal > 0 ? C.slate50 : C.white));
      doc.rect(margin, y, contentWidth, 5.5, 'F');
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.2);
      doc.line(margin, y + 5.5, margin + contentWidth, y + 5.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate900);
      doc.text('Expenses', margin + 3, y + 3.8);

      // Display only the total count of items (e.g. "2 items")
      const expCount = weeklyReviewData.financialTotals.miscExpensesList?.length || 0;
      const itemsCountLabel = `${expCount} item${expCount === 1 ? '' : 's'}`;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate600);
      doc.text(itemsCountLabel, margin + 62, y + 3.8, { align: 'center' });
      doc.text('—', margin + 92, y + 3.8, { align: 'center' });
      doc.text('Site Operations', margin + 138, y + 3.8, { align: 'right' });

      // Total Cost on the right
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...(weeklyReviewData.financialTotals.miscExpensesTotal > 0 ? C.blue : C.slate900));
      doc.text(`${weeklyReviewData.financialTotals.miscExpensesTotal.toLocaleString()} RWF`, margin + contentWidth - 3, y + 3.8, { align: 'right' });

      y += 5.5;

      // Total row
      doc.setFillColor(...C.emeraldBg);
      doc.rect(margin, y, contentWidth, 6, 'F');
      doc.setDrawColor(...C.emerald);
      doc.setLineWidth(0.3);
      doc.rect(margin, y, contentWidth, 6, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...C.emerald);
      doc.text('TOTAL:', margin + 3, y + 4.2);
      doc.text(`${weeklyReviewData.workforceTotals.totalCombined} WORKERS`, margin + 62, y + 4.2, { align: 'center' });
      doc.text(`${weeklyReviewData.workforceTotals.cumulativeTotalCombined} TOTAL DAYS`, margin + 92, y + 4.2, { align: 'center' });
      doc.text(`${weeklyReviewData.financialTotals.totalFinancialSum.toLocaleString()} RWF`, margin + contentWidth - 3, y + 4.2, { align: 'right' });

      y += 9.5;

      // 5. Section 3: Streamlined Materials Consumed Summary
      y += 8;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.slate900);
      doc.text('3. MATERIAL CONSUMPTION SUMMARY', margin, y);

      y += 3.5;
      doc.setFillColor(...C.navy);
      doc.rect(margin, y, contentWidth, 5.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.white);
      doc.text('MATERIAL ITEM', margin + 4, y + 3.8);
      doc.text('TOTAL QUANTITY CONSUMED', margin + 115, y + 3.8, { align: 'center' });
      doc.text('STATUS', margin + contentWidth - 4, y + 3.8, { align: 'right' });

      y += 5.5;

      if (weeklyReviewData.materialsSummary.length === 0) {
        doc.setFillColor(...C.white);
        doc.rect(margin, y, contentWidth, 6, 'F');
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.slate400);
        doc.text('No material consumption recorded for this reporting week.', margin + 4, y + 4.2);
        y += 6;
      } else {
        weeklyReviewData.materialsSummary.slice(0, 8).forEach((m, idx) => {
          const bg = idx % 2 === 0 ? C.white : C.slate50;
          doc.setFillColor(...bg);
          doc.rect(margin, y, contentWidth, 5.5, 'F');
          doc.setDrawColor(...C.slate200);
          doc.line(margin, y + 5.5, margin + contentWidth, y + 5.5);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.5);
          doc.setTextColor(...C.slate800);
          doc.text(m.item, margin + 4, y + 3.8);

          doc.setFont('helvetica', 'bold');
          doc.setTextColor(...C.blue);
          doc.text(`${m.qty} ${m.unit || ''}`, margin + 115, y + 3.8, { align: 'center' });

          doc.setFont('helvetica', 'bold');
          doc.setTextColor(...C.emerald);
          doc.text('Verified On Site', margin + contentWidth - 4, y + 3.8, { align: 'right' });

          y += 5.5;
        });
      }

      y += 8;

      // 6. Official Validation & Certification Seal and Sign-Off
      const stampBoxW = 92;
      const stampBoxH = 26;
      doc.setFillColor(...C.redBg);
      doc.setDrawColor(...C.red);
      doc.setLineWidth(0.4);
      doc.roundedRect(margin, y, stampBoxW, stampBoxH, 1.5, 1.5, 'FD');

      // Inner dashed border
      doc.setDrawColor(...C.red);
      doc.setLineDashPattern([1.5, 1], 0);
      doc.roundedRect(margin + 1.5, y + 1.5, stampBoxW - 3, stampBoxH - 3, 1, 1, 'S');
      doc.setLineDashPattern([], 0);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...C.red);
      doc.text('★ SPMS OFFICIAL VALIDATION SEAL ★', margin + stampBoxW / 2, y + 6, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.text(`SITE ID: ${currentSite.id} · WEEK: ${currentMonday}`, margin + stampBoxW / 2, y + 11, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.text(`ELECTRONIC VALIDATION: ENG. ${currentUser.name.toUpperCase()}`, margin + stampBoxW / 2, y + 16, { align: 'center' });
      doc.text('REPUBLIC OF RWANDA · EBM VERIFIED RECORD', margin + stampBoxW / 2, y + 21, { align: 'center' });

      // Engineer Signature Box right side
      const sigBoxW = contentWidth - stampBoxW - 6;
      const sigBoxX = margin + stampBoxW + 6;
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(sigBoxX, y, sigBoxW, stampBoxH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate600);
      doc.text('ENGINEER VERIFICATION & SIGN-OFF', sigBoxX + 4, y + 6);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...C.blue);
      doc.text(currentUser.name, sigBoxX + 4, y + 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('Certified Managing Civil Engineer · Silverstar Construction Ltd', sigBoxX + 4, y + 17);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.emerald);
      doc.text('Status: Verified & Electronically Approved ✓', sigBoxX + 4, y + 21.5);

      // 8. Footer
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.line(margin, pageHeight - 12, margin + contentWidth, pageHeight - 12);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('Silverstar Project Management System (SPMS) · Confidential Executive Construction Document', margin, pageHeight - 8);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')} · Page 1 of 1`, margin + contentWidth, pageHeight - 8, { align: 'right' });

      // Save PDF
      doc.save(`SPMS_Weekly_Executive_Report_${currentSite.id}_Week_${currentMonday}.pdf`);
      toast(`Weekly executive report downloaded for ${currentSite.name}`);
    } catch (err) {
      console.error(err);
      toast('Failed to generate PDF document.', 'error');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Download Snapshot Progress PDF with all individual tasks & statuses
  const handleDownloadSnapshotPDF = (snap: WeeklySnapshot) => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 14;
      const contentWidth = pageWidth - margin * 2; // 182mm

      const C = {
        navy: [15, 42, 74] as [number, number, number],
        amber: [232, 89, 12] as [number, number, number],
        amberBg: [254, 243, 199] as [number, number, number],
        amberText: [180, 83, 9] as [number, number, number],
        indigo: [79, 70, 229] as [number, number, number],
        slate900: [15, 23, 42] as [number, number, number],
        slate800: [30, 41, 59] as [number, number, number],
        slate700: [51, 65, 85] as [number, number, number],
        slate600: [71, 85, 105] as [number, number, number],
        slate400: [148, 163, 184] as [number, number, number],
        slate200: [226, 232, 240] as [number, number, number],
        slate100: [241, 245, 249] as [number, number, number],
        slate50: [248, 250, 252] as [number, number, number],
        white: [255, 255, 255] as [number, number, number],
        emerald: [21, 128, 61] as [number, number, number],
        emeraldBg: [236, 253, 245] as [number, number, number],
        blue: [37, 99, 235] as [number, number, number],
        blueBg: [239, 246, 255] as [number, number, number],
        red: [185, 28, 28] as [number, number, number],
        redBg: [254, 242, 242] as [number, number, number],
      };

      let y = 0;

      // 1. Header Banner
      doc.setFillColor(...C.navy);
      doc.rect(0, 0, pageWidth, 26, 'F');

      // Accent gold line
      doc.setFillColor(...C.amber);
      doc.rect(0, 25.5, pageWidth, 1.2, 'F');

      // Brand Logo mark
      doc.setFillColor(...C.amber);
      doc.roundedRect(margin, 5, 16, 16, 2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...C.navy);
      doc.text('SPMS', margin + 8, 15, { align: 'center' });

      // Brand Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...C.white);
      doc.text('SILVERSTAR CONSTRUCTION LTD', margin + 20, 11);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(203, 213, 225);
      doc.text('SPMS · Certified Construction Operations & Site Intelligence System', margin + 20, 16);

      // Right Header Badge
      doc.setFillColor(...C.slate800);
      doc.roundedRect(pageWidth - margin - 62, 4.5, 62, 17, 1.5, 1.5, 'F');
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(0.3);
      doc.roundedRect(pageWidth - margin - 62, 4.5, 62, 17, 1.5, 1.5, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...C.amber);
      doc.text('WEEKLY PROGRESS SNAPSHOT', pageWidth - margin - 31, 9, { align: 'center' });

      doc.setFontSize(8.5);
      doc.setTextColor(...C.white);
      doc.text(`Week of ${snap.weekStart}`, pageWidth - margin - 31, 13.5, { align: 'center' });

      doc.setFontSize(6.5);
      doc.setTextColor(148, 163, 184);
      doc.text(`Site: ${snap.siteId}`, pageWidth - margin - 31, 18, { align: 'center' });

      // 2. Metadata Bar
      y = 31;
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, contentWidth, 13, 1.5, 1.5, 'FD');

      const colW = contentWidth / 4;
      // Col 1: Project
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('PROJECT NAME & ID', margin + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      const projText = doc.splitTextToSize(`${snap.siteName} (${snap.siteId})`, colW - 6);
      doc.text(projText[0] || '', margin + 3.5, y + 9.5);

      // Col 2: Location
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('SITE LOCATION', margin + colW + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      const siteLoc = currentSite?.location || 'Kigali, Rwanda';
      const locText = doc.splitTextToSize(siteLoc, colW - 6);
      doc.text(locText[0] || '', margin + colW + 3.5, y + 9.5);

      // Col 3: Managing Engineer
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('MANAGING ENGINEER', margin + colW * 2 + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.blue);
      doc.text(snap.engineerName, margin + colW * 2 + 3.5, y + 9.5);

      // Col 4: Snapshot Date
      doc.setFontSize(6);
      doc.setTextColor(...C.slate400);
      doc.text('RECORDED DATE', margin + colW * 3 + 3.5, y + 4.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      doc.text(new Date(snap.submissionDate).toISOString().slice(0, 10), margin + colW * 3 + 3.5, y + 9.5);

      // 3. Overall Site Progress & 4 Phase Status
      y = 48;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.slate900);
      doc.text('1. OVERALL PROGRESS & PHASE COMPLETION STATUS', margin, y);

      y += 4;
      doc.setFillColor(...C.white);
      doc.setDrawColor(...C.slate200);
      doc.roundedRect(margin, y, contentWidth, 18, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate800);
      doc.text('Overall Site Completion:', margin + 4, y + 5.5);

      doc.setFontSize(9);
      doc.setTextColor(...C.blue);
      doc.text(`${snap.overallProgress}%`, margin + 46, y + 5.5);

      // Bar track
      doc.setFillColor(...C.slate200);
      doc.roundedRect(margin + 60, y + 2, 85, 4.5, 1, 1, 'F');
      const barFillW = (85 * Math.min(100, snap.overallProgress)) / 100;
      if (barFillW > 0) {
        doc.setFillColor(...C.blue);
        doc.roundedRect(margin + 60, y + 2, barFillW, 4.5, 1, 1, 'F');
      }

      // 4 Phase Blocks
      const phaseW = (contentWidth - 8) / 4;
      const phasesSummaryList = [
        { label: 'Foundation', val: snap.phases.foundation.percentage },
        { label: 'Elevation', val: snap.phases.elevation.percentage },
        { label: 'Roofing', val: snap.phases.roofing.percentage },
        { label: 'Finishing', val: snap.phases.finishing.percentage },
      ];

      phasesSummaryList.forEach((p, idx) => {
        const px = margin + 4 + idx * phaseW;
        doc.setFillColor(...C.slate50);
        doc.setDrawColor(...C.slate200);
        doc.roundedRect(px, y + 8.5, phaseW - 2, 7.5, 1, 1, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6);
        doc.setTextColor(...C.slate600);
        doc.text(p.label, px + 2.5, y + 12);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.setTextColor(...C.slate900);
        doc.text(`${p.val}%`, px + phaseW - 5, y + 12, { align: 'right' });
      });

      y += 22;

      // 4. Changes Made during reporting period
      if (snap.changesMade) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(...C.slate800);
        doc.text('ENGINEER REPORT NOTES & SITE CHANGES:', margin, y);
        y += 3;

        doc.setFillColor(...C.slate50);
        doc.setDrawColor(...C.slate200);
        doc.roundedRect(margin, y, contentWidth, 8, 1, 1, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.slate700);
        const notesLines = doc.splitTextToSize(snap.changesMade, contentWidth - 6);
        doc.text(notesLines[0] || '', margin + 3, y + 5.5);
        y += 11;
      }

      // 5. Individual Phase Tasks Breakdown (Clean 4-Column Side-by-Side Grid Layout)
      const phasesConfig = [
        { key: 'foundation' as PhaseKey, title: 'Phase 1: Foundation', shortTitle: '1. FOUNDATION', detail: snap.phases.foundation },
        { key: 'elevation' as PhaseKey, title: 'Phase 2: Elevation / Structure', shortTitle: '2. ELEVATION', detail: snap.phases.elevation },
        { key: 'roofing' as PhaseKey, title: 'Phase 3: Roofing', shortTitle: '3. ROOFING', detail: snap.phases.roofing },
        { key: 'finishing' as PhaseKey, title: 'Phase 4: Finishing', shortTitle: '4. FINISHING', detail: snap.phases.finishing },
      ];

      const colGap = 3;
      const colWidth = (contentWidth - 3 * colGap) / 4; // 43.25mm
      const headerH = 15;

      // Pre-calculate wrapped task lines and height for each column
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      const taskTextWidth = colWidth - 6.5; // ~36.75mm

      const columnsData = phasesConfig.map(pConfig => {
        let phaseTasks = state.weeklyTasks.filter(
          t => t.siteId === snap.siteId && t.phase === pConfig.key && (t.weekStart === snap.weekStart || !t.weekStart)
        );
        if (phaseTasks.length === 0) {
          phaseTasks = state.weeklyTasks.filter(t => t.siteId === snap.siteId && t.phase === pConfig.key);
        }

        const taskItems = phaseTasks.map(t => {
          const lines = doc.splitTextToSize(t.text, taskTextWidth);
          // item height: top bar 5.2mm + text lines + bottom padding
          const itemH = 5.2 + lines.length * 2.7 + 1.8;
          return { task: t, lines, itemH };
        });

        const tasksContentH = taskItems.length > 0
          ? taskItems.reduce((acc, it) => acc + it.itemH + 1.5, 0)
          : 13; // empty notice card height

        const totalH = headerH + 2 + tasksContentH + 2; // total column height
        return {
          ...pConfig,
          taskItems,
          totalH
        };
      });

      const maxColHeight = Math.max(38, ...columnsData.map(c => c.totalH));

      const checkPageBreak = (neededHeight: number) => {
        if (y + neededHeight > pageHeight - 20) {
          doc.addPage();
          y = 16;
          // Running header on page 2+
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(...C.slate400);
          doc.text(`SPMS Weekly Progress Snapshot · ${snap.siteName} (${snap.siteId}) · Week of ${snap.weekStart}`, margin, y - 4);
          doc.setDrawColor(...C.slate200);
          doc.line(margin, y - 2, margin + contentWidth, y - 2);
        }
      };

      // Check if Section 2 fits or page break is required
      checkPageBreak(maxColHeight + 10);

      // Section 2 Header
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...C.slate900);
      doc.text('2. DETAILED PHASE TASK STATUS BREAKDOWN', margin, y);
      y += 4.5;

      // Render 4 side-by-side columns
      columnsData.forEach((colData, colIdx) => {
        const colX = margin + colIdx * (colWidth + colGap);

        // Column outer container background
        doc.setFillColor(...C.slate50);
        doc.setDrawColor(...C.slate200);
        doc.setLineWidth(0.2);
        doc.roundedRect(colX, y, colWidth, maxColHeight, 1.2, 1.2, 'FD');

        // Column Header Banner
        doc.setFillColor(...C.navy);
        doc.roundedRect(colX, y, colWidth, headerH, 1.2, 1.2, 'F');
        doc.rect(colX, y + headerH - 2, colWidth, 2, 'F'); // square bottom of header

        // Phase Title
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(...C.white);
        doc.text(colData.shortTitle, colX + 3, y + 4.8);

        // Progress percentage
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.2);
        doc.setTextColor(...C.amber);
        doc.text(`${colData.detail.percentage}%`, colX + 3, y + 9.2);

        // State label
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(4.8);
        doc.setTextColor(...C.slate200);
        doc.text(colData.detail.state.toUpperCase(), colX + colWidth - 3, y + 9.2, { align: 'right' });

        // Mini accent progress bar track
        doc.setFillColor(...C.slate700);
        doc.rect(colX, y + headerH - 1, colWidth, 1, 'F');
        const pBarW = (colWidth * Math.min(100, Math.max(0, colData.detail.percentage))) / 100;
        if (pBarW > 0) {
          doc.setFillColor(...C.amber);
          doc.rect(colX, y + headerH - 1, pBarW, 1, 'F');
        }

        // Render Task Cards inside column
        let taskY = y + headerH + 2;

        if (colData.taskItems.length === 0) {
          const emptyH = 12;
          doc.setFillColor(...C.white);
          doc.setDrawColor(...C.slate200);
          doc.setLineWidth(0.2);
          doc.roundedRect(colX + 1.5, taskY, colWidth - 3, emptyH, 0.8, 0.8, 'FD');

          doc.setFont('helvetica', 'italic');
          doc.setFontSize(5.5);
          doc.setTextColor(...C.slate400);
          doc.text('No individual tasks', colX + colWidth / 2, taskY + 5, { align: 'center' });
          doc.text('logged for this phase.', colX + colWidth / 2, taskY + 8.5, { align: 'center' });
        } else {
          colData.taskItems.forEach((item, tIdx) => {
            const t = item.task;
            let statusText = 'Pending';
            let statusColor = C.slate600;
            let statusBg = C.slate100;
            if (t.status === 'done') {
              statusText = 'Completed';
              statusColor = C.emerald;
              statusBg = C.emeraldBg;
            } else if (t.status === 'ongoing') {
              statusText = 'In Progress';
              statusColor = C.blue;
              statusBg = C.blueBg;
            } else if (t.status === 'hold') {
              statusText = 'On Hold';
              statusColor = C.amberText;
              statusBg = C.amberBg;
            }

            // Task card box
            doc.setFillColor(...C.white);
            doc.setDrawColor(...C.slate200);
            doc.setLineWidth(0.2);
            doc.roundedRect(colX + 1.5, taskY, colWidth - 3, item.itemH, 0.8, 0.8, 'FD');

            // Task index label
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(5.0);
            doc.setTextColor(...C.slate400);
            doc.text(`Task ${tIdx + 1}`, colX + 3.2, taskY + 3.8);

            // Status Badge Pill (clean standard text, no unicode glyphs or stray artifacts)
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(4.8);
            const badgeW = doc.getTextWidth(statusText) + 3;
            const badgeH = 3.5;
            const badgeX = colX + colWidth - badgeW - 3;
            const badgeY = taskY + 1.2;

            doc.setFillColor(...statusBg);
            doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 0.6, 0.6, 'F');
            doc.setTextColor(...statusColor);
            doc.text(statusText, badgeX + badgeW / 2, badgeY + 2.5, { align: 'center' });

            // Task Description Lines
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(5.8);
            doc.setTextColor(...C.slate800);
            item.lines.forEach((l: string, lIdx: number) => {
              doc.text(l, colX + 3.2, taskY + 7.0 + lIdx * 2.7);
            });

            taskY += item.itemH + 1.5;
          });
        }
      });

      y += maxColHeight + 5;

      // 6. Sign-off and validation block (Balanced Side-by-Side Panels)
      const panelGap = 5;
      const panelW = (contentWidth - panelGap) / 2; // 88.5mm
      const panelH = 28; // 28mm generous height

      checkPageBreak(panelH + 8);
      y += 1;

      // Left Box: Red dashed SPMS official certification stamp box
      const stampX = margin;
      doc.setFillColor(...C.redBg);
      doc.setDrawColor(...C.red);
      doc.setLineWidth(0.4);
      doc.roundedRect(stampX, y, panelW, panelH, 1.5, 1.5, 'FD');

      // Inner dashed border with 2.5mm inset all around
      const innerInset = 2.5;
      doc.setDrawColor(...C.red);
      doc.setLineDashPattern([1.5, 1], 0);
      doc.roundedRect(stampX + innerInset, y + innerInset, panelW - innerInset * 2, panelH - innerInset * 2, 1, 1, 'S');
      doc.setLineDashPattern([], 0);

      const stampCenterX = stampX + panelW / 2;
      const stampSafeW = panelW - innerInset * 2 - 8; // safe width well inside dashed box

      // Line 1: Header Badge
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(...C.red);
      doc.text('SPMS OFFICIAL PROGRESS SNAPSHOT', stampCenterX, y + 7.5, { align: 'center' });

      // Line 2: Site ID & Reporting Week
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.text(`SITE ID: ${snap.siteId}  |  WEEK: ${snap.weekStart}`, stampCenterX, y + 12.5, { align: 'center' });

      // Line 3: Certified Engineer (Clean wrapping strictly within internal boundaries)
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.5);
      const certLines = doc.splitTextToSize(`CERTIFIED BY: ${snap.engineerName.toUpperCase()}`, stampSafeW);
      doc.text(certLines[0] || '', stampCenterX, y + 17.5, { align: 'center' });

      // Line 4: Audit Notice
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.0);
      doc.text('IMMUTABLE HISTORICAL RECORD  |  CERTIFIED AUDIT', stampCenterX, y + 22.5, { align: 'center' });

      // Right Box: Engineer Verification & Sign-Off Panel
      const sigX = margin + panelW + panelGap;
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(sigX, y, panelW, panelH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...C.slate600);
      doc.text('ENGINEER VERIFICATION & SIGN-OFF', sigX + 5, y + 7.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...C.blue);
      const engNameLines = doc.splitTextToSize(snap.engineerName, panelW - 10);
      doc.text(engNameLines[0] || '', sigX + 5, y + 13.0);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(...C.slate600);
      doc.text('Managing Civil Engineer - Silverstar Construction Ltd', sigX + 5, y + 18.0);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...C.emerald);
      doc.text('Status: Verified & Electronically Approved', sigX + 5, y + 23.0);

      // Add footers on all pages
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setDrawColor(...C.slate200);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 12, margin + contentWidth, pageHeight - 12);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(...C.slate400);
        doc.text('Silverstar Project Management System (SPMS) · Confidential Executive Construction Document', margin, pageHeight - 8);
        doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')} · Page ${i} of ${totalPages}`, margin + contentWidth, pageHeight - 8, { align: 'right' });
      }

      // Save document
      doc.save(`SPMS_Progress_Snapshot_${snap.siteId}_Week_${snap.weekStart}.pdf`);
      toast(`Progress snapshot PDF downloaded for Week of ${snap.weekStart}`);
    } catch (err) {
      console.error(err);
      toast('Failed to generate snapshot PDF document.', 'error');
    }
  };

  // Computed Calendar & Gantt Timeline Data for Active Site
  const timelineComputed = useMemo(() => {
    const parseIso = (iso: string): Date => {
      const d = new Date(`${iso}T00:00:00Z`);
      return isNaN(d.getTime()) ? new Date(`${currentMonday}T00:00:00Z`) : d;
    };
    const formatIso = (d: Date): string => d.toISOString().slice(0, 10);
    const addDays = (iso: string, days: number): string => {
      const d = parseIso(iso);
      d.setUTCDate(d.getUTCDate() + days);
      return formatIso(d);
    };
    const diffDays = (a: string, b: string): number => {
      const ms = parseIso(b).getTime() - parseIso(a).getTime();
      return Math.round(ms / 86400000);
    };

    const resolvedTasks = siteTasks.map(t => {
      const s = t.startDate || t.weekStart || currentMonday;
      const rawE = t.endDate || addDays(s, 6);
      const e = rawE >= s ? rawE : s;
      const durationDays = Math.max(1, diffDays(s, e) + 1);
      return {
        ...t,
        resolvedStart: s,
        resolvedEnd: e,
        durationDays,
      };
    });

    let earliest = currentMonday;
    let latest = addDays(currentMonday, 41);

    if (resolvedTasks.length > 0) {
      earliest = resolvedTasks.reduce((min, t) => (t.resolvedStart < min ? t.resolvedStart : min), resolvedTasks[0].resolvedStart);
      latest = resolvedTasks.reduce((max, t) => (t.resolvedEnd > max ? t.resolvedEnd : max), resolvedTasks[0].resolvedEnd);
    }

    // Snap minDate to Monday of earliest task week
    const startObj = parseIso(earliest);
    const startDay = startObj.getUTCDay();
    const backToMon = startDay === 0 ? -6 : 1 - startDay;
    startObj.setUTCDate(startObj.getUTCDate() + backToMon);
    const axisStart = formatIso(startObj);

    // Ensure at least 6 weeks (42 days) horizontal axis span
    const minEnd = addDays(axisStart, 41);
    const rawAxisEnd = latest > minEnd ? latest : minEnd;
    const endObj = parseIso(rawAxisEnd);
    const endDay = endObj.getUTCDay();
    const fwdToSun = endDay === 0 ? 0 : 7 - endDay;
    endObj.setUTCDate(endObj.getUTCDate() + fwdToSun);
    const axisEnd = formatIso(endObj);

    const totalSpanDays = Math.max(7, diffDays(axisStart, axisEnd) + 1);

    // Build Weeks axis buckets
    const weeks: Array<{ label: string; subLabel: string; startIso: string; endIso: string; leftPct: number; widthPct: number }> = [];
    const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let cur = axisStart;
    let weekCounter = 1;
    while (cur <= axisEnd) {
      const wEnd = addDays(cur, 6);
      const clippedEnd = wEnd > axisEnd ? axisEnd : wEnd;
      const dObj = parseIso(cur);
      const offset = diffDays(axisStart, cur);
      const span = diffDays(cur, clippedEnd) + 1;
      weeks.push({
        label: `W${weekCounter}`,
        subLabel: `${monthNamesShort[dObj.getUTCMonth()]} ${String(dObj.getUTCDate()).padStart(2, '0')}`,
        startIso: cur,
        endIso: clippedEnd,
        leftPct: (offset / totalSpanDays) * 100,
        widthPct: (span / totalSpanDays) * 100,
      });
      cur = addDays(cur, 7);
      weekCounter++;
    }

    // Build Months axis buckets
    const months: Array<{ key: string; label: string; startIso: string; endIso: string; leftPct: number; widthPct: number; taskCount: number }> = [];
    let mCursor = parseIso(axisStart);
    while (formatIso(mCursor) <= axisEnd) {
      const yr = mCursor.getUTCFullYear();
      const mo = mCursor.getUTCMonth();
      const key = `${yr}-${String(mo + 1).padStart(2, '0')}`;
      const monthFirst = `${key}-01`;
      const nextMonthObj = new Date(Date.UTC(yr, mo + 1, 0));
      const monthLast = formatIso(nextMonthObj);

      const segStart = monthFirst < axisStart ? axisStart : monthFirst;
      const segEnd = monthLast > axisEnd ? axisEnd : monthLast;
      const offset = diffDays(axisStart, segStart);
      const span = Math.max(1, diffDays(segStart, segEnd) + 1);
      const countInMonth = resolvedTasks.filter(t => t.resolvedStart <= monthLast && t.resolvedEnd >= monthFirst).length;

      months.push({
        key,
        label: `${monthNamesShort[mo].toUpperCase()} ${yr}`,
        startIso: segStart,
        endIso: segEnd,
        leftPct: (offset / totalSpanDays) * 100,
        widthPct: (span / totalSpanDays) * 100,
        taskCount: countInMonth,
      });

      mCursor = new Date(Date.UTC(yr, mo + 1, 1));
    }

    // Group by 4 Phases
    const phaseGroups = PHASES_CONFIG.map(p => {
      const tasks = resolvedTasks
        .filter(t => t.phase === p.key)
        .map(t => {
          const offset = Math.max(0, diffDays(axisStart, t.resolvedStart));
          const span = Math.max(1, diffDays(t.resolvedStart, t.resolvedEnd) + 1);
          return {
            ...t,
            leftPct: (offset / totalSpanDays) * 100,
            widthPct: Math.min(100 - (offset / totalSpanDays) * 100, (span / totalSpanDays) * 100),
          };
        });

      const phaseStart = tasks.length > 0 ? tasks.reduce((min, t) => (t.resolvedStart < min ? t.resolvedStart : min), tasks[0].resolvedStart) : null;
      const phaseEnd = tasks.length > 0 ? tasks.reduce((max, t) => (t.resolvedEnd > max ? t.resolvedEnd : max), tasks[0].resolvedEnd) : null;
      const phaseLeftPct = phaseStart ? (Math.max(0, diffDays(axisStart, phaseStart)) / totalSpanDays) * 100 : 0;
      const phaseWidthPct = phaseStart && phaseEnd
        ? Math.min(100 - phaseLeftPct, (Math.max(1, diffDays(phaseStart, phaseEnd) + 1) / totalSpanDays) * 100)
        : 0;
      const percentage = currentSite ? calculatePhaseProgress(currentSite, p.key, siteTasks) : 0;

      return {
        ...p,
        tasks,
        percentage,
        phaseStart,
        phaseEnd,
        phaseLeftPct,
        phaseWidthPct,
      };
    });

    return {
      axisStart,
      axisEnd,
      earliest,
      latest,
      totalSpanDays,
      weeks,
      months,
      phaseGroups,
      totalTasks: resolvedTasks.length,
    };
  }, [siteTasks, currentMonday, currentSite]);

  // Certified Project Timeline PDF Export
  const handleDownloadTimelinePDF = async () => {
    if (!currentSite || isDownloadingTimelinePdf) return;
    setIsDownloadingTimelinePdf(true);

    try {
      const logoAsset = await loadSilverstarLogo();
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 14;
      const contentWidth = pageWidth - margin * 2; // 182mm

      const C = {
        navy: [15, 42, 74] as [number, number, number],
        amber: [232, 89, 12] as [number, number, number],
        amberSoft: [254, 243, 199] as [number, number, number],
        slate900: [15, 23, 42] as [number, number, number],
        slate800: [30, 41, 59] as [number, number, number],
        slate700: [51, 65, 85] as [number, number, number],
        slate600: [71, 85, 105] as [number, number, number],
        slate400: [148, 163, 184] as [number, number, number],
        slate200: [226, 232, 240] as [number, number, number],
        slate100: [241, 245, 249] as [number, number, number],
        slate50: [248, 250, 252] as [number, number, number],
        white: [255, 255, 255] as [number, number, number],
        emerald: [21, 128, 61] as [number, number, number],
        emeraldBg: [236, 253, 245] as [number, number, number],
        blue: [37, 99, 235] as [number, number, number],
        blueBg: [239, 246, 255] as [number, number, number],
        red: [185, 28, 28] as [number, number, number],
        redBg: [254, 242, 242] as [number, number, number],
      };

      const assignedEngineers = getSiteUsers(currentSite.id, 'Engineer');
      const engineerName = assignedEngineers[0]?.name || currentUser?.name || 'Site Engineer';
      const timestampStr = new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      let y = 0;

      // Page 1 Header Banner
      const drawTimelineHeader = () => {
        doc.setFillColor(...C.navy);
        doc.rect(0, 0, pageWidth, 27, 'F');
        doc.setFillColor(...C.amber);
        doc.rect(0, 26.5, pageWidth, 1.2, 'F');

        if (logoAsset) {
          const boxX = margin;
          const boxY = 4.5;
          const boxW = 24;
          const boxH = 17.5;
          doc.setFillColor(...C.white);
          doc.roundedRect(boxX, boxY, boxW, boxH, 1.5, 1.5, 'F');
          doc.setDrawColor(...C.slate200);
          doc.setLineWidth(0.25);
          doc.roundedRect(boxX, boxY, boxW, boxH, 1.5, 1.5, 'S');

          const pad = 1.2;
          const scale = Math.min((boxW - pad * 2) / logoAsset.width, (boxH - pad * 2) / logoAsset.height);
          const drawW = logoAsset.width * scale;
          const drawH = logoAsset.height * scale;
          doc.addImage(
            logoAsset.dataUrl,
            'JPEG',
            boxX + (boxW - drawW) / 2,
            boxY + (boxH - drawH) / 2,
            drawW,
            drawH
          );
        } else {
          doc.setFillColor(...C.amber);
          doc.roundedRect(margin, 5, 16, 16, 2, 2, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9.5);
          doc.setTextColor(...C.navy);
          doc.text('SPMS', margin + 8, 15, { align: 'center' });
        }

        const titleX = logoAsset ? margin + 27.5 : margin + 20;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(...C.amber);
        doc.text('SPMS - Silverstar Project Management System', titleX, 10);

        doc.setFontSize(12.5);
        doc.setTextColor(...C.white);
        doc.text('CERTIFIED PROJECT TIMELINE REPORT', titleX, 16.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.2);
        doc.setTextColor(203, 213, 225);
        doc.text('Master Engineering Schedule · Combined Calendar & Gantt Baseline', titleX, 21.8);

        // Right Badge
        doc.setFillColor(...C.slate800);
        doc.roundedRect(pageWidth - margin - 42, 4.5, 42, 17.5, 1.5, 1.5, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.amber);
        doc.text('SITE SCHEDULE', pageWidth - margin - 21, 9.5, { align: 'center' });
        doc.setFontSize(8.5);
        doc.setTextColor(...C.white);
        doc.text(currentSite.id, pageWidth - margin - 21, 14.5, { align: 'center' });
        doc.setFontSize(6.5);
        doc.setTextColor(134, 239, 172);
        doc.text(`Progress: ${currentSite.progress}%`, pageWidth - margin - 21, 19, { align: 'center' });

        y = 32;
      };

      const drawContHeader = () => {
        doc.setFillColor(...C.navy);
        doc.rect(0, 0, pageWidth, 12, 'F');
        doc.setFillColor(...C.amber);
        doc.rect(0, 11.5, pageWidth, 0.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(...C.white);
        doc.text(`SPMS - CERTIFIED PROJECT TIMELINE REPORT · ${currentSite.name} (${currentSite.id})`, margin, 7.5);
        y = 17;
      };

      drawTimelineHeader();

      // 1. Site Details Summary Table (Project ID, Location, Engineer, Timestamp)
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, y, contentWidth, 21, 1.8, 1.8, 'FD');

      const halfW = contentWidth / 2;
      doc.line(margin + halfW, y, margin + halfW, y + 21);
      doc.line(margin, y + 10.5, margin + contentWidth, y + 10.5);

      // Cell 1: Project ID & Name
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...C.slate400);
      doc.text('PROJECT ID & SITE NAME', margin + 3.5, y + 4);
      doc.setFontSize(8);
      doc.setTextColor(...C.slate900);
      doc.text(`${currentSite.id} · ${currentSite.name}`, margin + 3.5, y + 8.5);

      // Cell 2: Location
      doc.setFontSize(6.2);
      doc.setTextColor(...C.slate400);
      doc.text('PROJECT LOCATION', margin + halfW + 3.5, y + 4);
      doc.setFontSize(8);
      doc.setTextColor(...C.slate900);
      doc.text(currentSite.location, margin + halfW + 3.5, y + 8.5);

      // Cell 3: Assigned Engineer
      doc.setFontSize(6.2);
      doc.setTextColor(...C.slate400);
      doc.text('ASSIGNED CIVIL ENGINEER', margin + 3.5, y + 14.5);
      doc.setFontSize(8);
      doc.setTextColor(...C.blue);
      doc.text(engineerName, margin + 3.5, y + 19);

      // Cell 4: Timestamp & Schedule Span
      doc.setFontSize(6.2);
      doc.setTextColor(...C.slate400);
      doc.text('REPORT TIMESTAMP & TIMELINE WINDOW', margin + halfW + 3.5, y + 14.5);
      doc.setFontSize(7.5);
      doc.setTextColor(...C.slate900);
      doc.text(`${timestampStr}  |  ${timelineComputed.axisStart} to ${timelineComputed.axisEnd}`, margin + halfW + 3.5, y + 19);

      y += 26;

      // 2. High-Resolution Static Visual Gantt Chart Section
      const taskColW = 58;
      const dateColW = 32;
      const ganttColW = contentWidth - taskColW - dateColW; // 92mm
      const ganttX = margin + taskColW + dateColW;

      const drawGanttAxisHeader = () => {
        // Section Title Bar
        doc.setFillColor(...C.navy);
        doc.roundedRect(margin, y, contentWidth, 7, 1.2, 1.2, 'F');
        doc.setFillColor(...C.amber);
        doc.roundedRect(margin, y, 2.5, 7, 1, 1, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...C.white);
        doc.text('PROJECT GANTT CHART TIMELINE & SCHEDULE', margin + 5, y + 4.8);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.8);
        doc.setTextColor(203, 213, 225);
        doc.text(`${timelineComputed.totalTasks} Tasks · ${timelineComputed.totalSpanDays} Calendar Days`, margin + contentWidth - 3, y + 4.8, { align: 'right' });

        y += 8;

        // Dual Header Row: Left Columns + Months/Weeks Axis
        doc.setFillColor(...C.slate800);
        doc.rect(margin, y, contentWidth, 10, 'F');
        doc.setDrawColor(...C.slate700);
        doc.setLineWidth(0.25);
        doc.line(margin + taskColW, y, margin + taskColW, y + 10);
        doc.line(ganttX, y, ganttX, y + 10);
        doc.line(ganttX, y + 5, margin + contentWidth, y + 5);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.5);
        doc.setTextColor(...C.white);
        doc.text('PHASE / WORK PACKAGE TASK', margin + 2.5, y + 6.2);
        doc.text('START - END', margin + taskColW + dateColW / 2, y + 6.2, { align: 'center' });

        // Months Row (Top 5mm of Gantt header)
        timelineComputed.months.forEach((mo, idx) => {
          const mx = ganttX + (mo.leftPct / 100) * ganttColW;
          const mw = (mo.widthPct / 100) * ganttColW;
          if (idx > 0) {
            doc.setDrawColor(...C.slate600);
            doc.line(mx, y, mx, y + 5);
          }
          if (mw > 10) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(5.8);
            doc.setTextColor(...C.amberSoft);
            doc.text(mo.label, mx + mw / 2, y + 3.5, { align: 'center' });
          }
        });

        // Weeks Row (Bottom 5mm of Gantt header)
        timelineComputed.weeks.forEach((wk, idx) => {
          const wx = ganttX + (wk.leftPct / 100) * ganttColW;
          const ww = (wk.widthPct / 100) * ganttColW;
          if (idx > 0) {
            doc.setDrawColor(...C.slate700);
            doc.line(wx, y + 5, wx, y + 10);
          }
          if (ww > 6.5) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(5);
            doc.setTextColor(203, 213, 225);
            doc.text(timelineComputed.weeks.length <= 10 ? wk.subLabel : wk.label, wx + ww / 2, y + 8.3, { align: 'center' });
          }
        });

        y += 10;
      };

      const checkTimelinePageBreak = (neededH: number) => {
        if (y + neededH > pageHeight - 20) {
          doc.addPage();
          drawContHeader();
          drawGanttAxisHeader();
        }
      };

      drawGanttAxisHeader();

      // Render Phases & Tasks
      timelineComputed.phaseGroups.forEach(group => {
        checkTimelinePageBreak(14);

        // Phase Summary Header Row
        doc.setFillColor(...C.slate100);
        doc.rect(margin, y, contentWidth, 6.5, 'F');
        doc.setDrawColor(...C.slate200);
        doc.setLineWidth(0.25);
        doc.rect(margin, y, contentWidth, 6.5, 'S');
        doc.line(margin + taskColW, y, margin + taskColW, y + 6.5);
        doc.line(ganttX, y, ganttX, y + 6.5);

        // Vertical week guide lines inside phase row
        timelineComputed.weeks.forEach((wk, idx) => {
          if (idx > 0) {
            const wx = ganttX + (wk.leftPct / 100) * ganttColW;
            doc.setDrawColor(...C.slate200);
            doc.line(wx, y, wx, y + 6.5);
          }
        });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(...C.navy);
        doc.text(`${group.label.toUpperCase()} (${group.percentage}%)`, margin + 2.5, y + 4.4);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.8);
        doc.setTextColor(...C.slate600);
        if (group.phaseStart && group.phaseEnd) {
          doc.text(`${group.phaseStart.slice(5)} -> ${group.phaseEnd.slice(5)}`, margin + taskColW + dateColW / 2, y + 4.4, { align: 'center' });

          // Phase Summary Bracket Bar on Gantt Track
          const barX = ganttX + (group.phaseLeftPct / 100) * ganttColW;
          const barW = Math.max(2, (group.phaseWidthPct / 100) * ganttColW);
          doc.setFillColor(...C.navy);
          doc.roundedRect(barX, y + 2, barW, 2.5, 0.7, 0.7, 'F');
        } else {
          doc.text('No tasks', margin + taskColW + dateColW / 2, y + 4.4, { align: 'center' });
        }

        y += 6.5;

        if (group.tasks.length === 0) {
          checkTimelinePageBreak(6);
          doc.setFillColor(...C.white);
          doc.rect(margin, y, contentWidth, 5.5, 'FD');
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(6);
          doc.setTextColor(...C.slate400);
          doc.text('No scheduled tasks recorded for this phase.', margin + 4, y + 3.8);
          y += 5.5;
        } else {
          group.tasks.forEach((task, tIdx) => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(6.2);
            const wrappedTitle: string[] = doc.splitTextToSize(task.text, taskColW - 5).slice(0, 2);
            const rowH = wrappedTitle.length > 1 ? 8.5 : 6.5;

            checkTimelinePageBreak(rowH);

            doc.setFillColor(...(tIdx % 2 === 0 ? C.white : C.slate50));
            doc.rect(margin, y, contentWidth, rowH, 'F');
            doc.setDrawColor(...C.slate200);
            doc.setLineWidth(0.2);
            doc.rect(margin, y, contentWidth, rowH, 'S');
            doc.line(margin + taskColW, y, margin + taskColW, y + rowH);
            doc.line(ganttX, y, ganttX, y + rowH);

            // Vertical week gridlines on Gantt canvas
            timelineComputed.weeks.forEach((wk, idx) => {
              if (idx > 0) {
                const wx = ganttX + (wk.leftPct / 100) * ganttColW;
                doc.setDrawColor(...C.slate200);
                doc.line(wx, y, wx, y + rowH);
              }
            });

            // Task Title
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(6);
            doc.setTextColor(...C.slate900);
            wrappedTitle.forEach((line, lIdx) => {
              doc.text(line, margin + 2.5, y + 3.4 + lIdx * 3.1);
            });

            // Start & End Date + Duration
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(5.6);
            doc.setTextColor(...C.slate700);
            doc.text(`${task.resolvedStart.slice(5)} to ${task.resolvedEnd.slice(5)}`, margin + taskColW + dateColW / 2, y + 3.4, { align: 'center' });
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(5.4);
            const statusColor = task.status === 'done' ? C.emerald : task.status === 'hold' ? C.amber : C.blue;
            doc.setTextColor(...statusColor);
            doc.text(`${task.durationDays}d · ${task.status.toUpperCase()}`, margin + taskColW + dateColW / 2, y + (wrappedTitle.length > 1 ? 6.8 : 5.6), { align: 'center' });

            // Colored Gantt Bar
            const barX = ganttX + (task.leftPct / 100) * ganttColW;
            const barW = Math.max(2.5, (task.widthPct / 100) * ganttColW);
            const barY = y + (rowH - 3.6) / 2;
            doc.setFillColor(...statusColor);
            doc.roundedRect(barX, barY, barW, 3.6, 0.9, 0.9, 'F');

            if (barW > 9) {
              doc.setFont('helvetica', 'bold');
              doc.setFontSize(5);
              doc.setTextColor(...C.white);
              doc.text(`${task.durationDays}d`, barX + barW / 2, barY + 2.6, { align: 'center' });
            }

            y += rowH;
          });
        }
      });

      y += 6;

      // 3. OFFICIAL TIMELINE VALIDATION & SIGN-OFF SECTION
      if (y + 52 > pageHeight - 16) {
        doc.addPage();
        drawContHeader();
      }

      doc.setFillColor(...C.navy);
      doc.roundedRect(margin, y, contentWidth, 6.8, 1.2, 1.2, 'F');
      doc.setFillColor(...C.amber);
      doc.roundedRect(margin, y, 2.5, 6.8, 1, 1, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...C.white);
      doc.text('OFFICIAL TIMELINE VALIDATION & SIGN-OFF', margin + 5, y + 4.7);
      y += 9;

      const boxH = 38;
      const colGap = 4;
      const sigBoxW = 66;
      const sealBoxW = 52;
      const ebmBoxW = contentWidth - sigBoxW - sealBoxW - colGap * 2; // 56mm

      // Panel 1: Engineer Electronic Verification Signature Block
      doc.setFillColor(...C.slate50);
      doc.setDrawColor(...C.slate200);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, sigBoxW, boxH, 1.8, 1.8, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(...C.slate600);
      doc.text('ENGINEER ELECTRONIC SIGNATURE', margin + 3.5, y + 5);

      // Stylized handwritten signature graphic in blue ink
      doc.setDrawColor(...C.blue);
      doc.setLineWidth(0.5);
      doc.line(margin + 6, y + 16, margin + 18, y + 11);
      doc.line(margin + 18, y + 11, margin + 25, y + 17);
      doc.line(margin + 25, y + 17, margin + 39, y + 12);
      doc.line(margin + 4, y + 19, margin + sigBoxW - 4, y + 19);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...C.navy);
      const engLines = doc.splitTextToSize(engineerName, sigBoxW - 7);
      doc.text(engLines[0] || '', margin + 3.5, y + 24);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.setTextColor(...C.slate600);
      doc.text('Managing Civil Engineer · Silverstar Construction Ltd', margin + 3.5, y + 28.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...C.emerald);
      doc.text('Electronically Verified & Signed Off', margin + 3.5, y + 33.5);

      // Panel 2: SPMS Official Validation Seal
      const sealX = margin + sigBoxW + colGap;
      doc.setFillColor(...C.redBg);
      doc.setDrawColor(...C.red);
      doc.setLineWidth(0.6);
      doc.setLineDashPattern([2, 1.2], 0);
      doc.roundedRect(sealX, y, sealBoxW, boxH, 2, 2, 'FD');
      doc.setLineDashPattern([], 0);
      doc.setLineWidth(0.25);
      doc.roundedRect(sealX + 2, y + 2, sealBoxW - 4, boxH - 4, 1.2, 1.2, 'S');

      const sealCenter = sealX + sealBoxW / 2;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...C.red);
      doc.text('SPMS OFFICIAL VALIDATION SEAL', sealCenter, y + 8, { align: 'center' });

      doc.setFontSize(7.2);
      doc.setTextColor(...C.slate900);
      doc.text('CERTIFIED SCHEDULE', sealCenter, y + 14.5, { align: 'center' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.6);
      doc.setTextColor(...C.slate700);
      doc.text('SILVERSTAR CONSTRUCTION LTD', sealCenter, y + 19.5, { align: 'center' });
      doc.text(`SITE REF: ${currentSite.id}`, sealCenter, y + 24, { align: 'center' });
      doc.text(`DATE: ${new Date().toISOString().slice(0, 10)}`, sealCenter, y + 28.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(...C.emerald);
      doc.text('APPROVED BASELINE', sealCenter, y + 33.5, { align: 'center' });

      // Panel 3: REPUBLIC OF RWANDA EBM VERIFIED RECORD Specimen Seal & QR Code
      const ebmX = sealX + sealBoxW + colGap;
      doc.setFillColor(...C.emeraldBg);
      doc.setDrawColor(...C.emerald);
      doc.setLineWidth(0.45);
      doc.roundedRect(ebmX, y, ebmBoxW, boxH, 1.8, 1.8, 'FD');

      const qrSize = 18;
      const qrX = ebmX + ebmBoxW - qrSize - 3;
      const qrY = y + 5;

      // Left Text in EBM Panel
      const ebmTextW = ebmBoxW - qrSize - 7;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.8);
      doc.setTextColor(...C.emerald);
      doc.text('REPUBLIC OF RWANDA', ebmX + 3, y + 7.5);
      doc.setFontSize(6.2);
      doc.setTextColor(...C.slate900);
      doc.text('EBM VERIFIED', ebmX + 3, y + 12.5);
      doc.text('RECORD', ebmX + 3, y + 16.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5);
      doc.setTextColor(...C.slate600);
      const specLines = doc.splitTextToSize('SPECIMEN SEAL · RRA COMPLIANT AUDIT', ebmTextW);
      specLines.forEach((sl: string, sIdx: number) => {
        doc.text(sl, ebmX + 3, y + 22 + sIdx * 3.2);
      });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5);
      doc.setTextColor(...C.navy);
      doc.text(`ID: ${currentSite.id}`, ebmX + 3, y + 33.5);

      // Crisp Deterministic Vector QR Code Graphic
      doc.setFillColor(...C.white);
      doc.setDrawColor(...C.slate900);
      doc.setLineWidth(0.3);
      doc.rect(qrX, qrY, qrSize, qrSize, 'FD');

      const gridN = 9;
      const cell = (qrSize - 2) / gridN;
      const qStartX = qrX + 1;
      const qStartY = qrY + 1;
      const seedStr = `${currentSite.id}-${timelineComputed.axisStart}-${timelineComputed.totalTasks}`;

      for (let r = 0; r < gridN; r++) {
        for (let c = 0; c < gridN; c++) {
          const isTopLeft = r < 3 && c < 3;
          const isTopRight = r < 3 && c >= gridN - 3;
          const isBottomLeft = r >= gridN - 3 && c < 3;
          let filled = false;

          if (isTopLeft || isTopRight || isBottomLeft) {
            const lr = r >= gridN - 3 ? r - (gridN - 3) : r;
            const lc = c >= gridN - 3 ? c - (gridN - 3) : c;
            filled = !(lr === 1 && lc === 1) ? true : true;
            if (lr === 1 && lc === 1) filled = true;
            // Solid outer / hollow ring look on 3x3 finder
            filled = lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1);
          } else {
            const code = seedStr.charCodeAt((r * gridN + c) % seedStr.length);
            filled = ((code + r * 3 + c * 5) % 2) === 0;
          }

          if (filled) {
            doc.setFillColor(...C.slate900);
            doc.rect(qStartX + c * cell, qStartY + r * cell, cell, cell, 'F');
          }
        }
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.8);
      doc.setTextColor(...C.slate700);
      doc.text('SCAN TO VERIFY', qrX + qrSize / 2, qrY + qrSize + 3.5, { align: 'center' });

      // Footers across all pages
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setDrawColor(...C.slate200);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 12, margin + contentWidth, pageHeight - 12);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6);
        doc.setTextColor(...C.slate400);
        doc.text('SPMS - Silverstar Project Management System · Certified Project Timeline Report', margin, pageHeight - 8);
        doc.text(`Generated: ${new Date().toLocaleDateString('en-GB')} · Page ${i} of ${totalPages}`, margin + contentWidth, pageHeight - 8, { align: 'right' });
      }

      doc.save(`SPMS_Project_Timeline_${currentSite.id}.pdf`);
      toast(`Certified Project Timeline PDF downloaded for ${currentSite.name}`);
    } catch (err) {
      console.error(err);
      toast('Failed to generate Project Timeline PDF.', 'error');
    } finally {
      setIsDownloadingTimelinePdf(false);
    }
  };

  // Navigation handlers
  const handlePrevWeek = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() - 7);
    setSelectedDate(d.toISOString().slice(0, 10));
    setSelectedReportId(null);
  };

  const handleNextWeek = () => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + 7);
    setSelectedDate(d.toISOString().slice(0, 10));
    setSelectedReportId(null);
  };

  const handleSaveEditTask = (taskId: string) => {
    if (!editingTaskText.trim()) return;
    updateTaskTitle(taskId, editingTaskText);
    setEditingTaskId(null);
    setEditingTaskText('');
  };

  const handleSendInstruction = () => {
    if (!instructionText.trim() || !currentSite) return;
    addInstruction(
      currentSite.id,
      instructionText.trim(),
      activeReport ? activeReport.id : undefined
    );
    setInstructionText('');
    setInstructionOpen(false);
  };

  const handleCreateSnapshot = () => {
    if (!currentSite) return;
    if (!changesMadeText.trim()) {
      toast('Please enter a brief summary of weekly progress and changes.', 'error');
      return;
    }
    submitWeeklySnapshot(
      currentSite.id,
      currentMonday,
      changesMadeText.trim(),
      snapshotNotes.trim()
    );
    setChangesMadeText('');
    setSnapshotNotes('');
    setSnapshotModalOpen(false);
  };

  // Monthly calendar grid computation for the Schedule Calendar tab
  const calendarGridData = useMemo(() => {
    const [yrStr, moStr] = calendarMonthIso.split('-');
    const yr = Number(yrStr) || 2026;
    const mo = Number(moStr) || 11;
    const firstOfMonth = new Date(Date.UTC(yr, mo - 1, 1));
    const monthLabel = firstOfMonth.toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });

    // Monday-first grid offset (0 = Mon .. 6 = Sun)
    const dow = firstOfMonth.getUTCDay();
    const backDays = dow === 0 ? 6 : dow - 1;
    const gridStart = new Date(firstOfMonth);
    gridStart.setUTCDate(firstOfMonth.getUTCDate() - backDays);

    const cells: Array<{
      iso: string;
      dayNum: number;
      inMonth: boolean;
      tasks: Array<WeeklyTask & { resolvedStart: string; resolvedEnd: string }>;
    }> = [];

    const tasksWithDates = siteTasks.map(t => {
      const s = t.startDate || t.weekStart || currentMonday;
      const rawE = t.endDate || addIsoDays(s, 6);
      const e = rawE >= s ? rawE : s;
      return { ...t, resolvedStart: s, resolvedEnd: e };
    });

    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(gridStart);
      cellDate.setUTCDate(gridStart.getUTCDate() + i);
      const iso = cellDate.toISOString().slice(0, 10);
      const inMonth = cellDate.getUTCMonth() === mo - 1;
      const dayTasks = tasksWithDates.filter(t => t.resolvedStart <= iso && t.resolvedEnd >= iso);
      cells.push({
        iso,
        dayNum: cellDate.getUTCDate(),
        inMonth,
        tasks: dayTasks,
      });
    }

    const selectedDayTasks = tasksWithDates.filter(
      t => t.resolvedStart <= calendarSelectedDate && t.resolvedEnd >= calendarSelectedDate
    );

    return { monthLabel, cells, selectedDayTasks };
  }, [calendarMonthIso, calendarSelectedDate, siteTasks, currentMonday]);

  const shiftCalendarMonth = (deltaMonths: number) => {
    const [yrStr, moStr] = calendarMonthIso.split('-');
    const d = new Date(Date.UTC(Number(yrStr), Number(moStr) - 1 + deltaMonths, 1));
    setCalendarMonthIso(d.toISOString().slice(0, 7));
  };

  const openProjectTimelineModal = (taskToEdit?: WeeklyTask) => {
    const today = getTodayLocalIso();
    setTimelineViewTab('calendar');
    if (taskToEdit) {
      const s = taskToEdit.startDate || taskToEdit.weekStart || today;
      const e = taskToEdit.endDate && taskToEdit.endDate >= s ? taskToEdit.endDate : addIsoDays(s, 6);
      setCalendarEditingTaskId(taskToEdit.id);
      setCalendarFormPhase(taskToEdit.phase);
      setCalendarFormText(taskToEdit.text);
      setCalendarFormStart(s);
      setCalendarFormEnd(e);
      setCalendarSelectedDate(s);
      setCalendarMonthIso(s.slice(0, 7));
    } else {
      setCalendarEditingTaskId(null);
      setCalendarFormPhase('foundation');
      setCalendarFormText('');
      setCalendarSelectedDate(today);
      setCalendarFormStart(today);
      setCalendarFormEnd(addIsoDays(today, 6));
      setCalendarMonthIso(today.slice(0, 7));
    }
    setTimelineModalOpen(true);
  };

  const handleSelectCalendarDate = (iso: string) => {
    setCalendarSelectedDate(iso);
    if (!calendarEditingTaskId) {
      const prevDur = Math.max(0, diffIsoDays(calendarFormStart, calendarFormEnd));
      setCalendarFormStart(iso);
      setCalendarFormEnd(addIsoDays(iso, prevDur));
    }
    if (iso.slice(0, 7) !== calendarMonthIso) {
      setCalendarMonthIso(iso.slice(0, 7));
    }
  };

  const handleLoadTaskIntoCalendarForm = (task: WeeklyTask) => {
    const s = task.startDate || task.weekStart || getTodayLocalIso();
    const e = task.endDate && task.endDate >= s ? task.endDate : addIsoDays(s, 6);
    setCalendarEditingTaskId(task.id);
    setCalendarFormPhase(task.phase);
    setCalendarFormText(task.text);
    setCalendarFormStart(s);
    setCalendarFormEnd(e);
    setCalendarSelectedDate(s);
  };

  const handleConfirmCalendarTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSite) return;
    const trimmed = calendarFormText.trim();
    if (!trimmed) {
      toast('Please enter a task name.', 'error');
      return;
    }
    if (!calendarFormStart || !calendarFormEnd) {
      toast('Please choose both a Start Date and an End Date.', 'error');
      return;
    }
    const normalizedEnd = calendarFormEnd < calendarFormStart ? calendarFormStart : calendarFormEnd;

    if (calendarEditingTaskId) {
      updateTaskDetails(calendarEditingTaskId, {
        phase: calendarFormPhase,
        text: trimmed,
        startDate: calendarFormStart,
        endDate: normalizedEnd,
      });
    } else {
      addWeeklyTask(calendarFormPhase, trimmed, currentSite.id, calendarFormStart, normalizedEnd);
    }

    setCalendarEditingTaskId(null);
    setCalendarFormText('');
    setTimelineModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 pb-20">
      
      {/* Top Engineer Action Subnav */}
      <div className="bg-white border-b border-slate-200 shadow-xs sticky top-[94px] md:top-16 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 sm:py-0 min-h-[50px] sm:h-14 gap-2">
            
            {/* View switcher */}
            <div className="flex items-center space-x-1.5 sm:space-x-2 overflow-x-auto custom-scrollbar pb-0.5 sm:pb-0">
              <button
                onClick={() => setViewMode('dashboard')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'dashboard'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                All Projects
              </button>

              <button
                onClick={() => setViewMode('site')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'site'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                Site Progress & Tasks
              </button>

              <button
                onClick={() => setViewMode('snapshots')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'snapshots'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                Weekly Snapshots
              </button>

              <button
                onClick={() => setViewMode('rates')}
                className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  viewMode === 'rates'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                Labour Rates
              </button>
            </div>

            {/* Site Switcher Dropdown */}
            {authorizedSites.length > 0 && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider hidden sm:inline shrink-0">
                  Managing:
                </span>
                <select
                  value={currentSite?.id}
                  onChange={e => {
                    setActiveSiteId(e.target.value);
                    if (viewMode === 'dashboard') setViewMode('site');
                  }}
                  className="bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold py-1.5 px-2.5 sm:px-3 rounded-lg w-full sm:w-auto max-w-full sm:max-w-[240px] truncate"
                >
                  {authorizedSites.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.id}: {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6">

        {/* ==================================================== */}
        {/* VIEW 1: ALL PROJECTS DASHBOARD                       */}
        {/* ==================================================== */}
        {viewMode === 'dashboard' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                Engineering Projects Portfolio
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Overview of assigned construction sites, multi-phase completion percentages, and latest instructions.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Site ID</th>
                      <th className="py-3 px-3">Site Name</th>
                      <th className="py-3 px-4">Progress Breakdown (4 Phases)</th>
                      <th className="py-3 px-4">Latest Engineer Comment</th>
                      <th className="py-3 px-3">Drawings &amp; Documents</th>
                      <th className="py-3 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                  {authorizedSites.map(site => {
                    const latestIns = state.instructions.find(i => i.siteId === site.id);
                    const fp = calculatePhaseProgress(site, 'foundation', state.weeklyTasks);
                    const ep = calculatePhaseProgress(site, 'elevation', state.weeklyTasks);
                    const rp = calculatePhaseProgress(site, 'roofing', state.weeklyTasks);
                    const fip = calculatePhaseProgress(site, 'finishing', state.weeklyTasks);
                    const siteDrawings = site.drawings || [];

                    return (
                      <tr key={site.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-amber-700 whitespace-nowrap">
                          {site.id}
                        </td>
                        <td className="py-3 px-3">
                          <button
                            onClick={() => {
                              setActiveSiteId(site.id);
                              setViewMode('site');
                            }}
                            className="font-bold text-slate-900 hover:text-blue-600 text-left"
                          >
                            {site.name}
                          </button>
                          <div className="text-[11px] text-slate-500">{site.location}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-sm text-slate-900 w-10">
                              {site.progress}%
                            </span>
                            <div className="flex-1 grid grid-cols-4 gap-1 max-w-[200px]">
                              {/* 4 phase blocks: green when done, amber when ongoing, gray when 0 */}
                              <div
                                title={`Foundation: ${fp}% (${site.phases.foundation})`}
                                className={`h-2.5 rounded-xs ${
                                  site.phases.foundation === 'done' ? 'bg-emerald-600' : fp > 0 ? 'bg-amber-500' : 'bg-slate-200'
                                }`}
                              />
                              <div
                                title={`Elevation: ${ep}% (${site.phases.elevation})`}
                                className={`h-2.5 rounded-xs ${
                                  site.phases.elevation === 'done' ? 'bg-emerald-600' : ep > 0 ? 'bg-amber-500' : 'bg-slate-200'
                                }`}
                              />
                              <div
                                title={`Roofing: ${rp}% (${site.phases.roofing})`}
                                className={`h-2.5 rounded-xs ${
                                  site.phases.roofing === 'done' ? 'bg-emerald-600' : rp > 0 ? 'bg-amber-500' : 'bg-slate-200'
                                }`}
                              />
                              <div
                                title={`Finishing: ${fip}% (${site.phases.finishing})`}
                                className={`h-2.5 rounded-xs ${
                                  site.phases.finishing === 'done' ? 'bg-emerald-600' : fip > 0 ? 'bg-amber-500' : 'bg-slate-200'
                                }`}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 max-w-sm truncate text-slate-600">
                          {latestIns ? (
                            <span>{latestIns.message}</span>
                          ) : (
                            <span className="text-slate-400 italic">No instructions issued yet</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {siteDrawings.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDrawingIdx(0);
                                setDrawingModalSite(site);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded text-xs font-bold transition-colors cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5 text-amber-700" />
                              <span>
                                View/Download Drawing{siteDrawings.length > 1 ? ` (${siteDrawings.length})` : ''}
                              </span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 text-slate-400 text-[11px] font-medium">
                              <FileText className="w-3 h-3" />
                              <span>No drawings uploaded</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => {
                              setActiveSiteId(site.id);
                              setViewMode('site');
                            }}
                            className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-bold"
                          >
                            Manage Site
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
        )}

        {/* ==================================================== */}
        {/* VIEW 2: SITE DETAIL & 4 PHASES MANAGEMENT            */}
        {/* ==================================================== */}
        {viewMode === 'site' && currentSite && (
          <div className="space-y-6">
            
            {/* Site Header Block */}
            <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded border border-amber-300">
                    {currentSite.id}
                  </span>
                  <span className="text-xs text-slate-500 font-semibold">{currentSite.location}</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mt-1 font-display">
                  {currentSite.name}
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">{currentSite.description}</p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full md:w-auto">
                <button
                  onClick={() => setSnapshotModalOpen(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                >
                  <FileCheck className="w-4 h-4" />
                  <span>Submit Weekly Snapshot</span>
                </button>

                <button
                  onClick={() => openProjectTimelineModal()}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <CalendarRange className="w-4 h-4" />
                  <span>Project Timeline</span>
                </button>
              </div>
            </div>

            {/* Site Progress Ruler (4 Phases Formula) */}
            <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Total Construction Progress
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl sm:text-4xl font-extrabold font-mono text-slate-900">
                      {currentSite.progress}%
                    </span>
                    <span className="text-xs text-slate-500">
                      (Average of 4 phases · 25% max each)
                    </span>
                  </div>
                </div>
                <div className="text-right text-[11px] sm:text-xs text-slate-400">
                  Last updated by {currentSite.progressUpdatedBy || 'Engineer'}
                </div>
              </div>

              {/* Progress Bar Container */}
              <div className="relative">
                <div className="h-4 sm:h-5 bg-slate-100 rounded-full border border-slate-200 overflow-hidden flex">
                  {PHASES_CONFIG.map(phase => {
                    const pct = calculatePhaseProgress(currentSite, phase.key, siteTasks);
                    // Each phase contributes max 25% to overall = pct * 0.25
                    const contribution = pct * 0.25;
                    const isDone = currentSite.phases[phase.key] === 'done';

                    return (
                      <div
                        key={phase.key}
                        className={`h-full border-r border-white/40 transition-all ${
                          isDone ? 'bg-emerald-600' : 'bg-blue-600'
                        }`}
                        style={{ width: `${contribution}%` }}
                        title={`${phase.label}: ${pct}% (Contributes ${Math.round(contribution)}% to site)`}
                      />
                    );
                  })}
                </div>
                <div className="flex justify-between text-[9px] sm:text-[10px] font-mono font-semibold text-slate-400 mt-1.5 px-0.5">
                  <span>0%</span>
                  <span>25% <span className="hidden sm:inline">(Foundation)</span></span>
                  <span>50% <span className="hidden sm:inline">(Structure)</span></span>
                  <span>75% <span className="hidden sm:inline">(Roofing)</span></span>
                  <span>100% <span className="hidden sm:inline">(Finished)</span></span>
                </div>
              </div>
            </div>

            {/* 4 Phases Task Board (User Specification) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {PHASES_CONFIG.map(phase => {
                const phaseTasks = siteTasks.filter(t => t.phase === phase.key);
                const pct = calculatePhaseProgress(currentSite, phase.key, siteTasks);
                const isExplicitDone = currentSite.phases[phase.key] === 'done';
                const isOngoing = currentSite.phases[phase.key] === 'ongoing';

                return (
                  <div
                    key={phase.key}
                    className={`bg-white rounded-xl border flex flex-col overflow-hidden shadow-xs transition-shadow ${
                      isExplicitDone
                        ? 'border-emerald-300 ring-1 ring-emerald-200'
                        : 'border-slate-200'
                    }`}
                  >
                    {/* Phase Header */}
                    <div className={`p-3.5 border-b ${
                      isExplicitDone
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : isOngoing
                        ? 'bg-amber-50/50 border-amber-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                          {phase.label}
                        </span>
                        <span className="font-mono font-extrabold text-base text-slate-900">
                          {pct}%
                        </span>
                      </div>

                      {/* Phase Bar */}
                      <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mt-2">
                        <div
                          className={`h-full ${isExplicitDone ? 'bg-emerald-600' : 'bg-blue-600'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      {/* Phase Confirmation Controls */}
                      <div className="mt-3 flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-500">Phase Status:</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const next: PhaseState = isOngoing ? 'none' : 'ongoing';
                              setPhaseState(currentSite.id, phase.key, next);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${
                              isOngoing
                                ? 'bg-amber-500 text-slate-950 shadow-xs'
                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                          >
                            Ongoing
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next: PhaseState = isExplicitDone ? 'ongoing' : 'done';
                              setPhaseState(currentSite.id, phase.key, next);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${
                              isExplicitDone
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                            }`}
                          >
                            {isExplicitDone ? 'Done ✓' : 'Confirm Done'}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Task List */}
                    <div className="p-3 flex-1">
                      <div className="space-y-2 overflow-y-auto max-h-72">
                        {phaseTasks.length === 0 ? (
                          <div className="text-center py-6 text-slate-400 text-xs italic">
                            No tasks set for this phase.
                          </div>
                        ) : (
                          phaseTasks.map(task => {
                            const isEditing = editingTaskId === task.id;
                            const isDone = task.status === 'done';
                            const isHold = task.status === 'hold';

                            return (
                              <div
                                key={task.id}
                                className={`p-2.5 rounded-lg border text-xs transition-colors ${
                                  isDone
                                    ? 'bg-emerald-50/50 border-emerald-200'
                                    : isHold
                                    ? 'bg-amber-50/50 border-amber-200'
                                    : 'bg-slate-50 border-slate-200'
                                }`}
                              >
                                {isEditing ? (
                                  <div className="space-y-2">
                                    <input
                                      type="text"
                                      value={editingTaskText}
                                      onChange={e => setEditingTaskText(e.target.value)}
                                      className="w-full bg-white border border-slate-300 rounded p-1 text-xs"
                                    />
                                    <div className="flex justify-end gap-1">
                                      <button
                                        onClick={() => setEditingTaskId(null)}
                                        className="px-2 py-0.5 text-[10px] border rounded"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        onClick={() => handleSaveEditTask(task.id)}
                                        className="px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded font-bold"
                                      >
                                        Save
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="font-medium text-slate-800 leading-snug">
                                      {task.text}
                                    </div>
                                    {(() => {
                                      const badge = getTaskDeadlineBadge(task);
                                      if (!badge) return null;
                                      return (
                                        <div className="mt-1.5 flex items-center justify-between gap-1.5 flex-wrap">
                                          <button
                                            type="button"
                                            onClick={() => openProjectTimelineModal(task)}
                                            className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 hover:text-indigo-700 transition-colors cursor-pointer"
                                            title="Click to edit schedule dates in Project Timeline"
                                          >
                                            <Calendar className="w-2.5 h-2.5 shrink-0" />
                                            <span>{badge.dateLabel}</span>
                                          </button>
                                          <span
                                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold leading-none ${badge.className}`}
                                          >
                                            {task.status === 'done' ? (
                                              <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                                            ) : (
                                              <Clock className="w-2.5 h-2.5 shrink-0" />
                                            )}
                                            <span>{badge.label}</span>
                                          </span>
                                        </div>
                                      );
                                    })()}
                                    <div className="mt-2 flex items-center justify-between">
                                      <select
                                        value={task.status}
                                        onChange={e => updateTaskStatus(task.id, e.target.value as TaskStatus)}
                                        className="bg-white border border-slate-300 text-slate-700 text-[11px] font-semibold rounded px-1.5 py-0.5 outline-none cursor-pointer"
                                      >
                                        <option value="ongoing">Ongoing</option>
                                        <option value="hold">On hold</option>
                                        <option value="done">Done ✓</option>
                                      </select>
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => openProjectTimelineModal(task)}
                                          className="text-slate-400 hover:text-indigo-600 p-0.5 cursor-pointer"
                                          title="Schedule / Edit Dates"
                                        >
                                          <CalendarRange className="w-3 h-3" />
                                        </button>
                                        <button
                                          onClick={() => {
                                            setEditingTaskId(task.id);
                                            setEditingTaskText(task.text);
                                          }}
                                          className="text-slate-400 hover:text-slate-600 p-0.5"
                                          title="Edit"
                                        >
                                          <Edit2 className="w-3 h-3" />
                                        </button>
                                        <button
                                          onClick={() => deleteTask(task.id)}
                                          className="text-slate-400 hover:text-rose-600 p-0.5"
                                          title="Delete"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  </>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Supervisor Reports Week Strip & Review Section */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900 font-display">
                    Supervisor Daily Reports & Review
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify site logs, materials consumed, and workforce rates for the reporting week.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadWeeklyPDF}
                    disabled={isDownloadingPdf}
                    className="bg-gradient-to-r from-blue-700 via-blue-600 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 active:scale-[0.98] text-white font-bold px-3.5 py-1.5 sm:py-2 rounded-lg text-xs flex items-center gap-2 shadow-xs transition-all border border-blue-500/40 cursor-pointer disabled:opacity-50"
                    title="Download Official A4 Weekly Executive PDF Report"
                  >
                    <Download className="w-3.5 h-3.5 text-blue-200" />
                    <span>{isDownloadingPdf ? 'Generating PDF...' : 'Download Weekly Report (A4 PDF)'}</span>
                  </button>

                  <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-0.5">
                    <button
                      onClick={handlePrevWeek}
                      className="p-1.5 rounded hover:bg-slate-200 transition-colors"
                      title="Previous Week"
                    >
                      <ChevronLeft className="w-4 h-4 text-slate-600" />
                    </button>
                    <span className="text-xs font-mono font-bold text-slate-800 px-2 whitespace-nowrap">
                      Week of {currentMonday}
                    </span>
                    <button
                      onClick={handleNextWeek}
                      className="p-1.5 rounded hover:bg-slate-200 transition-colors"
                      title="Next Week"
                    >
                      <ChevronRight className="w-4 h-4 text-slate-600" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Weekly Review Summary Card (Clean aggregate view for the selected week) */}
              {weeklyReviewData && (
                <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 text-white rounded-xl p-4 sm:p-5 shadow-md border border-slate-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded text-[10px] font-bold uppercase tracking-wider">
                          Weekly Aggregate Review
                        </span>
                        <span className="text-xs text-slate-400 font-mono">
                          Week of {currentMonday} · Site {currentSite.id}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-white font-display mt-0.5">
                        Weekly Operations & Site Progress Review Summary
                      </h3>
                      <p className="text-xs text-slate-400">
                        Consolidated field logs, workforce metrics, and material usage for {currentSite.name}.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadWeeklyPDF}
                      disabled={isDownloadingPdf}
                      className="bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-bold px-3.5 py-2 rounded-lg text-xs flex items-center justify-center gap-2 shadow-sm transition-all border border-blue-400/40 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      <Download className="w-4 h-4 text-blue-200" />
                      <span>{isDownloadingPdf ? 'Generating Executive PDF...' : 'Download Weekly Report (A4 PDF)'}</span>
                    </button>
                  </div>

                  {/* 3 Metric Cards Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* 1. Overall Progress Bar */}
                    <div className="bg-slate-800/90 rounded-lg p-3.5 border border-slate-700/70 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Overall Site Progress
                        </span>
                        <span className="text-xl font-extrabold font-mono text-blue-400">
                          {weeklyReviewData.overallProgress}%
                        </span>
                      </div>
                      <div className="w-full h-3 bg-slate-700 rounded-full overflow-hidden border border-slate-600">
                        <div
                          className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-500"
                          style={{ width: `${weeklyReviewData.overallProgress}%` }}
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1 text-[9px] font-mono text-center pt-1 text-slate-300">
                        <div className="bg-slate-900/60 p-1 rounded border border-slate-700/60">
                          <span className="block text-[8px] text-slate-400 uppercase">Found.</span>
                          <span className="font-bold">{weeklyReviewData.phases.foundation}%</span>
                        </div>
                        <div className="bg-slate-900/60 p-1 rounded border border-slate-700/60">
                          <span className="block text-[8px] text-slate-400 uppercase">Elev.</span>
                          <span className="font-bold">{weeklyReviewData.phases.elevation}%</span>
                        </div>
                        <div className="bg-slate-900/60 p-1 rounded border border-slate-700/60">
                          <span className="block text-[8px] text-slate-400 uppercase">Roof.</span>
                          <span className="font-bold">{weeklyReviewData.phases.roofing}%</span>
                        </div>
                        <div className="bg-slate-900/60 p-1 rounded border border-slate-700/60">
                          <span className="block text-[8px] text-slate-400 uppercase">Finish.</span>
                          <span className="font-bold">{weeklyReviewData.phases.finishing}%</span>
                        </div>
                      </div>
                    </div>

                    {/* 2. Total Combined Workforce Count */}
                    <div className="bg-slate-800/90 rounded-lg p-3.5 border border-slate-700/70 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Total Combined Workforce
                        </span>
                        <div className="text-right">
                          <span className="text-xl font-extrabold font-mono text-amber-400 block">
                            {weeklyReviewData.workforceTotals.totalCombined}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 block">
                            Total Days: <strong className="text-amber-300 font-bold">{weeklyReviewData.workforceTotals.cumulativeTotalCombined}</strong> total days
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Total Workers deployed across reported days this week and Total Days from inception.
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-mono">
                        <span className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-200">
                          Helpers: <strong>{weeklyReviewData.workforceTotals.helper}</strong> <span className="text-[9px] text-slate-400">({weeklyReviewData.workforceTotals.cumulativeHelper} total days)</span>
                        </span>
                        <span className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-200">
                          Carpentry: <strong>{weeklyReviewData.workforceTotals.carpentry}</strong> <span className="text-[9px] text-slate-400">({weeklyReviewData.workforceTotals.cumulativeCarpentry} total days)</span>
                        </span>
                        <span className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-200">
                          Masonry: <strong>{weeklyReviewData.workforceTotals.masonry}</strong> <span className="text-[9px] text-slate-400">({weeklyReviewData.workforceTotals.cumulativeMasonry} total days)</span>
                        </span>
                        <span className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-200">
                          Steel: <strong>{weeklyReviewData.workforceTotals.steel}</strong> <span className="text-[9px] text-slate-400">({weeklyReviewData.workforceTotals.cumulativeSteel} total days)</span>
                        </span>
                        {weeklyReviewData.workforceTotals.specialist > 0 && (
                          <span className="bg-slate-900/80 px-2 py-0.5 rounded border border-slate-700 text-slate-200">
                            Specialists: <strong>{weeklyReviewData.workforceTotals.specialist}</strong> <span className="text-[9px] text-slate-400">({weeklyReviewData.workforceTotals.cumulativeSpecialist} total days)</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 3. Total Financial Sum in RWF */}
                    <div className="bg-slate-800/90 rounded-lg p-3.5 border border-slate-700/70 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Total Financial Sum
                        </span>
                        <span className="text-xl font-extrabold font-mono text-emerald-400">
                          {weeklyReviewData.financialTotals.cumulativeTotalFinancialSum.toLocaleString()} RWF
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300">
                        Cumulative inception valuation of workforce wages, supplied materials, operational expenses, and supplier invoices.
                      </p>
                      <div className="space-y-1 text-[11px] font-mono pt-1 text-slate-300">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Labour Wages:</span>
                          <span className="font-semibold">{weeklyReviewData.financialTotals.cumulativeLabourCost.toLocaleString()} RWF</span>
                        </div>
                        {weeklyReviewData.financialTotals.cumulativeSuppliedMaterialsCost > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">Supplied Materials:</span>
                            <span className="font-semibold text-blue-300">{weeklyReviewData.financialTotals.cumulativeSuppliedMaterialsCost.toLocaleString()} RWF</span>
                          </div>
                        )}
                        {weeklyReviewData.financialTotals.cumulativeMiscExpensesTotal > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">Expenses:</span>
                            <span className="font-semibold text-purple-300">{weeklyReviewData.financialTotals.cumulativeMiscExpensesTotal.toLocaleString()} RWF</span>
                          </div>
                        )}
                        {weeklyReviewData.financialTotals.cumulativeBillsCost > 0 && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">Supplier Invoices:</span>
                            <span className="font-semibold text-amber-300">{weeklyReviewData.financialTotals.cumulativeBillsCost.toLocaleString()} RWF</span>
                          </div>
                        )}
                        <div className="flex justify-between text-[10px] text-slate-400 pt-0.5 border-t border-slate-700/60">
                          <span>Field Reports Status:</span>
                          <span className="text-emerald-400">{weeklyReviewData.daysReportedCount}/7 Days Logged</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Complete Summary of Materials Used */}
                  <div className="bg-slate-950/60 rounded-lg p-3.5 border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Package className="w-4 h-4 text-amber-400" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                          Complete Summary of Materials Used
                        </h4>
                      </div>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {weeklyReviewData.materialsSummary.length} material items recorded
                      </span>
                    </div>

                    {weeklyReviewData.materialsSummary.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-2">
                        No material consumption logged across daily reports for this week yet.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2">
                        {weeklyReviewData.materialsSummary.map((m, idx) => (
                          <div
                            key={idx}
                            className="p-2.5 rounded bg-slate-900/90 border border-slate-800 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-xs text-white block truncate">
                                {m.item}
                              </span>
                              <span className="text-[10px] text-slate-400 block font-mono">
                                Logged in {m.timesLogged} daily report(s)
                              </span>
                            </div>
                            <span className="font-mono font-bold text-xs text-emerald-400 shrink-0 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/40">
                              {m.qty} {m.unit || ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 7-Day Strip with Week Navigation Arrows */}
              <div className="flex items-stretch gap-1.5 sm:gap-2 pb-2 sm:pb-0 overflow-x-auto custom-scrollbar">
                {/* Left Navigation Arrow Button (Previous Week) */}
                <button
                  type="button"
                  onClick={handlePrevWeek}
                  title="Previous Week"
                  aria-label="Previous Week"
                  className="shrink-0 w-8 sm:w-10 flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-slate-600 hover:text-slate-900 transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <ChevronLeft className="w-5 h-5 text-slate-700" />
                </button>

                {/* 7 Date Cards (Monday to Sunday) */}
                <div className="flex-1 grid grid-cols-7 gap-1.5 sm:gap-2 min-w-[532px] sm:min-w-0">
                  {weekDays.map(d => {
                    const rep = siteReports.find(r => r.date === d.iso);
                    const isSelected = selectedDate === d.iso;
                    const isFuture = d.iso > '2026-10-31';

                    let statusText = 'No Report';
                    let statusBg = 'bg-slate-50 border-slate-200 text-slate-500';

                    if (rep) {
                      if (rep.noWork) {
                        statusText = 'No Work';
                        statusBg = 'bg-amber-50 border-amber-300 text-amber-800 font-semibold';
                      } else {
                        const dayLocked = rep.status === 'Reviewed' || !!lockedDailyRecords[`${currentSite?.id}_${d.iso}`];
                        statusText = dayLocked ? 'Reviewed 🔒' : 'Reported';
                        statusBg = dayLocked ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-semibold' : 'bg-blue-50 border-blue-300 text-blue-800 font-semibold';
                      }
                    } else if (isFuture) {
                      statusText = 'Upcoming';
                      statusBg = 'bg-slate-50/50 text-slate-400 border-slate-200';
                    }

                    return (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => {
                          setSelectedDate(d.iso);
                          if (rep) setSelectedReportId(rep.id);
                          else setSelectedReportId(null);
                        }}
                        className={`min-w-0 p-2 sm:p-2.5 rounded-lg border text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/30'
                            : statusBg
                        }`}
                      >
                        <span className="text-[10px] sm:text-[11px] font-bold text-slate-500 block uppercase">
                          {d.dayName}
                        </span>
                        <span className="text-sm sm:text-base font-extrabold font-mono text-slate-900 block mt-0.5">
                          {d.dayNum}
                        </span>
                        <span className="text-[9px] truncate block mt-1">
                          {statusText}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right Navigation Arrow Button (Next Week) */}
                <button
                  type="button"
                  onClick={handleNextWeek}
                  title="Next Week"
                  aria-label="Next Week"
                  className="shrink-0 w-8 sm:w-10 flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-slate-300 text-slate-600 hover:text-slate-900 transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <ChevronRight className="w-5 h-5 text-slate-700" />
                </button>
              </div>

              {/* Active Daily Report Detail / Inspection */}
              {activeReport ? (
                <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-4 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <span className="font-mono text-blue-700 font-bold mr-2">{activeReport.date}</span>
                      <span className="text-slate-700 font-medium">Logged by Supervisor: {activeReport.supervisorName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isDayLocked ? (
                        <div className="flex items-center gap-1.5 bg-emerald-100 border border-emerald-300 text-emerald-800 px-2.5 py-1 rounded text-xs font-bold">
                          <Lock className="w-3.5 h-3.5 text-emerald-700" />
                          <span>RECORD LOCKED & IMMUTABLE</span>
                        </div>
                      ) : (
                        <>
                          <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800">
                            {activeReport.status}
                          </span>
                          <button
                            onClick={() => handleReviewDailyReport(activeReport.id)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1 rounded text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all active:scale-95"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Verify, Save & Lock Record</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isDayLocked && !activeReport.noWork && (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-xs text-emerald-800">
                      <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span><strong>Daily Record Locked:</strong> This daily log has been reviewed and saved. All workforce counts, supplied materials costs, and operational expenses for this date are permanently immutable.</span>
                    </div>
                  )}

                  {activeReport.noWork ? (
                    <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-amber-800 font-medium">
                      Site closed on this date. Reason recorded: "{activeReport.noWorkReason}"
                    </div>
                  ) : (
                    <>
                      <div>
                        <span className="font-bold text-slate-700 uppercase text-[10px] block mb-1">
                          Work Completed:
                        </span>
                        <p className="text-slate-800 bg-white p-3 rounded-lg border border-slate-200 leading-relaxed">
                          {activeReport.workDone}
                        </p>
                      </div>

                      {/* Supervisor Comments */}
                      <div>
                        <span className="font-bold text-slate-700 uppercase text-[10px] block mb-1">
                          Supervisor Comments:
                        </span>
                        <div className="text-slate-800 bg-white p-3 rounded-lg border border-slate-200 leading-relaxed space-y-1.5">
                          {activeReport.comments ? (
                            <p>{activeReport.comments}</p>
                          ) : (
                            <p className="text-slate-400 italic">No supervisor comments recorded.</p>
                          )}
                          {activeReport.issues && (
                            <div className="pt-2 border-t border-slate-100">
                              <span className="font-bold text-amber-800 text-[10px] uppercase block">
                                Reported Problems / Delays:
                              </span>
                              <p className="text-amber-900 font-medium text-xs mt-0.5">
                                {activeReport.issues}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Workforce Table with Role Totals and Overall Total Sum */}
                      <div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                          <span className="font-bold text-slate-700 uppercase text-[10px]">
                            Workforce On Site & Daily Labour Costs (Rates in RWF):
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            Total = Worker Count × Standard Day Rate
                          </span>
                        </div>
                        <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto shadow-xs">
                          <table className="w-full text-left text-xs min-w-[480px]">
                            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200 text-[11px]">
                              <tr>
                                <th className="py-2.5 px-3">Role</th>
                                <th className="py-2.5 px-3 text-center sm:text-right">Worker Count</th>
                                <th className="py-2.5 px-3 text-right">Standard Day Rate</th>
                                <th className="py-2.5 px-3 text-right">Total Cost</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-mono">
                              {activeReportLabourData?.rows.map((row) => (
                                <tr key={row.role} className="hover:bg-slate-50/60 transition-colors">
                                  <td className="py-2.5 px-3 font-sans font-semibold text-slate-800">
                                    {row.role}
                                  </td>
                                  <td className="py-2.5 px-3 text-center sm:text-right font-bold text-slate-900">
                                    {row.count}
                                  </td>
                                  <td className="py-2.5 px-3 text-right text-slate-600">
                                    {row.rate.toLocaleString()} RWF
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                                    {row.total.toLocaleString()} RWF
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                            <tfoot className="bg-slate-50 font-bold border-t-2 border-slate-200 font-mono text-xs">
                              <tr>
                                <td className="py-2.5 px-3 font-sans uppercase tracking-wider text-slate-900">
                                  Overall Total
                                </td>
                                <td className="py-2.5 px-3 text-center sm:text-right text-blue-700 font-extrabold">
                                  {activeReportLabourData?.totalWorkerCount || 0} workers
                                </td>
                                <td className="py-2.5 px-3 text-right text-slate-500 font-sans text-[11px] font-normal">
                                  Combined Daily Sum:
                                </td>
                                <td className="py-2.5 px-3 text-right text-emerald-700 font-extrabold text-sm">
                                  {(activeReportLabourData?.overallTotalCost || 0).toLocaleString()} RWF
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>
                      </div>

                      {/* Supplied Materials Section with Total Cost Input */}
                      <div className="bg-white rounded-lg border border-slate-200 p-3.5 shadow-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                              <Package className="w-4 h-4 text-blue-600" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <label
                                  htmlFor="supplied-materials-cost-input"
                                  className="font-bold text-slate-800 text-xs uppercase tracking-wide cursor-pointer"
                                >
                                  Supplied Materials
                                </label>
                                <span className="text-[10px] bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded">
                                  Daily Valuation
                                </span>
                                {isDayLocked && (
                                  <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold px-2 py-0.5 rounded">
                                    <Lock className="w-3 h-3 text-emerald-700" />
                                    Locked
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 mt-0.5">
                                {isDayLocked
                                  ? 'Record is reviewed and locked against further edits. Daily valuation rolls into weekly and cumulative totals.'
                                  : 'Enter total material cost for this date to dynamically add into the overall Total Financial Sum & PDF report.'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 sm:self-center">
                            <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                              Total Material Cost:
                            </span>
                            <div className="relative flex items-center">
                              <input
                                id="supplied-materials-cost-input"
                                type="number"
                                min="0"
                                step="1000"
                                disabled={isDayLocked}
                                value={activeDaySuppliedMaterialsCost > 0 ? activeDaySuppliedMaterialsCost : ''}
                                onChange={(e) => handleSuppliedMaterialsChange(Math.max(0, Number(e.target.value) || 0))}
                                placeholder="0"
                                className={`w-36 sm:w-44 border rounded px-3 py-1.5 text-right font-mono font-bold text-xs shadow-inner transition-all ${
                                  isDayLocked
                                    ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                                    : 'bg-slate-50 hover:bg-white focus:bg-white border-slate-300 focus:border-blue-600 text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500'
                                }`}
                              />
                              <span className="ml-1.5 text-xs font-mono font-bold text-slate-700">
                                RWF
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Expenses Table */}
                      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs">
                        <div className="bg-slate-50 px-3.5 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-md bg-purple-50 border border-purple-200 flex items-center justify-center shrink-0">
                              <DollarSign className="w-4 h-4 text-purple-600" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wide">
                                  EXPENSES
                                </h4>
                                <span className="text-[10px] bg-purple-100 text-purple-800 font-semibold px-2 py-0.5 rounded">
                                  Site Operations
                                </span>
                                {isDayLocked && (
                                  <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold px-2 py-0.5 rounded">
                                    <Lock className="w-3 h-3 text-emerald-700" />
                                    Locked
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500">
                                {isDayLocked
                                  ? 'Expenses for this date are locked and immutable. Costs accumulate into weekly and cumulative totals.'
                                  : 'Descriptive operational expenses (e.g. Transport, Fuel) factored into the overall Total Financial Sum.'}
                              </p>
                            </div>
                          </div>

                          {!isDayLocked && (
                            <button
                              type="button"
                              onClick={handleAddMiscExpense}
                              className="inline-flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs px-3 py-1.5 rounded shadow-2xs transition-colors self-start sm:self-center cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add Expense Item</span>
                            </button>
                          )}
                        </div>

                        {currentDayMiscExpenses.length === 0 ? (
                          <div className="p-4 text-center">
                            <p className="text-xs text-slate-400 italic">
                              {isDayLocked
                                ? 'No expenses were recorded for this day.'
                                : 'No expenses recorded for this day. Click "Add Expense Item" to log transport, fuel, or other site costs.'}
                            </p>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs min-w-[500px]">
                              <thead className="bg-slate-50/70 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200 text-[11px]">
                                <tr>
                                  <th className="py-2.5 px-3">Expense Item / Description</th>
                                  <th className="py-2.5 px-3 text-right w-44">Amount (RWF)</th>
                                  <th className="py-2.5 px-3 text-center w-16">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {currentDayMiscExpenses.map((exp) => (
                                  <tr key={exp.id} className="hover:bg-slate-50/60 transition-colors">
                                    <td className="py-2 px-3">
                                      <input
                                        type="text"
                                        disabled={isDayLocked}
                                        value={exp.description}
                                        onChange={(e) => handleUpdateMiscExpense(exp.id, 'description', e.target.value)}
                                        placeholder="e.g. Transport, Fuel, Equipment hire..."
                                        className={`w-full rounded px-2.5 py-1.5 text-xs font-medium transition-all ${
                                          isDayLocked
                                            ? 'bg-slate-100 border border-slate-200 text-slate-600 cursor-not-allowed'
                                            : 'bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-purple-600 text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500'
                                        }`}
                                      />
                                    </td>
                                    <td className="py-2 px-3 text-right">
                                      <div className="relative flex items-center justify-end">
                                        <input
                                          type="number"
                                          min="0"
                                          step="500"
                                          disabled={isDayLocked}
                                          value={exp.amount > 0 ? exp.amount : ''}
                                          onChange={(e) => handleUpdateMiscExpense(exp.id, 'amount', e.target.value)}
                                          placeholder="0"
                                          className={`w-32 rounded px-2.5 py-1.5 text-right font-mono font-bold text-xs transition-all ${
                                            isDayLocked
                                              ? 'bg-slate-100 border border-slate-200 text-slate-600 cursor-not-allowed'
                                              : 'bg-slate-50 hover:bg-white focus:bg-white border border-slate-300 focus:border-purple-600 text-slate-900 focus:outline-none focus:ring-1 focus:ring-purple-500'
                                          }`}
                                        />
                                        <span className="ml-1.5 text-xs font-mono font-bold text-slate-600">
                                          RWF
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-2 px-3 text-center">
                                      {!isDayLocked ? (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteMiscExpense(exp.id)}
                                          title="Delete expense"
                                          className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                                        >
                                          <Trash2 className="w-4 h-4" />
                                        </button>
                                      ) : (
                                        <span title="Locked">
                                          <Lock className="w-3.5 h-3.5 text-slate-400 mx-auto" />
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot className="bg-slate-50/80 font-bold border-t border-slate-200 text-xs font-mono">
                                <tr>
                                  <td className="py-2.5 px-3 font-sans uppercase tracking-wider text-slate-700">
                                    Total Expenses
                                  </td>
                                  <td className="py-2.5 px-3 text-right text-purple-700 font-extrabold text-sm">
                                    {activeDayMiscExpensesTotal.toLocaleString()} RWF
                                  </td>
                                  <td></td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Materials used */}
                      {activeReport.materialsUsed?.length > 0 && (
                        <div>
                          <span className="font-bold text-slate-700 uppercase text-[10px] block mb-1">
                            Materials Used Today:
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {activeReport.materialsUsed.map((m, idx) => (
                              <span
                                key={idx}
                                className="bg-white px-2.5 py-1 rounded border border-slate-200 text-slate-700"
                              >
                                <strong>{m.item}</strong>: {m.qty} {m.unit || ''}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Material Photo Attachments with Official Validation Stamp */}
                      {activeReportAttachments.length > 0 && (
                        <div className="space-y-2.5 pt-2 border-t border-slate-200">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <div className="flex items-center gap-1.5">
                              <Camera className="w-4 h-4 text-blue-700" />
                              <span className="font-bold text-slate-800 uppercase text-[10px]">
                                Material Photo Attachments & Delivery Records (Official Validation Stamps):
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-slate-500">
                              Site ID & Date validated on each field photo
                            </span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {activeReportAttachments.map((att) => (
                              <div
                                key={att.id}
                                className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col hover:border-slate-300 transition-all"
                              >
                                {/* Photo Container with Stamp overlay - click to inspect */}
                                <div 
                                  onClick={() => setSelectedMaterialPhoto({
                                    ...att,
                                    siteId: activeReport.siteId,
                                    siteName: currentSite.name,
                                    date: activeReport.date,
                                    supervisorName: activeReport.supervisorName,
                                  })}
                                  className="relative h-48 sm:h-52 bg-slate-950 flex items-center justify-center overflow-hidden group cursor-pointer"
                                >
                                  {/* Actual Uploaded / Attached Image or Document Preview */}
                                  {att.fileUrl ? (
                                    att.isPdf && att.fileUrl.startsWith('data:application/pdf') ? (
                                      <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-slate-900 text-white">
                                        <FileText className="w-12 h-12 text-rose-400 mb-2" />
                                        <span className="text-xs font-bold font-mono text-center truncate max-w-full px-2">{att.fileName}</span>
                                        <span className="text-[10px] text-slate-400 mt-1">PDF File Attached by Supervisor</span>
                                      </div>
                                    ) : (
                                      <img
                                        src={att.fileUrl}
                                        alt={att.title}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                      />
                                    )
                                  ) : (
                                    <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-slate-900 text-slate-300">
                                      <FileText className="w-10 h-10 text-slate-500 mb-2" />
                                      <span className="text-xs font-mono">{att.fileName}</span>
                                    </div>
                                  )}

                                  {/* Attachment Category Source Tag */}
                                  <div className="absolute top-2.5 left-2.5 z-10">
                                    <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider bg-slate-900/85 text-amber-300 border border-slate-700/80 backdrop-blur-xs flex items-center gap-1 shadow-sm">
                                      <FileCheck className="w-3 h-3 text-amber-400" />
                                      <span>{att.type === 'requisition' ? 'Supervisor Requisition' : 'EBM Tax Bill'}</span>
                                    </span>
                                  </div>

                                  {/* OFFICIAL VALIDATION STAMP - OVERLAID DIRECTLY ON OR ALONGSIDE THE IMAGE */}
                                  <div className="absolute top-2.5 right-2.5 rotate-[-3deg] select-none shadow-xl z-10 pointer-events-none">
                                    <div className="border-2 border-dashed border-red-500 bg-red-950/90 text-red-100 px-2.5 py-1.5 rounded-sm backdrop-blur-sm">
                                      <div className="flex items-center gap-1 border-b border-red-600/60 pb-0.5 mb-1">
                                        <ShieldCheck className="w-3.5 h-3.5 text-red-400 shrink-0" />
                                        <span className="font-mono font-black text-[9px] uppercase tracking-wider text-red-200">
                                          OFFICIAL VALIDATION STAMP
                                        </span>
                                      </div>
                                      <div className="text-[9px] font-mono leading-tight space-y-0.5">
                                        <div className="flex justify-between gap-2">
                                          <span className="text-red-400 font-bold">SITE ID:</span>
                                          <span className="text-white font-black">{activeReport.siteId}</span>
                                        </div>
                                        <div className="flex justify-between gap-2">
                                          <span className="text-red-400 font-bold">DATE:</span>
                                          <span className="text-white font-black">{activeReport.date}</span>
                                        </div>
                                        <div className="border-t border-red-600/40 pt-0.5 flex justify-between gap-1 text-[8px]">
                                          <span className="text-red-300">SPMS CERTIFIED</span>
                                          <span className="text-emerald-400 font-extrabold">VALIDATED ✓</span>
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Quick Zoom Button */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedMaterialPhoto({
                                        ...att,
                                        siteId: activeReport.siteId,
                                        siteName: currentSite.name,
                                        date: activeReport.date,
                                        supervisorName: activeReport.supervisorName,
                                      });
                                    }}
                                    className="absolute bottom-2.5 left-2.5 bg-slate-900/80 hover:bg-slate-900 text-white text-[11px] font-semibold px-2.5 py-1 rounded-md backdrop-blur-sm flex items-center gap-1 border border-slate-700 transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-blue-300" />
                                    <span>Zoom &amp; Inspect File</span>
                                  </button>
                                </div>

                                {/* Detail Panel Alongside Image with Validation Stamp details */}
                                <div className="p-3 bg-slate-50 border-t border-slate-200 flex-1 flex flex-col justify-between space-y-2">
                                  <div>
                                    <div className="flex items-center justify-between">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                                        {att.category}
                                      </span>
                                      <span className="text-[10px] font-mono text-slate-500">
                                        {att.ref || activeReport.date}
                                      </span>
                                    </div>
                                    <h5 className="font-bold text-xs text-slate-900 mt-0.5 truncate">
                                      {att.title}
                                    </h5>
                                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                      {att.description}
                                    </p>
                                  </div>

                                  {/* Validation Stamp Badges alongside image */}
                                  <div className="pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                                    <div className="flex items-center gap-1 bg-red-50 text-red-800 border border-red-200 px-2 py-0.5 rounded font-bold">
                                      <ShieldCheck className="w-3 h-3 text-red-600" />
                                      <span>Stamp: {activeReport.siteId} · {activeReport.date}</span>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => setSelectedMaterialPhoto({
                                        ...att,
                                        siteId: activeReport.siteId,
                                        siteName: currentSite.name,
                                        date: activeReport.date,
                                        supervisorName: activeReport.supervisorName,
                                      })}
                                      className="text-blue-700 hover:text-blue-900 font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                      <span>Full Validation Record</span>
                                      <ChevronRight className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Site Issue Photos */}
                      <div className="space-y-2.5 pt-2 border-t border-slate-200">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5">
                            <Camera className="w-4 h-4 text-slate-800" />
                            <span className="font-bold text-slate-800 uppercase text-[10px]">
                              Site Issue Photos &amp; Problems / Delays:
                            </span>
                          </div>
                          {activeReport.photos && activeReport.photos.length > 0 && (
                            <span className="text-[11px] font-mono text-slate-500">
                              {activeReport.photos.length} photo{activeReport.photos.length === 1 ? '' : 's'} linked to Site {activeReport.siteId}
                            </span>
                          )}
                        </div>

                        {/* Layout: Text Notes right alongside photo thumbnails */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                          {/* Text notes entered under Problems, Delays, or Site Issues */}
                          <div className="lg:col-span-4 bg-amber-50/90 border border-amber-200 rounded-xl p-3 sm:p-3.5 text-xs space-y-2 shadow-xs">
                            <div className="flex items-center gap-1.5 text-amber-900 font-bold uppercase text-[10px] pb-1.5 border-b border-amber-200/70">
                              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                              <span>Problems, Delays, or Site Issues Notes</span>
                            </div>
                            
                            {activeReport.issues ? (
                              <div className="bg-white/90 p-2.5 rounded-lg border border-amber-200 text-slate-800 text-xs leading-relaxed">
                                <p className="font-medium text-amber-950 whitespace-pre-wrap">
                                  {activeReport.issues}
                                </p>
                              </div>
                            ) : (
                              <div className="p-3 bg-white/60 rounded-lg border border-dashed border-amber-200 text-amber-800/80 italic text-[11px]">
                                No specific problems, delays, or issues were recorded in this daily report.
                              </div>
                            )}

                            <div className="text-[10px] text-amber-900/80 font-mono pt-1 flex flex-wrap justify-between items-center gap-1 border-t border-amber-200/60">
                              <span>Logged by: <strong>{activeReport.supervisorName}</strong></span>
                              <span>Date: <strong>{activeReport.date}</strong></span>
                            </div>
                          </div>

                          {/* Uploaded photo thumbnails */}
                          <div className="lg:col-span-8">
                            {activeReport.photos && activeReport.photos.length > 0 ? (
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                {activeReport.photos.map((photo) => (
                                  <div
                                    key={photo.id}
                                    onClick={() => setSelectedSiteIssuePhoto(photo)}
                                    className="group relative bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs hover:border-blue-500 hover:shadow-md transition-all cursor-pointer flex flex-col"
                                  >
                                    <div className="relative aspect-4/3 bg-slate-900 overflow-hidden">
                                      <img
                                        src={photo.url}
                                        alt={photo.caption || photo.originalName}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                        loading="lazy"
                                      />
                                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                        <span className="bg-slate-900/90 text-white text-[10px] font-semibold px-2 py-1 rounded flex items-center gap-1 shadow">
                                          <Eye className="w-3.5 h-3.5 text-blue-300" />
                                          View Full Size
                                        </span>
                                      </div>
                                      <span className="absolute top-1 left-1 bg-black/70 backdrop-blur-xs text-white text-[9px] font-mono px-1.5 py-0.5 rounded">
                                        Site {photo.siteId || activeReport.siteId}
                                      </span>
                                    </div>

                                    <div className="p-2 text-[11px] flex-1 flex flex-col justify-between">
                                      <div>
                                        <p className="font-medium text-slate-800 truncate" title={photo.caption || photo.originalName}>
                                          {photo.caption || photo.originalName}
                                        </p>
                                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                          {photo.uploadedAt ? photo.uploadedAt.slice(0, 10) : activeReport.date}
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono mt-1 pt-1 border-t border-slate-100">
                                        <span>{formatFileSize(photo.fileSize)}</span>
                                        <span className="text-blue-600 font-semibold hover:underline">Click to view</span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="p-4 bg-white rounded-lg border border-dashed border-slate-200 text-center text-slate-400 text-xs flex flex-col items-center justify-center min-h-[120px]">
                                <Camera className="w-6 h-6 text-slate-300 mb-1" />
                                <span>No site issue photos were uploaded with this daily report.</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* Instructions on this report */}
                  <div className="pt-2 border-t border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-slate-700 uppercase text-[10px]">
                        Engineer Instructions on this Report:
                      </span>
                      {!instructionOpen && (
                        <button
                          onClick={() => setInstructionOpen(true)}
                          className="text-blue-600 hover:text-blue-700 font-bold text-xs"
                        >
                          + Issue Instruction
                        </button>
                      )}
                    </div>

                    {instructionOpen && (
                      <div className="bg-white p-3 rounded-lg border border-blue-200 space-y-2 mb-3">
                        <textarea
                          placeholder="Write directive, curing instruction, or safety correction for the supervisor..."
                          value={instructionText}
                          onChange={e => setInstructionText(e.target.value)}
                          rows={2}
                          className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-500"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setInstructionOpen(false)}
                            className="px-2.5 py-1 text-slate-600 border rounded"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleSendInstruction}
                            className="px-3 py-1 bg-blue-600 text-white font-bold rounded flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>Send Instruction</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      {siteInstructions
                        .filter(i => i.reportId === activeReport.id || i.date === activeReport.date)
                        .map(ins => (
                          <div
                            key={ins.id}
                            className="p-2.5 bg-white rounded border border-slate-200 flex items-start justify-between gap-3"
                          >
                            <div>
                              <span className="font-semibold text-blue-700">{ins.engineerName}: </span>
                              <span className="text-slate-800">{ins.message}</span>
                            </div>
                            <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase whitespace-nowrap ${
                              ins.status === 'read' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                            }`}>
                              {ins.status === 'read' ? 'Read' : 'Unread'}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>

                </div>
              ) : (
                <div className="text-center py-8 text-slate-400 text-xs italic bg-slate-50 rounded-lg border border-dashed border-slate-200">
                  No report was submitted for {selectedDate}. Choose another date on the week strip above.
                </div>
              )}
            </div>

          </div>
        )}

        {/* ==================================================== */}
        {/* VIEW 3: WEEKLY SNAPSHOTS HISTORY                     */}
        {/* ==================================================== */}
        {viewMode === 'snapshots' && currentSite && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                  Weekly Progress Snapshots
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Immutable historical snapshots recorded at the end of each reporting week. Never overwritten.
                </p>
              </div>

              <button
                onClick={() => setSnapshotModalOpen(true)}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Submit Weekly Snapshot</span>
              </button>
            </div>

            <div className="space-y-4">
              {state.weeklySnapshots
                .filter(s => s.siteId === currentSite.id)
                .map(snap => (
                  <div
                    key={snap.id}
                    className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div>
                        <span className="font-mono text-xs font-bold text-amber-700 mr-2">{snap.siteId}</span>
                        <span className="font-bold text-slate-900">{snap.siteName}</span>
                        <span className="text-xs text-slate-500 ml-2">· Week of {snap.weekStart}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-500">Submitted by {snap.engineerName} on</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {new Date(snap.submissionDate).toLocaleDateString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadSnapshotPDF(snap)}
                          className="ml-1 sm:ml-2 inline-flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold px-2.5 py-1 rounded-lg border border-indigo-200 text-xs shadow-2xs transition-all cursor-pointer hover:border-indigo-300 active:scale-95"
                          title="Download Snapshot Progress PDF with Detailed Phase Tasks"
                        >
                          <Download className="w-3.5 h-3.5 text-indigo-600" />
                          <span>Download PDF</span>
                        </button>
                      </div>
                    </div>

                    {/* Overall Progress and 4 Phase Breakdown */}
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
                      <div className="p-3 bg-slate-900 text-white rounded-lg flex flex-col justify-center items-center">
                        <span className="text-[10px] uppercase font-bold text-amber-400">Overall Progress</span>
                        <span className="text-2xl font-black font-mono mt-1">{snap.overallProgress}%</span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                        <span className="font-bold text-slate-700 block uppercase text-[10px]">1. Foundation</span>
                        <span className="text-base font-bold font-mono text-slate-900 mt-1 block">
                          {snap.phases.foundation.percentage}%
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {snap.phases.foundation.completedTasks} / {snap.phases.foundation.totalTasks} done ({snap.phases.foundation.state})
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                        <span className="font-bold text-slate-700 block uppercase text-[10px]">2. Elevation</span>
                        <span className="text-base font-bold font-mono text-slate-900 mt-1 block">
                          {snap.phases.elevation.percentage}%
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {snap.phases.elevation.completedTasks} / {snap.phases.elevation.totalTasks} done ({snap.phases.elevation.state})
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                        <span className="font-bold text-slate-700 block uppercase text-[10px]">3. Roofing</span>
                        <span className="text-base font-bold font-mono text-slate-900 mt-1 block">
                          {snap.phases.roofing.percentage}%
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {snap.phases.roofing.completedTasks} / {snap.phases.roofing.totalTasks} done ({snap.phases.roofing.state})
                        </span>
                      </div>

                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                        <span className="font-bold text-slate-700 block uppercase text-[10px]">4. Finishing</span>
                        <span className="text-base font-bold font-mono text-slate-900 mt-1 block">
                          {snap.phases.finishing.percentage}%
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {snap.phases.finishing.completedTasks} / {snap.phases.finishing.totalTasks} done ({snap.phases.finishing.state})
                        </span>
                      </div>
                    </div>

                    {/* Changes Made */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                        Changes Made During Reporting Period:
                      </span>
                      <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                        {snap.changesMade}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* VIEW 4: LABOUR RATES                                 */}
        {/* ==================================================== */}
        {viewMode === 'rates' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 font-display">
                Standard Construction Labour Rates
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Standard rate per day in Rwandan Francs (RWF) for trades and technicians. Used for daily report cost valuations.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden max-w-2xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[500px]">
                  <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-3">Role / Trade</th>
                      <th className="py-3 px-3 text-right">Standard Rate</th>
                      <th className="py-3 px-3">Effective Date</th>
                      <th className="py-3 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                  {(['helper', 'mason', 'carpenter', 'steel', 'electrician', 'plumber'] as LabourRate['role'][]).map(role => {
                    const info = ROLE_LABELS[role];
                    const currentRate = state.labourRates
                      .filter(r => r.role === role)
                      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0];

                    const isEditing = editingRateRole === role;

                    return (
                      <tr key={role} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-sans text-slate-500">{info.cat}</td>
                        <td className="py-3 px-3 font-sans font-bold text-slate-900">{info.label}</td>
                        <td className="py-3 px-3 text-right font-bold text-slate-800">
                          {isEditing ? (
                            <input
                              type="number"
                              value={editingRateValue}
                              onChange={e => setEditingRateValue(parseInt(e.target.value) || 0)}
                              className="w-24 text-right border border-slate-300 rounded px-1.5 py-0.5"
                            />
                          ) : (
                            `${currentRate?.rate.toLocaleString() || '—'} RWF/day`
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-500 text-[11px]">
                          {currentRate?.effectiveFrom || '2026-01-01'}
                        </td>
                        <td className="py-3 px-3 text-right font-sans">
                          {isEditing ? (
                            <div className="flex justify-end gap-1">
                              <button
                                onClick={() => setEditingRateRole(null)}
                                className="px-2 py-0.5 text-[10px] border rounded"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => {
                                  updateLabourRate(role, editingRateValue, new Date().toISOString().slice(0, 10));
                                  setEditingRateRole(null);
                                }}
                                className="px-2 py-0.5 text-[10px] bg-blue-600 text-white font-bold rounded"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setEditingRateRole(role);
                                setEditingRateValue(currentRate?.rate || 0);
                              }}
                              className="text-blue-600 hover:text-blue-700 font-semibold text-xs"
                            >
                              Edit Rate
                            </button>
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

      </div>

      {/* Snapshot Submission Modal */}
      {snapshotModalOpen && currentSite && (
        <div className="fixed inset-0 bg-slate-950/60 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="text-base font-bold text-slate-900 font-display">
              Submit Weekly Progress Snapshot Report
            </h2>
            <p className="text-xs text-slate-500">
              This will record a permanent snapshot of all 4 construction phases for Week of {currentMonday} on {currentSite.name}.
            </p>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="flex justify-between items-center mb-1">
                  <span className="font-semibold text-slate-700">Calculated Overall Site Progress:</span>
                  <span className="font-mono font-bold text-blue-700 text-base">{currentSite.progress}%</span>
                </div>
                <div className="grid grid-cols-4 gap-1 text-[10px] font-mono mt-2 text-center">
                  <div className="p-1 bg-white rounded border">Found.: {calculatePhaseProgress(currentSite, 'foundation', siteTasks)}%</div>
                  <div className="p-1 bg-white rounded border">Elev.: {calculatePhaseProgress(currentSite, 'elevation', siteTasks)}%</div>
                  <div className="p-1 bg-white rounded border">Roof.: {calculatePhaseProgress(currentSite, 'roofing', siteTasks)}%</div>
                  <div className="p-1 bg-white rounded border">Finish.: {calculatePhaseProgress(currentSite, 'finishing', siteTasks)}%</div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Changes Made During Reporting Period (Required)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Summarize key tasks completed, inspections passed, pours carried out..."
                  value={changesMadeText}
                  onChange={e => setChangesMadeText(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Notes for Admin & Next Week Target (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Material requisitions required, upcoming milestone..."
                  value={snapshotNotes}
                  onChange={e => setSnapshotNotes(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setSnapshotModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCreateSnapshot}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                >
                  Confirm & Submit Snapshot
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Material Photo Inspection Modal with Official Validation Stamp */}
      {selectedMaterialPhoto && (
        <div className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto border border-slate-200">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-700 rounded-lg border border-blue-200">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 font-display">
                    {selectedMaterialPhoto.title}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    Category: {selectedMaterialPhoto.category} {selectedMaterialPhoto.ref ? `· Ref: ${selectedMaterialPhoto.ref}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMaterialPhoto(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* High-Resolution Photo Container with Official Validation Stamp */}
            <div className="relative min-h-[340px] max-h-[70vh] bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center shadow-inner">
              {/* Actual full-size uploaded image or file */}
              {selectedMaterialPhoto.fileUrl ? (
                selectedMaterialPhoto.isPdf && selectedMaterialPhoto.fileUrl.startsWith('data:application/pdf') ? (
                  <iframe
                    src={selectedMaterialPhoto.fileUrl}
                    title={selectedMaterialPhoto.title}
                    className="w-full h-[65vh] border-0 rounded-lg bg-white"
                  />
                ) : (
                  <img
                    src={selectedMaterialPhoto.fileUrl}
                    alt={selectedMaterialPhoto.title}
                    className="max-h-[65vh] w-auto max-w-full object-contain mx-auto select-none rounded"
                  />
                )
              ) : (
                <div className="text-center p-8 text-slate-400">
                  <FileText className="w-16 h-16 mx-auto mb-2 text-slate-500" />
                  <p className="font-semibold text-white">{selectedMaterialPhoto.fileName || 'Attached Document'}</p>
                </div>
              )}

              {/* OFFICIAL VALIDATION STAMP OVERLAID DIRECTLY ON PHOTO */}
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4 rotate-[-3deg] select-none shadow-2xl z-20 pointer-events-none">
                <div className="border-2 sm:border-3 border-dashed border-red-500 bg-red-950/95 text-red-50 p-2.5 sm:p-3.5 rounded-lg backdrop-blur-md shadow-2xl">
                  <div className="flex items-center gap-1.5 border-b border-red-600/70 pb-1 mb-1.5">
                    <ShieldCheck className="w-4 h-4 text-red-400 shrink-0" />
                    <div>
                      <div className="font-mono font-black text-[10px] sm:text-xs tracking-wider uppercase text-red-200">
                        OFFICIAL VALIDATION STAMP
                      </div>
                      <div className="text-[8px] font-mono text-red-300">
                        SPMS FIELD AUDIT RECORD
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 font-mono text-[10px] sm:text-xs">
                    <div className="flex items-center justify-between gap-4 bg-red-900/60 px-2 py-0.5 rounded">
                      <span className="text-red-300 font-bold text-[10px]">SITE ID:</span>
                      <span className="text-white font-black text-xs sm:text-sm tracking-wide">{selectedMaterialPhoto.siteId}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 bg-red-900/60 px-2 py-0.5 rounded">
                      <span className="text-red-300 font-bold text-[10px]">DATE:</span>
                      <span className="text-white font-black text-xs sm:text-sm tracking-wide">{selectedMaterialPhoto.date}</span>
                    </div>
                    <div className="flex items-center justify-between gap-4 text-[9px] text-red-200 pt-0.5">
                      <span>SUPERVISOR:</span>
                      <span className="text-white font-bold truncate max-w-[120px]">{selectedMaterialPhoto.supervisorName}</span>
                    </div>
                    <div className="pt-1 border-t border-red-600/50 flex items-center justify-between text-[9px]">
                      <span className="text-amber-300 font-bold">STATUS:</span>
                      <span className="bg-emerald-600 text-white font-black px-1.5 py-0.5 rounded text-[8px] tracking-wider">
                        VALIDATED ✓
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Tag */}
              <div className="absolute bottom-3 left-3 bg-slate-950/85 backdrop-blur-sm text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700/80 text-xs font-mono">
                Project Site: <span className="text-white font-bold">{selectedMaterialPhoto.siteName}</span>
                {selectedMaterialPhoto.fileName && (
                  <span className="text-amber-400 ml-2 font-normal">· {selectedMaterialPhoto.fileName}</span>
                )}
              </div>
            </div>

            {/* Validation metadata details */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-2.5">
              <div className="flex items-center justify-between text-slate-700 font-semibold">
                <span>Field Logged Observation &amp; Delivery Note:</span>
                <span className="font-mono text-blue-700 font-bold text-[11px]">
                  Ref: {selectedMaterialPhoto.ref || selectedMaterialPhoto.id}
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200">
                {selectedMaterialPhoto.description}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono text-[11px]">
                <div className="p-2 bg-white rounded border border-slate-200">
                  <span className="text-slate-400 block text-[9px]">SITE CODE</span>
                  <span className="font-bold text-slate-900">{selectedMaterialPhoto.siteId}</span>
                </div>
                <div className="p-2 bg-white rounded border border-slate-200">
                  <span className="text-slate-400 block text-[9px]">LOG DATE</span>
                  <span className="font-bold text-slate-900">{selectedMaterialPhoto.date}</span>
                </div>
                <div className="p-2 bg-white rounded border border-slate-200">
                  <span className="text-slate-400 block text-[9px]">LOGGED BY</span>
                  <span className="font-bold text-slate-900 truncate block">{selectedMaterialPhoto.supervisorName}</span>
                </div>
                <div className="p-2 bg-white rounded border border-slate-200">
                  <span className="text-slate-400 block text-[9px]">VALIDATION</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> VERIFIED
                  </span>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
              <div>
                {selectedMaterialPhoto.fileUrl && (
                  <a
                    href={selectedMaterialPhoto.fileUrl}
                    download={selectedMaterialPhoto.fileName || `${selectedMaterialPhoto.title}.png`}
                    className="px-3.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Original File</span>
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedMaterialPhoto(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                Close Inspection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-size Site Issue Photo Modal */}
      {selectedSiteIssuePhoto && (
        <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full p-4 sm:p-5 shadow-2xl space-y-3.5 max-h-[92vh] overflow-y-auto text-white">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-500/20 text-blue-400 rounded-lg border border-blue-500/30">
                  <Camera className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    {selectedSiteIssuePhoto.caption || selectedSiteIssuePhoto.originalName}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-mono mt-0.5">
                    <span className="text-blue-400 font-semibold">Site ID: {selectedSiteIssuePhoto.siteId}</span>
                    <span>·</span>
                    <span>Date: {selectedSiteIssuePhoto.reportDate}</span>
                    <span>·</span>
                    <span>Supervisor: {selectedSiteIssuePhoto.uploadedBy}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSiteIssuePhoto(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Photo Container */}
            <div className="bg-black/90 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center min-h-[300px] p-2">
              <img
                src={selectedSiteIssuePhoto.url}
                alt={selectedSiteIssuePhoto.caption || selectedSiteIssuePhoto.originalName}
                className="max-h-[65vh] w-auto max-w-full object-contain rounded shadow-lg"
              />
            </div>

            {/* Modal Footer / Metadata */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs text-slate-400 font-mono">
              <div className="space-y-0.5">
                <div>Original File: <span className="text-slate-200">{selectedSiteIssuePhoto.originalName}</span></div>
                <div>
                  Size: <span className="text-slate-200">{formatFileSize(selectedSiteIssuePhoto.fileSize)}</span>
                  {selectedSiteIssuePhoto.uploadedAt && (
                    <span className="ml-2 text-slate-400">· Logged at: {selectedSiteIssuePhoto.uploadedAt.replace('T', ' ').slice(0, 19)}</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSiteIssuePhoto(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold transition-colors cursor-pointer self-end sm:self-auto"
              >
                Close Full View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Site Project Drawings & Blueprints Modal */}
      {drawingModalSite && (() => {
        const drawings = drawingModalSite.drawings || [];
        const activeDrawing = drawings[selectedDrawingIdx] || drawings[0];
        const lowerName = activeDrawing?.fileName?.toLowerCase() || '';
        const isImage =
          activeDrawing?.fileType?.startsWith('image/') ||
          activeDrawing?.fileUrl?.startsWith('data:image/') ||
          /\.(png|jpe?g|webp|svg|gif)$/i.test(lowerName);
        const isPdf =
          activeDrawing?.fileType === 'application/pdf' ||
          activeDrawing?.fileUrl?.startsWith('data:application/pdf') ||
          lowerName.endsWith('.pdf');

        return (
          <div className="fixed inset-0 bg-slate-950/80 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-4xl w-full p-4 sm:p-6 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
              <div className="flex items-start justify-between border-b border-slate-200 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 block">
                    Project Drawings &amp; Blueprints · {drawingModalSite.id}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    {drawingModalSite.name}
                  </h3>
                  <p className="text-xs text-slate-500">{drawingModalSite.location}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawingModalSite(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {drawings.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                  {drawings.map((drw, idx) => (
                    <button
                      key={drw.id}
                      type="button"
                      onClick={() => setSelectedDrawingIdx(idx)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                        idx === selectedDrawingIdx
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span className="max-w-[200px] truncate">{drw.fileName}</span>
                    </button>
                  ))}
                </div>
              )}

              {activeDrawing ? (
                <>
                  <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden min-h-[340px] flex items-center justify-center p-2">
                    {isImage && activeDrawing.fileUrl ? (
                      <img
                        src={activeDrawing.fileUrl}
                        alt={activeDrawing.fileName}
                        className="max-h-[60vh] w-auto max-w-full object-contain rounded"
                      />
                    ) : isPdf && activeDrawing.fileUrl ? (
                      <iframe
                        src={activeDrawing.fileUrl}
                        title={activeDrawing.fileName}
                        className="w-full h-[60vh] bg-white rounded"
                      />
                    ) : (
                      <div className="text-center p-8 space-y-3 text-slate-300">
                        <FileText className="w-12 h-12 text-amber-400 mx-auto" />
                        <div className="font-bold text-sm text-white">{activeDrawing.fileName}</div>
                        <p className="text-xs text-slate-400 max-w-md mx-auto">
                          CAD / technical drawing file attached by Admin. Click the Download button below to open this blueprint in your desktop CAD or engineering viewer.
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs">
                    <div className="font-mono text-slate-500 space-y-0.5">
                      <div>
                        File: <span className="font-bold text-slate-800">{activeDrawing.fileName}</span>
                      </div>
                      <div>
                        Uploaded: <span className="text-slate-700">{activeDrawing.uploadedAt?.slice(0, 10)}</span>
                        {activeDrawing.fileSize !== undefined && (
                          <span className="ml-2">· {formatFileSize(activeDrawing.fileSize)}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {activeDrawing.fileUrl && (
                        <a
                          href={activeDrawing.fileUrl}
                          download={activeDrawing.fileName}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download Drawing</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setDrawingModalSite(null)}
                        className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold transition-colors cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-xs text-slate-500">
                  No project drawings uploaded for this site yet.
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Project Timeline (Calendar & Gantt View) Modal */}
      {timelineModalOpen && currentSite && (
        <div className="fixed inset-0 bg-slate-950/75 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-7xl w-full max-h-[93vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            {/* Modal Top Header */}
            <div className="bg-slate-900 text-white px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b-2 border-amber-500">
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-amber-500 text-slate-950 rounded-xl shrink-0">
                  <CalendarRange className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] font-bold bg-slate-800 text-amber-400 px-2 py-0.5 rounded border border-slate-700">
                      {currentSite.id}
                    </span>
                    <span className="text-xs text-slate-300 font-medium">{currentSite.location}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight mt-0.5 font-display">
                    Project Timeline — {currentSite.name}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Interactive Calendar &amp; Gantt Chart · Assign Start &amp; End Dates per construction phase task
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                {/* Schedule Calendar / Gantt Chart Mode Switcher */}
                <div className="bg-slate-800 p-0.5 rounded-lg border border-slate-700 flex items-center text-xs">
                  <button
                    type="button"
                    onClick={() => setTimelineViewTab('calendar')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      timelineViewTab === 'calendar' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Calendar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimelineViewTab('gantt')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      timelineViewTab === 'gantt' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <CalendarRange className="w-3.5 h-3.5" />
                    <span>Gantt Chart</span>
                  </button>
                </div>

                {/* Weeks / Months View Toggle (shown in Gantt Chart view) */}
                {timelineViewTab === 'gantt' && (
                  <div className="bg-slate-800 p-0.5 rounded-lg border border-slate-700 flex items-center text-xs">
                    <button
                      type="button"
                      onClick={() => setTimelineScale('weeks')}
                      className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                        timelineScale === 'weeks' ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Weeks
                    </button>
                    <button
                      type="button"
                      onClick={() => setTimelineScale('months')}
                      className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                        timelineScale === 'months' ? 'bg-indigo-500 text-white' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Months
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleDownloadTimelinePDF}
                  disabled={isDownloadingTimelinePdf}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>{isDownloadingTimelinePdf ? 'Preparing PDF...' : 'Download PDF Timeline'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTimelineModalOpen(false)}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close timeline"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* KPI & Calendar Overview Strip */}
            <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Timeline Window</span>
                  <span className="font-mono font-bold text-slate-800">
                    {timelineComputed.axisStart} → {timelineComputed.axisEnd} ({timelineComputed.totalSpanDays} days)
                  </span>
                </div>
                <div className="pl-4 border-l border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Overall Progress</span>
                  <span className="font-mono font-extrabold text-blue-700">{currentSite.progress}%</span>
                </div>
                <div className="pl-4 border-l border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Scheduled Tasks</span>
                  <span className="font-mono font-bold text-slate-800">{timelineComputed.totalTasks} tasks</span>
                </div>
              </div>

              {/* Calendar Month Summary Chips & Legend */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 mr-2">
                  {timelineComputed.months.map(mo => (
                    <span
                      key={mo.key}
                      className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono font-bold text-slate-700"
                    >
                      {mo.label}: <span className="text-blue-700">{mo.taskCount}</span>
                    </span>
                  ))}
                </div>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" /> Done
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-600 inline-block" /> Ongoing
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" /> Hold
                </span>
              </div>
            </div>

            {timelineViewTab === 'calendar' ? (
              /* Interactive Schedule Calendar & Task Entry Workflow */
              <div className="flex-1 overflow-auto p-3 sm:p-5 bg-white">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
                  {/* Left: Interactive Monthly Calendar Grid */}
                  <div className="border border-slate-200 rounded-xl overflow-hidden shadow-xs bg-white">
                    {/* Calendar Navigation Bar */}
                    <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => shiftCalendarMonth(-1)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                          aria-label="Previous month"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <h3 className="text-sm font-bold tracking-wide min-w-[140px] text-center font-display">
                          {calendarGridData.monthLabel}
                        </h3>
                        <button
                          type="button"
                          onClick={() => shiftCalendarMonth(1)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
                          aria-label="Next month"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const today = getTodayLocalIso();
                            setCalendarMonthIso(today.slice(0, 7));
                            handleSelectCalendarDate(today);
                          }}
                          className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-400 text-[11px] font-bold border border-slate-700 cursor-pointer"
                        >
                          Today
                        </button>
                      </div>
                    </div>

                    {/* Weekday Headers */}
                    <div className="grid grid-cols-7 bg-slate-100 border-b border-slate-200 text-center text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      {DAYS_OF_WEEK.map(day => (
                        <div key={day} className="py-2 border-r last:border-r-0 border-slate-200">
                          {day}
                        </div>
                      ))}
                    </div>

                    {/* 6-Week Calendar Cells */}
                    <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
                      {calendarGridData.cells.map(cell => {
                        const todayIso = getTodayLocalIso();
                        const isToday = cell.iso === todayIso;
                        const isSelected = cell.iso === calendarSelectedDate;
                        const isInDraftRange =
                          calendarFormStart &&
                          calendarFormEnd &&
                          cell.iso >= calendarFormStart &&
                          cell.iso <= calendarFormEnd;

                        return (
                          <div
                            key={cell.iso}
                            onClick={() => handleSelectCalendarDate(cell.iso)}
                            className={`min-h-[84px] p-1.5 flex flex-col gap-1 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-amber-50/90 ring-2 ring-inset ring-amber-500'
                                : isInDraftRange
                                ? 'bg-indigo-50/50'
                                : cell.inMonth
                                ? 'bg-white hover:bg-slate-50'
                                : 'bg-slate-50/70 text-slate-400 hover:bg-slate-100/70'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`text-[11px] font-mono font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                                  isToday
                                    ? 'bg-indigo-600 text-white'
                                    : isSelected
                                    ? 'bg-amber-500 text-slate-950'
                                    : cell.inMonth
                                    ? 'text-slate-800'
                                    : 'text-slate-400'
                                }`}
                              >
                                {cell.dayNum}
                              </span>
                              {cell.tasks.length > 0 && (
                                <span className="text-[9px] font-mono font-bold text-slate-400">
                                  {cell.tasks.length}
                                </span>
                              )}
                            </div>

                            <div className="space-y-0.5 overflow-hidden">
                              {cell.tasks.slice(0, 2).map(t => {
                                const pillColor =
                                  t.status === 'done'
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                    : t.status === 'hold'
                                    ? 'bg-amber-100 text-amber-800 border-amber-200'
                                    : 'bg-blue-100 text-blue-800 border-blue-200';
                                return (
                                  <button
                                    key={t.id}
                                    type="button"
                                    onClick={e => {
                                      e.stopPropagation();
                                      handleLoadTaskIntoCalendarForm(t);
                                    }}
                                    title={`${t.text} (${t.resolvedStart} → ${t.resolvedEnd}) — Click to edit`}
                                    className={`w-full text-left px-1.5 py-0.5 rounded border text-[9px] font-semibold truncate block cursor-pointer hover:opacity-85 ${pillColor}`}
                                  >
                                    {t.text}
                                  </button>
                                );
                              })}
                              {cell.tasks.length > 2 && (
                                <span className="text-[9px] font-semibold text-slate-500 block pl-1">
                                  +{cell.tasks.length - 2} more
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Selected Day Active Tasks List (Quick-Pick for Editing) */}
                    <div className="bg-slate-50 border-t border-slate-200 px-4 py-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          Tasks Scheduled on {calendarSelectedDate} ({calendarGridData.selectedDayTasks.length})
                        </span>
                        <span className="text-[10px] text-slate-400">
                          Click any date to set Start Date, or click a task to edit
                        </span>
                      </div>
                      {calendarGridData.selectedDayTasks.length === 0 ? (
                        <p className="text-xs text-slate-400 italic">
                          No tasks active on {calendarSelectedDate}. Use the form on the right to schedule a new task starting this day.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {calendarGridData.selectedDayTasks.map(t => {
                            const badge = getTaskDeadlineBadge(t);
                            const phaseMeta = PHASES_CONFIG.find(p => p.key === t.phase);
                            return (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => handleLoadTaskIntoCalendarForm(t)}
                                className={`text-left px-2.5 py-1.5 rounded-lg border text-xs bg-white hover:border-indigo-400 transition-colors cursor-pointer flex items-center gap-2 shadow-2xs ${
                                  calendarEditingTaskId === t.id ? 'border-indigo-600 ring-1 ring-indigo-500' : 'border-slate-200'
                                }`}
                              >
                                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                  {phaseMeta?.label || t.phase}
                                </span>
                                <span className="font-semibold text-slate-800 max-w-[200px] truncate">{t.text}</span>
                                {badge && (
                                  <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${badge.className}`}>
                                    {badge.label}
                                  </span>
                                )}
                                <Edit2 className="w-3 h-3 text-slate-400 shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right: Add / Edit Scheduled Task Form */}
                  <form
                    onSubmit={handleConfirmCalendarTask}
                    className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">
                          {calendarEditingTaskId ? 'Edit Task Schedule' : 'New Scheduled Task'}
                        </span>
                        <h3 className="text-base font-bold text-slate-900 font-display">
                          {calendarEditingTaskId ? 'Update Phase Task' : 'Add Task to Phase'}
                        </h3>
                      </div>
                      {calendarEditingTaskId && (
                        <button
                          type="button"
                          onClick={() => {
                            setCalendarEditingTaskId(null);
                            setCalendarFormText('');
                            setCalendarFormStart(calendarSelectedDate);
                            setCalendarFormEnd(addIsoDays(calendarSelectedDate, 6));
                          }}
                          className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                        >
                          + New Task
                        </button>
                      )}
                    </div>

                    <div className="space-y-3 text-xs">
                      {/* Phase Dropdown */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Construction Phase
                        </label>
                        <select
                          value={calendarFormPhase}
                          onChange={e => setCalendarFormPhase(e.target.value as PhaseKey)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-500"
                        >
                          {PHASES_CONFIG.map(phase => (
                            <option key={phase.key} value={phase.key}>
                              {phase.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Task Name Input */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                          Task Name
                        </label>
                        <input
                          type="text"
                          value={calendarFormText}
                          onChange={e => setCalendarFormText(e.target.value)}
                          placeholder="e.g., Pour Level 2 perimeter beam concrete..."
                          required
                          className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      {/* Start Date & End Date Pickers */}
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                            Start Date
                          </label>
                          <input
                            type="date"
                            value={calendarFormStart}
                            onChange={e => {
                              const nextStart = e.target.value;
                              setCalendarFormStart(nextStart);
                              if (nextStart && calendarFormEnd < nextStart) {
                                setCalendarFormEnd(nextStart);
                              }
                            }}
                            required
                            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                            End Date
                          </label>
                          <input
                            type="date"
                            value={calendarFormEnd}
                            min={calendarFormStart}
                            onChange={e => setCalendarFormEnd(e.target.value)}
                            required
                            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-500"
                          />
                        </div>
                      </div>

                      {/* Live Duration & Countdown Preview */}
                      {calendarFormStart && calendarFormEnd && (
                        <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between text-[11px]">
                          <span className="text-slate-600 font-medium">
                            Duration:{' '}
                            <strong className="font-mono text-slate-900">
                              {Math.max(1, diffIsoDays(calendarFormStart, calendarFormEnd) + 1)} day(s)
                            </strong>
                          </span>
                          {(() => {
                            const dLeft = diffIsoDays(getTodayLocalIso(), calendarFormEnd);
                            const label =
                              dLeft === 0
                                ? 'Due today'
                                : dLeft === 1
                                ? '1 day left'
                                : dLeft > 1
                                ? `${dLeft} days left`
                                : `${Math.abs(dLeft)}d overdue`;
                            return (
                              <span
                                className={`font-bold px-2 py-0.5 rounded border text-[10px] ${
                                  dLeft < 0
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : dLeft <= 3
                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                    : 'bg-blue-50 text-blue-700 border-blue-200'
                                }`}
                              >
                                {label}
                              </span>
                            );
                          })()}
                        </div>
                      )}
                    </div>

                    {/* Confirm / Cancel Buttons */}
                    <div className="pt-2 flex items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-lg text-xs inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>Confirm</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCalendarEditingTaskId(null);
                          setCalendarFormText('');
                          setTimelineModalOpen(false);
                        }}
                        className="px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-lg text-xs border border-slate-300 transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            ) : (
              /* Combined Calendar / Gantt Chart Scroll Area */
              <div className="flex-1 overflow-auto p-3 sm:p-5 bg-white">
                <div className="min-w-[980px] border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                {/* Gantt Header Row */}
                <div className="grid grid-cols-[440px_1fr] bg-slate-900 text-white border-b border-slate-700">
                  <div className="px-4 py-2.5 border-r border-slate-700 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200">
                      Phase &amp; Construction Tasks
                    </span>
                    <span className="text-[10px] font-mono uppercase text-amber-400 font-bold">
                      Start Date · End Date
                    </span>
                  </div>

                  {/* Horizontal Calendar Axis */}
                  <div className="flex flex-col">
                    {/* Months Top Strip */}
                    <div className="relative h-6 border-b border-slate-700 bg-slate-950/50">
                      {timelineComputed.months.map((mo, idx) => (
                        <div
                          key={mo.key}
                          style={{ left: `${mo.leftPct}%`, width: `${mo.widthPct}%` }}
                          className={`absolute top-0 bottom-0 flex items-center justify-center text-[10px] font-mono font-bold text-amber-300 ${
                            idx > 0 ? 'border-l border-slate-700' : ''
                          }`}
                        >
                          {mo.label}
                        </div>
                      ))}
                    </div>

                    {/* Weeks or Month Period Sub-Strip */}
                    <div className="relative h-7 bg-slate-800">
                      {(timelineScale === 'weeks' ? timelineComputed.weeks : timelineComputed.months).map((bucket: any, idx: number) => (
                        <div
                          key={`${bucket.label}-${idx}`}
                          style={{ left: `${bucket.leftPct}%`, width: `${bucket.widthPct}%` }}
                          className={`absolute top-0 bottom-0 flex flex-col items-center justify-center text-[9px] font-mono text-slate-300 ${
                            idx > 0 ? 'border-l border-slate-700' : ''
                          }`}
                        >
                          <span className="font-bold text-white leading-none">
                            {timelineScale === 'weeks' ? bucket.label : bucket.label.split(' ')[0]}
                          </span>
                          {timelineScale === 'weeks' && (
                            <span className="text-[8px] text-slate-400 leading-none mt-0.5">{bucket.subLabel}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Phases & Tasks Body */}
                <div className="divide-y divide-slate-200">
                  {timelineComputed.phaseGroups.map(group => (
                    <div key={group.key}>
                      {/* Phase Header Row */}
                      <div className="grid grid-cols-[440px_1fr] bg-slate-100/90 border-b border-slate-200">
                        <div className="px-4 py-2 border-r border-slate-200 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                              {group.label}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-mono font-bold text-slate-800">
                              {group.percentage}%
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500">
                            {group.phaseStart && group.phaseEnd ? `${group.phaseStart} -> ${group.phaseEnd}` : 'Unscheduled'}
                          </span>
                        </div>

                        <div className="relative py-2">
                          {(timelineScale === 'weeks' ? timelineComputed.weeks : timelineComputed.months).map((bucket: any, idx: number) => (
                            <div
                              key={idx}
                              style={{ left: `${bucket.leftPct}%`, width: `${bucket.widthPct}%` }}
                              className={`absolute top-0 bottom-0 pointer-events-none ${
                                idx > 0 ? 'border-l border-slate-200/80' : ''
                              }`}
                            />
                          ))}
                          {group.phaseStart && group.phaseEnd && (
                            <div
                              style={{ left: `${group.phaseLeftPct}%`, width: `${Math.max(1.5, group.phaseWidthPct)}%` }}
                              className="relative h-2.5 mt-0.5 bg-slate-800/85 rounded-full shadow-xs"
                              title={`${group.label}: ${group.phaseStart} to ${group.phaseEnd}`}
                            />
                          )}
                        </div>
                      </div>

                      {/* Task Rows */}
                      {group.tasks.length === 0 ? (
                        <div className="grid grid-cols-[440px_1fr] bg-white">
                          <div className="px-4 py-2.5 border-r border-slate-200 text-[11px] text-slate-400 italic">
                            No tasks added under {group.label} yet.
                          </div>
                          <div className="bg-slate-50/30" />
                        </div>
                      ) : (
                        group.tasks.map(task => {
                          const barColor =
                            task.status === 'done'
                              ? 'bg-emerald-600 border-emerald-700'
                              : task.status === 'hold'
                              ? 'bg-amber-500 border-amber-600'
                              : 'bg-blue-600 border-blue-700';

                          const statusBadge =
                            task.status === 'done'
                              ? 'bg-emerald-100 text-emerald-800'
                              : task.status === 'hold'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-blue-100 text-blue-800';

                          return (
                            <div
                              key={task.id}
                              className="grid grid-cols-[440px_1fr] bg-white hover:bg-slate-50/70 transition-colors"
                            >
                              {/* Task Name & Start/End Date Controls */}
                              <div className="px-3.5 py-2 border-r border-slate-200 flex items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${statusBadge}`}>
                                      {task.status}
                                    </span>
                                    <span className="text-[11px] font-semibold text-slate-800 truncate" title={task.text}>
                                      {task.text}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <input
                                    type="date"
                                    value={task.resolvedStart}
                                    onChange={e => {
                                      const newStart = e.target.value;
                                      if (!newStart || !currentSite) return;
                                      const nextEnd = task.resolvedEnd < newStart ? newStart : task.resolvedEnd;
                                      updateTaskDates(task.id, newStart, nextEnd);
                                    }}
                                    aria-label={`Start date for ${task.text}`}
                                    className="border border-slate-200 rounded px-1 py-0.5 text-[10px] font-mono text-slate-700 bg-slate-50 w-[104px]"
                                  />
                                  <span className="text-slate-400 text-[10px]">→</span>
                                  <input
                                    type="date"
                                    value={task.resolvedEnd}
                                    min={task.resolvedStart}
                                    onChange={e => {
                                      const newEnd = e.target.value;
                                      if (!newEnd || !currentSite) return;
                                      updateTaskDates(task.id, task.resolvedStart, newEnd);
                                    }}
                                    aria-label={`End date for ${task.text}`}
                                    className="border border-slate-200 rounded px-1 py-0.5 text-[10px] font-mono text-slate-700 bg-slate-50 w-[104px]"
                                  />
                                </div>
                              </div>

                              {/* Gantt Track Row */}
                              <div className="relative py-2 flex items-center">
                                {(timelineScale === 'weeks' ? timelineComputed.weeks : timelineComputed.months).map((bucket: any, idx: number) => (
                                  <div
                                    key={idx}
                                    style={{ left: `${bucket.leftPct}%`, width: `${bucket.widthPct}%` }}
                                    className={`absolute top-0 bottom-0 pointer-events-none ${
                                      idx > 0 ? 'border-l border-slate-100' : ''
                                    }`}
                                  />
                                ))}

                                <div
                                  style={{ left: `${task.leftPct}%`, width: `${Math.max(2.2, task.widthPct)}%` }}
                                  className={`relative h-5 rounded-md border shadow-xs flex items-center justify-center px-1.5 text-[9px] font-mono font-bold text-white truncate transition-all ${barColor}`}
                                  title={`${task.text} (${task.resolvedStart} to ${task.resolvedEnd} · ${task.durationDays} days)`}
                                >
                                  {task.durationDays}d
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            )}

            {/* Modal Footer */}
            <div className="bg-slate-50 border-t border-slate-200 px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="text-slate-500">
                Changes to task Start and End dates are saved automatically and included in the Certified Project Timeline PDF.
              </span>
              <button
                type="button"
                onClick={() => setTimelineModalOpen(false)}
                className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg transition-colors cursor-pointer self-end sm:self-auto"
              >
                Close Timeline
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
