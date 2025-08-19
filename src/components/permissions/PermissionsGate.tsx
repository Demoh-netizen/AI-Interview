import React, { useState, useEffect, useRef } from 'react';
import './permissions-gate.scss';
import { useNavigate } from 'react-router-dom';
import {  useLocation } from 'react-router-dom';


type PermissionsGateProps = {
  onAllGranted: () => void;
  onConnect: () => void;
};

export default function PermissionsGate({ onAllGranted, onConnect }: PermissionsGateProps) {
  const [camGranted, setCamGranted] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [allGranted, setAllGranted] = useState(false);
  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const location = useLocation();
  // Handle permissions request
  const handlePermission = async (
    request: () => Promise<MediaStream>,
    setState: (value: boolean) => void,
    label: string
  ) => {
    try {
      setLoading(label);
      const stream = await request();
      if (stream) {
        setState(true);
        setError(null);
        // Enable all tracks
        stream.getTracks().forEach(track => (track.enabled = true));
        
        // If this is camera permission and we have video ref, set up preview
        if (label === 'Camera' && videoRef.current) {
          setPreviewStream(stream);
          videoRef.current.srcObject = stream;
        }
      }
    } catch (err) {
      setError(label + " permission denied.");
      console.error(`${label} permission error:`, err);
    } finally {
      setLoading(null);
    }
  };

  useEffect(() => {
    if (camGranted && micGranted) {
      setAllGranted(true);
    }
  }, [camGranted, micGranted]);

  // Clean up streams when component unmounts
  useEffect(() => {
    return () => {
      if (previewStream) {
        previewStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [previewStream]);

  // Handler for "Use microphone and camera" button
  const requestAllPermissions = async () => {
    // Request camera first to show preview
    await handlePermission(() => navigator.mediaDevices.getUserMedia({ video: true }), setCamGranted, 'Camera');
    // Then request microphone
    await handlePermission(() => navigator.mediaDevices.getUserMedia({ audio: true }), setMicGranted, 'Microphone');
  };

  // Handler for "Start interview" button
  const startInterview = () => {
    // Check if permissions are granted before starting
    if (camGranted && micGranted) {
      // Stop preview stream before navigating
      if (previewStream) {
        previewStream.getTracks().forEach(track => track.stop());
      }
      onAllGranted();
      onConnect();
      // Preserve query params when navigating to /interview
      navigate(`/interview${location.search}`);
    } else {
      // If permissions missing, show modal again
      setAllGranted(false);
      setError("Please grant camera and microphone permissions to continue.");
    }
  };

  return (
    <div className="permissions-welcome-screen">
      <div className="welcome-content">
        <div className="welcome-header">
          <img src={process.env.PUBLIC_URL + '/Logo on White BG.svg'} alt="happierAI Logo" style={{ height: '50px', objectFit: 'contain' }} />
        </div>
        
        <div className="main-content">
          <div className="video-preview">
            <video 
              ref={videoRef}
              autoPlay 
              muted 
              playsInline 
              className="preview-video"
            />
            {!camGranted && (
              <div className="video-placeholder">
                <div className="camera-icon">📹</div>
                <p>Camera preview will appear here</p>
              </div>
            )}
          </div>
          
          <div className="instructions">
           <h3 className="welcome-text">
            Hi👋<br />Welcome to your interview with happierAI</h3>
            <h2 className="what-to-expect-title">What to Expect</h2>
            <ul className="what-to-expect-list">
              <li>A live transcript will appear as you speak</li>
              <li>You can use the built-in notepad if you need</li>
              <li>You can only give the interview once</li>
              <li>The interview takes around 30 minutes</li>
            </ul>
            
            {error && <p className="error-msg">{error}</p>}
            
            <button 
              className="btn-primary" 
              onClick={startInterview}
              disabled={!allGranted}
            >
              {allGranted ? 'Start interview' : 'Grant permissions first'}
            </button>
          </div>
        </div>
      </div>

      {!allGranted && (
        <div className="permissions-gate-modal">
          <div className="modal-content">
            <h2>Grant access</h2>
            <div className="illustration">
              <div className="permission-icons">
                <span className="icon">🎥</span>
                <span className="icon">🎤</span>
              </div>
            </div>
            <p className="description">
              Allow access to your microphone and camera
            </p>
            <p className="sub-description">
              To proceed with the interview, we need permission to use your microphone and camera. This is essential for recording your responses — you won't be able to start the interview without it.
            </p>
            {error && <p className="error-msg">{error}</p>}
            <button
              className="btn-primary"
              onClick={requestAllPermissions}
              disabled={loading !== null}
            >
              {loading ? `Requesting ${loading}...` : 'Use microphone and camera'}
            </button>
            
            <div className="permission-status">
              <div className={`status-item ${camGranted ? 'granted' : 'pending'}`}>
                📹 Camera: {camGranted ? '✅ Granted' : '⏳ Pending'}
              </div>
              <div className={`status-item ${micGranted ? 'granted' : 'pending'}`}>
                🎤 Microphone: {micGranted ? '✅ Granted' : '⏳ Pending'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}