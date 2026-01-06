
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Meeting } from '../types';

interface MeetingDetailsProps {
  meeting: Meeting;
  onBack: () => void;
  onUpdate: (meeting: Meeting) => void;
}

const MeetingDetails: React.FC<MeetingDetailsProps> = ({ meeting, onBack, onUpdate }) => {
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Local state for editing
  const [editState, setEditState] = useState<Meeting>(meeting);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  
  const lastSavedState = useRef<string>(JSON.stringify(meeting));
  const isDirty = useRef(false);

  // Sync editState if meeting prop changes (e.g., from outside)
  useEffect(() => {
    // Only overwrite if we haven't started editing locally or if it's a completely different meeting
    if (!isDirty.current || meeting.id !== editState.id) {
      setEditState(meeting);
      lastSavedState.current = JSON.stringify(meeting);
    }
  }, [meeting.id]);

  // Debounced Auto-save Effect
  useEffect(() => {
    if (!isDirty.current) return;

    setSaveStatus('saving');
    const timer = setTimeout(() => {
      const currentStateString = JSON.stringify(editState);
      if (currentStateString !== lastSavedState.current) {
        onUpdate(editState);
        lastSavedState.current = currentStateString;
        isDirty.current = false;
        setSaveStatus('saved');
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [editState, onUpdate]);

  // Ensure save on unmount
  useEffect(() => {
    return () => {
      if (isDirty.current) {
        onUpdate(editState);
      }
    };
  }, [editState, onUpdate]);

  const filteredTranscript = useMemo(() => {
    if (!searchTerm) return editState.transcript;
    return editState.transcript.filter(line => 
      line.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [editState.transcript, searchTerm]);

  const handleLocalChange = (updates: Partial<Meeting>) => {
    isDirty.current = true;
    setEditState(prev => ({ ...prev, ...updates }));
  };

  const handleListUpdate = (field: 'actions' | 'blockers' | 'ideas', index: number, value: string) => {
    const newList = [...editState[field]];
    newList[index] = value;
    handleLocalChange({ [field]: newList });
  };

  const handleListItemDelete = (field: 'actions' | 'blockers' | 'ideas', index: number) => {
    const newList = editState[field].filter((_, i) => i !== index);
    handleLocalChange({ [field]: newList });
  };

  const handleListItemAdd = (field: 'actions' | 'blockers' | 'ideas') => {
    const newList = [...editState[field], "New Item"];
    handleLocalChange({ [field]: newList });
  };

  const handleBack = () => {
    if (isDirty.current) {
      onUpdate(editState);
    }
    onBack();
  };

  const handleExport = () => {
    const dateStr = new Date(editState.date).toLocaleString();
    
    let content = `MEETING SUMMARY: ${editState.title}\n`;
    content += `Date: ${dateStr}\n`;
    content += `Duration: ${editState.duration}\n\n`;
    
    content += `--- SUMMARY ---\n${editState.summary}\n\n`;
    
    content += `--- ACTION ITEMS ---\n`;
    if (editState.actions.length > 0) {
      editState.actions.forEach((item) => {
        content += `- [ ] ${item}\n`;
      });
    } else {
      content += `No action items identified.\n`;
    }
    content += `\n`;

    content += `--- BLOCKERS ---\n`;
    if (editState.blockers.length > 0) {
      editState.blockers.forEach((item) => {
        content += `! ${item}\n`;
      });
    } else {
      content += `No blockers identified.\n`;
    }
    content += `\n`;

    content += `--- KEY IDEAS ---\n`;
    if (editState.ideas.length > 0) {
      editState.ideas.forEach((item) => {
        content += `* ${item}\n`;
      });
    } else {
      content += `No key ideas identified.\n`;
    }
    content += `\n`;

    content += `--- FULL TRANSCRIPT ---\n`;
    editState.transcript.forEach(line => {
      content += `${line}\n`;
    });

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${editState.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_notes.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto pb-20 animate-in fade-in duration-500">
      {/* Lightbox Modal */}
      {activeImage && (
        <div 
          className="fixed inset-0 z-50 bg-slate-900/95 flex items-center justify-center p-4 md:p-12 cursor-zoom-out"
          onClick={() => setActiveImage(null)}
        >
          <div className="absolute top-6 right-6 text-white text-3xl">
            <i className="fas fa-times"></i>
          </div>
          <img 
            src={activeImage} 
            alt="Expanded view" 
            className="max-w-full max-h-full rounded-lg shadow-2xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <div className="flex justify-between items-center mb-8">
        <button 
          onClick={handleBack}
          className="flex items-center text-indigo-600 font-semibold hover:text-indigo-800 transition group"
        >
          <i className="fas fa-arrow-left mr-2 group-hover:-translate-x-1 transition-transform"></i>
          Back to Dashboard
        </button>

        <div className={`flex items-center gap-2 text-[10px] font-black uppercase tracking-widest transition-opacity duration-300 ${saveStatus === 'saving' ? 'text-amber-500 animate-pulse' : 'text-slate-400'}`}>
          <i className={`fas ${saveStatus === 'saving' ? 'fa-sync-alt fa-spin' : 'fa-check-circle text-green-400'}`}></i>
          {saveStatus === 'saving' ? 'Autosaving Changes...' : 'All Changes Saved'}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column (8/12) - Main Content */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Header Card */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-8 border-b border-slate-100 bg-gradient-to-br from-indigo-50/50 to-white">
              <div className="flex justify-between items-start mb-6">
                <div className="flex-1 mr-4">
                  {isEditingTitle ? (
                    <input 
                      autoFocus
                      className="text-4xl font-black text-slate-900 mb-2 tracking-tight bg-white border-b-2 border-indigo-500 w-full focus:outline-none py-1"
                      value={editState.title}
                      onChange={(e) => handleLocalChange({ title: e.target.value })}
                      onBlur={() => setIsEditingTitle(false)}
                      onKeyDown={(e) => e.key === 'Enter' && setIsEditingTitle(false)}
                    />
                  ) : (
                    <h1 
                      onClick={() => setIsEditingTitle(true)}
                      className="text-4xl font-black text-slate-900 mb-2 tracking-tight cursor-pointer hover:bg-indigo-50/50 transition px-1 rounded -ml-1 group"
                    >
                      {editState.title}
                      <i className="fas fa-pen text-slate-300 text-sm ml-3 opacity-0 group-hover:opacity-100 transition-opacity"></i>
                    </h1>
                  )}
                  <div className="flex items-center gap-6 text-slate-500 font-medium text-sm">
                    <div className="flex items-center"><i className="far fa-calendar-alt mr-2 text-indigo-400"></i> {new Date(editState.date).toLocaleDateString(undefined, { dateStyle: 'long' })}</div>
                    <div className="flex items-center"><i className="far fa-clock mr-2 text-indigo-400"></i> {editState.duration}</div>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={handleExport}
                    className="flex items-center gap-2 bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold hover:bg-indigo-700 transition shadow-lg shadow-indigo-100"
                  >
                    <i className="fas fa-download"></i>
                    Export
                  </button>
                  <button className="flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 transition">
                    <i className="fas fa-share-alt"></i>
                  </button>
                </div>
              </div>
              
              <div className="space-y-4">
                <h2 className="text-xs font-black uppercase tracking-[0.2em] text-indigo-500 flex items-center">
                  <i className="fas fa-magic mr-2"></i>
                  AI Executive Summary
                </h2>
                {isEditingSummary ? (
                  <textarea 
                    autoFocus
                    className="text-slate-700 leading-relaxed text-lg whitespace-pre-wrap font-medium w-full min-h-[150px] bg-white border border-indigo-200 rounded-xl p-4 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    value={editState.summary}
                    onChange={(e) => handleLocalChange({ summary: e.target.value })}
                    onBlur={() => setIsEditingSummary(false)}
                  />
                ) : (
                  <div 
                    onClick={() => setIsEditingSummary(true)}
                    className="text-slate-700 leading-relaxed text-lg whitespace-pre-wrap font-medium cursor-pointer hover:bg-indigo-50/50 transition p-2 rounded -ml-2 group relative"
                  >
                    {editState.summary}
                    <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <i className="fas fa-pen text-indigo-300 text-xs"></i>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Dedicated Section: Visual Highlights */}
          <section className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
                <i className="fas fa-images text-indigo-400"></i>
                Visual Highlights
              </h2>
              <span className="text-xs font-bold bg-slate-100 text-slate-500 px-3 py-1 rounded-full uppercase tracking-wider">
                {editState.screenshots.length} Captures
              </span>
            </div>
            
            {editState.screenshots.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {editState.screenshots.map((img, i) => (
                  <div 
                    key={i} 
                    className="group relative rounded-2xl overflow-hidden border border-slate-100 bg-slate-50 cursor-zoom-in aspect-video shadow-sm hover:shadow-md transition-all duration-300"
                    onClick={() => setActiveImage(img)}
                  >
                    <img 
                      src={img} 
                      alt={`Highlight ${i}`} 
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-700" 
                    />
                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-300">
                      <div className="bg-white/20 backdrop-blur-md rounded-full w-12 h-12 flex items-center justify-center text-white text-xl">
                        <i className="fas fa-expand-alt"></i>
                      </div>
                    </div>
                    <div className="absolute bottom-3 left-3 bg-black/50 backdrop-blur-md text-[10px] text-white px-2 py-0.5 rounded uppercase font-bold tracking-tighter">
                      Moment #{i + 1}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <i className="far fa-image text-4xl text-slate-300 mb-3"></i>
                <p className="text-slate-400 font-medium">No visual highlights captured for this session.</p>
              </div>
            )}
          </section>

          {/* Dedicated Section: Full Transcript */}
          <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
              <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
                <i className="fas fa-comment-alt text-indigo-400"></i>
                Full Transcript
              </h2>
              <div className="relative w-full md:w-72">
                <i className="fas fa-search absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"></i>
                <input 
                  type="text" 
                  placeholder="Search keywords..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
                />
              </div>
            </div>
            
            <div className="p-4 md:p-8 max-h-[700px] overflow-y-auto custom-scrollbar bg-slate-50/30">
              {filteredTranscript.length > 0 ? (
                <div className="space-y-8">
                  {filteredTranscript.map((line, i) => {
                    const isAI = line.startsWith('AI:');
                    const isYou = line.startsWith('You:');
                    const parts = line.split(':');
                    const speakerName = parts[0];
                    const text = parts.slice(1).join(':').trim();

                    return (
                      <div key={i} className={`flex gap-4 ${isYou ? 'flex-row-reverse' : 'flex-row'}`}>
                        {/* Avatar Column */}
                        <div className="flex-shrink-0 flex flex-col items-center">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shadow-sm ${
                            isAI 
                              ? 'bg-indigo-600 text-white' 
                              : isYou 
                                ? 'bg-slate-800 text-white' 
                                : 'bg-slate-200 text-slate-500'
                          }`}>
                            {isAI ? (
                              <i className="fas fa-robot text-sm"></i>
                            ) : isYou ? (
                              <i className="fas fa-user text-sm"></i>
                            ) : (
                              <i className="fas fa-users text-sm"></i>
                            )}
                          </div>
                        </div>

                        {/* Content Column */}
                        <div className={`flex flex-col max-w-[80%] ${isYou ? 'items-end' : 'items-start'}`}>
                          <div className={`flex items-center gap-2 mb-1.5 px-1 ${isYou ? 'flex-row-reverse' : 'flex-row'}`}>
                            <span className={`text-[11px] font-bold uppercase tracking-wider ${isAI ? 'text-indigo-600' : 'text-slate-500'}`}>
                              {speakerName}
                            </span>
                            <span className="text-[10px] text-slate-300">•</span>
                            <span className="text-[10px] text-slate-400">Recorded</span>
                          </div>
                          
                          <div className={`p-4 rounded-2xl text-[15px] leading-relaxed shadow-sm border transition-all duration-300 ${
                            isAI 
                              ? 'bg-indigo-600 text-white border-indigo-700 rounded-tl-none ring-1 ring-indigo-500/50' 
                              : isYou 
                                ? 'bg-white text-slate-800 border-slate-200 rounded-tr-none' 
                                : 'bg-slate-100 text-slate-800 border-slate-200 rounded-tl-none'
                          }`}>
                            {text || line}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-20 text-slate-400">
                  <i className="fas fa-search-minus text-4xl mb-4 opacity-20"></i>
                  <p className="font-medium">No results found for "{searchTerm}"</p>
                  <button 
                    onClick={() => setSearchTerm('')}
                    className="text-indigo-600 text-sm mt-2 font-bold hover:underline"
                  >
                    Clear search
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Right Column (4/12) - Sidebar Analysis */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Action Items */}
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold flex items-center text-indigo-600 gap-3">
                <i className="fas fa-check-circle"></i>
                Action Items
              </h3>
              <button 
                onClick={() => handleListItemAdd('actions')}
                className="text-xs font-bold text-indigo-400 hover:text-indigo-600 transition"
              >
                + Add
              </button>
            </div>
            <ul className="space-y-4">
              {editState.actions.map((action, i) => (
                <li key={i} className="group flex items-start gap-4 p-4 rounded-2xl bg-indigo-50/30 border border-indigo-50 hover:bg-indigo-50 transition-colors">
                  <div className="mt-1 w-5 h-5 rounded-md border-2 border-indigo-200 flex-shrink-0 flex items-center justify-center">
                    <i className="fas fa-check text-[10px] text-indigo-400"></i>
                  </div>
                  <div className="flex-1">
                    <input 
                      className="bg-transparent w-full text-sm font-semibold text-slate-700 leading-snug focus:outline-none focus:border-b border-indigo-200"
                      value={action}
                      onChange={(e) => handleListUpdate('actions', i, e.target.value)}
                    />
                  </div>
                  <button 
                    onClick={() => handleListItemDelete('actions', i)}
                    className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-400 transition"
                  >
                    <i className="fas fa-trash text-xs"></i>
                  </button>
                </li>
              ))}
              {editState.actions.length === 0 && (
                <p className="text-slate-400 text-sm italic py-4">No action items were identified.</p>
              )}
            </ul>
          </div>

          {/* Blockers */}
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold flex items-center text-red-600 gap-3">
                <i className="fas fa-exclamation-triangle"></i>
                Blockers
              </h3>
              <button 
                onClick={() => handleListItemAdd('blockers')}
                className="text-xs font-bold text-red-400 hover:text-red-600 transition"
              >
                + Add
              </button>
            </div>
            <ul className="space-y-3">
              {editState.blockers.map((blocker, i) => (
                <li key={i} className="group relative p-4 bg-red-50/50 text-red-800 rounded-2xl text-sm border-l-4 border-red-500 font-bold shadow-sm flex items-center gap-3">
                  <input 
                    className="bg-transparent flex-1 focus:outline-none"
                    value={blocker}
                    onChange={(e) => handleListUpdate('blockers', i, e.target.value)}
                  />
                  <button 
                    onClick={() => handleListItemDelete('blockers', i)}
                    className="opacity-0 group-hover:opacity-100 text-red-300 hover:text-red-600 transition"
                  >
                    <i className="fas fa-times"></i>
                  </button>
                </li>
              ))}
              {editState.blockers.length === 0 && (
                <p className="text-slate-400 text-sm italic py-4">No critical blockers found.</p>
              )}
            </ul>
          </div>

          {/* Key Ideas */}
          <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold flex items-center text-amber-600 gap-3">
                <i className="fas fa-lightbulb"></i>
                Key Ideas
              </h3>
              <button 
                onClick={() => handleListItemAdd('ideas')}
                className="text-xs font-bold text-amber-400 hover:text-amber-600 transition"
              >
                + Add
              </button>
            </div>
            <ul className="space-y-4">
              {editState.ideas.map((idea, i) => (
                <li key={i} className="group flex items-start gap-4 bg-amber-50/30 p-4 rounded-2xl border border-amber-50 hover:bg-amber-50 transition-colors">
                  <div className="w-2 h-2 rounded-full bg-amber-400 mt-2 flex-shrink-0"></div>
                  <div className="flex-1">
                    <input 
                      className="bg-transparent w-full text-sm text-slate-600 font-medium focus:outline-none"
                      value={idea}
                      onChange={(e) => handleListUpdate('ideas', i, e.target.value)}
                    />
                  </div>
                  <button 
                    onClick={() => handleListItemDelete('ideas', i)}
                    className="opacity-0 group-hover:opacity-100 text-amber-300 hover:text-red-400 transition"
                  >
                    <i className="fas fa-trash text-xs"></i>
                  </button>
                </li>
              ))}
              {editState.ideas.length === 0 && (
                <p className="text-slate-400 text-sm italic py-4">No specific key ideas extracted.</p>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MeetingDetails;
