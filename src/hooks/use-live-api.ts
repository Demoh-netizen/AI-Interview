import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MultimodalLiveAPIClientConnection,
  MultimodalLiveClient,
} from "../lib/multimodal-live-client";
import { LiveConfig } from "../multimodal-live-types";
import { AudioStreamer } from "../lib/audio-streamer";
import { audioContext } from "../lib/utils";
import VolMeterWorket from "../lib/worklets/vol-meter";
import { useUser } from "../contexts/UserContext";
import { AudioRecorder } from "../lib/audio-recorder";
import { createInterviewInstructions } from "../config/systemInstructions/interviewer";
// Helper function to encode 16-bit PCM Int16Array chunks to a WAV Blob
function encodeWAV(int16Samples: Int16Array[], sampleRate: number): Blob {
  const totalLength = int16Samples.reduce((sum, arr) => sum + arr.length, 0);
  const buffer = new ArrayBuffer(44 + totalLength * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // RIFF header
  writeString(0, "RIFF");
  view.setUint32(4, 36 + totalLength * 2, true);
  writeString(8, "WAVE");

  // fmt chunk
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);

  // data chunk
  writeString(36, "data");
  view.setUint32(40, totalLength * 2, true);

  let offset = 44;
  int16Samples.forEach(arr => {
    for (let i = 0; i < arr.length; i++) {
      view.setInt16(offset, arr[i], true);
      offset += 2;
    }
  });

  return new Blob([view], { type: "audio/wav" });
}

export type UseLiveAPIResults = {
  client: MultimodalLiveClient;
  setConfig: (config: LiveConfig) => void;
  config: LiveConfig;
  connected: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  volume: number;
  lockConfig: (configToLock: Partial<LiveConfig>) => void;
  endUserTurn: () => void;
  conversationId: string | null;
  completeInterview: () => void;
   gazeAversionCount: number;
};

