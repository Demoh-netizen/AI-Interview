import { useEffect, useRef, useState } from "react";
import React from "react";
import LoadingOverlay from './components/LoadingOverlay';
import "./App.scss";
import { LiveAPIProvider } from "./contexts/LiveAPIContext";
import SidePanel from "./components/side-panel/SidePanel";
import ButtonPanel from "./components/togglebuttons/ButtonPanel";
import { Altair } from "./components/altair/Altair";
import ControlTray from "./components/control-tray/ControlTray";
import cn from "classnames";
import { useLiveAPIContext } from "./contexts/LiveAPIContext";
import { createInterviewInstructions, createSolverRoundInstructions } from "./config/systemInstructions/interviewer";
// import { createSolverRoundInstructions } from "./config/systemInstructions/interviewer";

import PermissionsGate from './components/permissions/PermissionsGate';
// import ChatWindow from "./components/chat/ChatWindow";
// +++ Import AudioRecorder +++
import { AudioRecorder } from "./lib/audio-recorder";
import { AudioStreamer } from "./lib/audio-streamer";
import Login from "./components/login/Login";
import { UserProvider, useUser } from './contexts/UserContext';
import QueryParamProvider from './contexts/QueryParamProvider';
import Reopen from './components/Reopen/Reopen';
import { useLiveAPI } from './hooks/use-live-api';
import Notepad from "./components/notepad/Notepad";
import ThankYouPage from "./components/Thankyou/ThankyouPage";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
  useNavigate
} from 'react-router-dom';

const API_KEY = process.env.REACT_APP_GEMINI_API_KEY as string;
if (typeof API_KEY !== "string") {
  throw new Error("set REACT_APP_GEMINI_API_KEY in .env");
}

const host = "generativelanguage.googleapis.com";
const uri = `wss://${host}/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent`;

