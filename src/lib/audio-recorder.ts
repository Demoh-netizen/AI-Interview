import { audioContext } from "./utils";
import AudioRecordingWorklet from "./worklets/audio-processing";
import VolMeterWorket from "./worklets/vol-meter";
import { createWorketFromSrc } from "./audioworklet-registry";
import EventEmitter from "eventemitter3";
import { MicVAD } from "@ricky0123/vad-web";
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';
// Function to convert ArrayBuffer to Base64 for sending over WebSocket (if needed)
function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary);
}

export class AudioRecorder extends EventEmitter {
  stream: MediaStream | undefined;
  audioContext: AudioContext | undefined;
  source: MediaStreamAudioSourceNode | undefined;
  recording: boolean = false;
  recordingWorklet: AudioWorkletNode | undefined;
  vuWorklet: AudioWorkletNode | undefined;
  private recordedChunks: Int16Array[] = [];
  private starting: Promise<void> | null = null;
  conversationId: string | null = null;
  username: string | null = null;
  project: string | null = null;
  
  // VAD instance for voice activity detection
  private vad: MicVAD | null = null;
  private isActiveRecording: boolean = false;
  private currentUtteranceNumber: number = 0;
  private isInitialized: boolean = false;

  constructor(public sampleRate = 16000) {
    super();
  }

  // Async initialization method to set up VAD
  async init(): Promise<void> {
    if (this.isInitialized) {
      console.log("AudioRecorder already initialized");
      return;
    }

    try {
      console.log("Initializing VAD...");
      this.vad = await MicVAD.new({
        onSpeechStart: () => {
          try {
            console.log("VAD detected speech start");
            this.startNewUtterance();
          } catch (error) {
            console.error("Error in onSpeechStart:", error);
          }
        },
        onSpeechEnd: () => {
          try {
            console.log("VAD detected speech end");
            this.endCurrentUtterance();
          } catch (error) {
            console.error("Error in onSpeechEnd:", error);
          }
        },
        onVADMisfire: () => {
          console.log("VAD misfire detected");
        },
      });
      
      this.isInitialized = true;
      console.log("VAD initialization complete");
    } catch (error) {
      console.error("Failed to initialize VAD:", error);
      throw error;
    }
  }

  setConversationId(id: string) {
    this.conversationId = id;
  }

  // Start the recording process
  async start() {
    if (!this.isInitialized) {
      throw new Error("AudioRecorder must be initialized before starting. Call init() first.");
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Could not request user media");
    }

    this.starting = new Promise(async (resolve) => {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.audioContext = await audioContext({ sampleRate: this.sampleRate });
      this.source = this.audioContext.createMediaStreamSource(this.stream);

      // Add the recording worklet
      const workletName = "audio-recorder-worklet";
      const src = createWorketFromSrc(workletName, AudioRecordingWorklet);
      await this.audioContext.audioWorklet.addModule(src);

      this.recordingWorklet = new AudioWorkletNode(this.audioContext, workletName);
      this.recordingWorklet.port.onmessage = (ev: MessageEvent) => {
        const arrayBuffer = ev.data.data.int16arrayBuffer;
        if (arrayBuffer) {
          // Capture the audio data as Base64 and save in chunks
          const base64Data = arrayBufferToBase64(arrayBuffer);
          this.emit("data", base64Data);
          this.recordedChunks.push(new Int16Array(arrayBuffer));
        }
      };
      this.source.connect(this.recordingWorklet);

      // Add the volume meter worklet for volume monitoring
      const vuWorkletName = "vu-meter";
      await this.audioContext.audioWorklet.addModule(createWorketFromSrc(vuWorkletName, VolMeterWorket));
      this.vuWorklet = new AudioWorkletNode(this.audioContext, vuWorkletName);
      this.vuWorklet.port.onmessage = (ev: MessageEvent) => {
        const volume = ev.data.volume;
        this.emit("volume", volume);
      };
      this.source.connect(this.vuWorklet);

      // Start VAD
      if (this.vad) {
        try {
          await this.vad.start();
          console.log("VAD started successfully");
        } catch (error) {
          console.error("Failed to start VAD:", error);
          // Continue without VAD if it fails to start
        }
      } else {
        console.warn("VAD instance not available, continuing without voice activity detection");
      }

      this.recording = true;
      this.isActiveRecording = false; // Start in inactive state
      resolve();
      this.starting = null;
    });
  }