export function useLiveAPI({
  url,
  apiKey,
}: MultimodalLiveAPIClientConnection): UseLiveAPIResults {
  // Get username and project directly from UserContext
  const { username, project } = useUser();
  
  const client = useMemo(
    () => new MultimodalLiveClient({ url, apiKey }),
    [url, apiKey],
  );
  const audioStreamerRef = useRef<AudioStreamer | null>(null);

  const [connected, setConnected] = useState(false);
  

  const [config, setConfig] = useState<LiveConfig>({
    model: "models/gemini-2.0-flash-exp",
  });
  const [volume, setVolume] = useState(0);
  const [conversationId, setConversationId] = useState<string | null>(null);

  // Buffer for AI audio chunks as Int16Array
  const aiAudioChunksRef = useRef<Int16Array[]>([]);
  const gazeAversionCountRef = useRef(0);


  useEffect(() => {
    if (!audioStreamerRef.current) {
      audioContext({ id: "audio-out" }).then((audioCtx: AudioContext) => {
        audioStreamerRef.current = new AudioStreamer(audioCtx);
        // Set playback speed to 1.5 to slow down speech
        // audioStreamerRef.current.setPlaybackSpeed(1.1);
        audioStreamerRef.current
          .addWorklet<any>("vumeter-out", VolMeterWorket, (ev: any) => {
            setVolume(ev.data.volume);
          })
          .then(() => {});
      });
    }
  }, [audioStreamerRef]);

  useEffect(() => {
    const onClose = () => {
      setConnected(false);
    };

    const stopAudioStreamer = () => audioStreamerRef.current?.stop();

    const onAudio = (data: ArrayBuffer) => {
      audioStreamerRef.current?.addPCM16(new Uint8Array(data));

      // Convert ArrayBuffer to Int16Array and buffer
      const int16Data = new Int16Array(data);
      aiAudioChunksRef.current.push(int16Data);
    };

    const onTurnComplete = () => {
      if (aiAudioChunksRef.current.length === 0) return;

      // Encode buffered Int16Array chunks to WAV Blob
      const wavBlob = encodeWAV(aiAudioChunksRef.current, 16000);

      const formData = new FormData();
      const now = new Date();
      const filename = `ai-response-${now.toISOString().replace(/[:.]/g, "-")}.wav`;
      formData.append("audio", wavBlob, filename);

      if (conversationId) {
        formData.append("conversationId", conversationId);
      }
      
      // Use username and project from UserContext
      if (username) {
        console.log("useLiveAPI: appending username from UserContext to AI audio upload:", username);
        formData.append("username", username);
      }
      if (project) {
        console.log("useLiveAPI: appending project from UserContext to AI audio upload:", project);
        formData.append("project", project);
      }

      const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';
      fetch(`${BACKEND_URL}/upload-ai`, {
        method: 'POST',
        body: formData,
      })
        .then(res => res.json())
        .then(res => console.log("AI audio uploaded separately:", res))
        .catch(err => console.error("Error uploading AI audio:", err));

      aiAudioChunksRef.current = [];
    };

    // NEW: Handle setup complete event
    const onSetupComplete = () => {
      console.log("Setup complete - now sending initial message");

      // Check if this is the first connection or a reconnection
      const isFirstConnection = !localStorage.getItem("hasConnectedBefore");

      if (isFirstConnection) {
        // Mark that we have connected before
        localStorage.setItem("hasConnectedBefore", "true");
        // Send initial greeting message
        client.send([{ text: "Hey" }], true);
      } else {
        // On reconnection, send a message to continue context or session resumption handle
        client.send([{ text: "Continue your context" }], true);
      }
    };

    // NEW: Handle session resumption update event
    const onSessionResumptionUpdate = (update: any) => {
      console.info("Session resumption update received:", update);
      if (update && update.newHandle) {
        localStorage.setItem("sessionResumptionHandle", update.newHandle);
      }
    };
    // const onLog = (log: any) => {
    //   console.log("Log message received:", log.message);
    //   if (typeof log.message === "string" && log.message.includes("[SYSTEM_NOTE: Gaze Aversion Detected]")) {
    //     gazeAversionCountRef.current += 1;
    //     console.log("Gaze Aversion Count incremented:", gazeAversionCountRef.current);
    //   }
    // };

    // client.on("log", onLog);
    client
      .on("close", () => {
        onClose();
        console.log("server disconnected");
        window.dispatchEvent(
    new CustomEvent("customConsoleLog", {
      detail: { message: "server disconnected" },
    })
  );
        // Removed interview completion and transcription processing from close event to avoid duplicate calls
      })
      .on("interrupted", stopAudioStreamer)  
      .on("audio", onAudio)
      .on("turncomplete", onTurnComplete)
      .on("setupcomplete", onSetupComplete) // NEW: Listen for setup complete
      .on("sessionResumptionUpdate", onSessionResumptionUpdate) // NEW: Listen for session resumption update
      .on("open", () => {
        // Generate conversation ID on websocket open
        const newConversationId = new Date().toISOString().replace(/[:.]/g, "-");
        setConversationId(newConversationId);
        console.log("Conversation ID set:", newConversationId);
        console.log("server connected");
        
        fetch("/start-interview/", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "Interview in Progress", username, project }),
        }).catch((err) => console.error("Error sending connect status:", err));

        // REMOVED: Don't send "hi" immediately here
        // Wait for setupcomplete event instead
      });
      
    return () => {
      client
        .off("close", onClose)
        .off("interrupted", stopAudioStreamer)
        .off("audio", onAudio)
        .off("turncomplete", onTurnComplete)
        .off("setupcomplete", onSetupComplete) // NEW: Clean up setup complete listener
        .off("sessionResumptionUpdate", onSessionResumptionUpdate) // NEW: Clean up session resumption update listener
        .off("open", () => {});
    };
  }, [client, conversationId, username, project]);

  // New function to complete interview and process transcription
  const completeInterview = useCallback(() => {
    if (!username || !project) {
      console.warn("completeInterview called without username or project");
      return;
    }
    fetch("/complete-interview/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: "Completed", username, project }),
    }).catch((err) => console.error("Error sending disconnect status to local Django:", err));
    fetch("https://happierwork-ai-stages.el.r.appspot.com/process-transcription", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ status: "Completed", username, project }),
    }).catch((err) => console.error("Error sending disconnect status:", err));
  }, [username, project]);


  const connect = useCallback(async () => {
    if (!config) throw new Error("Config not set");

    // 👇 Load resumptionId if available
    const storedResumptionId = localStorage.getItem("sessionResumptionHandle");

    client.disconnect();

    // Build config object manually to avoid TS error
    const connectConfig = {
      ...config,
      sessionResumption: {
        handle: storedResumptionId ?? "",
      },
    };

    await client.connect(connectConfig);

    setConnected(true);
  }, [client, config]);


  const disconnect = useCallback(async () => {
    client.disconnect();
    setConnected(false);
  }, [setConnected, client]);

  // Add a lockedConfig state
  const [lockedConfig, setLockedConfig] = useState<Partial<LiveConfig>>({});

  const setConfigWithLocks = useCallback(
    (newConfig: LiveConfig) => {
      const mergedConfig: LiveConfig = { ...newConfig };

      if (lockedConfig.systemInstruction) {
        mergedConfig.systemInstruction = {
          ...lockedConfig.systemInstruction,
        };

        if (lockedConfig.systemInstruction.parts) {
          mergedConfig.systemInstruction.parts = [
            ...lockedConfig.systemInstruction.parts,
          ];
        }
      }

      if (lockedConfig.model) {
        mergedConfig.model = lockedConfig.model;
      }

      if (lockedConfig.generationConfig) {
        mergedConfig.generationConfig = {
          ...newConfig.generationConfig,
          ...lockedConfig.generationConfig,
        };
      }

      if (lockedConfig.tools) {
        mergedConfig.tools = lockedConfig.tools;
      }

      setConfig(mergedConfig);
    },
    [lockedConfig],
  );

  const lockConfig = useCallback((configToLock: Partial<LiveConfig>) => {
    setLockedConfig((prev) => ({
      ...prev,
      ...configToLock,
    }));
  }, []);

  const endUserTurn = useCallback(() => {
    if (!client) return;

    client.send(
      [
        {
          text: "endofUser",
        },
      ],
      true,
    );

    console.log("User turn ended, AI should now respond");
  }, [client]);

  return{
    client,
    config,
    setConfig: setConfigWithLocks,
    lockConfig,
    connected,
    connect,
    disconnect,
    volume,
    endUserTurn,
    conversationId,
    completeInterview,
    gazeAversionCount: gazeAversionCountRef.current,
  };
}
export default useLiveAPI;