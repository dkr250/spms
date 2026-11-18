import {
  User,
  ConstructionSite,
  SiteDrawing,
  SiteAssignment,
  WeeklyTask,
  WeeklySnapshot,
  DailyReport,
  ReportPhoto,
  EngineerInstruction,
  LabourRate,
  AuditActivity,
  SystemNotification,
  SystemSettings,
  RolePermissions,
  PhaseKey,
  TaskStatus,
  PhaseState,
} from '../types';
import { SAMPLE_SITE_PHOTOS } from './photoData';
import {
  savePhotoToIndexedDb,
  getAllPhotosFromIndexedDb,
  saveStateBackupToIndexedDb,
  getStateBackupFromIndexedDb,
} from './indexedDbStorage';

const STORAGE_KEY = 'spms_database_v3';

export const PHASES_CONFIG: { key: PhaseKey; label: string; maxWeight: number }[] = [
  { key: 'foundation', label: 'Foundation', maxWeight: 25 },
  { key: 'elevation', label: 'Elevation / Structure', maxWeight: 25 },
  { key: 'roofing', label: 'Roofing', maxWeight: 25 },
  { key: 'finishing', label: 'Finishing', maxWeight: 25 },
];

export const ROLE_LABELS: Record<string, { label: string; cat: string; plural: string }> = {
  helper: { label: 'Helper', cat: 'Workers', plural: 'Helpers' },
  mason: { label: 'Mason', cat: 'Workers', plural: 'Masons' },
  carpenter: { label: 'Carpenter', cat: 'Workers', plural: 'Carpenters' },
  steel: { label: 'Steel Worker', cat: 'Workers', plural: 'Steel Workers' },
  electrician: { label: 'Electrician', cat: 'Specialists', plural: 'Electricians' },
  plumber: { label: 'Plumber', cat: 'Specialists', plural: 'Plumbers' },
};

export interface DatabaseState {
  users: User[];
  sites: ConstructionSite[];
  assignments: SiteAssignment[];
  weeklyTasks: WeeklyTask[];
  weeklySnapshots: WeeklySnapshot[];
  dailyReports: DailyReport[];
  instructions: EngineerInstruction[];
  labourRates: LabourRate[];
  activity: AuditActivity[];
  notifications: SystemNotification[];
  settings: SystemSettings;
  roles: RolePermissions;
}

export function calculatePhaseProgress(
  site: ConstructionSite,
  phaseKey: PhaseKey,
  tasks: WeeklyTask[]
): number {
  const phaseTasks = tasks.filter(t => t.siteId === site.id && t.phase === phaseKey);
  if (phaseTasks.length === 0) {
    return site.phases[phaseKey] === 'done' ? 100 : 0;
  }
  const doneTasks = phaseTasks.filter(t => t.status === 'done').length;
  return Math.round((doneTasks / phaseTasks.length) * 100);
}

export function calculateOverallProgress(
  site: ConstructionSite,
  tasks: WeeklyTask[]
): number {
  const f = calculatePhaseProgress(site, 'foundation', tasks);
  const e = calculatePhaseProgress(site, 'elevation', tasks);
  const r = calculatePhaseProgress(site, 'roofing', tasks);
  const fi = calculatePhaseProgress(site, 'finishing', tasks);
  // Average of the four phase percentages (each phase max 25% weight = 100% total)
  return Math.round((f + e + r + fi) / 4);
}

