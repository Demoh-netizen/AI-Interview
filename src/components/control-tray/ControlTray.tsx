import React, {
  forwardRef,
  useImperativeHandle,
  useEffect,
  useRef,
  useState,
  memo,
  ReactNode,
  RefObject,
} from "react";
import cn from "classnames";
import ButtonPanel from "../../components/togglebuttons/ButtonPanel";
import { useWebcam } from "../../hooks/use-webcam";
import { useScreenCapture } from "../../hooks/use-screen-capture"; // Restored for screen recording
import { AudioRecorder } from "../../lib/audio-recorder";
import { AudioStreamer } from "../../lib/audio-streamer";
import { useLiveAPIContext } from "../../contexts/LiveAPIContext";
import { useUser } from "../../contexts/UserContext";
import AudioPulse from "../audio-pulse/AudioPulse";
import "./control-tray.scss";

function base64EncodeUtf8(str: string): string {
  return btoa(unescape(encodeURIComponent(str)));
}

export type ControlTrayProps = {
  videoRef: RefObject<HTMLVideoElement>;
  children?: ReactNode;
  supportsVideo: boolean;
  onVideoStreamChange?: (stream: MediaStream | null) => void;
  audioRecorder: AudioRecorder;
  audioStreamer: AudioStreamer;
  view: 'video' | 'notepad';
  onChangeView: (view: 'video' | 'notepad') => void;
};

