
import React from 'react';
import { Meeting } from '../types';

interface DashboardProps {
  meetings: Meeting[];
  onSelect: (meeting: Meeting) => void;
  onNewMeeting: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ meetings, onSelect, onNewMeeting }) => {
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Meeting Library</h1>
          <p className="text-slate-500">View and manage your past AI-powered notes.</p>
        </div>
        <button 
          onClick={onNewMeeting}
          className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition transform hover:-translate-y-1"
        >
          <i className="fas fa-plus mr-2"></i>
          Record New Meet
        </button>
      </div>

      {meetings.length === 0 ? (
        <div className="bg-white rounded-2xl border-2 border-dashed border-slate-200 p-16 text-center">
          <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <i className="fas fa-folder-open text-3xl text-indigo-500"></i>
          </div>
          <h2 className="text-xl font-bold text-slate-800">No meetings yet</h2>
          <p className="text-slate-500 max-w-sm mx-auto mt-2">
            Connect to a Google Meet session to start generating AI transcripts and notes automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {meetings.map((meeting) => (
            <div 
              key={meeting.id}
              onClick={() => onSelect(meeting)}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition cursor-pointer group flex flex-col"
            >
              <div className="h-40 bg-slate-100 overflow-hidden relative">
                {meeting.screenshots.length > 0 ? (
                  <img 
                    src={meeting.screenshots[meeting.screenshots.length - 1]} 
                    alt="Meeting preview" 
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    <i className="fas fa-image text-slate-300 text-4xl"></i>
                  </div>
                )}
                <div className="absolute top-3 right-3 bg-black/50 backdrop-blur-md text-white text-xs px-2 py-1 rounded">
                  {meeting.duration}
                </div>
              </div>
              <div className="p-5 flex-1">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-lg text-slate-800 group-hover:text-indigo-600 transition truncate pr-2">
                    {meeting.title}
                  </h3>
                </div>
                <div className="flex items-center text-sm text-slate-500 mb-4">
                  <i className="far fa-calendar-alt mr-2"></i>
                  {new Date(meeting.date).toLocaleDateString()}
                </div>
                <div className="flex flex-wrap gap-2 mt-auto">
                   <span className="bg-indigo-50 text-indigo-600 text-xs font-semibold px-2 py-1 rounded">
                    {meeting.actions.length} Action Items
                   </span>
                   <span className="bg-amber-50 text-amber-600 text-xs font-semibold px-2 py-1 rounded">
                    {meeting.blockers.length} Blockers
                   </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Dashboard;