// Initial sample seed data reflecting the provided prototypes
export function createInitialSeed(): DatabaseState {
  const users: User[] = [
    { id: 'u-admin', name: 'Jean Damascene (Admin)', role: 'Admin', email: 'admin@silverstar.rw', phone: '0788100000', status: 'Active', password: 'Silverstar2026!', createdAt: '2026-08-01T08:00:00Z', sample: true },
    { id: 'u1', name: 'Jean Claude Habimana', role: 'Supervisor', email: 'jc.habimana@silverstar.rw', phone: '0788000001', status: 'Active', password: 'Silverstar2026!', createdAt: '2026-08-10T08:00:00Z', sample: true },
    { id: 'u2', name: 'Aline Uwimana', role: 'Supervisor', email: 'aline.uwimana@silverstar.rw', phone: '0788000002', status: 'Active', password: 'Silverstar2026!', createdAt: '2026-08-12T08:00:00Z', sample: true },
    { id: 'u3', name: 'Eric Mugisha', role: 'Supervisor', email: 'eric.mugisha@silverstar.rw', phone: '0788000003', status: 'Active', password: 'Silverstar2026!', createdAt: '2026-08-15T08:00:00Z', sample: true },
    { id: 'u4', name: 'Chantal Ingabire', role: 'Supervisor', email: 'chantal.ingabire@silverstar.rw', phone: '0788000004', status: 'Inactive', password: 'Silverstar2026!', createdAt: '2026-08-18T08:00:00Z', sample: true },
    { id: 'u5', name: 'Eng. Patrick Nshimiyimana', role: 'Engineer', email: 'patrick.n@silverstar.rw', phone: '0788000005', status: 'Active', password: 'Silverstar2026!', createdAt: '2026-08-05T08:00:00Z', sample: true },
    { id: 'u6', name: 'Eng. Diane Mukamana', role: 'Engineer', email: 'diane.mukamana@silverstar.rw', phone: '0788000006', status: 'Active', password: 'Silverstar2026!', createdAt: '2026-08-06T08:00:00Z', sample: true },
    { id: 'u7', name: 'Eng. Olivier Niyonzima', role: 'Engineer', email: 'olivier.n@silverstar.rw', phone: '0788000007', status: 'Active', password: 'Silverstar2026!', createdAt: '2026-08-08T08:00:00Z', sample: true },
  ];

  const sites: ConstructionSite[] = [
    {
      id: '002026-09-001',
      name: 'Kimihurura Apartments Block A',
      location: 'Kimihurura, Gasabo, Kigali',
      description: 'Six-storey modern residential block with underground parking and reinforced elevator shaft.',
      status: 'Active',
      phases: { foundation: 'done', elevation: 'ongoing', roofing: 'none', finishing: 'none' },
      progress: 46,
      progressUpdatedAt: '2026-10-26T10:00:00Z',
      progressUpdatedBy: 'Eng. Patrick Nshimiyimana',
      createdAt: '2026-08-15T08:00:00Z',
      sample: true,
    },
    {
      id: '002026-09-002',
      name: 'Nyarutarama Office Complex',
      location: 'Nyarutarama, Gasabo, Kigali',
      description: 'Two-wing executive office complex with basement, glass curtain wall and solar plant.',
      status: 'Active',
      phases: { foundation: 'done', elevation: 'done', roofing: 'ongoing', finishing: 'none' },
      progress: 62,
      progressUpdatedAt: '2026-10-25T11:00:00Z',
      progressUpdatedBy: 'Eng. Patrick Nshimiyimana',
      createdAt: '2026-08-20T08:00:00Z',
      sample: true,
    },
    {
      id: '002026-10-003',
      name: 'Huye Market Extension',
      location: 'Huye, Southern Province',
      description: 'Covered agricultural and retail market extension with steel trusses and drainage channels.',
      status: 'Active',
      phases: { foundation: 'ongoing', elevation: 'none', roofing: 'none', finishing: 'none' },
      progress: 18,
      progressUpdatedAt: '2026-10-24T14:30:00Z',
      progressUpdatedBy: 'Eng. Diane Mukamana',
      createdAt: '2026-09-10T08:00:00Z',
      sample: true,
    },
    {
      id: '002026-08-004',
      name: 'Rubavu Lakeside Clinic',
      location: 'Rubavu, Western Province',
      description: 'Maternal health and clinic wing, structural frame complete, currently in finishing phase.',
      status: 'Active',
      phases: { foundation: 'done', elevation: 'done', roofing: 'done', finishing: 'ongoing' },
      progress: 88,
      progressUpdatedAt: '2026-10-20T09:15:00Z',
      progressUpdatedBy: 'Eng. Olivier Niyonzima',
      createdAt: '2026-08-01T08:00:00Z',
      sample: true,
    },
  ];

  const assignments: SiteAssignment[] = [
    { id: 'as1', userId: 'u1', siteId: '002026-09-01' },
    { id: 'as1', userId: 'u1', siteId: '002026-09-001', sample: true },
    { id: 'as2', userId: 'u2', siteId: '002026-09-002', sample: true },
    { id: 'as3', userId: 'u3', siteId: '002026-10-003', sample: true },
    { id: 'as4', userId: 'u4', siteId: '002026-08-004', sample: true },
    { id: 'as5', userId: 'u5', siteId: '002026-09-001', sample: true },
    { id: 'as6', userId: 'u5', siteId: '002026-09-002', sample: true },
    { id: 'as7', userId: 'u6', siteId: '002026-10-003', sample: true },
    { id: 'as8', userId: 'u7', siteId: '002026-08-004', sample: true },
  ];

  const currentMonday = '2026-10-26';
  const prevMonday = '2026-10-19';

  const addDaysIso = (iso: string, days: number): string => {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const weeklyTasks: WeeklyTask[] = [
    // Site 002026-09-001
    { id: 't1', siteId: '002026-09-001', weekStart: currentMonday, startDate: '2026-10-12', endDate: '2026-10-24', phase: 'foundation', text: 'Substructure waterproofing inspection and backfill compaction', status: 'done', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't2', siteId: '002026-09-001', weekStart: currentMonday, startDate: '2026-10-19', endDate: '2026-10-28', phase: 'elevation', text: 'Cast columns from Axis C to G, Level 2', status: 'done', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't3', siteId: '002026-09-001', weekStart: currentMonday, startDate: '2026-10-26', endDate: '2026-11-06', phase: 'elevation', text: 'Erect scaffolding and falsework for Level 2 beam grid', status: 'ongoing', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't4', siteId: '002026-09-001', weekStart: currentMonday, startDate: '2026-11-02', endDate: '2026-11-12', phase: 'elevation', text: 'Fix reinforcement steel for cantilever balconies Zone B', status: 'hold', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't5', siteId: '002026-09-001', weekStart: currentMonday, startDate: '2026-11-09', endDate: '2026-11-22', phase: 'roofing', text: 'Review roof truss fabrication shop drawings', status: 'ongoing', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't6', siteId: '002026-09-001', weekStart: currentMonday, startDate: '2026-11-18', endDate: '2026-11-30', phase: 'finishing', text: 'Install plumbing sleeves and electrical conduit drops, Ground Floor', status: 'hold', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },

    // Site 002026-09-002
    { id: 't7', siteId: '002026-09-002', weekStart: currentMonday, startDate: '2026-10-05', endDate: '2026-10-18', phase: 'foundation', text: 'Foundations complete and signed off', status: 'done', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-19T08:00:00Z', sample: true },
    { id: 't8', siteId: '002026-09-002', weekStart: currentMonday, startDate: '2026-10-15', endDate: '2026-10-25', phase: 'elevation', text: 'Structural framework complete across both wings', status: 'done', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-19T08:00:00Z', sample: true },
    { id: 't9', siteId: '002026-09-002', weekStart: currentMonday, startDate: '2026-10-22', endDate: '2026-10-30', phase: 'roofing', text: 'Cast perimeter parapet wall and fix roof anchor bolts', status: 'done', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't10', siteId: '002026-09-002', weekStart: currentMonday, startDate: '2026-10-28', endDate: '2026-11-10', phase: 'roofing', text: 'Erect structural steel roof purlins and gutter brackets', status: 'ongoing', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't11', siteId: '002026-09-002', weekStart: currentMonday, startDate: '2026-11-04', endDate: '2026-11-20', phase: 'finishing', text: 'Internal sand-cement plastering on 1st floor corridors', status: 'ongoing', engineerId: 'u5', engineerName: 'Eng. Patrick Nshimiyimana', createdAt: '2026-10-26T08:00:00Z', sample: true },

    // Site 002026-10-003
    { id: 't12', siteId: '002026-10-003', weekStart: currentMonday, startDate: '2026-10-14', endDate: '2026-10-24', phase: 'foundation', text: 'Excavate pad footings P1 to P12 to 1.8m bearing stratum', status: 'done', engineerId: 'u6', engineerName: 'Eng. Diane Mukamana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't13', siteId: '002026-10-003', weekStart: currentMonday, startDate: '2026-10-24', endDate: '2026-11-04', phase: 'foundation', text: 'Pour blinding concrete and tie rebar cages for P1-P6', status: 'ongoing', engineerId: 'u6', engineerName: 'Eng. Diane Mukamana', createdAt: '2026-10-26T08:00:00Z', sample: true },
    { id: 't14', siteId: '002026-10-003', weekStart: currentMonday, startDate: '2026-11-03', endDate: '2026-11-14', phase: 'foundation', text: 'Pad footings concrete pour batch 1', status: 'hold', engineerId: 'u6', engineerName: 'Eng. Diane Mukamana', createdAt: '2026-10-26T08:00:00Z', sample: true },
  ];

  void addDaysIso;

  // Recalculate site initial progress dynamically
  sites.forEach(s => {
    s.progress = calculateOverallProgress(s, weeklyTasks);
  });

  const weeklySnapshots: WeeklySnapshot[] = [
    {
      id: 'snap-1',
      siteId: '002026-09-001',
      siteName: 'Kimihurura Apartments Block A',
      weekStart: prevMonday,
      submissionDate: '2026-10-23T17:00:00Z',
      phases: {
        foundation: { totalTasks: 1, completedTasks: 1, percentage: 100, state: 'done' },
        elevation: { totalTasks: 3, completedTasks: 1, percentage: 33, state: 'ongoing' },
        roofing: { totalTasks: 1, completedTasks: 0, percentage: 0, state: 'none' },
        finishing: { totalTasks: 1, completedTasks: 0, percentage: 0, state: 'none' },
      },
      overallProgress: 33,
      engineerId: 'u5',
      engineerName: 'Eng. Patrick Nshimiyimana',
      changesMade: 'Completed slab edge formwork and signed off Level 1 block masonry.',
      notes: 'Zone B beam pour scheduled for next week.',
      createdAt: '2026-10-23T17:00:00Z',
    },
    {
      id: 'snap-2',
      siteId: '002026-09-002',
      siteName: 'Nyarutarama Office Complex',
      weekStart: prevMonday,
      submissionDate: '2026-10-23T16:30:00Z',
      phases: {
        foundation: { totalTasks: 1, completedTasks: 1, percentage: 100, state: 'done' },
        elevation: { totalTasks: 1, completedTasks: 1, percentage: 100, state: 'done' },
        roofing: { totalTasks: 2, completedTasks: 0, percentage: 0, state: 'ongoing' },
        finishing: { totalTasks: 1, completedTasks: 0, percentage: 0, state: 'none' },
      },
      overallProgress: 50,
      engineerId: 'u5',
      engineerName: 'Eng. Patrick Nshimiyimana',
      changesMade: 'Elevation structure signed off as completed. Handed over to roofing contractor.',
      notes: 'Timber delivered for falsework.',
      createdAt: '2026-10-23T16:30:00Z',
    },
  ];

  const dailyReports: DailyReport[] = [
    {
      id: 'rep-1',
      siteId: '002026-09-001',
      date: '2026-10-26',
      supervisorId: 'u1',
      supervisorName: 'Jean Claude Habimana',
      noWork: false,
      workDone: 'Formwork stripping on Level 1 columns. Rebar placement and alignment on Level 2 floor slab.',
      comments: 'Work completed as scheduled. Crane delivered without incident.',
      workforce: { helper: 9, carpentry: 4, masonry: 6, steel: 5, specialist: 2 },
      specialists: [
        { name: 'Kigali Power Ltd', contractor: 'Jean Pierre - Electrician' },
        { name: 'Plumbing Works Rwanda', contractor: 'Emmanuel - Master Plumber' },
      ],
      materialsUsed: [
        { item: 'Cement 42.5R', qty: 28, unit: 'bags' },
        { item: 'River Sand', qty: 4, unit: 'm³' },
        { item: 'Deformed Bar 12mm', qty: 45, unit: 'pcs' },
        { item: 'Binding Wire', qty: 8, unit: 'kg' },
      ],
      materialsReceived: [
        { item: 'Cement 42.5R', qty: 120, unit: 'bags' },
        { item: 'Rebar 16mm', qty: 60, unit: 'pcs' },
      ],
      requisition: {
        ref: 'REQ-2026-09-014',
        note: 'Requisition for 120 bags cement & 60 pcs 16mm rebar for Level 2 slab',
        fileName: 'Requisition_Form_REQ-014.pdf',
        fileUrl: '',
      },
      bills: [
        {
          id: 'b-1',
          title: 'EBM Receipt - Cimerwa Cement Supplier',
          amount: 1920000,
          fileName: 'EBM_Receipt_Cimerwa_1920k.pdf',
          uploadedAt: '2026-10-26T11:00:00Z',
        },
      ],
      photos: SAMPLE_SITE_PHOTOS.filter(p => p.reportId === 'rep-1'),
      issues: '',
      status: 'Reviewed',
      source: 'Supervisor',
      createdAt: '2026-10-26T16:30:00Z',
      reviewedAt: '2026-10-26T18:00:00Z',
      reviewedBy: 'Eng. Patrick Nshimiyimana',
      sample: true,
    },
    {
      id: 'rep-2',
      siteId: '002026-09-002',
      date: '2026-10-26',
      supervisorId: 'u2',
      supervisorName: 'Aline Uwimana',
      noWork: false,
      workDone: 'Roof parapet brickwork axes 1 to 4. Plastering in level 2 executive suites.',
      comments: 'Water supply uninterrupted today. Good progress.',
      workforce: { helper: 8, carpentry: 3, masonry: 8, steel: 4, specialist: 1 },
      specialists: [{ name: 'Apex Metalworks', contractor: 'Truss Welder' }],
      materialsUsed: [
        { item: 'Cement', qty: 22, unit: 'bags' },
        { item: 'Fine Sand', qty: 3, unit: 'm³' },
        { item: 'Clay Bricks', qty: 650, unit: 'pcs' },
      ],
      materialsReceived: [],
      bills: [],
      photos: SAMPLE_SITE_PHOTOS.filter(p => p.reportId === 'rep-2'),
      issues: '',
      status: 'Submitted',
      source: 'Supervisor',
      createdAt: '2026-10-26T17:15:00Z',
      sample: true,
    },
    {
      id: 'rep-3',
      siteId: '002026-10-003',
      date: '2026-10-26',
      supervisorId: 'u3',
      supervisorName: 'Eric Mugisha',
      noWork: false,
      workDone: 'Excavation of foundation pads P1 to P6 completed. Blinding concrete poured.',
      comments: 'Excavator fuel delivered on time. Soil is hard clay, good bearing.',
      workforce: { helper: 12, carpentry: 2, masonry: 4, steel: 3, specialist: 0 },
      specialists: [],
      materialsUsed: [
        { item: 'Aggregate 20mm', qty: 6, unit: 'm³' },
        { item: 'Cement 32.5N', qty: 30, unit: 'bags' },
        { item: 'Sand', qty: 4, unit: 'm³' },
      ],
      issues: 'Missing PPE helmets for 4 new casual workers.',
      photos: SAMPLE_SITE_PHOTOS.filter(p => p.reportId === 'rep-3'),
      status: 'Submitted',
      source: 'Supervisor',
      createdAt: '2026-10-26T16:00:00Z',
      sample: true,
    },
    {
      id: 'rep-4',
      siteId: '002026-09-001',
      date: '2026-10-25',
      supervisorId: 'u1',
      supervisorName: 'Jean Claude Habimana',
      noWork: true,
      noWorkReason: 'Sunday, site closed for weekly rest and equipment inspection.',
      workDone: '',
      comments: 'Night security guard on duty.',
      workforce: { helper: 0, carpentry: 0, masonry: 0, steel: 0, specialist: 0 },
      materialsUsed: [],
      photos: [],
      issues: '',
      status: 'Reviewed',
      source: 'Supervisor',
      createdAt: '2026-10-25T18:00:00Z',
      reviewedAt: '2026-10-26T07:45:00Z',
      reviewedBy: 'Eng. Patrick Nshimiyimana',
      sample: true,
    },
    {
      id: 'rep-5',
      siteId: '002026-09-001',
      date: '2026-10-24',
      supervisorId: 'u1',
      supervisorName: 'Jean Claude Habimana',
      noWork: false,
      workDone: 'Poured concrete for column C3-C7. Formwork braced with steel props.',
      comments: 'Cube test samples taken for 7, 14, and 28-day laboratory crushing.',
      workforce: { helper: 11, carpentry: 5, masonry: 7, steel: 4, specialist: 1 },
      materialsUsed: [
        { item: 'Ready Mix Concrete C25', qty: 14, unit: 'm³' },
        { item: 'Curing Compound', qty: 20, unit: 'litres' },
      ],
      issues: '',
      photos: SAMPLE_SITE_PHOTOS.filter(p => p.reportId === 'rep-5'),
      status: 'Reviewed',
      source: 'Supervisor',
      createdAt: '2026-10-24T17:00:00Z',
      reviewedAt: '2026-10-24T18:20:00Z',
      reviewedBy: 'Eng. Patrick Nshimiyimana',
      sample: true,
    },
  ];

  const instructions: EngineerInstruction[] = [
    {
      id: 'ins-1',
      siteId: '002026-09-001',
      reportId: 'rep-1',
      date: '2026-10-26',
      engineerId: 'u5',
      engineerName: 'Eng. Patrick Nshimiyimana',
      message: 'Maintain damp curing on columns C3-C7 for a full 7 days before removing lateral supports. Ensure rebar cover blocks are 30mm on all balcony edges.',
      status: 'unread',
      createdAt: '2026-10-26T18:10:00Z',
      sample: true,
    },
    {
      id: 'ins-2',
      siteId: '002026-09-002',
      reportId: 'rep-2',
      date: '2026-10-26',
      engineerId: 'u5',
      engineerName: 'Eng. Patrick Nshimiyimana',
      message: 'Verify horizontal alignment of roof anchor bolts with a laser level before the structural steel crew arrives on Wednesday.',
      status: 'read',
      createdAt: '2026-10-26T14:00:00Z',
      readAt: '2026-10-26T14:45:00Z',
      sample: true,
    },
    {
      id: 'ins-3',
      siteId: '002026-10-003',
      reportId: 'rep-3',
      date: '2026-10-26',
      engineerId: 'u6',
      engineerName: 'Eng. Diane Mukamana',
      message: 'Ensure foundation trenches are covered with heavy polythene sheeting in case of overnight rain in Huye. Do not cast without checking soil dryness.',
      status: 'unread',
      createdAt: '2026-10-26T17:30:00Z',
      sample: true,
    },
  ];

  const labourRates: LabourRate[] = [
    { id: 'lr1', role: 'helper', rate: 5000, effectiveFrom: '2026-01-01' },
    { id: 'lr2', role: 'mason', rate: 8000, effectiveFrom: '2026-01-01' },
    { id: 'lr3', role: 'carpenter', rate: 9500, effectiveFrom: '2026-01-01' },
    { id: 'lr4', role: 'carpenter', rate: 10000, effectiveFrom: '2026-09-15' },
    { id: 'lr5', role: 'steel', rate: 10000, effectiveFrom: '2026-01-01' },
    { id: 'lr6', role: 'electrician', rate: 15000, effectiveFrom: '2026-01-01' },
    { id: 'lr7', role: 'plumber', rate: 15000, effectiveFrom: '2026-01-01' },
  ];

  const activity: AuditActivity[] = [
    { id: 'act-1', ts: '2026-10-26T18:10:00Z', userId: 'u5', user: 'Eng. Patrick Nshimiyimana', action: 'Issued Engineer Instruction', detail: 'Cover block guidance for Kimihurura site', source: 'Engineer', kind: 'create', ref: '002026-09-001', sample: true },
    { id: 'act-2', ts: '2026-10-26T16:30:00Z', userId: 'u1', user: 'Jean Claude Habimana', action: 'Submitted Daily Site Report', detail: 'Day log and workforce for Kimihurura', source: 'Supervisor', kind: 'create', ref: '002026-09-001', sample: true },
    { id: 'act-3', ts: '2026-10-26T14:15:00Z', userId: 'u-admin', user: 'Admin (System)', action: 'Assigned Engineer & Supervisor', detail: 'Confirmed assignments for Huye Market Extension', source: 'Admin', kind: 'edit', ref: '002026-10-003', sample: true },
    { id: 'act-4', ts: '2026-10-26T09:20:00Z', userId: 'u5', user: 'Eng. Patrick Nshimiyimana', action: 'Updated Task Status', detail: 'Marked Elevation columns task as Done', source: 'Engineer', kind: 'edit', ref: '002026-09-001', sample: true },
    { id: 'act-5', ts: '2026-10-25T14:30:00Z', userId: 'u2', user: 'Aline Uwimana', action: 'Submitted Requisition and Bill', detail: 'Sand & aggregate delivery EBM voucher', source: 'Supervisor', kind: 'create', ref: '002026-09-002', sample: true },
  ];

  const notifications: SystemNotification[] = [
    {
      id: 'notif-1',
      recipientRole: 'Supervisor',
      recipientUserId: 'u1',
      siteId: '002026-09-001',
      title: 'New Engineer Instruction',
      message: 'Eng. Patrick sent instructions regarding column curing and balcony cover blocks.',
      read: false,
      createdAt: '2026-10-26T18:10:00Z',
      link: { portal: 'supervisor', siteId: '002026-09-001' },
    },
    {
      id: 'notif-2',
      recipientRole: 'Engineer',
      recipientUserId: 'u5',
      siteId: '002026-09-001',
      title: 'Daily Report Submitted',
      message: 'Supervisor Jean Claude submitted daily report for Kimihurura Apartments.',
      read: false,
      createdAt: '2026-10-26T16:30:00Z',
      link: { portal: 'engineer', siteId: '002026-09-001' },
    },
    {
      id: 'notif-3',
      recipientRole: 'Admin',
      siteId: '002026-10-003',
      title: 'Site Issue Flagged',
      message: 'Huye Market Extension reported missing PPE helmets for 4 workers.',
      read: false,
      createdAt: '2026-10-26T16:00:00Z',
      link: { portal: 'admin', tab: 'reports', siteId: '002026-10-003' },
    },
  ];

  const settings: SystemSettings = {
    org: 'Silverstar Ltd (Rwanda)',
    tz: 'Africa/Kigali',
    week: 'Monday',
    block: true,
  };

  const roles: RolePermissions = {
    perms: [
      'View system dashboard',
      'Manage users & credentials',
      'Register & assign sites',
      'View all site reports',
      'Create weekly construction tasks',
      'Update task & phase status',
      'Submit daily site report',
      'Attach bills & EBM receipts',
      'Issue engineer instructions',
      'Generate monthly reports & PDF',
      'System & audit settings',
    ],
    matrix: {
      'View system dashboard': [1, 1, 1],
      'Manage users & credentials': [1, 0, 0],
      'Register & assign sites': [1, 0, 0],
      'View all site reports': [1, 1, 0],
      'Create weekly construction tasks': [1, 1, 0],
      'Update task & phase status': [1, 1, 0],
      'Submit daily site report': [1, 0, 1],
      'Attach bills & EBM receipts': [1, 0, 1],
      'Issue engineer instructions': [1, 1, 0],
      'Generate monthly reports & PDF': [1, 1, 0],
      'System & audit settings': [1, 0, 0],
    },
  };

  return {
    users,
    sites,
    assignments,
    weeklyTasks,
    weeklySnapshots,
    dailyReports,
    instructions,
    labourRates,
    activity,
    notifications,
    settings,
    roles,
  };
}

class SPMSStore {
  private state: DatabaseState;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.state = this.loadFromStorage();
    // Asynchronously hydrate photos and restore from IndexedDB backup if needed
    this.initIndexedDbSync();
  }

  private createStorageSafeState(rawState: DatabaseState): DatabaseState {
    return {
      ...rawState,
      // Cap audit log stored in localStorage to 100 entries to prevent growth
      activity: rawState.activity.slice(0, 100),
      // Offload large site drawing data URLs to IndexedDB to avoid localStorage quota errors
      sites: rawState.sites.map(s => ({
        ...s,
        drawings: (s.drawings || []).map(d => {
          if (d.fileUrl && d.fileUrl.startsWith('data:') && d.fileUrl.length > 50000) {
            savePhotoToIndexedDb(d.id, d.fileUrl).catch(() => {});
            return { ...d, fileUrl: '' };
          }
          return d;
        }),
      })),
      // Keep full report metadata, but truncate giant data URLs in localStorage copy
      dailyReports: rawState.dailyReports.map(r => ({
        ...r,
        photos: (r.photos || []).map(p => {
          if (p.url && p.url.startsWith('data:') && p.url.length > 50000) {
            // Persist to IndexedDB asynchronously
            savePhotoToIndexedDb(p.id, p.url).catch(() => {});
            // In localStorage, store empty string since it's cached in IndexedDB
            return { ...p, url: '' };
          }
          return p;
        }),
      })),
    };
  }

  private loadFromStorage(): DatabaseState {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.users && parsed.sites && parsed.weeklyTasks) {
          // Guarantee primary admin role integrity and fallback password presence
          parsed.users.forEach((u: User) => {
            if (u.id === 'u-admin') {
              u.role = 'Admin';
              u.status = 'Active';
              u.deleted = false;
            }
            if (!u.password) {
              u.password = 'Silverstar2026!';
            }
          });
          // Ensure seed sample tasks always have their scheduled start/end dates
          const seedDefaults = new Map(
            createInitialSeed().weeklyTasks.map(st => [st.id, { startDate: st.startDate, endDate: st.endDate }])
          );
          parsed.weeklyTasks.forEach((t: WeeklyTask) => {
            if ((!t.startDate || !t.endDate) && seedDefaults.has(t.id)) {
              const def = seedDefaults.get(t.id)!;
              t.startDate = t.startDate || def.startDate;
              t.endDate = t.endDate || def.endDate;
            }
          });
          return parsed;
        }
      }
    } catch (e) {
      console.warn('SPMSStore: failed loading from localStorage, using seed.', e);
    }
    return createInitialSeed();
  }

  private async initIndexedDbSync(): Promise<void> {
    try {
      // 1. Check if full state backup can restore missing reports
      const backup = (await getStateBackupFromIndexedDb()) as DatabaseState | null;
      if (
        backup &&
        backup.users &&
        backup.sites &&
        backup.dailyReports &&
        backup.dailyReports.length > this.state.dailyReports.length
      ) {
        this.state = backup;
        this.notify();
      }

      // 2. Hydrate any photo URLs that were pruned from localStorage
      const photoMap = await getAllPhotosFromIndexedDb();
      if (!photoMap || Object.keys(photoMap).length === 0) return;

      let changed = false;
      this.state.sites.forEach(site => {
        if (site.drawings) {
          site.drawings.forEach(d => {
            if (d && d.id && (!d.fileUrl || d.fileUrl.length === 0) && photoMap[d.id]) {
              d.fileUrl = photoMap[d.id];
              changed = true;
            }
          });
        }
      });

      this.state.dailyReports.forEach(rep => {
        if (rep.photos) {
          rep.photos.forEach(p => {
            if (p && p.id && (!p.url || p.url.length === 0) && photoMap[p.id]) {
              p.url = photoMap[p.id];
              changed = true;
            }
          });
        }
      });

      if (changed) {
        this.notify();
      }
    } catch {
      // Continue with in-memory state
    }
  }

  private saveToStorage(): void {
    // 1. Asynchronously back up full state to IndexedDB (virtually unlimited quota)
    saveStateBackupToIndexedDb(this.state).catch(() => {});

    // 2. Persist large data URLs to IndexedDB
    if (this.state.sites) {
      this.state.sites.forEach(site => {
        if (site.drawings) {
          site.drawings.forEach(d => {
            if (d && d.id && d.fileUrl && d.fileUrl.startsWith('data:')) {
              savePhotoToIndexedDb(d.id, d.fileUrl).catch(() => {});
            }
          });
        }
      });
    }

    if (this.state.dailyReports) {
      this.state.dailyReports.forEach(rep => {
        if (rep.photos) {
          rep.photos.forEach(p => {
            if (p && p.id && p.url && p.url.startsWith('data:')) {
              savePhotoToIndexedDb(p.id, p.url).catch(() => {});
            }
          });
        }
      });
    }

    // 3. Save to localStorage safely without throwing QuotaExceededError
    try {
      const serialized = JSON.stringify(this.state);
      if (serialized.length > 2500000) {
        // Proactively use safe state if serialized string exceeds 2.5MB
        const safeState = this.createStorageSafeState(this.state);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
      } else {
        localStorage.setItem(STORAGE_KEY, serialized);
      }
    } catch {
      // Automatic fallback if QuotaExceededError occurs
      try {
        const safeState = this.createStorageSafeState(this.state);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
      } catch {
        try {
          const minimalState: DatabaseState = {
            ...this.state,
            activity: this.state.activity.slice(0, 40),
            dailyReports: this.state.dailyReports.map(r => ({
              ...r,
              photos: (r.photos || []).map(p => ({ ...p, url: '' })),
            })),
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(minimalState));
        } catch {
          // Full state remains safely preserved in memory and in IndexedDB
        }
      }
    }
    this.notify();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach(fn => fn());
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public resetToFactory(): void {
    this.state = createInitialSeed();
    this.saveToStorage();
    this.logActivity('Admin (System)', 'Reset database to factory sample data', 'Admin', 'create');
  }

  public logActivity(
    user: string,
    action: string,
    source: 'Admin' | 'Engineer' | 'Supervisor',
    kind: 'create' | 'edit' | 'delete' | 'info' = 'info',
    detail: string = '',
    ref: string = ''
  ): void {
    const act: AuditActivity = {
      id: 'act-' + Math.random().toString(36).substring(2, 9),
      ts: new Date().toISOString(),
      userId: user,
      user,
      action,
      detail: detail || action,
      source,
      kind,
      ref,
    };
    this.state.activity.unshift(act);
    if (this.state.activity.length > 200) {
      this.state.activity.pop();
    }
  }

  // User Management
  public setLiveCoreData(users: User[], sites: ConstructionSite[], assignments: SiteAssignment[]): void {
    this.state.users = users;
    this.state.sites = sites;
    this.state.assignments = assignments;
    // Never show seeded demo records as if they were live project data.
    this.state.weeklyTasks = [];
    this.state.weeklySnapshots = [];
    this.state.dailyReports = [];
    this.state.instructions = [];
    this.state.activity = [];
    this.state.notifications = [];
    this.saveToStorage();
  }

  public addRemoteUser(user: User): void {
    this.state.users = [...this.state.users.filter(existing => existing.id !== user.id), user];
    this.saveToStorage();
  }

  public createUser(userData: Omit<User, 'id' | 'createdAt'>, siteIds?: string[]): User {
    const id = 'u-' + Math.random().toString(36).substring(2, 8);
    const newUser: User = {
      ...userData,
      password: userData.password?.trim() || 'Silverstar2026!',
      id,
      createdAt: new Date().toISOString(),
      sample: false,
    };
    this.state.users.push(newUser);

    if (siteIds && siteIds.length > 0) {
      siteIds.forEach(sid => {
        this.state.assignments.push({
          id: 'as-' + Math.random().toString(36).substring(2, 8),
          userId: id,
          siteId: sid,
          sample: false,
        });
      });
    }

    this.logActivity(
      'Admin',
      `Created ${newUser.role}: ${newUser.name}`,
      'Admin',
      'create',
      `Email: ${newUser.email}`,
      id
    );
    this.saveToStorage();
    return newUser;
  }

  public updateUser(id: string, updates: Partial<User>): void {
    const user = this.state.users.find(u => u.id === id);
    if (!user) return;
    const isPasswordChange = Boolean(updates.password && updates.password !== user.password);

    // Strip undefined/null/id fields so missing form values never overwrite role or identity
    const safeUpdates: Partial<User> = {};
    (Object.keys(updates) as (keyof User)[]).forEach(k => {
      if (k === 'id' || k === 'createdAt') return;
      const val = updates[k];
      if (val !== undefined && val !== null) {
        (safeUpdates as Record<string, unknown>)[k] = val;
      }
    });

    // Preserve active Admin session role & status so an Admin cannot downgrade or lock out their own active session
    const activeAuthId = typeof localStorage !== 'undefined' ? localStorage.getItem('spms_auth_user_id') : null;
    const isActiveAdminAccount =
      user.role === 'Admin' && (user.id === 'u-admin' || (activeAuthId !== null && user.id === activeAuthId));
    if (isActiveAdminAccount) {
      safeUpdates.role = 'Admin';
      safeUpdates.status = 'Active';
    } else if (safeUpdates.role !== undefined && safeUpdates.role !== 'Admin' && safeUpdates.role !== 'Engineer' && safeUpdates.role !== 'Supervisor') {
      safeUpdates.role = user.role;
    }

    Object.assign(user, safeUpdates, { updatedAt: new Date().toISOString() });
    this.logActivity(
      'Admin',
      isPasswordChange ? `Updated credentials/password for user: ${user.name}` : `Updated user: ${user.name}`,
      'Admin',
      'edit',
      isPasswordChange ? 'Password updated by system administrator' : '',
      id
    );
    this.saveToStorage();
  }

  public verifyCredentials(
    emailOrUsername: string,
    pass: string
  ): { success: boolean; user?: User; error?: string } {
    const input = emailOrUsername.trim().toLowerCase();
    const candidate = this.state.users.find(u => {
      if (u.deleted) return false;
      const email = u.email.toLowerCase();
      const username = email.split('@')[0];
      return email === input || username === input || (input === 'admin' && u.role === 'Admin');
    });

    if (!candidate) {
      return { success: false, error: 'No user account found matching this email or username.' };
    }

    if (candidate.status === 'Inactive') {
      return { success: false, error: 'This user account is currently inactive. Contact the administrator.' };
    }

    const expectedPassword = candidate.password || 'Silverstar2026!';
    if (pass !== expectedPassword) {
      return { success: false, error: 'Invalid password. Please check credentials and try again.' };
    }

    return { success: true, user: candidate };
  }

  public toggleUserStatus(id: string): void {
    const user = this.state.users.find(u => u.id === id);
    if (!user) return;
    const activeAuthId = typeof localStorage !== 'undefined' ? localStorage.getItem('spms_auth_user_id') : null;
    if ((user.id === 'u-admin' || user.id === activeAuthId) && user.role === 'Admin') {
      user.status = 'Active';
      return;
    }
    user.status = user.status === 'Active' ? 'Inactive' : 'Active';
    user.updatedAt = new Date().toISOString();
    this.logActivity(
      'Admin',
      `${user.status === 'Active' ? 'Activated' : 'Deactivated'} account: ${user.name}`,
      'Admin',
      'edit',
      '',
      id
    );
    this.saveToStorage();
  }

  public deleteUser(id: string): void {
    const user = this.state.users.find(u => u.id === id);
    if (!user) return;
    const activeAuthId = typeof localStorage !== 'undefined' ? localStorage.getItem('spms_auth_user_id') : null;
    if (user.id === 'u-admin' || (user.id === activeAuthId && user.role === 'Admin')) {
      return;
    }
    user.deleted = true;
    user.deletedAt = new Date().toISOString();
    // Remove assignments
    this.state.assignments = this.state.assignments.filter(a => a.userId !== id);
    this.logActivity('Admin', `Deleted user: ${user.name}`, 'Admin', 'delete', 'Preserved report history', id);
    this.saveToStorage();
  }

  public setUserAssignments(userId: string, siteIds: string[]): void {
    const user = this.state.users.find(u => u.id === userId);
    this.state.assignments = this.state.assignments.filter(a => a.userId !== userId);
    siteIds.forEach(sid => {
      this.state.assignments.push({
        id: 'as-' + Math.random().toString(36).substring(2, 8),
        userId,
        siteId: sid,
        sample: false,
      });
    });
    if (user) {
      user.updatedAt = new Date().toISOString();
      this.logActivity(
        'Admin',
        `Updated assignments for ${user.name}`,
        'Admin',
        'edit',
        `${siteIds.length} site(s) assigned`,
        userId
      );
    }
    this.saveToStorage();
  }

  // Site Management
  public generateNextSiteId(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    let seq = 1;
    let candidate = '';
    do {
      candidate = `00${year}-${month}-${String(seq++).padStart(3, '0')}`;
    } while (this.state.sites.some(s => s.id === candidate));
    return candidate;
  }

  public createSite(siteData: {
    id?: string;
    name: string;
    location: string;
    description: string;
    status: 'Active' | 'Inactive';
    drawings?: SiteDrawing[];
    engineerIds?: string[];
    supervisorIds?: string[];
  }): ConstructionSite {
    const id = siteData.id || this.generateNextSiteId();
    const newSite: ConstructionSite = {
      id,
      name: siteData.name.trim(),
      location: siteData.location.trim(),
      description: siteData.description.trim(),
      status: siteData.status || 'Active',
      phases: { foundation: 'none', elevation: 'none', roofing: 'none', finishing: 'none' },
      progress: 0,
      progressUpdatedAt: new Date().toISOString(),
      progressUpdatedBy: 'Admin',
      drawings: siteData.drawings || [],
      createdAt: new Date().toISOString(),
      sample: false,
    };
    this.state.sites.push(newSite);

    const userIds = [...(siteData.engineerIds || []), ...(siteData.supervisorIds || [])];
    userIds.forEach(uid => {
      this.state.assignments.push({
        id: 'as-' + Math.random().toString(36).substring(2, 8),
        userId: uid,
        siteId: id,
        sample: false,
      });
    });

    this.logActivity('Admin', `Registered construction site: ${newSite.name}`, 'Admin', 'create', `Site ID: ${id}`, id);
    this.saveToStorage();
    return newSite;
  }

  public updateSite(id: string, updates: Partial<ConstructionSite>): void {
    const site = this.state.sites.find(s => s.id === id);
    if (!site) return;
    Object.assign(site, updates, { updatedAt: new Date().toISOString() });
    this.logActivity('Admin', `Updated site info: ${site.name}`, 'Admin', 'edit', '', id);
    this.saveToStorage();
  }

  public toggleSiteStatus(id: string): void {
    const site = this.state.sites.find(s => s.id === id);
    if (!site) return;
    site.status = site.status === 'Active' ? 'Inactive' : 'Active';
    site.updatedAt = new Date().toISOString();
    this.logActivity(
      'Admin',
      `${site.status === 'Active' ? 'Activated' : 'Deactivated'} site: ${site.name}`,
      'Admin',
      'edit',
      '',
      id
    );
    this.saveToStorage();
  }

  public setSiteUserAssignments(siteId: string, userIds: string[]): void {
    const site = this.state.sites.find(s => s.id === siteId);
    this.state.assignments = this.state.assignments.filter(a => a.siteId !== siteId);
    userIds.forEach(uid => {
      this.state.assignments.push({
        id: 'as-' + Math.random().toString(36).substring(2, 8),
        userId: uid,
        siteId,
        sample: false,
      });
    });
    if (site) {
      site.updatedAt = new Date().toISOString();
      this.logActivity(
        'Admin',
        `Updated assigned crew for site: ${site.name}`,
        'Admin',
        'edit',
        `${userIds.length} assigned member(s)`,
        siteId
      );
    }
    this.saveToStorage();
  }

  // Construction Progress & Task Management (Engineer Controlled)
  public addWeeklyTask(
    siteId: string,
    weekStart: string,
    phase: PhaseKey,
    text: string,
    engineerId: string,
    engineerName: string,
    startDate?: string,
    endDate?: string
  ): WeeklyTask {
    const site = this.state.sites.find(s => s.id === siteId);
    const resolvedStart = startDate || weekStart;
    const defaultEnd = (() => {
      const d = new Date(`${resolvedStart}T00:00:00Z`);
      if (isNaN(d.getTime())) return resolvedStart;
      d.setUTCDate(d.getUTCDate() + 6);
      return d.toISOString().slice(0, 10);
    })();
    const resolvedEnd = endDate && endDate >= resolvedStart ? endDate : (endDate ? resolvedStart : defaultEnd);
    const newTask: WeeklyTask = {
      id: 'task-' + Math.random().toString(36).substring(2, 9),
      siteId,
      weekStart: weekStart || resolvedStart,
      startDate: resolvedStart,
      endDate: resolvedEnd,
      phase,
      text: text.trim(),
      status: 'ongoing',
      engineerId,
      engineerName,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      sample: false,
    };
    this.state.weeklyTasks.push(newTask);

    // Rule: Adding a task to a completed phase must return that phase to Ongoing!
    if (site) {
      if (site.phases[phase] === 'done') {
        site.phases[phase] = 'ongoing';
      }
      site.progress = calculateOverallProgress(site, this.state.weeklyTasks);
      site.progressUpdatedAt = new Date().toISOString();
      site.progressUpdatedBy = engineerName;
    }

    this.logActivity(
      engineerName,
      `Added ${phase} task to ${site?.name || siteId}`,
      'Engineer',
      'create',
      text,
      siteId
    );
    this.saveToStorage();
    return newTask;
  }

  public updateTaskStatus(taskId: string, status: TaskStatus, engineerName: string): void {
    const task = this.state.weeklyTasks.find(t => t.id === taskId);
    if (!task) return;
    task.status = status;
    task.updatedAt = new Date().toISOString();

    const site = this.state.sites.find(s => s.id === task.siteId);
    if (site) {
      site.progress = calculateOverallProgress(site, this.state.weeklyTasks);
      site.progressUpdatedAt = new Date().toISOString();
      site.progressUpdatedBy = engineerName;
    }

    this.logActivity(
      engineerName,
      `Updated task status to '${status}'`,
      'Engineer',
      'edit',
      task.text,
      task.siteId
    );
    this.saveToStorage();
  }

  public updateTaskTitle(taskId: string, newTitle: string, engineerName: string): void {
    const task = this.state.weeklyTasks.find(t => t.id === taskId);
    if (!task) return;
    task.text = newTitle.trim();
    task.updatedAt = new Date().toISOString();
    this.logActivity(engineerName, `Renamed task: ${task.text}`, 'Engineer', 'edit', '', task.siteId);
    this.saveToStorage();
  }

  public updateTaskDates(taskId: string, startDate: string, endDate: string, engineerName: string): void {
    const task = this.state.weeklyTasks.find(t => t.id === taskId);
    if (!task) return;
    const normalizedStart = startDate || task.startDate || task.weekStart;
    const normalizedEnd = endDate && endDate >= normalizedStart ? endDate : normalizedStart;
    task.startDate = normalizedStart;
    task.endDate = normalizedEnd;
    task.updatedAt = new Date().toISOString();
    this.logActivity(
      engineerName,
      `Updated timeline for task: ${task.text}`,
      'Engineer',
      'edit',
      `${normalizedStart} to ${normalizedEnd}`,
      task.siteId
    );
    this.saveToStorage();
  }

  public updateTaskDetails(
    taskId: string,
    updates: { phase?: PhaseKey; text?: string; startDate?: string; endDate?: string },
    engineerName: string
  ): void {
    const task = this.state.weeklyTasks.find(t => t.id === taskId);
    if (!task) return;
    const prevPhase = task.phase;
    if (updates.phase) task.phase = updates.phase;
    if (updates.text !== undefined && updates.text.trim()) {
      task.text = updates.text.trim();
    }
    if (updates.startDate || updates.endDate) {
      const normalizedStart = updates.startDate || task.startDate || task.weekStart;
      const candidateEnd = updates.endDate || task.endDate || normalizedStart;
      task.startDate = normalizedStart;
      task.endDate = candidateEnd >= normalizedStart ? candidateEnd : normalizedStart;
    }
    task.updatedAt = new Date().toISOString();

    const site = this.state.sites.find(s => s.id === task.siteId);
    if (site && updates.phase && updates.phase !== prevPhase) {
      if (site.phases[updates.phase] === 'done' && task.status !== 'done') {
        site.phases[updates.phase] = 'ongoing';
      }
      site.progress = calculateOverallProgress(site, this.state.weeklyTasks);
      site.progressUpdatedAt = new Date().toISOString();
      site.progressUpdatedBy = engineerName;
    }

    this.logActivity(
      engineerName,
      `Updated scheduled task: ${task.text}`,
      'Engineer',
      'edit',
      `${task.phase} · ${task.startDate || ''} to ${task.endDate || ''}`,
      task.siteId
    );
    this.saveToStorage();
  }

  public deleteTask(taskId: string, engineerName: string): void {
    const task = this.state.weeklyTasks.find(t => t.id === taskId);
    if (!task) return;
    const siteId = task.siteId;
    this.state.weeklyTasks = this.state.weeklyTasks.filter(t => t.id !== taskId);

    const site = this.state.sites.find(s => s.id === siteId);
    if (site) {
      site.progress = calculateOverallProgress(site, this.state.weeklyTasks);
      site.progressUpdatedAt = new Date().toISOString();
      site.progressUpdatedBy = engineerName;
    }

    this.logActivity(engineerName, `Deleted task: ${task.text}`, 'Engineer', 'delete', '', siteId);
    this.saveToStorage();
  }

  // Engineer explicit phase confirmation
  public setPhaseState(siteId: string, phase: PhaseKey, newState: PhaseState, engineerName: string): void {
    const site = this.state.sites.find(s => s.id === siteId);
    if (!site) return;
    site.phases[phase] = newState;
    site.progress = calculateOverallProgress(site, this.state.weeklyTasks);
    site.progressUpdatedAt = new Date().toISOString();
    site.progressUpdatedBy = engineerName;

    this.logActivity(
      engineerName,
      `Set ${phase} phase status to '${newState}'`,
      'Engineer',
      'edit',
      `Overall site progress is now ${site.progress}%`,
      siteId
    );
    this.saveToStorage();
  }

  // Submit Weekly Engineer Snapshot (immutable snapshot for historical preservation)
  public submitWeeklySnapshot(
    siteId: string,
    weekStart: string,
    engineerId: string,
    engineerName: string,
    changesMade: string,
    notes?: string
  ): WeeklySnapshot {
    const site = this.state.sites.find(s => s.id === siteId);
    if (!site) throw new Error('Site not found');

    const tasks = this.state.weeklyTasks;

    const calcPhaseDetail = (pk: PhaseKey) => {
      const pt = tasks.filter(t => t.siteId === siteId && t.phase === pk);
      const done = pt.filter(t => t.status === 'done').length;
      return {
        totalTasks: pt.length,
        completedTasks: done,
        percentage: calculatePhaseProgress(site, pk, tasks),
        state: site.phases[pk],
      };
    };

    const overall = calculateOverallProgress(site, tasks);

    const snapshot: WeeklySnapshot = {
      id: 'snap-' + Math.random().toString(36).substring(2, 9),
      siteId,
      siteName: site.name,
      weekStart,
      submissionDate: new Date().toISOString(),
      phases: {
        foundation: calcPhaseDetail('foundation'),
        elevation: calcPhaseDetail('elevation'),
        roofing: calcPhaseDetail('roofing'),
        finishing: calcPhaseDetail('finishing'),
      },
      overallProgress: overall,
      engineerId,
      engineerName,
      changesMade: changesMade.trim(),
      notes: notes?.trim() || '',
      createdAt: new Date().toISOString(),
    };

    this.state.weeklySnapshots.push(snapshot);

    this.state.notifications.push({
      id: 'notif-' + Math.random().toString(36).substring(2, 8),
      recipientRole: 'Admin',
      siteId,
      title: 'Weekly Progress Snapshot Submitted',
      message: `${engineerName} submitted weekly snapshot for ${site.name} (Progress: ${overall}%).`,
      read: false,
      createdAt: new Date().toISOString(),
      link: { portal: 'admin', tab: 'reports', siteId },
    });

    this.logActivity(
      engineerName,
      `Submitted Weekly Snapshot for ${site.name}`,
      'Engineer',
      'create',
      changesMade,
      siteId
    );
    this.saveToStorage();
    return snapshot;
  }

  // Supervisor Daily Reports
  public submitDailyReport(reportData: Omit<DailyReport, 'id' | 'createdAt' | 'status'>): DailyReport {
    const id = 'rep-' + Math.random().toString(36).substring(2, 9);
    const newReport: DailyReport = {
      ...reportData,
      id,
      status: 'Submitted',
      createdAt: new Date().toISOString(),
      sample: false,
    };
    this.state.dailyReports.unshift(newReport);

    const site = this.state.sites.find(s => s.id === reportData.siteId);

    // Notify assigned Engineer(s)
    const assignedEngs = this.state.assignments
      .filter(a => a.siteId === reportData.siteId)
      .map(a => this.state.users.find(u => u.id === a.userId && u.role === 'Engineer'))
      .filter(Boolean) as User[];

    assignedEngs.forEach(eng => {
      this.state.notifications.push({
        id: 'notif-' + Math.random().toString(36).substring(2, 8),
        recipientRole: 'Engineer',
        recipientUserId: eng.id,
        siteId: reportData.siteId,
        title: 'New Daily Site Report',
        message: `${reportData.supervisorName} submitted report for ${site?.name || reportData.siteId} (${reportData.date}).`,
        read: false,
        createdAt: new Date().toISOString(),
        link: { portal: 'engineer', siteId: reportData.siteId },
      });
    });

    // If issues occurred, notify Admin as well
    if (reportData.issues) {
      this.state.notifications.push({
        id: 'notif-' + Math.random().toString(36).substring(2, 8),
        recipientRole: 'Admin',
        siteId: reportData.siteId,
        title: 'Site Issue Reported',
        message: `${site?.name || reportData.siteId}: ${reportData.issues}`,
        read: false,
        createdAt: new Date().toISOString(),
        link: { portal: 'admin', tab: 'reports', siteId: reportData.siteId },
      });
    }

    this.logActivity(
      reportData.supervisorName,
      `Submitted daily report for ${site?.name || reportData.siteId}`,
      reportData.source || 'Supervisor',
      'create',
      reportData.noWork ? `No work: ${reportData.noWorkReason}` : reportData.workDone.slice(0, 100),
      reportData.siteId
    );

    this.saveToStorage();
    return newReport;
  }

  public reviewDailyReport(reportId: string, engineerName: string): void {
    const rep = this.state.dailyReports.find(r => r.id === reportId);
    if (!rep) return;
    rep.status = 'Reviewed';
    rep.reviewedAt = new Date().toISOString();
    rep.reviewedBy = engineerName;
    this.logActivity(
      engineerName,
      `Reviewed daily report of ${rep.date}`,
      'Engineer',
      'edit',
      `Site ${rep.siteId}`,
      rep.siteId
    );
    this.saveToStorage();
  }

  public deleteDailyReport(reportId: string, userName: string, source: 'Admin' | 'Engineer' | 'Supervisor'): void {
    const rep = this.state.dailyReports.find(r => r.id === reportId);
    if (!rep) return;
    const siteId = rep.siteId;
    this.state.dailyReports = this.state.dailyReports.filter(r => r.id !== reportId);
    this.logActivity(userName, `Deleted daily report (${rep.date})`, source, 'delete', '', siteId);
    this.saveToStorage();
  }

  // Engineer Instructions
  public addInstruction(
    siteId: string,
    message: string,
    engineerId: string,
    engineerName: string,
    reportId?: string
  ): EngineerInstruction {
    const site = this.state.sites.find(s => s.id === siteId);
    const newInstruction: EngineerInstruction = {
      id: 'ins-' + Math.random().toString(36).substring(2, 9),
      siteId,
      reportId: reportId || null,
      date: new Date().toISOString().slice(0, 10),
      engineerId,
      engineerName,
      message: message.trim(),
      status: 'unread',
      createdAt: new Date().toISOString(),
      readAt: null,
      sample: false,
    };
    this.state.instructions.unshift(newInstruction);

    // Notify assigned Supervisors
    const assignedSups = this.state.assignments
      .filter(a => a.siteId === siteId)
      .map(a => this.state.users.find(u => u.id === a.userId && u.role === 'Supervisor'))
      .filter(Boolean) as User[];

    assignedSups.forEach(sup => {
      this.state.notifications.push({
        id: 'notif-' + Math.random().toString(36).substring(2, 8),
        recipientRole: 'Supervisor',
        recipientUserId: sup.id,
        siteId,
        title: 'New Instruction from Engineer',
        message: `${engineerName} sent instructions for ${site?.name || siteId}.`,
        read: false,
        createdAt: new Date().toISOString(),
        link: { portal: 'supervisor', siteId },
      });
    });

    this.logActivity(
      engineerName,
      `Issued engineer instruction for ${site?.name || siteId}`,
      'Engineer',
      'create',
      message.slice(0, 100),
      siteId
    );
    this.saveToStorage();
    return newInstruction;
  }

  public markInstructionRead(instructionId: string, supervisorName: string): void {
    const ins = this.state.instructions.find(i => i.id === instructionId);
    if (!ins) return;
    ins.status = 'read';
    ins.readAt = new Date().toISOString();
    this.logActivity(
      supervisorName,
      `Read instruction on Site ${ins.siteId}`,
      'Supervisor',
      'edit',
      ins.message.slice(0, 80),
      ins.siteId
    );
    this.saveToStorage();
  }

  // Labour Rates
  public updateLabourRate(
    role: LabourRate['role'],
    rate: number,
    effectiveFrom: string,
    userName: string
  ): void {
    const newRate: LabourRate = {
      id: 'lr-' + Math.random().toString(36).substring(2, 8),
      role,
      rate,
      effectiveFrom,
    };
    this.state.labourRates.push(newRate);
    this.logActivity(
      userName,
      `Updated ${ROLE_LABELS[role]?.label || role} day rate to ${rate.toLocaleString()} RWF`,
      'Engineer',
      'edit',
      `Effective from ${effectiveFrom}`
    );
    this.saveToStorage();
  }

  public getRateOnDate(role: LabourRate['role'], date: string): number {
    const matching = this.state.labourRates
      .filter(r => r.role === role && r.effectiveFrom <= date)
      .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
    return matching.length > 0 ? matching[0].rate : 0;
  }

  // Notifications
  public markNotificationRead(id: string): void {
    const notif = this.state.notifications.find(n => n.id === id);
    if (notif) {
      notif.read = true;
      this.saveToStorage();
    }
  }

  public markAllNotificationsRead(role?: string, userId?: string): void {
    this.state.notifications.forEach(n => {
      if (!role || n.recipientRole === role || n.recipientRole === 'All') {
        if (!userId || !n.recipientUserId || n.recipientUserId === userId) {
          n.read = true;
        }
      }
    });
    this.saveToStorage();
  }

  // Settings
  public updateSettings(settings: Partial<SystemSettings>): void {
    Object.assign(this.state.settings, settings);
    this.logActivity('Admin', 'Updated system settings', 'Admin', 'edit');
    this.saveToStorage();
  }

  public updateRolePermission(perm: string, roleIndex: 0 | 1 | 2, allowed: boolean): void {
    if (this.state.roles.matrix[perm]) {
      this.state.roles.matrix[perm][roleIndex] = allowed ? 1 : 0;
      this.logActivity(
        'Admin',
        `Updated permission '${perm}' for ${roleIndex === 1 ? 'Engineer' : 'Supervisor'} to ${allowed ? 'Allowed' : 'Denied'}`,
        'Admin',
        'edit'
      );
      this.saveToStorage();
    }
  }

  // Site Photographs
  public getSitePhotos(siteId: string): ReportPhoto[] {
    const list: ReportPhoto[] = [];
    this.state.dailyReports
      .filter(r => r.siteId === siteId)
      .forEach(r => {
        if (r.photos && r.photos.length > 0) {
          list.push(...r.photos);
        }
      });
    return list.sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  }

  public addReportPhoto(siteId: string, photo: ReportPhoto, reportId?: string): void {
    if (reportId) {
      const rep = this.state.dailyReports.find(r => r.id === reportId);
      if (rep) {
        if (!rep.photos) rep.photos = [];
        rep.photos.unshift(photo);
      }
    } else {
      const rep = this.state.dailyReports.find(r => r.siteId === siteId && r.date === photo.reportDate);
      if (rep) {
        if (!rep.photos) rep.photos = [];
        rep.photos.unshift(photo);
      }
    }
    this.saveToStorage();
  }
}

export const store = new SPMSStore();
