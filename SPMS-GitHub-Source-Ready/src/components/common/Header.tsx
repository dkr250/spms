import React, { useState, useRef, useEffect } from 'react';
import { useSPMS, PortalType } from '../../context/SPMSContext';
import { 
  ShieldCheck, 
  Compass, 
  HardHat, 
  Bell, 
  ChevronDown, 
  User as UserIcon, 
  ExternalLink,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  LogOut
} from 'lucide-react';

export const Header: React.FC = () => {
  const { 
    state, 
    currentUser, 
    setCurrentUser, 
    currentPortal, 
    setCurrentPortal, 
    activeSiteId, 
    setActiveSiteId,
    authorizedSites,
    unreadNotifications,
    unreadInstructionsCount,
    markNotificationRead,
    resetDatabase,
    logout,
    toast
  } = useSPMS();

  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) {
        setUserDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const portals: { id: PortalType; label: string; icon: React.ReactNode; desc: string; badge?: number }[] = [
    {
      id: 'admin',
      label: 'Admin Portal',
      icon: <ShieldCheck className="w-4 h-4" />,
      desc: 'System Control & Oversight',
    },
    {
      id: 'engineer',
      label: 'Engineer Portal',
      icon: <Compass className="w-4 h-4" />,
      desc: 'Project Planning & Progress',
    },
    {
      id: 'supervisor',
      label: 'Supervisor Portal',
      icon: <HardHat className="w-4 h-4" />,
      desc: 'Daily Site Operations',
      badge: activeSiteId ? unreadInstructionsCount(activeSiteId) : 0,
    },
  ];

  const handlePortalSwitch = (portalId: PortalType) => {
    setCurrentPortal(portalId);
  };

  const currentRoleBadgeColor = {
    Admin: 'bg-indigo-900/60 text-indigo-200 border-indigo-700/50',
    Engineer: 'bg-blue-900/60 text-blue-200 border-blue-700/50',
    Supervisor: 'bg-amber-900/60 text-amber-200 border-amber-700/50',
  }[currentUser.role];

  return (
    <header className="sticky top-0 z-40 bg-[#0F2A4A] border-b border-slate-700 text-white shadow-md">
      {/* Top Banner & Persona Quick Switcher */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
          
          {/* Brand Wordmark & Identification */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <div className="h-8 sm:h-9 w-auto px-1 rounded-lg bg-white flex items-center justify-center shadow-xs shrink-0 border border-slate-600/40 overflow-hidden">
              <img
                src="/assets/aistudio/WhatsApp_Image_2026-10-26_at_4.05.22_PM_cc30f6f7.jpeg"
                alt="Silverstar Logo"
                className="h-full w-auto max-w-[48px] sm:max-w-[54px] object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-extrabold text-sm sm:text-lg tracking-tight font-display text-white whitespace-nowrap">
                  SILVERSTAR <span className="text-amber-400">SPMS</span>
                </span>
                <span className="text-[9px] sm:text-[10px] tracking-wider uppercase font-semibold text-slate-300 bg-slate-800/80 px-1.5 sm:px-2 py-0.5 rounded border border-slate-600 hidden xs:inline-block">
                  {currentPortal.toUpperCase()}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block truncate">
                Construction Management System · Rwanda
              </p>
            </div>
          </div>

          {/* Central Portal Switcher Tabs (Desktop) */}
          {currentUser.role === 'Admin' ? (
            <div className="hidden md:flex items-center bg-slate-900/80 p-1 rounded-lg border border-slate-700">
              {portals.map(portal => {
                const active = currentPortal === portal.id;
                return (
                  <button
                    key={portal.id}
                    onClick={() => handlePortalSwitch(portal.id)}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-all whitespace-nowrap relative ${
                      active
                        ? 'bg-amber-500 text-slate-950 shadow-sm font-bold'
                        : 'text-slate-300 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {portal.icon}
                    <span>{portal.label}</span>
                    {portal.badge && portal.badge > 0 ? (
                      <span className="w-4 h-4 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center font-bold">
                        {portal.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : currentUser.role === 'Engineer' ? (
            <div className="hidden md:flex items-center bg-slate-900/80 px-3.5 py-1.5 rounded-lg border border-slate-700 text-xs font-bold text-blue-300 gap-2">
              <Compass className="w-4 h-4 text-blue-400" />
              <span>Engineer Review &amp; Progress Portal</span>
            </div>
          ) : (
            /* Supervisors route strictly to their assigned construction site view, with all admin and engineer navigation/tabs completely hidden */
            <div className="hidden md:flex items-center bg-slate-900/80 px-3.5 py-1.5 rounded-lg border border-slate-700 text-xs font-bold text-amber-300 gap-2">
              <HardHat className="w-4 h-4 text-amber-400" />
              <span>Site Supervisor Operations</span>
            </div>
          )}

          {/* Right Controls: Site Selector, Notifications, Active Persona, Logout */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            
            {/* Site Switcher in Header (Desktop) */}
            {authorizedSites.length > 0 && (
              <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-300 bg-slate-900/70 px-2.5 py-1 rounded-md border border-slate-700">
                <span className="text-slate-400 font-medium">Site:</span>
                <select
                  value={activeSiteId}
                  onChange={e => setActiveSiteId(e.target.value)}
                  className="bg-transparent text-white font-semibold outline-none cursor-pointer text-xs max-w-[190px] truncate"
                >
                  {authorizedSites.map(site => (
                    <option key={site.id} value={site.id} className="bg-slate-900 text-white">
                      {site.id} · {site.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Notifications Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                className="p-1.5 sm:p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors relative"
                title="System Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-amber-500 border border-slate-900 animate-pulse" />
                )}
              </button>

              {notifDropdownOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-80 max-w-sm bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 text-slate-800 dark:text-slate-100">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Notifications ({unreadNotifications})
                    </span>
                    <button
                      onClick={() => {
                        state.notifications.forEach(n => markNotificationRead(n.id));
                        toast('Marked all notifications as read');
                      }}
                      className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {state.notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">
                        No notifications yet
                      </div>
                    ) : (
                      state.notifications.slice(0, 10).map(n => (
                        <div
                          key={n.id}
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.link) {
                              setCurrentPortal(n.link.portal);
                              if (n.link.siteId) setActiveSiteId(n.link.siteId);
                            }
                            setNotifDropdownOpen(false);
                          }}
                          className={`p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors ${
                            !n.read ? 'bg-amber-50/60 dark:bg-amber-950/20' : ''
                          }`}
                        >
                          <div className="font-semibold text-slate-900 dark:text-white flex items-center justify-between">
                            <span>{n.title}</span>
                            {!n.read && (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                          <span className="text-[10px] text-slate-400 mt-1 block">
                            {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Clear Logout Button */}
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 hover:text-white border border-rose-500/50 text-xs font-bold transition-all shadow-xs cursor-pointer"
              title="Secure Logout"
            >
              <LogOut className="w-3.5 h-3.5 text-rose-400" />
              <span className="hidden xs:inline">Logout</span>
            </button>

            {/* Persona Dropdown & Profile */}
            <div className="relative" ref={userRef}>
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-1.5 sm:gap-2 p-1 sm:p-1.5 sm:pl-2.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-700 transition-colors"
              >
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 font-bold text-xs flex items-center justify-center border border-amber-500/40 shrink-0">
                  {currentUser.name.charAt(0)}
                </div>
                <div className="text-left hidden sm:block">
                  <div className="text-xs font-bold leading-tight truncate max-w-[120px]">
                    {currentUser.name}
                  </div>
                  <div className="text-[10px] text-slate-400 leading-tight">
                    {currentUser.role}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-[calc(100vw-1.5rem)] sm:w-72 max-w-sm bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 text-slate-800 dark:text-slate-100">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{currentUser.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{currentUser.email}</p>
                    <span className={`inline-block mt-1 text-[10px] px-2 py-0.5 rounded border font-semibold ${currentRoleBadgeColor}`}>
                      Active Portal: {currentUser.role}
                    </span>
                  </div>

                  {currentUser.role === 'Admin' && (
                    <>
                      <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Switch Test Account / Persona:
                      </div>

                      <div className="max-h-60 overflow-y-auto">
                        {state.users.filter(u => !u.deleted).map(user => {
                          const isCurrent = user.id === currentUser.id;
                          return (
                            <button
                              key={user.id}
                              onClick={() => {
                                setCurrentUser(user);
                                setUserDropdownOpen(false);
                                toast(`Switched persona to ${user.name} (${user.role})`);
                              }}
                              className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ${
                                isCurrent ? 'bg-amber-50 dark:bg-slate-800 font-bold text-amber-700 dark:text-amber-400' : ''
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <div className="font-medium text-slate-900 dark:text-slate-200 truncate">{user.name}</div>
                                <div className="text-[10px] text-slate-500">{user.role} · {user.phone}</div>
                              </div>
                              {isCurrent && <CheckCircle2 className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800 mt-2 pt-2 px-3">
                        <button
                          onClick={() => {
                            resetDatabase();
                            setUserDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-2 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                          <span>Restore Factory Demo Data</span>
                        </button>
                      </div>
                    </>
                  )}

                  {/* Dedicated Logout Option in Dropdown */}
                  <div className="border-t border-slate-100 dark:border-slate-800 mt-2 pt-2 px-3">
                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2 py-2 px-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-rose-500 shrink-0" />
                      <span>Log Out ({currentUser.name})</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

          </div>
        </div>

        {/* Mobile Portal Nav Strip (Admins only) */}
        {currentUser.role === 'Admin' && (
          <div className="flex md:hidden items-center justify-between py-1.5 border-t border-slate-700/60 gap-1">
            {portals.map(portal => (
              <button
                key={portal.id}
                onClick={() => handlePortalSwitch(portal.id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-1 rounded text-xs font-semibold transition-all relative ${
                  currentPortal === portal.id
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                {portal.icon}
                <span className="truncate">{portal.label.replace(' Portal', '')}</span>
                {portal.badge && portal.badge > 0 ? (
                  <span className="w-3.5 h-3.5 rounded-full bg-red-600 text-white text-[9px] flex items-center justify-center font-bold">
                    {portal.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        )}
      </div>
    </header>
  );
};
