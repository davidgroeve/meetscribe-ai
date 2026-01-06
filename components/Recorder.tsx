import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../utils/audioUtils';
import { generateMeetingSummary } from '../services/geminiService';
import { Meeting } from '../types';

interface RecorderProps {
  initialTitle?: string;
  onSave: (meeting: Meeting) => void;
  onCancel: () => void;
}

const Recorder: React.FC<RecorderProps> = ({ initialTitle = 'New Meeting', onSave, onCancel }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meetingTitle, setMeetingTitle] = useState(initialTitle);
  const [transcript, setTranscript] = useState<string[]>([]);
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [startTime, setStartTime] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const monitorIntervalRef = useRef<number | null>(null);
  
  const lastSavedPixelData = useRef<Uint8ClampedArray | null>(null);
  const lastCaptureTime = useRef<number>(0);
  const stabilityCounter = useRef<number>(0);
  const isTransitioning = useRef<boolean>(false);

  useEffect(() => {
    setMeetingTitle(initialTitle);
  }, [initialTitle]);

  const stopCapture = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    if (monitorIntervalRef.current) {
      window.clearInterval(monitorIntervalRef.current);
    }
    if (sessionRef.current) {
      sessionRef.current.close();
    }
    setIsRecording(false);
  }, []);

  /**
   * Enhanced Scene Change Detection
   * Uses a weighted center-focus approach and stability detection
   */
  const detectSceneChange = useCallback(() => {
    if (!videoRef.current || !analysisCanvasRef.current) return 'none';
    
    const video = videoRef.current;
    const canvas = analysisCanvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    
    if (!ctx) return 'none';

    // Slightly higher resolution for analysis to detect text blocks (slides)
    canvas.width = 128;
    canvas.height = 128;
    ctx.drawImage(video, 0, 0, 128, 128);
    
    const currentData = ctx.getImageData(0, 0, 128, 128).data;
    
    if (!lastSavedPixelData.current) {
      lastSavedPixelData.current = currentData;
      return 'capture'; // First frame is always a capture
    }

    let weightedDiff = 0;
    const threshold = 35; // Sensitivity to color change
    
    // Compare pixels with center weighting (slides/main content usually center-aligned)
    for (let i = 0; i < currentData.length; i += 16) {
      const pixelIdx = i / 4;
      const x = pixelIdx % 128;
      const y = Math.floor(pixelIdx / 128);
      
      // Calculate weight based on distance from center (0.5 to 1.5)
      const distFromCenter = Math.sqrt(Math.pow(x - 64, 2) + Math.pow(y - 64, 2));
      const weight = 1.5 - (distFromCenter / 90); 

      const rDiff = Math.abs(currentData[i] - lastSavedPixelData.current[i]);
      const gDiff = Math.abs(currentData[i + 1] - lastSavedPixelData.current[i + 1]);
      const bDiff = Math.abs(currentData[i + 2] - lastSavedPixelData.current[i + 2]);
      
      if (rDiff + gDiff + bDiff > threshold) {
        weightedDiff += weight;
      }
    }

    const totalSampled = currentData.length / 16;
    const changeRatio = weightedDiff / totalSampled;
    
    // threshold for "significant movement" (transitions, mouse moving, video)
    const movementThreshold = 0.08; 
    // threshold for "major scene shift" (new slide, screen share start)
    const majorShiftThreshold = 0.25;

    if (changeRatio > majorShiftThreshold) {
      // Immediate major change (like a hard cut)
      lastSavedPixelData.current = currentData;
      lastCaptureTime.current = Date.now();
      stabilityCounter.current = 0;
      isTransitioning.current = false;
      return 'capture';
    } else if (changeRatio > movementThreshold) {
      // Movement detected, entering "transition state"
      // We don't capture yet, we wait for things to settle
      isTransitioning.current = true;
      stabilityCounter.current = 0;
      return 'none';
    } else if (isTransitioning.current) {
      // We were transitioning, but now it's stable
      stabilityCounter.current++;
      if (stabilityCounter.current >= 2) { // 2 cycles of stability (4 seconds)
        isTransitioning.current = false;
        stabilityCounter.current = 0;
        lastSavedPixelData.current = currentData;
        lastCaptureTime.current = Date.now();
        return 'capture';
      }
    }

    // Force periodic capture (every 3 minutes)
    const timeSinceLastCapture = Date.now() - lastCaptureTime.current;
    if (timeSinceLastCapture > 180000) { 
      lastSavedPixelData.current = currentData;
      lastCaptureTime.current = Date.now();
      return 'capture';
    }

    return 'none';
  }, []);

  const captureFrame = useCallback((force = false) => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      
      const changeType = detectSceneChange();
      
      if (changeType === 'capture' || force) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          setScreenshots(prev => {
            // Increased limit to 20 for more visual detail in longer meetings
            const updated = [...prev, dataUrl];
            return updated.slice(-20);
          });
          return dataUrl;
        }
      }
    }
    return null;
  }, [detectSceneChange]);

  const startCapture = async () => {
    setError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        throw new Error("Screen capture is not supported by this browser.");
      }

      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" },
        audio: true
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      stream.getVideoTracks()[0].onended = () => {
        if (isRecording) handleFinish();
      };

      setStartTime(Date.now());
      setIsRecording(true);
      lastCaptureTime.current = Date.now();
      stabilityCounter.current = 0;
      isTransitioning.current = false;

      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = inputCtx;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        callbacks: {
          onopen: () => {
            navigator.mediaDevices.getUserMedia({ audio: true }).then(micStream => {
              const source = inputCtx.createMediaStreamSource(micStream);
              const processor = inputCtx.createScriptProcessor(4096, 1, 1);
              processor.onaudioprocess = (e) => {
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = createBlob(inputData);
                sessionPromise.then(session => session.sendRealtimeInput({ media: pcmBlob }));
              };
              source.connect(processor);
              processor.connect(inputCtx.destination);
            }).catch(err => console.warn("Mic access denied", err));
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.outputTranscription) {
              setTranscript(prev => [...prev, `AI: ${message.serverContent!.outputTranscription!.text}`]);
            } else if (message.serverContent?.inputTranscription) {
              setTranscript(prev => [...prev, `You: ${message.serverContent!.inputTranscription!.text}`]);
            }
          },
          onerror: (e) => console.error('Gemini error:', e),
        },
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: `You are a professional meeting assistant recording "${meetingTitle}". Monitor the conversation and visual cues to help provide a detailed summary.`
        }
      });

      sessionRef.current = await sessionPromise;

      // Smart Monitor: Checks every 2 seconds for high responsiveness to changes
      monitorIntervalRef.current = window.setInterval(() => {
        const frame = captureFrame();
        
        // Pulse context to AI every ~15s or on major highlights
        const timeSinceLastPulse = Date.now() - lastCaptureTime.current;
        if (timeSinceLastPulse > 15000 || frame) {
          const frameToSend = frame || (videoRef.current && canvasRef.current ? canvasRef.current.toDataURL('image/jpeg', 0.5) : null);
          if (frameToSend) {
            sessionPromise.then(session => {
              session.sendRealtimeInput({
                media: { data: frameToSend.split(',')[1], mimeType: 'image/jpeg' }
              });
            });
          }
        }
      }, 2000);

    } catch (err: any) {
      console.error("Failed to start capture:", err);
      setError(err.message || "An error occurred while trying to capture the screen.");
      setIsRecording(false);
    }
  };

  const handleFinish = async () => {
    setIsProcessing(true);
    stopCapture();
    
    // Capture final state
    captureFrame(true);
    
    const summaryData = await generateMeetingSummary(transcript, screenshots);
    
    const durationMs = Date.now() - (startTime || Date.now());
    const durationMin = Math.floor(durationMs / 60000);
    const durationSec = Math.floor((durationMs % 60000) / 1000);

    const newMeeting: Meeting = {
      id: crypto.randomUUID(),
      title: meetingTitle,
      date: Date.now(),
      duration: `${durationMin}m ${durationSec}s`,
      transcript,
      summary: summaryData.summary,
      actions: summaryData.actions,
      blockers: summaryData.blockers,
      ideas: summaryData.ideas,
      screenshots
    };

    onSave(newMeeting);
    setIsProcessing(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {error && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
          <i className="fas fa-exclamation-circle text-red-500 mt-1"></i>
          <div className="flex-1">
            <h4 className="text-red-800 font-bold text-sm">Recording Error</h4>
            <p className="text-red-700 text-xs mt-1">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-4">
            <div className={`w-3 h-3 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-slate-300'}`}></div>
            <input 
              value={meetingTitle}
              onChange={(e) => setMeetingTitle(e.target.value)}
              className="bg-transparent text-xl font-bold focus:outline-none border-b border-transparent focus:border-indigo-400 min-w-[300px]"
              placeholder="Meeting Title"
              disabled={isRecording}
            />
          </div>
          <div className="flex gap-2">
            {!isRecording && !isProcessing && (
              <button 
                onClick={startCapture}
                className="bg-indigo-600 text-white px-6 py-2 rounded-full font-medium hover:bg-indigo-700 transition"
              >
                Start Recording
              </button>
            )}
            {isRecording && (
              <button 
                onClick={handleFinish}
                className="bg-red-600 text-white px-6 py-2 rounded-full font-medium hover:bg-red-700 transition"
              >
                End & Process
              </button>
            )}
            <button 
              onClick={onCancel}
              className="px-6 py-2 rounded-full font-medium border border-slate-300 hover:bg-slate-100 transition"
            >
              Cancel
            </button>
          </div>
        </div>

        <div className="relative aspect-video bg-slate-900 overflow-hidden flex items-center justify-center">
          {!isRecording && !isProcessing && (
            <div className="text-center p-8 text-slate-400">
              <i className="fas fa-desktop text-6xl mb-4"></i>
              <p>Click "Start Recording" and select the Google Meet tab.</p>
              <div className="mt-4 flex flex-col items-center gap-2">
                <span className="text-xs bg-indigo-500/20 text-indigo-300 px-3 py-1 rounded-full border border-indigo-500/30">
                  <i className="fas fa-magic mr-2"></i> Stability-Aware Scene Detection
                </span>
              </div>
            </div>
          )}
          {isProcessing && (
            <div className="absolute inset-0 z-10 bg-slate-900/80 flex flex-col items-center justify-center text-white p-8 text-center">
              <div className="w-12 h-12 border-4 border-indigo-400 border-t-transparent rounded-full animate-spin mb-4"></div>
              <h3 className="text-xl font-semibold">Summarizing meeting highlights...</h3>
              <p className="text-slate-400 mt-2 max-w-xs">Analyzing {screenshots.length} visual key moments and conversation transcript.</p>
            </div>
          )}
          <video 
            ref={videoRef} 
            autoPlay 
            muted 
            className={`w-full h-full object-contain ${isRecording ? 'block' : 'hidden'}`}
          />
          <canvas ref={canvasRef} className="hidden" />
          <canvas ref={analysisCanvasRef} className="hidden" />
        </div>

        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">Live Transcription</h3>
            <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase">
              <i className="fas fa-camera text-indigo-400"></i>
              <span>{screenshots.length} Highlights Captured</span>
            </div>
          </div>
          <div className="bg-slate-50 rounded-xl p-4 h-48 overflow-y-auto space-y-2 text-sm custom-scrollbar">
            {transcript.length === 0 ? (
              <p className="text-slate-400 italic">Listening for conversation...</p>
            ) : (
              transcript.map((line, idx) => (
                <p key={idx} className={line.startsWith('AI:') ? 'text-indigo-600 font-medium' : 'text-slate-700'}>
                  {line}
                </p>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Recorder;