const ControlTray = forwardRef(function ControlTray(
  {
    videoRef,
    children,
    onVideoStreamChange = () => {},
    supportsVideo,
    audioRecorder,
    audioStreamer,
    view,
    onChangeView
  }: ControlTrayProps,
  ref
) {
  const screenCapture = useScreenCapture(); // For recording
  const webcam = useWebcam(); // For displaying user video
  const { username, project } = useUser();
  const {
    client,
    connected,
    connect,
    disconnect,
    volume,
    gazeAversionCount,
  } = useLiveAPIContext();

  const [activeVideoStream, setActiveVideoStream] = useState<MediaStream | null>(null);
  const [userDisplayStream, setUserDisplayStream] = useState<MediaStream | null>(null);
  const [inVolume, setInVolume] = useState(0);
  const muted = false;

  // State to track screen sharing readiness
  const [screenSharingStatus, setScreenSharingStatus] = useState<'pending' | 'video-only' | 'ready'>('pending');
  // Gate realtime audio to model using VAD utterance state
  const isUserSpeakingRef = useRef<boolean>(false);

  const renderCanvasRef = useRef<HTMLCanvasElement>(null);
  const connectButtonRef = useRef<HTMLButtonElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [cheatCount, setCheatCount] = useState(0);

  const continuousMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const continuousRecordedChunksRef = useRef<Blob[]>([]);
  
  // Chunked recording for 32MB limit
  const videoChunksRef = useRef<Blob[]>([]);
  const currentChunkSizeRef = useRef<number>(0);
  const maxChunkSize = 30 * 1024 * 1024; // 30MB limit (keeping 2MB buffer)
  const chunkCountRef = useRef<number>(0);

  // Merge video chunks efficiently
  const mergeVideoChunks = async (chunks: Blob[]): Promise<Blob> => {
    console.log(`🔄 Merging ${chunks.length} video chunks...`);
    
    // If only one chunk, return it directly
    if (chunks.length === 1) {
      return chunks[0];
    }
    
    // Simple blob concatenation for WebM format
    const mergedBlob = new Blob(chunks, { type: "video/webm" });
    console.log(`✅ Merged video size: ${(mergedBlob.size / 1024 / 1024).toFixed(2)}MB`);
    
    return mergedBlob;
  };

  // Check if we need to start a new chunk
  const shouldStartNewChunk = (currentSize: number, newDataSize: number): boolean => {
    return (currentSize + newDataSize) > maxChunkSize;
  };

  // Audio context and mixed audio stream refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const microphoneStreamRef = useRef<MediaStream | null>(null);

  // Debug audio setup
  const debugAudioSetup = () => {
    console.log("=== AUDIO DEBUG INFO ===");
    console.log("AudioRecorder exists:", !!audioRecorder);
    console.log("AudioRecorder stream:", audioRecorder?.stream);
    console.log("AudioRecorder stream audio tracks:", audioRecorder?.stream?.getAudioTracks());
    console.log("Active video stream:", activeVideoStream);
    console.log("Active video stream audio tracks:", activeVideoStream?.getAudioTracks());
    console.log("Microphone stream:", microphoneStreamRef.current);
    console.log("Microphone stream audio tracks:", microphoneStreamRef.current?.getAudioTracks());
    console.log("========================");
  };

  // Get microphone stream directly
  useEffect(() => {
    const getMicrophoneStream = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            sampleRate: 44100,
          },
        });
        microphoneStreamRef.current = stream;
        console.log("✅ Got microphone stream:", stream);
        console.log("Microphone audio tracks:", stream.getAudioTracks());
        debugAudioSetup();
      } catch (error) {
        console.error("❌ Failed to get microphone stream:", error);
      }
    };

    getMicrophoneStream();

    return () => {
      if (microphoneStreamRef.current) {
        microphoneStreamRef.current.getTracks().forEach(track => track.stop());
        microphoneStreamRef.current = null;
      }
    };
  }, []);

  // Combine screen capture video and audio with microphone audio using Web Audio API
  const getCombinedStreamWithMicrophone = () => {
    if (!activeVideoStream) {
      console.warn("❌ No active video stream (screen capture) available");
      return null;
    }
    if (!microphoneStreamRef.current) {
      console.warn("❌ No microphone stream available");
      return null;
    }

    // Use a new AudioContext for mixing
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const mixedAudioDestination = audioCtx.createMediaStreamDestination();

    let hasScreenAudio = false;
    // Add AI audio from screen capture stream if it exists
    if (activeVideoStream.getAudioTracks().length > 0) {
      const screenAudioSource = audioCtx.createMediaStreamSource(activeVideoStream);
      screenAudioSource.connect(mixedAudioDestination);
      hasScreenAudio = true;
      console.log("✅ Added AI audio track from screen capture to the mix");
    } else {
      console.warn("⚠️ No audio track found in the screen capture stream (AI audio might be missing).");
    }

    // Add user audio from microphone stream
    const micSource = audioCtx.createMediaStreamSource(microphoneStreamRef.current);
    micSource.connect(mixedAudioDestination);
    console.log("✅ Added microphone audio track to the mix");

    // Get the single mixed audio track
    const mixedAudioTrack = mixedAudioDestination.stream.getAudioTracks()[0];

    // Get the video track from the screen capture
    const screenVideoTrack = activeVideoStream.getVideoTracks()[0];

    // Create the final combined stream
    const finalStream = new MediaStream([screenVideoTrack, mixedAudioTrack]);

    console.log("🎬 Final combined stream created:", {
      videoTracks: finalStream.getVideoTracks().length,
      audioTracks: finalStream.getAudioTracks().length,
      note: `Screen video + Mixed audio (AI: ${hasScreenAudio}, Mic: true)`
    });

    return finalStream;
  };

  // Test audio recording function
  const testAudioRecording = async () => {
    console.log("🧪 Testing audio recording...");
    
    const testStream = getCombinedStreamWithMicrophone();
    if (!testStream) {
      console.error("❌ No test stream available");
      return;
    }

    try {
      const recorder = new MediaRecorder(testStream, {
        mimeType: "video/webm;codecs=vp8,opus"
      });
      
      const chunks: Blob[] = [];
      
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
          console.log("📦 Recorded chunk size:", event.data.size);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "video/webm" });
        console.log("🎬 Test recording complete. Blob size:", blob.size);
        
        // Create a temporary download link to test the recording
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `test-recording-${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
      };

      recorder.start();
      console.log("🔴 Test recording started");
      
      setTimeout(() => {
        recorder.stop();
        console.log("⏹️ Test recording stopped");
      }, 5000);
      
    } catch (error) {
      console.error("❌ Test recording failed:", error);
    }
  };

  // ✅ SINGLE useImperativeHandle block
  useImperativeHandle(ref, () => ({
    clickConnectButton: () => {
      connectButtonRef.current?.click();
    },
    testAudioRecording: testAudioRecording,
    debugAudioSetup: debugAudioSetup,
    startVideoRecording: () => {
      const combinedStream = getCombinedStreamWithMicrophone();
      if (!combinedStream) {
        console.warn("❌ No combined media stream available for recording.");
        return;
      }

      const videoTracks = combinedStream.getVideoTracks();
      const audioTracks = combinedStream.getAudioTracks();
      
      console.log("🎬 Starting chunked recording with:", {
        videoTracks: videoTracks.length,
        audioTracks: audioTracks.length
      });

      if (videoTracks.length === 0) {
        console.warn("❌ No video tracks in combined stream");
        return;
      }
      
      if (audioTracks.length === 0) {
        console.warn("⚠️ No audio tracks in combined stream - video will be recorded without audio");
      }

      try {
        // Reset chunk tracking
        continuousRecordedChunksRef.current = [];
        videoChunksRef.current = [];
        currentChunkSizeRef.current = 0;
        chunkCountRef.current = 0;
        
        // Try different MIME types for better compatibility
        const supportedTypes = [
          "video/webm;codecs=vp8,opus",
          "video/webm;codecs=vp9,opus", 
          "video/webm;codecs=h264,opus",
          "video/webm;codecs=vp8",
          "video/webm"
        ];

        let mimeType = "video/webm";
        for (const type of supportedTypes) {
          if (MediaRecorder.isTypeSupported(type)) {
            mimeType = type;
            break;
          }
        }

        console.log("🎬 Using MIME type:", mimeType);

        const options = { 
          mimeType,
          videoBitsPerSecond: 1000000, // 1 Mbps - reduced for smaller file size
          audioBitsPerSecond: 128000   // 128 kbps
        };
        const mediaRecorder = new MediaRecorder(combinedStream, options);
        continuousMediaRecorderRef.current = mediaRecorder;

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            console.log("📦 Recorded chunk:", event.data.size, "bytes");
            
            // Check if adding this chunk would exceed the limit
            if (shouldStartNewChunk(currentChunkSizeRef.current, event.data.size)) {
              // Create a blob from current chunks and add to video chunks
              if (continuousRecordedChunksRef.current.length > 0) {
                const chunkBlob = new Blob(continuousRecordedChunksRef.current, { type: mimeType });
                videoChunksRef.current.push(chunkBlob);
                chunkCountRef.current++;
                
                console.log(`� Completed chunk ${chunkCountRef.current}: ${(chunkBlob.size / 1024 / 1024).toFixed(2)}MB`);
                
                // Reset for next chunk
                continuousRecordedChunksRef.current = [];
                currentChunkSizeRef.current = 0;
              }
            }
            
            // Add the current data
            continuousRecordedChunksRef.current.push(event.data);
            currentChunkSizeRef.current += event.data.size;
          }
        };

        mediaRecorder.onerror = (event) => {
          console.error("❌ MediaRecorder error:", event);
        };

        mediaRecorder.onstart = () => {
          console.log("🔴 Chunked recording started successfully");
        };

        mediaRecorder.onstop = () => {
          console.log("⏹️ Chunked recording stopped");
        };

        // Record in smaller time slices to enable better chunking
        mediaRecorder.start(500); // Record in 500ms chunks for better control
        console.log("🎬 Started chunked video recording with size limits");
      } catch (error) {
        console.error("❌ Error starting chunked video recording:", error);
      }
    },
    stopVideoRecording: async () => {
      if (
        continuousMediaRecorderRef.current &&
        continuousMediaRecorderRef.current.state !== "inactive"
      ) {
        return new Promise<void>((resolve) => {
          const recorder = continuousMediaRecorderRef.current!;
          
          recorder.addEventListener("stop", async () => {
            try {
              // Add any remaining chunks to the final video chunks
              if (continuousRecordedChunksRef.current.length > 0) {
                const finalChunkBlob = new Blob(continuousRecordedChunksRef.current, {
                  type: "video/webm",
                });
                videoChunksRef.current.push(finalChunkBlob);
                chunkCountRef.current++;
                
                console.log(`📁 Final chunk ${chunkCountRef.current}: ${(finalChunkBlob.size / 1024 / 1024).toFixed(2)}MB`);
              }
              
              console.log(`🎬 Total chunks created: ${videoChunksRef.current.length}`);
              
              // Merge all chunks into a single video
              const mergedBlob = await mergeVideoChunks(videoChunksRef.current);
              
              console.log("🎬 Final merged recording blob size:", (mergedBlob.size / 1024 / 1024).toFixed(2), "MB");
              
              if (mergedBlob.size === 0) {
                console.warn("❌ Merged video blob is empty, skipping upload.");
                resolve();
                return;
              }
              
              // Check if the final merged video is still within limits
              if (mergedBlob.size > (32 * 1024 * 1024)) {
                console.warn("⚠️ Final merged video exceeds 32MB limit. Size:", (mergedBlob.size / 1024 / 1024).toFixed(2), "MB");
                // You could implement additional compression here if needed
              }

              const formData = new FormData();
              formData.append("video", mergedBlob, `user-video-${Date.now()}.webm`);
              formData.append("username", username || "unknown_user");
              formData.append("project", project || "default_project");

              const response = await fetch("https://happierwork-ai-stages.el.r.appspot.com//upload-video", {
                method: "POST",
                body: formData,
              });

              if (response.ok) {
                console.log("✅ User video uploaded successfully.");
              } else {
                console.error("❌ Failed to upload user video:", response.statusText);
              }
            } catch (error) {
              console.error("❌ Error processing and uploading user video:", error);
            } finally {
              // Clean up
              videoChunksRef.current = [];
              continuousRecordedChunksRef.current = [];
              currentChunkSizeRef.current = 0;
              chunkCountRef.current = 0;
            }
            
            resolve();
          }, { once: true });

          recorder.stop();
          console.log("⏹️ Stopped chunked video recording.");
        });
      }
    },
    stopScreenSharing: () => {
    if (screenCapture && screenCapture.isStreaming) {
      screenCapture.stop();
      console.log("Screen sharing stopped programmatically.");
    }
  },
  }));

  useEffect(() => {
    if (!connected && connectButtonRef.current) {
      connectButtonRef.current.focus();
    }
  }, [connected]);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--volume",
      `${Math.max(5, Math.min(inVolume * 200, 8))}px`
    );
  }, [inVolume]);

  useEffect(() => {
    const onData = (base64: string) => {
      // Only stream audio to the model while VAD indicates the user is speaking
      if (!isUserSpeakingRef.current) return;
      client.sendRealtimeInput([
        {
          mimeType: "audio/pcm;rate=16000",
          data: base64,
        },
      ]);
    };

    const onUtteranceStart = () => {
      isUserSpeakingRef.current = true;
    };
    const onUtteranceEnd = () => {
      isUserSpeakingRef.current = false;
    };

    if (connected && !muted && audioRecorder) {
      audioRecorder
        .on("data", onData)
        .on("volume", setInVolume)
        .on("utteranceStart", onUtteranceStart)
        .on("utteranceEnd", onUtteranceEnd)
        .start();
    } else {
      audioRecorder?.stop();
      isUserSpeakingRef.current = false;
    }

    return () => {
      audioRecorder?.off("data", onData)
        .off("volume", setInVolume)
        .off("utteranceStart", onUtteranceStart)
        .off("utteranceEnd", onUtteranceEnd);
    };
  }, [connected, client, muted, audioRecorder]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = userDisplayStream; // Display webcam stream
    }

    const sendCheatCountToBackend = async () => {
      if (!username || !project) return;
      try {
        const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
        await fetch(`${BACKEND_URL}/cheat-detection`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username,
            project,
            gazeAversionCount: cheatCount,
          }),
        });
      } catch (err) {
        console.error("Error sending cheat detection count:", err);
      }
    };

    const analyzeVideoChunk = async (videoBlob: Blob) => {
      const reader = new FileReader();
      reader.readAsDataURL(videoBlob);
      reader.onloadend = async () => {
        if (typeof reader.result !== "string") return;
        const base64Video = reader.result.split(",")[1];

        const GEMINI_API_KEY_FOR_VIDEO = "AIzaSyAZ-t2u5V9yqMRkBUu_oOwnHEtPRE7oFc4";
        const GEMINI_VIDEO_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro-latest:generateContent?key=${GEMINI_API_KEY_FOR_VIDEO}`;

        const requestBody = {
          contents: [
            {
              parts: [
                {
                  text: "Analyze this video clip from a job interview. Is there any indication of a mobile phone being used or another person appearing in the video? Answer ONLY with the word 'YES' or 'NO'.",
                },
                {
                  inline_data: {
                    mime_type: "video/webm",
                    data: base64Video,
                  },
                },
              ],
            },
          ],
        };

        try {
          const response = await fetch(GEMINI_VIDEO_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(requestBody),
          });
          const result = await response.json();
          const answer = result.candidates[0]?.content?.parts[0]?.text || "NO";
          console.log("Video Model Analysis Result:", answer);
          if (answer.trim().toUpperCase() === "YES") {
            setCheatCount((prev) => prev + 1);
          }
        } catch (error) {
          console.error("Error analyzing video chunk:", error);
        }
      };
    };

    const intervalId = setInterval(() => {
      if (!connected || !activeVideoStream) return;

      try {
        // Use the same combined stream logic for analysis recording
        const combinedStream = getCombinedStreamWithMicrophone();
        if (!combinedStream) return;

        const recorder = new MediaRecorder(combinedStream, {
          mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus") 
            ? "video/webm;codecs=vp8,opus" 
            : "video/webm",
        });
        mediaRecorderRef.current = recorder;
        const chunks: Blob[] = [];

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            chunks.push(event.data);
          }
        };

        recorder.onstop = () => {
          const videoBlob = new Blob(chunks, { type: "video/webm" });
          analyzeVideoChunk(videoBlob);
        };

        recorder.start();
        console.log("Recording 8s video clip for analysis...");
        setTimeout(() => {
          if (recorder.state === "recording") {
            recorder.stop();
          }
        }, 8000);
      } catch (e) {
        console.error("MediaRecorder error:", e);
      }

      sendCheatCountToBackend();
    }, 10000);

    return () => {
      clearInterval(intervalId);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, [connected, activeVideoStream, cheatCount, username, project]);

  useEffect(() => {
    const initStreams = async () => {
      try {
        // Start webcam for display
        if (!webcam.isStreaming) {
          const stream = await webcam.start();
          setUserDisplayStream(stream);
          console.log("✅ Webcam stream for display started:", stream);
        }
        // Start screen capture for recording
        if (!screenCapture.isStreaming) {
          const stream = await screenCapture.start();
          setActiveVideoStream(stream); // This is the stream we will record
          onVideoStreamChange(stream);
          
          const hasVideo = stream.getVideoTracks().length > 0;
          const hasAudio = stream.getAudioTracks().length > 0;
          
          // Update screen sharing status
          if (hasVideo && hasAudio) {
            setScreenSharingStatus('ready');
          } else if (hasVideo) {
            setScreenSharingStatus('video-only');
          }
          
          console.log("✅ Screen capture stream for recording started:", {
            stream,
            hasVideo,
            hasAudio,
            videoTracks: stream.getVideoTracks().length,
            audioTracks: stream.getAudioTracks().length,
            readyForInterview: hasVideo && hasAudio,
            status: hasVideo && hasAudio ? 'ready' : hasVideo ? 'video-only' : 'pending'
          });
          
          if (!hasAudio) {
            console.warn("⚠️ Screen capture started without audio. User may need to share browser tab audio.");
          }
        }
      } catch (err) {
        console.error("❌ Failed to start streams:", err);
        
        // If screen sharing fails, set status to indicate we're still waiting
        setScreenSharingStatus('pending');
        
        // Show user-friendly error message
        if (err instanceof Error) {
          if (err.name === 'NotAllowedError') {
            console.log("🚫 User denied screen sharing permission");
          } else if (err.name === 'NotFoundError') {
            console.log("📵 No screen sharing source available");
          } else {
            console.log("❌ Screen sharing failed:", err.message);
          }
        }
      }
    };

    initStreams();
    return () => {
      webcam.stop();
      screenCapture.stop();
    };
  }, []);

  // Monitor activeVideoStream for audio/video track changes
  useEffect(() => {
    if (activeVideoStream) {
      const hasVideo = activeVideoStream.getVideoTracks().length > 0;
      const hasAudio = activeVideoStream.getAudioTracks().length > 0;
      
      if (hasVideo && hasAudio) {
        setScreenSharingStatus('ready');
        console.log("✅ Screen sharing with audio is ready");
      } else if (hasVideo) {
        setScreenSharingStatus('video-only');
        console.log("⚠️ Screen sharing active but missing audio");
      } else {
        setScreenSharingStatus('pending');
        console.log("⏳ Screen sharing not ready yet");
      }

      // Listen for track changes
      const handleTrackAdded = () => {
        setTimeout(() => {
          const newHasVideo = activeVideoStream.getVideoTracks().length > 0;
          const newHasAudio = activeVideoStream.getAudioTracks().length > 0;
          
          if (newHasVideo && newHasAudio) {
            setScreenSharingStatus('ready');
            console.log("🔄 Screen sharing with audio is now ready (track added)");
          } else if (newHasVideo) {
            setScreenSharingStatus('video-only');
          }
        }, 100); // Small delay to ensure track is properly added
      };

      const handleTrackRemoved = () => {
        setTimeout(() => {
          const newHasVideo = activeVideoStream.getVideoTracks().length > 0;
          const newHasAudio = activeVideoStream.getAudioTracks().length > 0;
          
          if (!newHasVideo && !newHasAudio) {
            setScreenSharingStatus('pending');
          } else if (newHasVideo && !newHasAudio) {
            setScreenSharingStatus('video-only');
          }
        }, 100);
      };

      activeVideoStream.addEventListener('addtrack', handleTrackAdded);
      activeVideoStream.addEventListener('removetrack', handleTrackRemoved);

      return () => {
        activeVideoStream.removeEventListener('addtrack', handleTrackAdded);
        activeVideoStream.removeEventListener('removetrack', handleTrackRemoved);
      };
    } else {
      setScreenSharingStatus('pending');
    }
  }, [activeVideoStream]);

  // Debug button (remove in production)
  const handleDebugClick = () => {
    debugAudioSetup();
    testAudioRecording();
  };

  return (
    <section className="control-tray">
      <canvas style={{ display: "none" }} ref={renderCanvasRef} />

      <nav className={cn("actions-nav", { disabled: !connected })}>
        <div className="action-button no-action outlined">
          <AudioPulse volume={volume} active={connected} hover={false} />
        </div>
        {children}
        
        {/* Debug button - remove in production */}
        <button 
          onClick={handleDebugClick}
          style={{
             display: "none",
            padding: "8px 16px",
            backgroundColor: "#ff6b6b",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: "pointer",
            fontSize: "12px"
          }}
        >
          Debug Audio
        </button>
      </nav>

      <div className={cn("connection-container", { connected })}>
        <div className="connection-button-container">
          <button
            ref={connectButtonRef}
            className={cn("action-button connect-toggle", { connected })}
            onClick={connected ? disconnect : connect}
            style={{
              backgroundColor: "#007bff",
              borderRadius: "50%",
              width: "48px",
              height: "48px",
              display: "none",
              justifyContent: "center",
              alignItems: "center",
              boxShadow: "0 4px 8px rgba(0,0,0,0.2)",
            }}
          >
            <span
              className="material-symbols-outlined filled"
              style={{ color: "white", fontSize: "28px" }}
            >
              {connected ? "pause" : "play_arrow"}
            </span>
          </button>
        </div>
        <span
          className="text-indicator"
          style={{ 
            color: "#fff", 
            fontWeight: "bold", 
            marginLeft: "10px", 
            display: screenSharingStatus === 'pending' || screenSharingStatus === 'video-only' ? "block" : "none",
            fontSize: "12px"
          }}
        >
          {screenSharingStatus === 'pending' && "Waiting for screen share..."}
          {screenSharingStatus === 'video-only' && "⚠️ Please share tab audio"}
          {screenSharingStatus === 'ready' && "✅ Ready"}
        </span>
      </div>
      <ButtonPanel currentView={view} onChange={onChangeView} />
      <button
        onClick={() => window.dispatchEvent(new Event('interviewEnd'))}
        style={{
          marginLeft: "10px",
          padding: "6px 12px",
          backgroundColor: "red",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: "pointer",
          fontSize: "14px",
          float: "right",
          alignSelf: "center",
          marginRight: "1rem",
        }}
        title="Stop Interview"
      >
        Stop
      </button>
    </section>
  );
});

export default memo(ControlTray);