import React, { useEffect, useRef, useState } from 'react';
import { geminiLive } from '../services/geminiLiveService';
import { Contact } from '../types';

interface CallInterfaceProps {
  contact: Contact;
  onEndCall: () => void;
}

const CallInterface: React.FC<CallInterfaceProps> = ({ contact, onEndCall }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    let mounted = true;

    const startCall = async () => {
      try {
        // Setup local video for self-view
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { width: 1280, height: 720 }, 
            audio: false // Audio handled by service
        });
        streamRef.current = stream;
        
        if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play();
        }

        if (!mounted) return;

        // Connect to Gemini Live
        await geminiLive.connect(
          (text) => {
             // Optional: display captions if needed
          },
          (active) => {
            if (mounted) setIsConnected(active);
          },
          videoRef.current || undefined
        );

      } catch (err) {
        if (mounted) setError("Failed to access camera or connect to service.");
        console.error(err);
      }
    };

    startCall();

    return () => {
      mounted = false;
      geminiLive.disconnect();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const toggleMic = () => setMicOn(!micOn); // Logic would go deeper in real app
  const toggleCam = () => {
    setCameraOn(!cameraOn);
    if (streamRef.current) {
        streamRef.current.getVideoTracks().forEach(t => t.enabled = !cameraOn);
    }
  };

  return (
    <div className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center">
      {/* Background/Remote View Placeholder (Since AI has no video stream back yet) */}
      <div className="absolute inset-0 flex items-center justify-center opacity-30">
        <img src={contact.avatar} className="w-64 h-64 rounded-full animate-pulse" alt="Remote" />
      </div>

      <div className="relative z-10 text-center mb-8">
         <img src={contact.avatar} className="w-32 h-32 rounded-full mx-auto mb-4 border-4 border-emerald-500 shadow-lg" alt={contact.name} />
         <h2 className="text-2xl font-bold">{contact.name}</h2>
         <p className="text-emerald-400 mt-2">{isConnected ? "Connected • 04:20" : error ? error : "Connecting..."}</p>
         <p className="text-slate-400 text-sm mt-1">AI Video Call (Beta)</p>
      </div>

      {/* Self View */}
      <div className="absolute top-4 right-4 w-32 h-48 bg-gray-900 rounded-lg overflow-hidden border border-slate-700 shadow-xl">
        <video 
            ref={videoRef} 
            muted 
            className={`w-full h-full object-cover ${!cameraOn ? 'hidden' : ''}`} 
            playsInline
        />
        {!cameraOn && <div className="w-full h-full flex items-center justify-center text-slate-500 text-xs">Camera Off</div>}
      </div>

      {/* Controls */}
      <div className="absolute bottom-10 flex gap-6 bg-slate-900/80 p-6 rounded-3xl backdrop-blur-md">
         <button onClick={toggleMic} className={`p-4 rounded-full transition-all ${micOn ? 'bg-slate-700 hover:bg-slate-600' : 'bg-red-500 text-white'}`}>
            {micOn ? (
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
            ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="1" y1="1" x2="23" y2="23"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6"/><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
            )}
         </button>
         
         <button onClick={toggleCam} className={`p-4 rounded-full transition-all ${cameraOn ? 'bg-slate-700 hover:bg-slate-600' : 'bg-red-500 text-white'}`}>
             {cameraOn ? (
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2" ry="2"/></svg>
             ) : (
                 <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
             )}
         </button>

         <button onClick={onEndCall} className="p-4 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-900/50 transform hover:scale-110 transition-all">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/></svg>
         </button>
      </div>
    </div>
  );
};

export default CallInterface;