export type UserRole = 'Admin' | 'Engineer' | 'Supervisor';
export type UserStatus = 'Active' | 'Inactive';

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  phone: string;
  status: UserStatus;
  password?: string;
  deleted?: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt?: string;
  sample?: boolean;
}

export type PhaseKey = 'foundation' | 'elevation' | 'roofing' | 'finishing';
export type PhaseState = 'none' | 'ongoing' | 'done';

export interface SitePhases {
  foundation: PhaseState;
  elevation: PhaseState;
  roofing: PhaseState;
  finishing: PhaseState;
}

export interface SiteDrawing {
  id: string;
  fileName: string;
  fileType: string;
  fileSize?: number;
  fileUrl: string;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface ConstructionSite {
  id: string; // e.g. "002026-09-001"
  name: string;
  location: string;
  description: string;
  status: 'Active' | 'Inactive';
  phases: SitePhases;
  progress: number; // 0 to 100
  progressUpdatedAt: string;
  progressUpdatedBy: string;
  drawings?: SiteDrawing[];
  createdAt: string;
  updatedAt?: string;
  deleted?: boolean;
  deletedAt?: string;
  sample?: boolean;
}

export interface SiteAssignment {
  id: string;
  userId: string;
  siteId: string;
  sample?: boolean;
}

export type TaskStatus = 'ongoing' | 'hold' | 'done';

export interface WeeklyTask {
  id: string;
  siteId: string;
  weekStart: string; // ISO date of Monday, e.g. "2026-10-26"
  startDate?: string; // ISO date YYYY-MM-DD
  endDate?: string;   // ISO date YYYY-MM-DD
  phase: PhaseKey;
  text: string;
  status: TaskStatus;
  engineerId: string;
  engineerName?: string;
  createdAt: string;
  updatedAt?: string | null;
  sample?: boolean;
}

export interface PhaseSnapshotDetail {
  totalTasks: number;
  completedTasks: number;
  percentage: number;
  state: PhaseState;
}

export interface WeeklySnapshot {
  id: string;
  siteId: string;
  siteName: string;
  weekStart: string;
  submissionDate: string;
  phases: {
    foundation: PhaseSnapshotDetail;
    elevation: PhaseSnapshotDetail;
    roofing: PhaseSnapshotDetail;
    finishing: PhaseSnapshotDetail;
  };
  overallProgress: number;
  engineerId: string;
  engineerName: string;
  changesMade: string;
  notes?: string;
  createdAt: string;
}

export interface MaterialItem {
  item: string;
  qty: number | string;
  unit?: string;
}

export interface SpecialistWorker {
  name: string;
  contractor: string;
  role?: string;
}

export interface WorkforceBreakdown {
  helper: number;
  carpentry: number;
  masonry: number;
  steel: number;
  specialist?: number;
}

export interface BillDocument {
  id: string;
  title: string;
  amount?: number;
  fileUrl?: string;
  fileName?: string;
  uploadedAt: string;
}

export interface ReportPhoto {
  id: string;
  siteId: string;
  reportId?: string;
  reportDate: string; // YYYY-MM-DD
  url: string; // Pristine uncompressed image URL or data URI
  storagePath?: string; // Supabase storage path e.g. "spms-site-photos/002026-09-001/..."
  storageBucket?: string; // "site-photos"
  originalName: string;
  fileSize?: number; // In bytes
  uploadedAt: string; // Exact ISO timestamp with second/millisecond precision
  uploadedBy: string; // Supervisor name
  supervisorId?: string;
  caption?: string;
  phase?: PhaseKey;
  tags?: string[];
}

export interface DailyReport {
  id: string;
  siteId: string;
  date: string; // YYYY-MM-DD
  supervisorId: string;
  supervisorName: string;
  noWork: boolean;
  noWorkReason?: string;
  workDone: string;
  comments?: string;
  workforce: WorkforceBreakdown;
  specialists?: SpecialistWorker[];
  materialsUsed: MaterialItem[];
  materialsReceived?: MaterialItem[];
  requisition?: {
    ref: string;
    note: string;
    fileUrl?: string;
    fileName?: string;
  } | null;
  bills?: BillDocument[];
  photos?: ReportPhoto[];
  issues?: string;
  status: 'Submitted' | 'Reviewed';
  source: 'Supervisor' | 'Admin';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  sample?: boolean;
}

export interface EngineerInstruction {
  id: string;
  siteId: string;
  reportId?: string | null;
  date: string;
  engineerId: string;
  engineerName: string;
  message: string;
  status: 'unread' | 'read';
  createdAt: string;
  readAt?: string | null;
  sample?: boolean;
}

export interface LabourRate {
  id: string;
  role: 'helper' | 'mason' | 'carpenter' | 'steel' | 'electrician' | 'plumber';
  rate: number;
  effectiveFrom: string;
}

export interface AuditActivity {
  id: string;
  ts: string;
  userId: string;
  user: string;
  action: string;
  detail: string;
  source: 'Admin' | 'Engineer' | 'Supervisor';
  kind: 'create' | 'edit' | 'delete' | 'info';
  ref?: string;
  sample?: boolean;
}

export interface SystemNotification {
  id: string;
  recipientRole?: UserRole | 'All';
  recipientUserId?: string;
  siteId?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
  link?: {
    portal: 'admin' | 'engineer' | 'supervisor';
    siteId?: string;
    reportId?: string;
    tab?: string;
  };
}

export interface SystemSettings {
  org: string;
  tz: string;
  week: string;
  block: boolean;
}

export interface RolePermissions {
  perms: string[];
  matrix: Record<string, [number, number, number]>; // [Admin, Engineer, Supervisor]
}
