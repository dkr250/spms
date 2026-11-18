import React, { useState, useMemo, useEffect } from 'react';
import { useSPMS } from '../../context/SPMSContext';
import { 
  Building2, 
  Calendar, 
  Check, 
  FileText, 
  Paperclip, 
  Plus, 
  Trash2, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronLeft, 
  ChevronRight, 
  Upload, 
  Camera, 
  Clock, 
  FileCheck,
  Send,
  Eye,
  ArrowLeft,
  Image as ImageIcon,
  Maximize2
} from 'lucide-react';
import { MaterialItem, SpecialistWorker, ReportPhoto, PhaseKey } from '../../types';
import { uploadSitePhoto, formatExactTimestamp, formatFileSize, isSupabaseConnected } from '../../services/supabaseStorage';

type SupervisorViewMode = 'report' | 'records' | 'instructions';

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const SupervisorPortal: React.FC = () => {
  const {
    state,
    currentUser,
    activeSiteId,
    setActiveSiteId,
    selectedDate,
    setSelectedDate,
    authorizedSites,
    activeSite,
    getSiteInstructions,
    submitDailyReport,
    deleteDailyReport,
    markInstructionRead,
    toast,
  } = useSPMS();

  const [viewMode, setViewMode] = useState<SupervisorViewMode>('report');

  // Dynamic helper for current live date (YYYY-MM-DD)
  const getLiveTodayIso = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  // Form State
  const [reportDate, setReportDate] = useState<string>(() => {
    if (selectedDate && selectedDate !== '2026-10-26') return selectedDate;
    return getLiveTodayIso();
  });
  const [noWork, setNoWork] = useState<boolean>(false);
  const [noWorkReason, setNoWorkReason] = useState<string>('');
  const [workDone, setWorkDone] = useState<string>('');
  const [comments, setComments] = useState<string>('');
  const [issues, setIssues] = useState<string>('');
  const [supervisorName, setSupervisorName] = useState<string>(currentUser.name || 'Jean Claude Habimana');

  // Labour Counters
  const [laborHelper, setLaborHelper] = useState<number>(0);
  const [laborCarpentry, setLaborCarpentry] = useState<number>(0);
  const [laborMasonry, setLaborMasonry] = useState<number>(0);
  const [laborSteel, setLaborSteel] = useState<number>(0);

  // Materials Used Dynamic Rows
  const [materialsUsed, setMaterialsUsed] = useState<MaterialItem[]>([
    { item: 'Cement 42.5R', qty: '15 bags' },
    { item: 'River Sand', qty: '2 m³' },
  ]);

  // Specialists Dynamic Rows
  const [specialists, setSpecialists] = useState<SpecialistWorker[]>([
    { name: '', contractor: '' },
  ]);

  // Uploaded documents simulated state
  const [requisitionRef, setRequisitionRef] = useState('REQ-' + new Date().toISOString().slice(2, 10).replace(/-/g, ''));
  const [requisitionAttached, setRequisitionAttached] = useState<string | null>(null);
  const [requisitionFileUrl, setRequisitionFileUrl] = useState<string | null>(null);
  const [ebmAttached, setEbmAttached] = useState<string | null>(null);
  const [ebmFileUrl, setEbmFileUrl] = useState<string | null>(null);

  // Construction Photographs Upload State
  const [uploadedPhotos, setUploadedPhotos] = useState<ReportPhoto[]>([]);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoPhaseDraft, setPhotoPhaseDraft] = useState<PhaseKey>('elevation');
  const [photoCaptionDraft, setPhotoCaptionDraft] = useState('');
  const [photoPreviewModal, setPhotoPreviewModal] = useState<ReportPhoto | null>(null);

  // Site Records Subview
  const [recordsSiteId, setRecordsSiteId] = useState<string | null>(null);
  const [recordsAnchorDate, setRecordsAnchorDate] = useState<Date>(() => new Date());

  const currentSite = activeSite || authorizedSites[0] || state.sites[0];

  // Unread instructions for this site
  const siteInstructions = useMemo(() => {
    if (!currentSite) return [];
    return state.instructions.filter(i => i.siteId === currentSite.id);
  }, [state.instructions, currentSite]);

  const unreadSiteInstructions = useMemo(() => {
    return siteInstructions.filter(i => i.status === 'unread');
  }, [siteInstructions]);

  // Handle Construction / Site Issue Photo Upload (Preserves uncompressed original content)
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !currentSite) return;
    setIsUploadingPhoto(true);
    try {
      const fileList = Array.from(files);
      for (const file of fileList) {
        const cleanCaption = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ');
        const photoRecord = await uploadSitePhoto({
          file,
          siteId: currentSite.id,
          reportDate,
          supervisorName: supervisorName.trim() || currentUser.name,
          supervisorId: currentUser.id,
          caption: cleanCaption,
          phase: 'elevation',
        });
        setUploadedPhotos(prev => [...prev, photoRecord]);
      }
      toast(`Attached ${fileList.length} photo(s) to daily report.`);
    } catch (err) {
      console.error(err);
      toast('Failed to upload site photo.', 'error');
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = (photoId: string) => {
    setUploadedPhotos(prev => prev.filter(p => p.id !== photoId));
    toast('Photograph removed from report draft.', 'info');
  };

  // Handle document file upload (with photo stamp simulation)
  const handleFileUpload = (type: 'requisition' | 'ebm', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const filename = file.name;
      const dataUrl = reader.result as string;
      if (type === 'requisition') {
        setRequisitionAttached(filename);
        setRequisitionFileUrl(dataUrl);
        toast(`Attached requisition document: ${filename}`);
      } else {
        setEbmAttached(filename);
        setEbmFileUrl(dataUrl);
        toast(`Attached EBM bill: ${filename}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddMaterialRow = () => {
    setMaterialsUsed(prev => [...prev, { item: '', qty: '' }]);
  };

  const handleRemoveMaterialRow = (idx: number) => {
    setMaterialsUsed(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAddSpecialistRow = () => {
    setSpecialists(prev => [...prev, { name: '', contractor: '' }]);
  };

  const handleRemoveSpecialistRow = (idx: number) => {
    setSpecialists(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSaveReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSite) {
      toast('Please choose an authorized construction site.', 'error');
      return;
    }
    if (noWork && !noWorkReason.trim()) {
      toast('Please enter the reason why work did not happen today.', 'error');
      return;
    }
    if (!noWork && !workDone.trim()) {
      toast('Please enter the work completed on site today.', 'error');
      return;
    }

    const filteredMaterials = materialsUsed.filter(m => m.item.trim() !== '');
    const filteredSpecialists = specialists.filter(s => s.name.trim() !== '');

    const newReport = submitDailyReport({
      siteId: currentSite.id,
      date: reportDate,
      supervisorId: currentUser.id,
      supervisorName: supervisorName.trim() || currentUser.name,
      noWork,
      noWorkReason: noWork ? noWorkReason.trim() : undefined,
      workDone: noWork ? '' : workDone.trim(),
      comments: comments.trim() || undefined,
      issues: issues.trim() || undefined,
      source: 'Supervisor',
      workforce: {
        helper: noWork ? 0 : laborHelper,
        carpentry: noWork ? 0 : laborCarpentry,
        masonry: noWork ? 0 : laborMasonry,
        steel: noWork ? 0 : laborSteel,
        specialist: noWork ? 0 : filteredSpecialists.length,
      },
      specialists: noWork ? [] : filteredSpecialists,
      materialsUsed: noWork ? [] : filteredMaterials,
      requisition: requisitionAttached
        ? {
            ref: requisitionRef,
            note: 'Requisition verified by site supervisor',
            fileName: requisitionAttached,
            fileUrl: requisitionFileUrl || undefined,
          }
        : null,
      bills: ebmAttached
        ? [
            {
              id: 'bill-' + Math.random().toString(36).substring(2, 7),
              title: 'EBM Supplier Voucher',
              fileName: ebmAttached,
              fileUrl: ebmFileUrl || undefined,
              uploadedAt: new Date().toISOString(),
            },
          ]
        : [],
      photos: uploadedPhotos,
    });

    toast(`Daily report saved successfully for Site ${currentSite.id}.`);

    // Reset Form fields
    setWorkDone('');
    setComments('');
    setIssues('');
    setNoWork(false);
    setNoWorkReason('');
    setRequisitionAttached(null);
    setRequisitionFileUrl(null);
    setEbmAttached(null);
    setEbmFileUrl(null);
    setUploadedPhotos([]);
    setPhotoCaptionDraft('');
    setLaborHelper(0);
    setLaborCarpentry(0);
    setLaborMasonry(0);
    setLaborSteel(0);
  };

  // Recent reports for current site
  const myRecentReports = useMemo(() => {
    if (!currentSite) return [];
    return state.dailyReports
      .filter(r => r.siteId === currentSite.id)
      .slice(0, 8);
  }, [state.dailyReports, currentSite]);

  // Week helpers for Site Records view
  const getWeekDates = (anchor: Date) => {
    const d = new Date(anchor);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.getFullYear(), d.getMonth(), diff, 12, 0, 0);
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i, 12, 0, 0);
      days.push(cur);
    }
    return days;
  };

  const recordsWeekDays = useMemo(() => getWeekDates(recordsAnchorDate), [recordsAnchorDate]);

  useEffect(() => {
    if (!selectedDate || selectedDate === '2026-10-26') {
      setSelectedDate(reportDate);
    }
  }, [reportDate, selectedDate, setSelectedDate]);

  return (
    <div className="min-h-screen bg-[#F7F5F0] text-slate-900 pb-24 font-sans">
      
      {/* Supervisor Subnav Bar */}
      <div className="bg-[#1C2B39] text-white shadow-md sticky top-[94px] md:top-16 z-30">
        <div className="max-w-4xl mx-auto px-3 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 sm:py-0 min-h-[48px] sm:h-14 gap-2">
            
            <div className="flex items-center space-x-1.5 sm:space-x-2 overflow-x-auto custom-scrollbar pb-0.5 sm:pb-0">
              <button
                onClick={() => {
                  setViewMode('report');
                  setRecordsSiteId(null);
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                  viewMode === 'report'
                    ? 'bg-[#E8590C] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Daily Report
              </button>

              <button
                onClick={() => setViewMode('records')}
                className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                  viewMode === 'records'
                    ? 'bg-[#E8590C] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Site Records
              </button>

              <button
                onClick={() => setViewMode('instructions')}
                className={`px-2.5 sm:px-3 py-1.5 rounded text-xs font-bold uppercase tracking-wider transition-colors whitespace-nowrap relative ${
                  viewMode === 'instructions'
                    ? 'bg-[#E8590C] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <span>Directives</span>
                {unreadSiteInstructions.length > 0 && (
                  <span className="ml-1.5 px-1.5 py-0.2 bg-amber-400 text-slate-950 rounded-full font-mono text-[10px] font-extrabold">
                    {unreadSiteInstructions.length}
                  </span>
                )}
              </button>
            </div>

            {/* Quick site switcher */}
            {authorizedSites.length > 0 && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-[11px] font-bold text-slate-400 uppercase hidden sm:inline shrink-0">
                  Site:
                </span>
                <select
                  value={currentSite?.id}
                  onChange={e => setActiveSiteId(e.target.value)}
                  className="bg-slate-800 text-white border border-slate-700 text-xs font-semibold py-1.5 sm:py-1 px-2.5 rounded w-full sm:w-auto max-w-full sm:max-w-[200px] truncate"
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

      <div className="max-w-4xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6">

        {/* ==================================================== */}
        {/* VIEW 1: DAILY SITE REPORT FORM                       */}
        {/* ==================================================== */}
        {viewMode === 'report' && currentSite && (
          <div className="space-y-6">
            
            {/* Unread Instructions Banner Alert */}
            {unreadSiteInstructions.length > 0 && (
              <div className="bg-amber-50 border-l-4 border-[#E8590C] p-3 sm:p-4 rounded-r shadow-xs">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-[#E8590C] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                      Engineer Directive Pending for this Site
                    </h4>
                    <span className="text-[10px] text-amber-800 font-semibold block mt-1">
                      From {unreadSiteInstructions[0].engineerName} · {unreadSiteInstructions[0].date}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Main Form Sheet */}
            <form onSubmit={handleSaveReport} className="bg-white border-2 border-[#1C2B39] shadow-sm">
              
              {/* Top Row: Date & Site ID */}
              <div className="grid grid-cols-1 sm:grid-cols-2 border-b-2 border-[#1C2B39]">
                <div className="p-3 sm:p-4 border-b sm:border-b-0 sm:border-r-2 border-[#1C2B39]">
                  <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-widest mb-1">
                    Date of Work
                  </label>
                  <input
                    type="date"
                    required
                    value={reportDate}
                    onChange={e => {
                      setReportDate(e.target.value);
                      setSelectedDate(e.target.value);
                    }}
                    className="w-full bg-transparent border-b-1.5 border-dashed border-slate-400 text-slate-900 font-bold text-sm py-1 outline-none focus:border-[#E8590C]"
                  />
                </div>

                <div className="p-3 sm:p-4">
                  <label className="block text-[11px] font-bold text-slate-800 uppercase tracking-widest mb-1">
                    Construction Site
                  </label>
                  <div className="font-bold text-sm text-slate-900">{currentSite.name}</div>
                  <div className="font-mono text-xs font-bold text-[#E8590C] mt-0.5">
                    Site ID: {currentSite.id}
                  </div>
                </div>
              </div>

              {/* Section 1: Daily Log & No-Work Option */}
              <div className="p-3.5 sm:p-5 border-b-2 border-[#1C2B39] space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-xs uppercase tracking-widest text-[#1C2B39]">
                    Daily Site Log
                  </h3>
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={noWork}
                      onChange={e => setNoWork(e.target.checked)}
                      className="rounded text-[#E8590C] focus:ring-[#E8590C] w-4 h-4"
                    />
                    <span>No work on site today</span>
                  </label>
                </div>

                {noWork ? (
                  <div className="space-y-1.5 bg-amber-50/70 p-3.5 rounded border border-amber-200">
                    <label className="block text-[11px] font-bold text-amber-900 uppercase">
                      Reason for Work Stoppage (Required):
                    </label>
                    <textarea
                      rows={3}
                      required
                      placeholder="Explain why work did not proceed (e.g. heavy torrential rain, cement delivery delay, awaiting engineer structural approval, public holiday)..."
                      value={noWorkReason}
                      onChange={e => setNoWorkReason(e.target.value)}
                      className="w-full bg-white border border-amber-300 rounded p-2 text-xs text-slate-800 focus:outline-none focus:border-[#E8590C]"
                    />
                  </div>
                ) : (
                  <div>
                    <textarea
                      rows={4}
                      required
                      placeholder="Detail work performed today, gridlines covered, pours carried out, problems or instructions received..."
                      value={workDone}
                      onChange={e => setWorkDone(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded p-3 text-xs text-slate-800 focus:outline-none focus:border-[#E8590C] leading-relaxed"
                    />
                  </div>
                )}
              </div>

              {/* When work happened, render materials and workforce */}
              {!noWork && (
                <>
                  {/* Section 2: Materials In & Used */}
                  <div className="p-3.5 sm:p-5 border-b-2 border-[#1C2B39] grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                    
                    {/* Material In (Requisition & EBM Bills) */}
                    <div>
                      <h4 className="font-black text-xs uppercase tracking-widest text-[#1C2B39] mb-3">
                        Material In (Bills & Requisitions)
                      </h4>
                      
                      <div className="space-y-3">
                        {/* Requisition upload */}
                        <div className="border border-dashed border-slate-300 p-3 rounded-sm bg-slate-50">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700">
                              📎 Requisition Form
                            </span>
                            {requisitionAttached ? (
                              <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Attached</span>
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-2 flex items-center gap-2">
                            <label className="bg-white border border-slate-300 text-slate-700 text-xs px-2.5 py-1 rounded cursor-pointer hover:bg-slate-100 flex items-center gap-1">
                              <Camera className="w-3.5 h-3.5 text-slate-500" />
                              <span>{requisitionAttached ? 'Change File' : 'Capture / Upload'}</span>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={e => handleFileUpload('requisition', e)}
                                className="hidden"
                              />
                            </label>
                          </div>

                          {requisitionAttached && (
                            <div className="mt-2 flex items-center gap-2.5 p-2 bg-white border border-slate-200 rounded">
                              {requisitionFileUrl && requisitionFileUrl.startsWith('data:image/') ? (
                                <img
                                  src={requisitionFileUrl}
                                  alt="Requisition document preview"
                                  className="w-10 h-10 object-cover rounded border border-slate-300 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 bg-blue-50 text-blue-700 rounded border border-blue-200 flex items-center justify-center shrink-0">
                                  <FileText className="w-5 h-5" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <span className="text-[11px] font-bold text-slate-800 truncate block">
                                  {requisitionAttached}
                                </span>
                                <span className="text-[10px] text-emerald-700 font-medium flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Attached &amp; ready to submit</span>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setRequisitionAttached(null);
                                  setRequisitionFileUrl(null);
                                }}
                                className="text-rose-600 text-xs hover:underline px-1.5 shrink-0"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>

                        {/* EBM Bill upload */}
                        <div className="border border-dashed border-slate-300 p-3 rounded-sm bg-slate-50">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700">
                              📎 Official EBM Bill
                            </span>
                            {ebmAttached ? (
                              <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Attached</span>
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-2 flex items-center gap-2">
                            <label className="bg-white border border-slate-300 text-slate-700 text-xs px-2.5 py-1 rounded cursor-pointer hover:bg-slate-100 flex items-center gap-1">
                              <Upload className="w-3.5 h-3.5 text-slate-500" />
                              <span>{ebmAttached ? 'Change Receipt' : 'Upload Receipt'}</span>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={e => handleFileUpload('ebm', e)}
                                className="hidden"
                              />
                            </label>
                          </div>

                          {ebmAttached && (
                            <div className="mt-2 flex items-center gap-2.5 p-2 bg-white border border-slate-200 rounded">
                              {ebmFileUrl && ebmFileUrl.startsWith('data:image/') ? (
                                <img
                                  src={ebmFileUrl}
                                  alt="EBM bill preview"
                                  className="w-10 h-10 object-cover rounded border border-slate-300 shrink-0"
                                />
                              ) : (
                                <div className="w-10 h-10 bg-emerald-50 text-emerald-700 rounded border border-emerald-200 flex items-center justify-center shrink-0">
                                  <FileText className="w-5 h-5" />
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <span className="text-[11px] font-bold text-slate-800 truncate block">
                                  {ebmAttached}
                                </span>
                                <span className="text-[10px] text-emerald-700 font-medium flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Attached &amp; ready to submit</span>
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setEbmAttached(null);
                                  setEbmFileUrl(null);
                                }}
                                className="text-rose-600 text-xs hover:underline px-1.5 shrink-0"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Material Used */}
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="font-black text-xs uppercase tracking-widest text-[#1C2B39]">
                          Material Used Today
                        </h4>
                        <button
                          type="button"
                          onClick={handleAddMaterialRow}
                          className="text-xs font-bold text-[#E8590C] hover:underline"
                        >
                          + Add Line
                        </button>
                      </div>

                      <div className="space-y-2">
                        {materialsUsed.map((row, idx) => (
                          <div key={idx} className="flex items-center gap-1.5 sm:gap-2">
                            <input
                              type="text"
                              placeholder="Item (e.g. Cement 42.5R)"
                              value={row.item}
                              onChange={e => {
                                const val = e.target.value;
                                setMaterialsUsed(prev =>
                                  prev.map((r, i) => (i === idx ? { ...r, item: val } : r))
                                );
                              }}
                              className="flex-[2] min-w-0 bg-slate-50 border border-slate-300 rounded px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs"
                            />
                            <input
                              type="text"
                              placeholder="Qty (e.g. 20 bags)"
                              value={row.qty}
                              onChange={e => {
                                const val = e.target.value;
                                setMaterialsUsed(prev =>
                                  prev.map((r, i) => (i === idx ? { ...r, qty: val } : r))
                                );
                              }}
                              className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded px-1.5 sm:px-2.5 py-1.5 sm:py-1 text-xs text-right font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveMaterialRow(idx)}
                              className="p-1 sm:p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>

                  {/* Section 3: Labour Steppers */}
                  <div className="p-3.5 sm:p-5 border-b-2 border-[#1C2B39] space-y-4">
                    <h3 className="font-black text-xs uppercase tracking-widest text-[#1C2B39]">
                      Labour & Workforce Deployed
                    </h3>

                    {/* Helper */}
                    <div className="bg-slate-50 p-3 sm:p-3.5 rounded border border-slate-300 max-w-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs uppercase text-slate-700">Helper / General</span>
                        <div className="flex items-center gap-2.5 sm:gap-3">
                          <button
                            type="button"
                            onClick={() => setLaborHelper(Math.max(0, laborHelper - 1))}
                            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-white border border-slate-400 font-bold text-sm flex items-center justify-center hover:bg-slate-100"
                          >
                            −
                          </button>
                          <span className="font-mono font-extrabold text-lg text-slate-900 w-8 text-center">
                            {laborHelper}
                          </span>
                          <button
                            type="button"
                            onClick={() => setLaborHelper(laborHelper + 1)}
                            className="w-8 h-8 sm:w-7 sm:h-7 rounded-full bg-[#1C2B39] text-white font-bold text-sm flex items-center justify-center hover:bg-slate-800"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Technicians 3 Grid */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Technicians / Skilled Artisans:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* Carpentry */}
                        <div className="bg-slate-50 p-3 rounded border border-slate-300">
                          <div className="text-center font-bold text-xs uppercase text-slate-700 mb-2">
                            Carpentry
                          </div>
                          <div className="flex items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => setLaborCarpentry(Math.max(0, laborCarpentry - 1))}
                              className="w-7 h-7 rounded-full bg-white border border-slate-400 font-bold text-sm flex items-center justify-center hover:bg-slate-100"
                            >
                              −
                            </button>
                            <span className="font-mono font-extrabold text-lg text-slate-900 w-8 text-center">
                              {laborCarpentry}
                            </span>
                            <button
                              type="button"
                              onClick={() => setLaborCarpentry(laborCarpentry + 1)}
                              className="w-7 h-7 rounded-full bg-[#1C2B39] text-white font-bold text-sm flex items-center justify-center hover:bg-slate-800"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Masonry */}
                        <div className="bg-slate-50 p-3 rounded border border-slate-300">
                          <div className="text-center font-bold text-xs uppercase text-slate-700 mb-2">
                            Masonry
                          </div>
                          <div className="flex items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => setLaborMasonry(Math.max(0, laborMasonry - 1))}
                              className="w-7 h-7 rounded-full bg-white border border-slate-400 font-bold text-sm flex items-center justify-center hover:bg-slate-100"
                            >
                              −
                            </button>
                            <span className="font-mono font-extrabold text-lg text-slate-900 w-8 text-center">
                              {laborMasonry}
                            </span>
                            <button
                              type="button"
                              onClick={() => setLaborMasonry(laborMasonry + 1)}
                              className="w-7 h-7 rounded-full bg-[#1C2B39] text-white font-bold text-sm flex items-center justify-center hover:bg-slate-800"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        {/* Steel */}
                        <div className="bg-slate-50 p-3 rounded border border-slate-300">
                          <div className="text-center font-bold text-xs uppercase text-slate-700 mb-2">
                            Steel / Rebar
                          </div>
                          <div className="flex items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => setLaborSteel(Math.max(0, laborSteel - 1))}
                              className="w-7 h-7 rounded-full bg-white border border-slate-400 font-bold text-sm flex items-center justify-center hover:bg-slate-100"
                            >
                              −
                            </button>
                            <span className="font-mono font-extrabold text-lg text-slate-900 w-8 text-center">
                              {laborSteel}
                            </span>
                            <button
                              type="button"
                              onClick={() => setLaborSteel(laborSteel + 1)}
                              className="w-7 h-7 rounded-full bg-[#1C2B39] text-white font-bold text-sm flex items-center justify-center hover:bg-slate-800"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Specialist Contract */}
                    <div className="pt-2">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Specialist (Subcontractors on Site):
                        </span>
                        <button
                          type="button"
                          onClick={handleAddSpecialistRow}
                          className="text-xs font-bold text-[#E8590C] hover:underline"
                        >
                          + Add Specialist
                        </button>
                      </div>

                      <div className="space-y-2">
                        {specialists.map((row, idx) => (
                          <div key={idx} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              placeholder="Specialist name / Trade"
                              value={row.name}
                              onChange={e => {
                                const val = e.target.value;
                                setSpecialists(prev =>
                                  prev.map((r, i) => (i === idx ? { ...r, name: val } : r))
                                );
                              }}
                              className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 sm:py-1 text-xs"
                            />
                            <div className="flex items-center gap-2 flex-1">
                              <input
                                type="text"
                                placeholder="Contractor / Company"
                                value={row.contractor}
                                onChange={e => {
                                  const val = e.target.value;
                                  setSpecialists(prev =>
                                    prev.map((r, i) => (i === idx ? { ...r, contractor: val } : r))
                                  );
                                }}
                                className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded px-2.5 py-1.5 sm:py-1 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveSpecialistRow(idx)}
                                className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Section 4: Comment */}
                  <div className="p-3.5 sm:p-5 border-b-2 border-[#1C2B39] space-y-3.5">
                    <div>
                      <h3 className="font-black text-xs uppercase tracking-widest text-[#1C2B39] mb-1.5">
                        Comment
                      </h3>
                      <textarea
                        rows={2}
                        placeholder="Leave a comment ..."
                        value={issues}
                        onChange={e => setIssues(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-[#E8590C]"
                      />
                    </div>

                    {/* Clean Photo Upload Input */}
                    <div className="pt-2.5 border-t border-slate-200">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2">
                        <label className="text-[11px] font-bold uppercase text-slate-700 flex items-center gap-1.5">
                          <Camera className="w-4 h-4 text-[#E8590C]" />
                          <span>Attach Site Pictures</span>
                        </label>
                        {uploadedPhotos.length > 0 && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            {uploadedPhotos.length} photo{uploadedPhotos.length === 1 ? '' : 's'} selected
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 flex-wrap">
                        <label
                          className={`cursor-pointer inline-flex items-center gap-2 bg-[#1C2B39] hover:bg-slate-800 text-white font-bold text-xs px-3.5 py-2 rounded shadow-xs transition-colors ${
                            isUploadingPhoto ? 'opacity-70 pointer-events-none' : ''
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5 text-[#E8590C]" />
                          <span>{isUploadingPhoto ? 'Uploading to Supabase Storage...' : 'Capture & Upload'}</span>
                          <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handlePhotoUpload}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {/* Photo Previews with Full Size Modal & Remove Option */}
                      {uploadedPhotos.length > 0 && (
                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {uploadedPhotos.map((photo) => {
                            const timeInfo = formatExactTimestamp(photo.uploadedAt);
                            return (
                              <div
                                key={photo.id}
                                className="group relative bg-white rounded-lg border border-slate-200 overflow-hidden shadow-xs hover:border-[#E8590C] transition-all flex flex-col"
                              >
                                <div
                                  className="relative aspect-4/3 bg-slate-900 cursor-pointer overflow-hidden"
                                  onClick={() => setPhotoPreviewModal(photo)}
                                >
                                  <img
                                    src={photo.url}
                                    alt={photo.caption || photo.originalName}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                  />
                                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Maximize2 className="w-5 h-5 text-white drop-shadow" />
                                  </div>
                                </div>

                                <div className="p-2 flex-1 flex flex-col justify-between text-[11px]">
                                  <div>
                                    <p className="font-medium text-slate-800 truncate" title={photo.originalName}>
                                      {photo.caption || photo.originalName}
                                    </p>
                                    <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                      {timeInfo.timeOnly} · {formatFileSize(photo.fileSize)}
                                    </div>
                                  </div>

                                  <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between">
                                    <button
                                      type="button"
                                      onClick={() => setPhotoPreviewModal(photo)}
                                      className="text-blue-600 hover:text-blue-800 text-[10px] font-semibold cursor-pointer"
                                    >
                                      Preview
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleRemovePhoto(photo.id)}
                                      className="text-rose-600 hover:text-rose-800 text-[10px] font-semibold cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Bottom Row: Supervisor Signature & Save Button */}
              <div className="p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50">
                <div className="max-w-xs w-full">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Supervisor In-Charge Signature:
                  </label>
                  <input
                    type="text"
                    required
                    value={supervisorName}
                    onChange={e => setSupervisorName(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs font-bold text-slate-800"
                  />
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <button
                    type="submit"
                    className="w-full sm:w-auto bg-[#E8590C] hover:bg-amber-700 text-white font-extrabold text-sm px-6 py-3 rounded shadow-md transition-colors text-center"
                  >
                    Submit Daily Report
                  </button>
                </div>
              </div>

            </form>

            {/* Recent Reports Log for this site */}
            <div className="space-y-3 pt-4">
              <h3 className="font-black text-xs uppercase tracking-widest text-[#1C2B39]">
                Recent Reports on File ({currentSite.name})
              </h3>

              <div className="space-y-2">
                {myRecentReports.map(rep => (
                  <div
                    key={rep.id}
                    className="bg-white border-2 border-[#1C2B39] p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 shadow-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-[#E8590C] shrink-0">{rep.date}</span>
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {rep.noWork ? `Site Closed (${rep.noWorkReason})` : rep.workDone.slice(0, 60) + '...'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Logged by {rep.supervisorName} · Status: {rep.status}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${
                        rep.status === 'Reviewed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {rep.status}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteDailyReport(rep.id)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                        title="Delete report"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* ==================================================== */}
        {/* VIEW 2: SITE RECORDS (Weekly Overview)               */}
        {/* ==================================================== */}
        {viewMode === 'records' && (
          <div className="space-y-6">
            {!recordsSiteId ? (
              // Table of All Sites Records
              <div className="space-y-4">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-[#1C2B39] font-display">
                    Supervisor Site Records
                  </h1>
                </div>

                <div className="bg-white border-2 border-[#1C2B39] shadow-xs overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs min-w-[500px]">
                      <thead className="bg-[#1C2B39] text-white font-bold uppercase tracking-wider">
                        <tr>
                          <th className="p-3">Site ID</th>
                          <th className="p-3">Site Name</th>
                          <th className="p-3">Last Report</th>
                          <th className="p-3 text-center">Reports on File</th>
                          <th className="p-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {authorizedSites.map(s => {
                          const siteReps = state.dailyReports.filter(r => r.siteId === s.id);
                          const last = siteReps[0];
                          return (
                            <tr key={s.id} className="hover:bg-amber-50/50 transition-colors">
                              <td className="p-3 font-mono font-bold text-[#E8590C]">{s.id}</td>
                              <td className="p-3 font-bold text-slate-900">{s.name}</td>
                              <td className="p-3 font-mono text-slate-600">{last?.date || '—'}</td>
                              <td className="p-3 text-center font-mono font-bold text-slate-800">{siteReps.length}</td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => setRecordsSiteId(s.id)}
                                  className="px-3 py-1 bg-[#1C2B39] hover:bg-slate-800 text-white font-bold rounded text-xs"
                                >
                                  Open Records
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
            ) : (
              // Detailed Week Cards for the chosen site
              <div className="space-y-5">
                <button
                  onClick={() => setRecordsSiteId(null)}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#1C2B39] hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Site Records</span>
                </button>

                {/* Site Meta Header */}
                <div className="bg-white border-2 border-[#1C2B39] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="font-mono font-bold text-[#E8590C] text-xs">{recordsSiteId}</span>
                    <h2 className="text-lg font-bold text-slate-900 font-display">
                      {state.sites.find(s => s.id === recordsSiteId)?.name}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        const next = new Date(recordsAnchorDate);
                        next.setDate(next.getDate() - 7);
                        setRecordsAnchorDate(next);
                      }}
                      className="p-1 border border-slate-400 bg-white rounded"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-mono font-bold px-2">
                      {recordsWeekDays[0].toLocaleDateString()} – {recordsWeekDays[6].toLocaleDateString()}
                    </span>
                    <button
                      onClick={() => {
                        const next = new Date(recordsAnchorDate);
                        next.setDate(next.getDate() + 7);
                        setRecordsAnchorDate(next);
                      }}
                      className="p-1 border border-slate-400 bg-white rounded"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 7 Day Cards */}
                <div className="space-y-3">
                  {recordsWeekDays.map((d, idx) => {
                    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    const rep = state.dailyReports.find(r => r.siteId === recordsSiteId && r.date === iso);

                    return (
                      <div key={iso} className="bg-white border-2 border-[#1C2B39] overflow-hidden">
                        <div className="bg-slate-100 p-3 border-b-2 border-[#1C2B39] flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs uppercase text-[#1C2B39]">{DAYS_OF_WEEK[idx]}</span>
                            <span className="text-xs font-mono text-slate-600">{iso}</span>
                          </div>
                          <div>
                            {rep ? (
                              rep.noWork ? (
                                <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                                  No Work
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                                  Reported ✓
                                </span>
                              )
                            ) : (
                              <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-200 text-slate-500 px-2 py-0.5 rounded">
                                Pending
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 text-xs">
                          {rep ? (
                            rep.noWork ? (
                              <div className="text-amber-800 font-medium">
                                Site Closed: {rep.noWorkReason}
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <p className="text-slate-800 leading-relaxed font-medium">
                                  {rep.workDone}
                                </p>
                                <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100 flex flex-wrap gap-x-4">
                                  <span>Workforce: Helper {rep.workforce.helper} · Carpentry {rep.workforce.carpentry} · Masonry {rep.workforce.masonry} · Steel {rep.workforce.steel}</span>
                                  {rep.materialsUsed.length > 0 && (
                                    <span>Materials: {rep.materialsUsed.map(m => `${m.item} (${m.qty})`).join(', ')}</span>
                                  )}
                                </div>
                              </div>
                            )
                          ) : (
                            <span className="text-slate-400 italic">No daily report recorded for this day.</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Week Summary */}
                <div className="bg-[#1C2B39] text-white p-5 rounded-none shadow-sm space-y-2 text-xs">
                  <h3 className="font-black uppercase tracking-widest text-[#E8590C] text-xs">
                    Week Operations Summary
                  </h3>
                  <div className="divide-y divide-slate-700">
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-300">Days Reported:</span>
                      <span className="font-mono font-bold">
                        {recordsWeekDays.filter(d => state.dailyReports.some(r => r.siteId === recordsSiteId && r.date === d.toISOString().slice(0, 10))).length} / 7
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-300">Supervising Personnel:</span>
                      <span className="font-semibold">{currentUser.name}</span>
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>
        )}

        {/* ==================================================== */}
        {/* VIEW 3: ENGINEER DIRECTIVES FEED                     */}
        {/* ==================================================== */}
        {viewMode === 'instructions' && currentSite && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1C2B39] font-display">
                Engineer Directives & Instructions
              </h1>
            </div>

            <div className="space-y-3">
              {siteInstructions.length === 0 ? (
                <div className="bg-white border-2 border-[#1C2B39] p-8 text-center text-slate-400 text-xs italic">
                  No engineer instructions issued for Site {currentSite.id} yet.
                </div>
              ) : (
                siteInstructions.map(ins => {
                  const isUnread = ins.status === 'unread';
                  return (
                    <div
                      key={ins.id}
                      className={`bg-white border-2 border-[#1C2B39] p-4 transition-all shadow-xs ${
                        isUnread ? 'border-l-8 border-l-[#E8590C]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-blue-900">{ins.engineerName}</span>
                          <span className="text-slate-400 font-mono text-[11px]">· {ins.date}</span>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                          isUnread ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {isUnread ? 'Unread Directive' : 'Acknowledged'}
                        </span>
                      </div>

                      <p className="text-slate-800 text-xs leading-relaxed font-medium">
                        {ins.message}
                      </p>

                      {isUnread && (
                        <div className="mt-3 pt-2 border-t border-slate-100 flex justify-end">
                          <button
                            onClick={() => markInstructionRead(ins.id)}
                            className="bg-[#E8590C] hover:bg-amber-700 text-white font-bold text-xs px-3 py-1.5 rounded transition-colors"
                          >
                            Mark as Acknowledged
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

      </div>

      {/* Supervisor Photo Preview Modal */}
      {photoPreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-slate-900 border border-slate-700 text-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-slate-100 flex items-center gap-2">
                  <Camera className="w-4 h-4 text-amber-400" />
                  <span>{photoPreviewModal.caption || photoPreviewModal.originalName}</span>
                </h3>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                  Uploaded: {formatExactTimestamp(photoPreviewModal.uploadedAt).fullExact} · Size: {formatFileSize(photoPreviewModal.fileSize)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPhotoPreviewModal(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 bg-black p-2 sm:p-4 flex items-center justify-center overflow-auto min-h-[300px]">
              <img
                src={photoPreviewModal.url}
                alt={photoPreviewModal.caption || photoPreviewModal.originalName}
                className="max-h-[65vh] w-auto max-w-full object-contain rounded shadow-lg"
              />
            </div>

            <div className="p-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono text-amber-400 font-semibold">
                Phase: {photoPreviewModal.phase?.toUpperCase()} · Site {photoPreviewModal.siteId}
              </span>
              <button
                type="button"
                onClick={() => setPhotoPreviewModal(null)}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-semibold rounded-lg text-xs"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
