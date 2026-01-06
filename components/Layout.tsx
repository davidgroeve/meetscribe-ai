
import React from 'react';
import { User } from '../types';

interface LayoutProps {
  children: React.ReactNode;
  activeView: string;
  onNavigate: (view: any) => void;
  user: User | null;
  onLogin: () => void;
  onLogout: () => void;
}

const Layout: React.FC<LayoutProps> = ({ children, activeView, onNavigate, user, onLogin, onLogout }) => {
  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex flex-col hidden md:flex">
        <div className="p-6">
          <div className="flex items-center gap-3 text-2xl font-bold text-indigo-400">
            <i className="fas fa-file-signature"></i>
            <span>MeetScribe</span>
          </div>
        </div>
        
        <nav className="flex-1 mt-4 px-4 space-y-2">
          <button 
            onClick={() => onNavigate('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeView === 'dashboard' ? 'bg-indigo-600' : 'hover:bg-slate-800'}`}
          >
            <i className="fas fa-th-large w-5"></i>
            <span>Dashboard</span>
          </button>
          <button 
            onClick={() => onNavigate('calendar')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeView === 'calendar' ? 'bg-indigo-600' : 'hover:bg-slate-800'}`}
          >
            <i className="far fa-calendar-alt w-5"></i>
            <span>Calendar</span>
          </button>
          <button 
             onClick={() => onNavigate('recorder')}
             className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition ${activeView === 'recorder' ? 'bg-indigo-600' : 'hover:bg-slate-800'}`}
          >
            <i className="fas fa-plus-circle w-5"></i>
            <span>New Session</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-4">
          <div className="px-2">
            <div className="flex items-center justify-between text-[10px] uppercase font-bold text-slate-500 mb-2">
              <span>Status</span>
              <span className={`${user ? 'text-green-400' : 'text-slate-500'} flex items-center`}>
                <span className={`w-1.5 h-1.5 rounded-full ${user ? 'bg-green-400 animate-pulse' : 'bg-slate-500'} mr-1`}></span> 
                {user ? 'Connected' : 'Offline'}
              </span>
            </div>
          </div>

          {user ? (
            <div className="flex items-center gap-3 px-2">
              <img src={user.picture} className="w-9 h-9 rounded-full border border-slate-700" alt={user.name} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user.name}</p>
                <button 
                  onClick={onLogout}
                  className="text-[10px] text-slate-500 hover:text-red-400 transition flex items-center gap-1"
                >
                  <i className="fas fa-sign-out-alt"></i> Sign out
                </button>
              </div>
            </div>
          ) : (
            <button 
              onClick={onLogin}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold py-3 rounded-lg transition"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden bg-slate-900 text-white p-4 flex justify-between items-center">
          <div className="flex items-center gap-2 text-xl font-bold text-indigo-400">
            <i className="fas fa-file-signature"></i>
            <span>MeetScribe</span>
          </div>
          {user && (
             <img src={user.picture} className="w-8 h-8 rounded-full" alt="User" />
          )}
        </header>
        
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
