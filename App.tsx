
import React, { useState, useEffect, useCallback } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import Recorder from './components/Recorder';
import MeetingDetails from './components/MeetingDetails';
import CalendarView from './components/CalendarView';
import { Meeting, AppView, CalendarEvent, User } from './types';

declare const google: any;

// Placeholder - User should replace this with their actual Client ID in a real deployment
const CLIENT_ID = 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com';
const SCOPES = 'openid profile email https://www.googleapis.com/auth/calendar.readonly';

const App: React.FC = () => {
  const [view, setView] = useState<AppView>('dashboard');
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [recorderTitle, setRecorderTitle] = useState<string>('New Meeting');
  
  // Auth State
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [tokenClient, setTokenClient] = useState<any>(null);

  useEffect(() => {
    const saved = localStorage.getItem('meetscribe_meetings');
    if (saved) {
      try {
        setMeetings(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse saved meetings");
      }
    }

    // Initialize GIS Token Client
    const initGsi = () => {
      if (typeof google !== 'undefined') {
        const client = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPES,
          callback: async (response: any) => {
            if (response.error) {
              console.error('Auth Error:', response.error);
              return;
            }
            setAccessToken(response.access_token);
            await fetchUserProfile(response.access_token);
          },
        });
        setTokenClient(client);
      } else {
        setTimeout(initGsi, 500);
      }
    };
    initGsi();
  }, []);

  const fetchUserProfile = async (token: string) => {
    try {
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const userData = await response.json();
        setUser({
          name: userData.name,
          email: userData.email,
          picture: userData.picture
        });
      }
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
    }
  };

  const handleLogin = useCallback(() => {
    if (tokenClient) {
      tokenClient.requestAccessToken();
    }
  }, [tokenClient]);

  const handleLogout = () => {
    setAccessToken(null);
    setUser(null);
    if (accessToken) {
      google.accounts.oauth2.revoke(accessToken);
    }
  };

  useEffect(() => {
    localStorage.setItem('meetscribe_meetings', JSON.stringify(meetings));
  }, [meetings]);

  const handleSaveMeeting = (newMeeting: Meeting) => {
    setMeetings(prev => [newMeeting, ...prev]);
    setSelectedMeeting(newMeeting);
    setView('details');
  };

  const handleUpdateMeeting = (updatedMeeting: Meeting) => {
    setMeetings(prev => prev.map(m => m.id === updatedMeeting.id ? updatedMeeting : m));
    setSelectedMeeting(updatedMeeting);
  };

  const handleSelectMeeting = (meeting: Meeting) => {
    setSelectedMeeting(meeting);
    setView('details');
  };

  const handleRecordEvent = (event: CalendarEvent) => {
    setRecorderTitle(event.summary);
    setView('recorder');
  };

  const navigateTo = (newView: AppView) => {
    if (newView === 'recorder') {
      setRecorderTitle('New Meeting');
    }
    setView(newView);
    if (newView !== 'details') {
      setSelectedMeeting(null);
    }
  };

  return (
    <Layout 
      activeView={view} 
      onNavigate={navigateTo} 
      user={user} 
      onLogin={handleLogin}
      onLogout={handleLogout}
    >
      {!accessToken ? (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
          <div className="w-24 h-24 bg-indigo-600 rounded-3xl flex items-center justify-center text-4xl text-white mb-8 shadow-xl shadow-indigo-200">
            <i className="fas fa-file-signature"></i>
          </div>
          <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">MeetScribe AI</h1>
          <p className="text-xl text-slate-500 max-w-lg mb-10">
            Automate your meeting workflow. Record, transcribe, and summarize Google Meet sessions instantly.
          </p>
          <button 
            onClick={handleLogin}
            className="flex items-center gap-4 bg-white border border-slate-200 px-8 py-4 rounded-2xl font-bold text-slate-700 shadow-sm hover:shadow-md hover:bg-slate-50 transition-all transform hover:-translate-y-1"
          >
            <img src="https://www.gstatic.com/images/branding/product/1x/gsa_512dp.png" className="w-6 h-6" alt="Google" />
            Sign in with Google Account
          </button>
          <p className="mt-8 text-sm text-slate-400 max-w-xs">
            We only access your calendar to sync meeting schedules. Your data is processed securely with Gemini AI.
          </p>
        </div>
      ) : (
        <>
          {view === 'dashboard' && (
            <Dashboard 
              meetings={meetings} 
              onSelect={handleSelectMeeting} 
              onNewMeeting={() => navigateTo('recorder')} 
            />
          )}
          
          {view === 'calendar' && (
            <CalendarView 
              onRecordEvent={handleRecordEvent} 
              accessToken={accessToken} 
            />
          )}

          {view === 'recorder' && (
            <Recorder 
              initialTitle={recorderTitle}
              onSave={handleSaveMeeting} 
              onCancel={() => setView('dashboard')} 
            />
          )}

          {view === 'details' && selectedMeeting && (
            <MeetingDetails 
              meeting={selectedMeeting} 
              onBack={() => setView('dashboard')} 
              onUpdate={handleUpdateMeeting}
            />
          )}
        </>
      )}
    </Layout>
  );
};

export default App;