  // Start a new utterance recording
  private startNewUtterance() {
    if (this.isActiveRecording) return;
    
    console.log("Starting new utterance");
    this.isActiveRecording = true;
    this.currentUtteranceNumber++;
    this.recordedChunks = []; // Clear previous chunks
    this.emit("utteranceStart", this.currentUtteranceNumber);
  }

  // End the current utterance and save it
  private endCurrentUtterance() {
    if (!this.isActiveRecording) return;
    
    console.log("Ending utterance");
    this.isActiveRecording = false;
    
    // Save the current utterance
    if (this.recordedChunks.length > 0 && this.audioContext) {
      const wavBlob = encodeWAV(this.recordedChunks, this.sampleRate);
      
      // Send the audio data to your backend server
      const formData = new FormData();
      const now = new Date();
      const filename = this.conversationId
        ? `${this.conversationId}-user-utterance-${this.currentUtteranceNumber}-${now.toISOString().replace(/[:.]/g, "-")}.wav`
        : `user-utterance-${this.currentUtteranceNumber}-${Date.now()}.wav`;
      formData.append('audio', wavBlob, filename);

      // Append conversationId and utterance number if available
      if (this.conversationId) {
        formData.append('conversationId', this.conversationId);
      }
      formData.append('utteranceNumber', String(this.currentUtteranceNumber));
      if (this.username) {
        formData.append('username', this.username);
      }
      if (this.project) {
        formData.append('project', this.project);
      }

      fetch(`${BACKEND_URL}/upload`, {
  method: 'POST',
  body: formData,
})
        .then(response => response.json())
        .then(data => {
          console.log(`User utterance ${this.currentUtteranceNumber} saved on server:`, data);
          this.emit("utteranceEnd", {
            utteranceNumber: this.currentUtteranceNumber,
            filename: filename,
            response: data
          });
        })
        .catch(error => {
          console.error(`Error uploading utterance ${this.currentUtteranceNumber}:`, error);
          // Still emit utteranceEnd even if upload fails, so the turn-taking logic continues
          this.emit("utteranceEnd", {
            utteranceNumber: this.currentUtteranceNumber,
            filename: filename,
            error: error
          });
        });
      
      this.recordedChunks = []; // Reset the recorded chunks after export
    }
  }

  // Stop the recording process
  stop() {
    const handleStop = () => {
      // End current utterance if active
      if (this.isActiveRecording) {
        this.endCurrentUtterance();
      }

      // Stop VAD
      if (this.vad) {
        try {
          this.vad.pause();
          console.log("VAD stopped successfully");
        } catch (error) {
          console.error("Error stopping VAD:", error);
        }
      }
      
      // Disconnect the media source and stop the audio stream
      this.source?.disconnect();
      this.stream?.getTracks().forEach((track) => track.stop());
      this.stream = undefined;
      this.recordingWorklet = undefined;
      this.vuWorklet = undefined;
      this.recording = false;
      
      this.emit("recordingStopped");
    };

    if (this.starting) {
      this.starting.then(handleStop);
      return;
    }

    handleStop();
  }
  
  // Manually force start a new utterance (can be triggered by UI)
  forceStartUtterance() {
    if (this.isActiveRecording) {
      this.endCurrentUtterance();
    }
    this.startNewUtterance();
  }
  
  // Manually force end the current utterance (can be triggered by UI)
  forceEndUtterance() {
    if (this.isActiveRecording) {
      this.endCurrentUtterance();
    }
  }

  // Destroy VAD instance and clean up resources
  async destroy() {
    if (this.vad) {
      this.vad.destroy();
      this.vad = null;
      this.isInitialized = false;
      console.log("VAD destroyed");
    }
  }
}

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

  // Write the RIFF header
  writeString(0, "RIFF");
  view.setUint32(4, 36 + totalLength * 2, true);
  writeString(8, "WAVE");

  // Write the fmt chunk (format information)
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM format chunk size
  view.setUint16(20, 1, true);  // Audio format (1 = PCM)
  view.setUint16(22, 1, true);  // Mono audio
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true);  // Block align (2 bytes per sample for 16-bit)
  view.setUint16(34, 16, true); // Bits per sample (16-bit)

  // Write the data chunk
  writeString(36, "data");
  view.setUint32(40, totalLength * 2, true); // Data chunk size

  let offset = 44;
  int16Samples.forEach(arr => {
    for (let i = 0; i < arr.length; i++) {
      view.setInt16(offset, arr[i], true); // Write each 16-bit sample
      offset += 2;
    }
  });

  return new Blob([view], { type: "audio/wav" });
}