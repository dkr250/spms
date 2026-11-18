import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import {
  DatabaseState,
  store,
  calculateOverallProgress,
  calculatePhaseProgress,
  PHASES_CONFIG,
  ROLE_LABELS,
} from '../services/store';
import { getSupabaseClient } from '../services/supabaseStorage';
import {
  User,
  ConstructionSite,
  WeeklyTask,
  DailyReport,
  EngineerInstruction,
  WeeklySnapshot,
  PhaseKey,
  TaskStatus,
  PhaseState,
  LabourRate,
  ReportPhoto,
} from '../types';

export type PortalType = 'admin' | 'engineer' | 'supervisor';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface SPMSContextType {
  state: DatabaseState;
  currentUser: User;
  setCurrentUser: (user: User) => void;
  currentPortal: PortalType;
  setCurrentPortal: (portal: PortalType) => void;
  activeSiteId: string;
  setActiveSiteId: (id: string) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  
  // Computed helpers
  authorizedSites: ConstructionSite[];
  activeSite: ConstructionSite | undefined;
  getSiteUsers: (siteId: string, role?: 'Engineer' | 'Supervisor') => User[];
  getUserSites: (userId: string) => ConstructionSite[];
  getSiteTasks: (siteId: string) => WeeklyTask[];
  getSiteReports: (siteId: string) => DailyReport[];
  getSiteInstructions: (siteId: string) => EngineerInstruction[];
  getSitePhotos: (siteId: string) => ReportPhoto[];
  getReportPhotos: (reportId: string) => ReportPhoto[];
  unreadInstructionsCount: (siteId: string) => number;
  unreadNotifications: number;

  // Auth
  isAuthenticated: boolean;
  authReady: boolean;
  login: (emailOrUsername: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;

  // Actions
  toast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  toasts: ToastMessage[];
  removeToast: (id: string) => void;

  // Store actions
  createUser: (userData: Omit<User, 'id' | 'createdAt'>, siteIds?: string[]) => Promise<User>;
  updateUser: typeof store.updateUser;
  toggleUserStatus: typeof store.toggleUserStatus;
  deleteUser: typeof store.deleteUser;
  setUserAssignments: (userId: string, siteIds: string[]) => Promise<void>;

  createSite: (siteData: Parameters<typeof store.createSite>[0]) => Promise<ConstructionSite>;
  updateSite: typeof store.updateSite;
  toggleSiteStatus: typeof store.toggleSiteStatus;
  setSiteUserAssignments: (siteId: string, userIds: string[]) => Promise<void>;

  addWeeklyTask: (phase: PhaseKey, text: string, siteId?: string, startDate?: string, endDate?: string) => WeeklyTask;
  updateTaskStatus: (taskId: string, status: TaskStatus) => void;
  updateTaskTitle: (taskId: string, title: string) => void;
  updateTaskDates: (taskId: string, startDate: string, endDate: string) => void;
  updateTaskDetails: (taskId: string, updates: { phase?: PhaseKey; text?: string; startDate?: string; endDate?: string }) => void;
  deleteTask: (taskId: string) => void;
  setPhaseState: (siteId: string, phase: PhaseKey, newState: PhaseState) => void;
  submitWeeklySnapshot: (siteId: string, weekStart: string, changesMade: string, notes?: string) => WeeklySnapshot;

  submitDailyReport: typeof store.submitDailyReport;
  reviewDailyReport: (reportId: string) => void;
  deleteDailyReport: (reportId: string) => void;
  addReportPhoto: (siteId: string, photo: ReportPhoto, reportId?: string) => void;

  addInstruction: (siteId: string, message: string, reportId?: string) => EngineerInstruction;
  markInstructionRead: (instructionId: string) => void;
  updateLabourRate: (role: LabourRate['role'], rate: number, effectiveFrom: string) => void;
  resetDatabase: () => void;
  markNotificationRead: (id: string) => void;
}

const SPMSContext = createContext<SPMSContextType | null>(null);

export const SPMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<DatabaseState>(() => store.getState());
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authenticatedProfile, setAuthenticatedProfile] = useState<User | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [currentPortal, setCurrentPortalState] = useState<PortalType>('admin');

  const [activeSiteId, setActiveSiteId] = useState<string>(() => {
    return state.sites[0]?.id || '002026-09-001';
  });
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const loadAuthenticatedProfile = async (authUserId: string): Promise<User | null> => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured. Check the Netlify environment variables.');
    const { data, error } = await client
      .from('app_users')
      .select('id,auth_user_id,name,email,username,phone,role,status,created_at')
      .eq('auth_user_id', authUserId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    if (data.status !== 'Active' && data.status !== 'active') return null;
    const role = String(data.role).toLowerCase();
    if (!['admin', 'engineer', 'supervisor'].includes(role)) return null;
    return {
      id: String(data.id),
      name: String(data.name || ''),
      email: String(data.email || ''),
      phone: String(data.phone || ''),
      role: role === 'admin' ? 'Admin' : role === 'engineer' ? 'Engineer' : 'Supervisor',
      status: 'Active',
      createdAt: data.created_at || new Date().toISOString(),
    };
  };

  const hydrateLiveCoreData = async (profile: User) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured.');
    const [{ data: userRows, error: usersError }, { data: siteRows, error: sitesError }, { data: assignmentRows, error: assignmentsError }] = await Promise.all([
      client.from('app_users').select('id,name,email,phone,role,status,created_at'),
      client.from('construction_sites').select('id,name,location,description,status,foundation,elevation,roofing,finishing,progress,progress_updated_at,progress_updated_by,created_at,updated_at,deleted,deleted_at'),
      client.from('site_assignments').select('id,user_id,site_id'),
    ]);
    if (usersError) throw usersError;
    if (sitesError) throw sitesError;
    if (assignmentsError) throw assignmentsError;
    const users: User[] = (userRows || []).map((row: any) => {
      const role = String(row.role).toLowerCase();
      return {
        id: String(row.id), name: String(row.name || ''), email: String(row.email || ''), phone: String(row.phone || ''),
        role: role === 'admin' ? 'Admin' : role === 'engineer' ? 'Engineer' : 'Supervisor',
        status: String(row.status).toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
        createdAt: row.created_at || new Date().toISOString(),
      };
    });
    if (!users.some(user => user.id === profile.id)) users.push(profile);
    const sites: ConstructionSite[] = (siteRows || []).map((row: any) => ({
      id: String(row.id), name: String(row.name || ''), location: String(row.location || ''), description: String(row.description || ''),
      status: String(row.status).toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
      phases: {
        foundation: row.foundation || 'none', elevation: row.elevation || 'none',
        roofing: row.roofing || 'none', finishing: row.finishing || 'none',
      },
      progress: Number(row.progress || 0), progressUpdatedAt: row.progress_updated_at || row.updated_at || row.created_at || '',
      progressUpdatedBy: String(row.progress_updated_by || ''), createdAt: row.created_at || '',
      updatedAt: row.updated_at || undefined, deleted: Boolean(row.deleted), deletedAt: row.deleted_at || undefined, drawings: [],
    }));
    const assignments = (assignmentRows || []).map((row: any) => ({
      id: String(row.id), userId: String(row.user_id), siteId: String(row.site_id),
    }));
    store.setLiveCoreData(users, sites, assignments);
  };

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setAuthReady(true);
      return;
    }
    let alive = true;
    const restore = async () => {
      try {
        const { data: { session } } = await client.auth.getSession();
        if (session?.user && alive) {
          const profile = await loadAuthenticatedProfile(session.user.id);
          if (!profile) {
            await client.auth.signOut();
            if (alive) setIsAuthenticated(false);
          } else if (alive) {
            await hydrateLiveCoreData(profile);
            setAuthenticatedProfile(profile);
            setCurrentUserId(profile.id);
            setIsAuthenticated(true);
            setCurrentPortalState(profile.role.toLowerCase() as PortalType);
          }
        }
      } catch (error) {
        console.error('SPMS session restore failed:', error);
      } finally {
        if (alive) setAuthReady(true);
      }
    };
    void restore();
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setAuthenticatedProfile(null);
        setIsAuthenticated(false);
        setCurrentUserId('');
      }
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      setState({ ...store.getState() });
    });
    return unsubscribe;
  }, []);

  const currentUser = useMemo(() => {
    if (authenticatedProfile) return authenticatedProfile;
    return state.users.find(u => u.role === 'Admin' && !u.deleted) || state.users.find(u => !u.deleted) || state.users[0];
  }, [state.users, authenticatedProfile]);

  const setCurrentUser = (user: User) => {
    setAuthenticatedProfile(user);
    setCurrentUserId(user.id);
    // Automatically align portal to matching role when switching user
    if (user.role === 'Admin') setCurrentPortalState('admin');
    else if (user.role === 'Engineer') setCurrentPortalState('engineer');
    else if (user.role === 'Supervisor') setCurrentPortalState('supervisor');
  };

  const setCurrentPortal = (portal: PortalType) => {
    // Strict role protection: Supervisors cannot switch away from supervisor portal
    if (currentUser.role === 'Supervisor') {
      setCurrentPortalState('supervisor');
      return;
    }
    // Engineers cannot access admin portal
    if (currentUser.role === 'Engineer' && portal === 'admin') {
      return;
    }
    setCurrentPortalState(portal);
  };

  const login = async (emailOrUsername: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const client = getSupabaseClient();
    if (!client) return { success: false, error: 'Supabase is not configured. Please check Netlify environment variables.' };
    const identifier = emailOrUsername.trim();
    try {
      if (!identifier.includes('@')) {
        return { success: false, error: 'Please sign in using your registered email address.' };
      }
      const { data, error } = await client.auth.signInWithPassword({ email: identifier, password: pass });
      if (error) return { success: false, error: 'Sign-in failed. Check your email and password.' };
      if (!data.user) return { success: false, error: 'Authentication could not be confirmed.' };
      const profile = await loadAuthenticatedProfile(data.user.id);
      if (!profile) {
        await client.auth.signOut();
        return { success: false, error: 'This account has no active SPMS staff profile. Contact the administrator.' };
      }
      await hydrateLiveCoreData(profile);
      setAuthenticatedProfile(profile);
      setCurrentUserId(profile.id);
      setIsAuthenticated(true);
      setCurrentPortalState(profile.role.toLowerCase() as PortalType);
      localStorage.removeItem('spms_auth_user_id');
      localStorage.removeItem('spms_auth_role');
      localStorage.removeItem('spms_auth_token');
      toast(`Welcome back, ${profile.name}!`);
      return { success: true };
    } catch (error: any) {
      console.error('SPMS login error:', error);
      return { success: false, error: error?.message || 'Unable to connect to Supabase. Please try again.' };
    }
  };

  const logout = async () => {
    const client = getSupabaseClient();
    if (client) {
      const { error } = await client.auth.signOut();
      if (error) toast('Sign-out failed. Please try again.', 'error');
    }
    setAuthenticatedProfile(null);
    setIsAuthenticated(false);
    setCurrentUserId('');
    toast('Signed out successfully.', 'info');
  };

  const toast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  // Sites authorized for the active user:
  // Admin can access all non-deleted sites.
  // Engineers & Supervisors only access sites assigned to them.
  const authorizedSites = useMemo(() => {
    const nonDeletedSites = state.sites.filter(s => !s.deleted);
    if (currentUser.role === 'Admin') {
      return nonDeletedSites;
    }
    const mySiteIds = new Set(
      state.assignments.filter(a => a.userId === currentUser.id).map(a => a.siteId)
    );
    return nonDeletedSites.filter(s => mySiteIds.has(s.id));
  }, [state.sites, state.assignments, currentUser]);

  // Keep activeSiteId valid if current authorized sites change
  useEffect(() => {
    if (authorizedSites.length > 0 && !authorizedSites.some(s => s.id === activeSiteId)) {
      setActiveSiteId(authorizedSites[0].id);
    }
  }, [authorizedSites, activeSiteId]);

  const activeSite = useMemo(() => {
    return state.sites.find(s => s.id === activeSiteId);
  }, [state.sites, activeSiteId]);

  const getSiteUsers = (siteId: string, role?: 'Engineer' | 'Supervisor'): User[] => {
    const userIds = state.assignments
      .filter(a => a.siteId === siteId)
      .map(a => a.userId);
    return state.users.filter(u => userIds.includes(u.id) && !u.deleted && (!role || u.role === role));
  };

  const getUserSites = (userId: string): ConstructionSite[] => {
    const siteIds = state.assignments
      .filter(a => a.userId === userId)
      .map(a => a.siteId);
    return state.sites.filter(s => siteIds.includes(s.id) && !s.deleted);
  };

  const getSiteTasks = (siteId: string): WeeklyTask[] => {
    return state.weeklyTasks.filter(t => t.siteId === siteId);
  };

  const getSiteReports = (siteId: string): DailyReport[] => {
    return state.dailyReports.filter(r => r.siteId === siteId);
  };

  const getSiteInstructions = (siteId: string): EngineerInstruction[] => {
    return state.instructions.filter(i => i.siteId === siteId);
  };

  // Site Photographs: strictly enforcing role authorization matrix
  const getSitePhotos = (siteId: string): ReportPhoto[] => {
    const isAuthorized = authorizedSites.some(s => s.id === siteId);
    if (!isAuthorized) {
      return [];
    }
    return store.getSitePhotos(siteId);
  };

  const getReportPhotos = (reportId: string): ReportPhoto[] => {
    const report = state.dailyReports.find(r => r.id === reportId);
    if (!report) return [];
    const isAuthorized = authorizedSites.some(s => s.id === report.siteId);
    if (!isAuthorized) return [];
    return report.photos || [];
  };

  const addReportPhoto = (siteId: string, photo: ReportPhoto, reportId?: string) => {
    store.addReportPhoto(siteId, photo, reportId);
    toast('Photograph saved to site record.');
  };

  const unreadInstructionsCount = (siteId: string): number => {
    return state.instructions.filter(i => i.siteId === siteId && i.status === 'unread').length;
  };

  const unreadNotifications = useMemo(() => {
    return state.notifications.filter(n => {
      if (n.read) return false;
      if (n.recipientRole === 'All') return true;
      if (n.recipientRole === currentUser.role) {
        if (!n.recipientUserId || n.recipientUserId === currentUser.id) return true;
      }
      return false;
    }).length;
  }, [state.notifications, currentUser]);

  // Persist new construction sites in Supabase before updating the local UI state.
  const createUserRemote = async (userData: Omit<User, 'id' | 'createdAt'>): Promise<User> => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured.');
    if (currentUser.role !== 'Admin') throw new Error('Only an Admin can create staff accounts.');
    const { data: { session } } = await client.auth.getSession();
    if (!session?.access_token) throw new Error('Your session has expired. Please sign in again.');
    const response = await fetch('/.netlify/functions/create-staff-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(userData),
    });
    const result = await response.json();
    if (!response.ok || !result.profile) throw new Error(result.error || 'Staff account creation failed.');
    const row = result.profile;
    const role = String(row.role).toLowerCase();
    const created: User = {
      id: String(row.id), name: String(row.name), email: String(row.email), phone: String(row.phone || ''),
      role: role === 'admin' ? 'Admin' : role === 'engineer' ? 'Engineer' : 'Supervisor',
      status: row.status === 'Inactive' || row.status === 'inactive' ? 'Inactive' : 'Active',
      createdAt: row.created_at || new Date().toISOString(),
    };
    store.addRemoteUser(created);
    toast('Staff account created in Supabase Authentication and app_users.');
    return created;
  };

  const createSiteRemote = async (siteData: Parameters<typeof store.createSite>[0]): Promise<ConstructionSite> => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured.');
    if (currentUser.role !== 'Admin') throw new Error('Only an Admin can register a construction site.');
    const id = siteData.id || store.generateNextSiteId();
    const now = new Date().toISOString();
    const { error } = await client.from('construction_sites').insert({
      id,
      name: siteData.name.trim(),
      location: siteData.location.trim(),
      description: siteData.description.trim(),
      status: siteData.status || 'Active',
      foundation: 'none',
      elevation: 'none',
      roofing: 'none',
      finishing: 'none',
      progress: 0,
      progress_updated_at: now,
      progress_updated_by: currentUser.id,
      created_at: now,
      updated_at: now,
      deleted: false,
    });
    if (error) throw error;
    const created = store.createSite({ ...siteData, id });
    toast(`Site ${id} registered in Supabase.`);
    return created;
  };

  const persistAssignments = async (filterColumn: 'site_id' | 'user_id', filterValue: string, rows: Array<{ site_id: string; user_id: string }>) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase is not configured.');
    if (currentUser.role !== 'Admin') throw new Error('Only an Admin can change site assignments.');
    const { error: deleteError } = await client.from('site_assignments').delete().eq(filterColumn, filterValue);
    if (deleteError) throw deleteError;
    if (rows.length) {
      const payload = rows.map(row => ({ ...row, id: `as-${crypto.randomUUID()}` }));
      const { error: insertError } = await client.from('site_assignments').insert(payload);
      if (insertError) throw insertError;
    }
  };

  const setUserAssignmentsRemote = async (userId: string, siteIds: string[]) => {
    await persistAssignments('user_id', userId, siteIds.map(site_id => ({ site_id, user_id: userId })));
    store.setUserAssignments(userId, siteIds);
    toast('Staff site assignments saved to Supabase.');
  };

  const setSiteUserAssignmentsRemote = async (siteId: string, userIds: string[]) => {
    await persistAssignments('site_id', siteId, userIds.map(user_id => ({ site_id: siteId, user_id })));
    store.setSiteUserAssignments(siteId, userIds);
    toast('Site personnel assignments saved to Supabase.');
  };

  // Action wrappers with user attribution
  const addWeeklyTask = (
    phase: PhaseKey,
    text: string,
    siteId?: string,
    startDate?: string,
    endDate?: string
  ): WeeklyTask => {
    const targetSiteId = siteId || activeSiteId;
    const task = store.addWeeklyTask(
      targetSiteId,
      selectedDate,
      phase,
      text,
      currentUser.id,
      currentUser.name,
      startDate,
      endDate
    );
    toast(`Added ${phase} task.`);
    return task;
  };

  const updateTaskStatus = (taskId: string, status: TaskStatus) => {
    store.updateTaskStatus(taskId, status, currentUser.name);
    toast(`Task status marked as ${status}.`);
  };

  const updateTaskTitle = (taskId: string, title: string) => {
    store.updateTaskTitle(taskId, title, currentUser.name);
    toast('Task updated.');
  };

  const updateTaskDates = (taskId: string, startDate: string, endDate: string) => {
    store.updateTaskDates(taskId, startDate, endDate, currentUser.name);
  };

  const updateTaskDetails = (
    taskId: string,
    updates: { phase?: PhaseKey; text?: string; startDate?: string; endDate?: string }
  ) => {
    store.updateTaskDetails(taskId, updates, currentUser.name);
    toast('Task schedule updated.');
  };

  const deleteTask = (taskId: string) => {
    store.deleteTask(taskId, currentUser.name);
    toast('Task removed.', 'info');
  };

  const setPhaseState = (siteId: string, phase: PhaseKey, newState: PhaseState) => {
    store.setPhaseState(siteId, phase, newState, currentUser.name);
    toast(`${phase.toUpperCase()} phase status set to ${newState}.`);
  };

  const submitWeeklySnapshot = (siteId: string, weekStart: string, changesMade: string, notes?: string) => {
    const snap = store.submitWeeklySnapshot(
      siteId,
      weekStart,
      currentUser.id,
      currentUser.name,
      changesMade,
      notes
    );
    toast(`Weekly progress snapshot submitted for ${snap.siteName}.`);
    return snap;
  };

  const reviewDailyReport = (reportId: string) => {
    store.reviewDailyReport(reportId, currentUser.name);
    toast('Daily report verified & marked as Reviewed.');
  };

  const deleteDailyReport = (reportId: string) => {
    store.deleteDailyReport(reportId, currentUser.name, currentUser.role);
    toast('Report deleted.', 'info');
  };

  const addInstruction = (siteId: string, message: string, reportId?: string) => {
    const ins = store.addInstruction(
      siteId,
      message,
      currentUser.id,
      currentUser.name,
      reportId
    );
    toast('Instruction submitted to Supervisor.');
    return ins;
  };

  const markInstructionRead = (instructionId: string) => {
    store.markInstructionRead(instructionId, currentUser.name);
    toast('Marked instruction as read.');
  };

  const updateLabourRate = (role: LabourRate['role'], rate: number, effectiveFrom: string) => {
    store.updateLabourRate(role, rate, effectiveFrom, currentUser.name);
    toast(`${ROLE_LABELS[role]?.label || role} rate updated.`);
  };

  const resetDatabase = () => {
    store.resetToFactory();
    toast('Sample data restored to initial factory state.');
  };

  const markNotificationRead = (id: string) => {
    store.markNotificationRead(id);
  };

  const updateUserSafe = (id: string, updates: Partial<User>) => {
    const savedAuthId = localStorage.getItem('spms_auth_user_id');
    const savedAuthToken = localStorage.getItem('spms_auth_token');
    const sessionUserId = savedAuthId || currentUser.id;
    const sessionUser = state.users.find(u => u.id === sessionUserId && !u.deleted) || currentUser;

    const safeUpdates: Partial<User> = { ...updates };
    if (sessionUser.role === 'Admin' && id === sessionUser.id) {
      safeUpdates.role = 'Admin';
      safeUpdates.status = 'Active';
    }

    store.updateUser(id, safeUpdates);

    // Explicitly preserve active session user ID, role, and authorization token
    if (savedAuthId) {
      localStorage.setItem('spms_auth_user_id', savedAuthId);
      localStorage.setItem('spms_auth_role', sessionUser.role);
      if (savedAuthToken) {
        localStorage.setItem('spms_auth_token', savedAuthToken);
      }
    }
    setCurrentUserId(sessionUser.id);
    if (sessionUser.role === 'Admin') {
      setCurrentPortalState(prev => (prev === 'admin' || prev === 'engineer' || prev === 'supervisor' ? prev : 'admin'));
    }
  };

  return (
    <SPMSContext.Provider
      value={{
        state,
        currentUser,
        setCurrentUser,
        currentPortal,
        setCurrentPortal,
        activeSiteId,
        setActiveSiteId,
        selectedDate,
        setSelectedDate,
        isAuthenticated,
        authReady,
        login,
        logout,

        authorizedSites,
        activeSite,
        getSiteUsers,
        getUserSites,
        getSiteTasks,
        getSiteReports,
        getSiteInstructions,
        getSitePhotos,
        getReportPhotos,
        addReportPhoto,
        unreadInstructionsCount,
        unreadNotifications,

        toast,
        toasts,
        removeToast,

        createUser: createUserRemote,
        updateUser: updateUserSafe,
        toggleUserStatus: store.toggleUserStatus.bind(store),
        deleteUser: store.deleteUser.bind(store),
        setUserAssignments: setUserAssignmentsRemote,

        createSite: createSiteRemote,
        updateSite: store.updateSite.bind(store),
        toggleSiteStatus: store.toggleSiteStatus.bind(store),
        setSiteUserAssignments: setSiteUserAssignmentsRemote,

        addWeeklyTask,
        updateTaskStatus,
        updateTaskTitle,
        updateTaskDates,
        updateTaskDetails,
        deleteTask,
        setPhaseState,
        submitWeeklySnapshot,

        submitDailyReport: store.submitDailyReport.bind(store),
        reviewDailyReport,
        deleteDailyReport,

        addInstruction,
        markInstructionRead,
        updateLabourRate,
        resetDatabase,
        markNotificationRead,
      }}
    >
      {children}
    </SPMSContext.Provider>
  );
};

export const useSPMS = (): SPMSContextType => {
  const context = useContext(SPMSContext);
  if (!context) {
    throw new Error('useSPMS must be used within an SPMSProvider');
  }
  return context;
};
