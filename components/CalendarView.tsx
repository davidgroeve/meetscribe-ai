
import React, { useState, useEffect, useCallback } from 'react';
import { CalendarEvent } from '../types';

interface CalendarViewProps {
  onRecordEvent: (event: CalendarEvent) => void;
  accessToken: string;
}

const CalendarView: React.FC<CalendarViewProps> = ({ onRecordEvent, accessToken }) => {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCalendarEvents = useCallback(async (token: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      const response = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${now}&maxResults=10&orderBy=startTime&singleEvents=true`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      
      if (!response.ok) throw new Error('Failed to fetch calendar events');
      
      const data = await response.json();
      const formattedEvents: CalendarEvent[] = data.items.map((item: any) => ({
        id: item.id,
        summary: item.summary || '(No title)',
        start: item.start.dateTime || item.start.date,
        end: item.end.dateTime || item.end.date,
        description: item.description,
        hangoutLink: item.hangoutLink
      }));
      
      setEvents(formattedEvents);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (accessToken) {
      fetchCalendarEvents(accessToken);
    }
  }, [accessToken, fetchCalendarEvents]);

  const formatTime = (iso: string) => {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const todayStr = new Date().toDateString();
  const todayEvents = events.filter(e => new Date(e.start).toDateString() === todayStr);
  const futureEvents = events.filter(e => new Date(e.start).toDateString() !== todayStr);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Your Schedule</h1>
          <p className="text-slate-500">Select an upcoming Google Meet session to prepare for analysis.</p>
        </div>
        <button 
          onClick={() => fetchCalendarEvents(accessToken)}
          className="text-indigo-600 hover:bg-indigo-50 px-4 py-2 rounded-lg font-medium transition flex items-center gap-2"
        >
          <i className={`fas fa-sync-alt ${isLoading ? 'animate-spin' : ''}`}></i>
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-100 text-red-700 p-4 rounded-xl flex items-center gap-3">
          <i className="fas fa-exclamation-circle"></i>
          {error}
        </div>
      )}

      {isLoading && events.length === 0 ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-white rounded-2xl border border-slate-100 flex items-center p-6 gap-6">
               <div className="w-12 h-12 bg-slate-50 rounded-xl animate-pulse"></div>
               <div className="flex-1 space-y-2">
                 <div className="h-4 w-1/3 bg-slate-50 animate-pulse rounded"></div>
                 <div className="h-3 w-1/4 bg-slate-50 animate-pulse rounded"></div>
               </div>
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="bg-white p-16 rounded-3xl border border-dashed border-slate-200 text-center">
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-300">
            <i className="far fa-calendar-check text-4xl"></i>
          </div>
          <h2 className="text-xl font-bold text-slate-800">No upcoming meetings</h2>
          <p className="text-slate-500 mt-2">Your calendar seems clear for now.</p>
        </div>
      ) : (
        <>
          {todayEvents.length > 0 && (
            <section className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                Today
              </h3>
              <div className="grid gap-4">
                {todayEvents.map(event => (
                  <div key={event.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-indigo-300 hover:shadow-md transition group flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors duration-300">
                        <i className="far fa-clock"></i>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 text-lg group-hover:text-indigo-600 transition">{event.summary}</h4>
                        <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
                          <span className="bg-slate-50 px-2 py-0.5 rounded border border-slate-100 font-medium">{formatTime(event.start)} - {formatTime(event.end)}</span>
                          {event.hangoutLink && (
                            <span className="flex items-center text-green-600 font-semibold bg-green-50 px-2 py-0.5 rounded border border-green-100">
                              <i className="fas fa-video mr-1.5"></i> Meet Active
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button 
                      onClick={() => onRecordEvent(event)}
                      className="bg-slate-900 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-indigo-600 transition shadow-lg shadow-slate-200 hover:shadow-indigo-100 flex items-center gap-2 self-start md:self-center"
                    >
                      <i className="fas fa-microphone-alt"></i>
                      Start Session
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {futureEvents.length > 0 && (
            <section className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">Upcoming</h3>
              <div className="grid gap-4">
                {futureEvents.map(event => (
                  <div key={event.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm opacity-90 hover:opacity-100 transition flex items-center justify-between group">
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 bg-slate-50 text-slate-400 rounded-lg flex items-center justify-center group-hover:bg-indigo-50 group-hover:text-indigo-400 transition">
                         <i className="far fa-calendar"></i>
                       </div>
                       <div>
                         <h4 className="font-semibold text-slate-700">{event.summary}</h4>
                         <p className="text-xs text-slate-400 font-medium">
                           {new Date(event.start).toLocaleDateString([], { month: 'short', day: 'numeric' })} at {formatTime(event.start)}
                         </p>
                       </div>
                    </div>
                    <button 
                      onClick={() => onRecordEvent(event)}
                      className="text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg font-bold text-sm transition"
                    >
                      Prepare
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default CalendarView;