// Timer Hook
function useTimer() {
  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setTime(prevTime => prevTime + 1);
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning]);

  const start = () => setIsRunning(true);
  const stop = () => setIsRunning(false);
  const reset = () => {
    setTime(0);
    setIsRunning(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return { time, isRunning, start, stop, reset, formatTime };
}

// Function to extract interview type from questionset
function extractInterviewType(questionset: string): string {
  if (!questionset) return "Interview";
  
  // Extract the folder name from the path
  // e.g., "software-engineering/Software Engineering set-1.json" -> "Software Engineering"
  const parts = questionset.split('/');
  if (parts.length > 1) {
    const folderName = parts[0];
    // Convert kebab-case to title case
    return folderName
      .split('-')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
  
  return "Interview";
}

// Component to configure global system instructions
function GlobalConfigProvider({ children }: { children: React.ReactNode }) {
  const { lockConfig } = useLiveAPIContext();
  const location = useLocation();
  const { questionset, project } = useUser();

  const [dynamicInstructions, setDynamicInstructions] = React.useState(createInterviewInstructions({
    title: "Default",
    prompt: "",
    questions: [],
    created_at: ""
  }));

  React.useEffect(() => {
  async function fetchQuestionSet() {
    const questionSetPath = questionset;
    if (questionSetPath) {
      try {
        // const baseUrl = process.env.REACT_APP_BACKEND_BASE_URL || '';
       const response = await fetch(`/question_set_files/${questionSetPath}?project=${project}`);
      //  const response = await fetch(`${baseUrl}/question_set_files/${questionSetPath}?project=${project}`);
        if (response.ok) {
          const questionSet = await response.json();
          let instructions;
          if (questionSetPath.toLowerCase().includes("solver-round")) {
            instructions = createSolverRoundInstructions(questionSet);
          } else {
            instructions = createInterviewInstructions(questionSet);
          }
          setDynamicInstructions(instructions);
          if (lockConfig) {
            lockConfig({
              model: "models/gemini-2.0-flash-exp",
              systemInstruction: instructions,
            });
          }
        } else {
          console.error('Failed to fetch question set:', response.statusText);
        }
      } catch (error) {
        console.error('Error fetching question set:', error);
      }
    } else {
      // fallback logic...
    }
  }
  fetchQuestionSet();
}, [questionset, project, lockConfig]);

  return <>{children}</>;
}

// Main application component


function AppContent() {
  // Clear session resumption handle on interview page load to start fresh
  useEffect(() => {
    localStorage.removeItem("sessionResumptionHandle");
    localStorage.removeItem("hasConnectedBefore");
    console.log("Cleared session resumption handle from localStorage on interview page load.");
  }, []);

  const [showLoadingOverlay, setShowLoadingOverlay] = useState(true);

  useEffect(() => {
    const hideTimer = setTimeout(() => {
      setShowLoadingOverlay(false);
    }, 5000);

    return () => {
      clearTimeout(hideTimer);
    };
  }, []);

  const videoRef = useRef<HTMLVideoElement>(null);
  const aiVideoRef = useRef<HTMLVideoElement>(null);
  const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
  const { username, project, questionset } = useUser();
  const [audioRecorder, setAudioRecorder] = useState<AudioRecorder | null>(null);
  const [audioStreamer] = useState(() => new AudioStreamer(new AudioContext()));
  const { connected, connect, disconnect, endUserTurn, completeInterview } = useLiveAPI({
    url: uri,
    apiKey: API_KEY,
  });
  const [view, setView] = useState<'video' | 'notepad'>('video');
  const controlTrayRef = useRef<any>(null); // Put this near videoRef, aiVideoRef, etc.

  // State to track when screen sharing with audio is ready
  const [screenSharingReady, setScreenSharingReady] = useState(false);

  // Timer functionality
  const { time, isRunning, start, stop, reset, formatTime } = useTimer();
  const [currentTime, setCurrentTime] = useState<string>("");
  // Get interview type from questionset
  const interviewType = extractInterviewType(questionset || "");

  // New state to track if interview has ended
  const [interviewEnded, setInterviewEnded] = useState(false);
  const reconnectIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const navigate = useNavigate();

  // Start timer when connected
  useEffect(() => {
    if (connected && !isRunning) {
      start();
    } else if (!connected && isRunning) {
      stop();
    }
  }, [connected, isRunning, start, stop]);

  useEffect(() => {
  const updateTime = () => {
    const now = new Date();
    const indiaTime = now.toLocaleTimeString("en-IN", {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
    setCurrentTime(indiaTime);
  };

  updateTime(); // initial call
  const interval = setInterval(updateTime, 1000);

  return () => clearInterval(interval);
}, []);


  // Use ControlTray's exposed methods to start/stop video recording
  useEffect(() => {
    let startRecordingTimeout: NodeJS.Timeout;

    // Start recording only when activeVideoStream is available
    if (controlTrayRef.current && controlTrayRef.current.startVideoRecording && videoStream) {
      startRecordingTimeout = setTimeout(() => {
        controlTrayRef.current.startVideoRecording();
        console.log("Started video recording via ControlTray.");
      }, 2000);
    } else {
      console.warn("ControlTray ref or startVideoRecording method not available or videoStream not ready.");
    }

    return () => {
      clearTimeout(startRecordingTimeout);
    };
  }, [videoStream]);

  // Track when screen sharing with audio is ready
  useEffect(() => {
    if (videoStream) {
      const hasVideo = videoStream.getVideoTracks().length > 0;
      const hasAudio = videoStream.getAudioTracks().length > 0;
      const isReady = hasVideo && hasAudio;
      
      console.log("🔍 Screen sharing stream analysis:", {
        hasVideo,
        hasAudio,
        isReady,
        videoTracks: videoStream.getVideoTracks().length,
        audioTracks: videoStream.getAudioTracks().length,
        status: isReady ? "✅ Ready for interview" : hasVideo ? "⚠️ Missing audio" : "❌ Missing video"
      });
      
      setScreenSharingReady(isReady);
      
      if (isReady) {
        console.log("🎉 Screen sharing with audio is now ready! Interview can begin.");
      } else if (hasVideo && !hasAudio) {
        console.log("⚠️ Screen sharing detected but no audio track. Please ensure tab audio is shared.");
      }
    } else {
      console.log("⏳ No video stream yet, waiting for screen sharing...");
      setScreenSharingReady(false);
    }
  }, [videoStream]);

  useEffect(() => {
    const handleInterviewEnd = async () => {
      setInterviewEnded(true);
      stop(); // Stop the timer when interview ends
      
      if (controlTrayRef.current && controlTrayRef.current.stopVideoRecording) {
        controlTrayRef.current.stopVideoRecording();
        console.log("Stopped video recording via ControlTray.");
      } else {
        console.warn("ControlTray ref or stopVideoRecording method not available.");
      }
      if (controlTrayRef.current && controlTrayRef.current.stopScreenSharing) {
      controlTrayRef.current.stopScreenSharing();
      console.log("Stopped screen sharing via ControlTray.");
    }


      if (completeInterview) {
        completeInterview();
      }
      console.log("Interview end detected. Stopping auto reconnect and clicking ControlTray button...");
      if (controlTrayRef.current) {
        controlTrayRef.current.clickConnectButton();
      }
      console.log("ControlTray button clicked.");

      setTimeout(() => navigate('/thankyou'), 7000);
    };

    window.addEventListener('interviewEnd', handleInterviewEnd);
    return () => window.removeEventListener('interviewEnd', handleInterviewEnd);
  }, [completeInterview, navigate, stop]);

  // New state to track current question index

  useEffect(() => {
    if (!audioRecorder && username) {
      const initializeRecorder = async () => {
        const recorder = new AudioRecorder();
        recorder.username = username;
        recorder.project = project;
        
        try {
          await recorder.init();
          setAudioRecorder(recorder);
          console.log("AudioRecorder initialized with VAD");
        } catch (error) {
          console.error("Failed to initialize AudioRecorder:", error);
        }
      };
      
      initializeRecorder();
    }
  }, [username, audioRecorder, project]);

  // Handle utteranceEnd events to call endUserTurn
  useEffect(() => {
    if (!audioRecorder) return;

    const handleUtteranceEnd = (data: any) => {
      console.log("Utterance ended, checking connection before calling endUserTurn");
      if (connected && endUserTurn) {
        console.log("Connection is active, calling endUserTurn");
        try {
          endUserTurn();
        } catch (error) {
          console.error("Error calling endUserTurn:", error);
        }
      } else {
        console.log("Connection not active or endUserTurn not available, skipping");
      }
    };

    audioRecorder.on("utteranceEnd", handleUtteranceEnd);

    return () => {
      audioRecorder.off("utteranceEnd", handleUtteranceEnd);
    };
  }, [audioRecorder, endUserTurn, connected]);

  useEffect(() => {
    if (connected) {
      connect();
    } else {
      disconnect();
    }
  }, [connected, connect, disconnect]);

  // Automatically click connect button only after screen sharing with audio is ready
  useEffect(() => {
    if (!screenSharingReady) {
      console.log("🚫 Connection blocked: Waiting for screen sharing with audio to be ready...");
      return;
    }

    console.log("✅ Screen sharing with audio is ready, starting connection timer...");
    const timer = setTimeout(() => {
      if (controlTrayRef.current) {
        controlTrayRef.current.clickConnectButton();
        console.log("🎬 ControlTray connect button clicked automatically after screen sharing with audio was ready.");
      }
    }, 2000); // Reduced from 5000ms to 2000ms since we're already waiting for screen sharing
    
    return () => clearTimeout(timer);
  }, [screenSharingReady]); // Changed dependency from [] to [screenSharingReady]

  // Cleanup VAD when component unmounts
  useEffect(() => {
    return () => {
      if (audioRecorder) {
        audioRecorder.destroy();
      }
    };
  }, [audioRecorder]);

  return (
    <GlobalConfigProvider>
      <div className="interview-screen">
        {showLoadingOverlay && <LoadingOverlay />}
        <div className="video-area">
          <Altair />

          {/* Screen sharing status overlay */}
          {!screenSharingReady && (
            <div 
              style={{
                position: 'absolute',
                top: '20px',
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'rgba(0, 0, 0, 0.8)',
                color: 'white',
                padding: '10px 20px',
                borderRadius: '8px',
                fontSize: '14px',
                fontWeight: 'bold',
                zIndex: 1000,
                textAlign: 'center'
              }}
            >
              {videoStream ? (
                <>
                  📺 Screen sharing active
                  <br />
                  <small>Please make sure to share tab audio for the interview to begin</small>
                </>
              ) : (
                <>
                  🖥️ Waiting for screen sharing permission
                  <br />
                  <small>Please share your screen and include tab audio</small>
                </>
              )}
            </div>
          )}

          {/* Always render the video */}
          <video
            className={cn("user-video", {
              hidden: view !== 'video' || !videoRef.current || !videoStream,
            })}
            ref={videoRef}
            autoPlay
            playsInline
          />

          {/* Timer and Interview Type below the video */}
<div className="interview-info-bar">
  <div className="live-time">{currentTime}</div>
  <div className="type"> | {interviewType} Interview</div>
</div>


          {/* Always render notepad */}
          <div className={cn("notepad-wrapper", { hidden: view !== 'notepad' })}>
            <Notepad />
          </div>
          <div 
            className="ai-video"
          />
        </div>

        <div className="transcript-areaa">
          <div className="side-panel-container">
            <SidePanel audioRecorder={audioRecorder!} />
          </div>
        </div>
        <ControlTray

          ref={controlTrayRef}
          videoRef={videoRef}
          supportsVideo={true}
          onVideoStreamChange={setVideoStream}
          audioRecorder={audioRecorder!}
          audioStreamer={audioStreamer}
          view={view} // ✅ Add this
  onChangeView={setView} //
        />
      </div>
    </GlobalConfigProvider>
  );
}

function AppWrapper() {
  return (
    <Router>
      <UserProvider>
        <QueryParamProvider>
          <App />
        </QueryParamProvider>
      </UserProvider>
    </Router>
  );
}

function App() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [completed, setCompleted] = useState(false);
  const navigate = useNavigate();

  const handleLoginSuccess = (userData: any) => {
    setLoggedIn(true);
    if (userData.status === "Completed") {
      setCompleted(true);
      navigate('/reopen' + window.location.search, { replace: true });
    } else {
      setCompleted(false);
      navigate('/permissions' + window.location.search, { replace: true });
    }
  };

  return (
    <Routes>
      {/* Login Page */}
      <Route
        path="/"
        element={
          loggedIn ? (
            completed ? (
              <Navigate to={`/reopen${window.location.search}`} replace />
            ) : (
              <Navigate to={`/permissions${window.location.search}`} replace />
            )
          ) : (
            <Login onLoginSuccess={handleLoginSuccess} />
          )
        }
      />

      {/* Permissions Page */}
      <Route
        path="/permissions"
        element={
          !loggedIn ? (
            <Navigate to={`/${window.location.search}`} replace />
          ) : permissionsGranted ? (
            <Navigate to={`/interview${window.location.search}`} replace />
          ) : (
            <PermissionsGate
              onAllGranted={() => setPermissionsGranted(true)}
              onConnect={() => console.log("PermissionsGate onConnect called")}
            />
          )
        }
      />

      {/* Interview Page */}
      <Route
        path="/interview"
        element={
          loggedIn && permissionsGranted ? (
            <LiveAPIProvider url={uri} apiKey={API_KEY}>
              <AppContent />
            </LiveAPIProvider>
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      {/* Reopen Page */}
      <Route
        path="/reopen"
        element={
          loggedIn && completed ? (
            <Reopen />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      {/* Thank You Page */}
      <Route
        path="/thankyou"
        element={<ThankYouPage />}
      />
    </Routes>
  );
}

export default AppWrapper;
export { App };