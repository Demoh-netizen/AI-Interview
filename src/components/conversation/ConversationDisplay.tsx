import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLiveAPIContext } from '../../contexts/LiveAPIContext';
import { isModelTurn, Part, ModelTurn, ServerContent } from '../../multimodal-live-types';
import './ConversationDisplay.scss';
import LiveTranscript from '../transcript/LiveTranscript';
import { AudioRecorder } from '../../lib/audio-recorder';

const GOOGLE_API_KEY = 'AIzaSyAzrE3ECptGNZmPgHiKe20Ri0y0SbpWz_s';
const EXPECTED_LANGUAGE = 'en-US';

export interface TranscriptEntry {
  id: string;
  speaker: 'AI' | 'Candidate';
  text: string;
  timestamp: number;
}

interface ConversationDisplayProps {
  audioRecorder?: AudioRecorder;
  connected: boolean;
}

const ConversationDisplay: React.FC<ConversationDisplayProps> = ({
  audioRecorder,
  connected,
}) => {
  const [transcriptEntries, setTranscriptEntries] = useState<TranscriptEntry[]>([]);
  const { client } = useLiveAPIContext();
  const conversationEndRef = useRef<HTMLDivElement | null>(null);
  const transcriptAreaRef = useRef<HTMLDivElement | null>(null);
  const [isTranscribingAiAudio, setIsTranscribingAiAudio] = useState(false);
  const [aiTranscriptionError, setAiTranscriptionError] = useState<string | null>(null);

  const aiAudioChunksRef = useRef<ArrayBuffer[]>([]);  
  const aiAudioBufferTimerRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = useCallback(() => {
    if (transcriptAreaRef.current) {
      transcriptAreaRef.current.scrollTop = transcriptAreaRef.current.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [transcriptEntries, scrollToBottom]);

  const blobToBase64 = async (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const pcmToWavBlob = (pcmData: Uint8Array, sampleRate: number, numChannels: number, bitsPerSample: number): Blob => {
    const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
    const blockAlign = numChannels * (bitsPerSample / 8);
    const dataSize = pcmData.length;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    const writeString = (viewInstance: DataView, offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        viewInstance.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    new Uint8Array(buffer, 44).set(pcmData);
    return new Blob([view], { type: 'audio/wav' });
  };

  const transcribeAiAudio = useCallback(async (audioData: ArrayBuffer) => {
    if (!connected || audioData.byteLength === 0) return;
    setIsTranscribingAiAudio(true);
    setAiTranscriptionError(null);

    try {
      const pcmData = new Uint8Array(audioData);
      const audioBlob = pcmToWavBlob(pcmData, 16000, 1, 16);
      const base64Audio = await blobToBase64(audioBlob);

      const response = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            encoding: 'LINEAR16',
            sampleRateHertz: 16000,
            languageCode: EXPECTED_LANGUAGE,
            enableAutomaticPunctuation: true,
            model: 'latest_long',
          },
          audio: { content: base64Audio },
        }),
      });

      const result = await response.json();
      const transcript = result.results?.map((r: any) => r.alternatives[0].transcript).join(' ').trim();

      if (transcript) {
        setTranscriptEntries(prev => [
          ...prev,
          { id: `ai-${Date.now()}`, speaker: 'AI', text: transcript, timestamp: Date.now() },
        ]);

        // Detect "end of interview" phrase in AI transcription
        if (transcript.toLowerCase().includes("end of interview")) {
          console.log("End Of Interview detected in AI transcription");
          if (typeof window !== "undefined") {
            const event = new Event("interviewEnd");
            window.dispatchEvent(event);
          }
        }
      } else {
        setAiTranscriptionError('No transcript received.');
      }
    } catch (err) {
      console.error('AI transcription error:', err);
      setAiTranscriptionError('Failed to transcribe AI audio.');
    } finally {
      setIsTranscribingAiAudio(false);
    }
  }, [connected]);

  useEffect(() => {
    const processAndTranscribeAiAudioBuffer = () => {
      if (aiAudioChunksRef.current.length > 0 && !isTranscribingAiAudio) {
        const totalLength = aiAudioChunksRef.current.reduce((acc, chunk) => acc + chunk.byteLength, 0);
        const completeBuffer = new Uint8Array(totalLength);
        let offset = 0;
        aiAudioChunksRef.current.forEach(chunk => {
          completeBuffer.set(new Uint8Array(chunk), offset);
          offset += chunk.byteLength;
        });
        aiAudioChunksRef.current = [];
        transcribeAiAudio(completeBuffer.buffer);
      }
      if (aiAudioBufferTimerRef.current) {
        clearTimeout(aiAudioBufferTimerRef.current);
        aiAudioBufferTimerRef.current = null;
      }
    };

    const handleAiAudio = (audioDataChunk: ArrayBuffer) => {
      aiAudioChunksRef.current.push(audioDataChunk);
      if (aiAudioBufferTimerRef.current) clearTimeout(aiAudioBufferTimerRef.current);
      aiAudioBufferTimerRef.current = setTimeout(processAndTranscribeAiAudioBuffer, 1500);
    };

    client.on('audio', handleAiAudio);
    return () => {
      client.off('audio', handleAiAudio);
      if (aiAudioBufferTimerRef.current) clearTimeout(aiAudioBufferTimerRef.current);
    };
  }, [client, transcribeAiAudio, isTranscribingAiAudio]);

  const addCandidateEntry = useCallback((text: string, isFinal: boolean) => {
    if (isFinal && text.trim()) {
      setTranscriptEntries(prev => {
        const last = prev[prev.length - 1];
        if (last && last.speaker === 'Candidate' && Date.now() - last.timestamp < 7000) {
          return prev.map((entry, idx) =>
            idx === prev.length - 1 ? { ...entry, text: entry.text + text, timestamp: Date.now() } : entry
          );
        } else {
          return [...prev, { id: `candidate-${Date.now()}`, speaker: 'Candidate', text, timestamp: Date.now() }];
        }
      });
    }
  }, []);

  return (
    <div className="conversation-display">
      <div
        className="transcript-area"
        ref={transcriptAreaRef}
        style={{ overflowY: 'auto', maxHeight: '500px', borderRadius: '8px', backgroundColor: 'white', }}
      >
        {transcriptEntries.map(entry => (
          <div key={entry.id} className={`transcript-entry speaker-${entry.speaker.toLowerCase()}`}>
            <span className="speaker-label">{entry.speaker}:</span>
            <p className="speaker-text">{entry.text}</p>
          </div>
        ))}
        <div ref={conversationEndRef} />
      </div>
      {aiTranscriptionError && <p style={{ color: 'yellow', fontSize: '0.8em' }}>{aiTranscriptionError}</p>}
      <LiveTranscript
        audioRecorder={audioRecorder}
        connected={connected}
        onCandidateTranscript={addCandidateEntry}
      />
    </div>
  );
};

export default ConversationDisplay;

// import React, { useState, useEffect, useRef, useCallback } from 'react';
// import { useLiveAPIContext } from '../../contexts/LiveAPIContext';
// import LiveTranscript from '../transcript/LiveTranscript';
// import { AudioRecorder } from '../../lib/audio-recorder';
// import './ConversationDisplay.scss';

// export interface TranscriptEntry {
//   id: string;
//   speaker: 'AI' | 'Candidate';
//   text: string;
//   timestamp: number;
// }

// interface ConversationDisplayProps {
//   audioRecorder?: AudioRecorder;
//   connected: boolean;
// }

// const WS_URL = 'wss://websocket-service-1045698140930.us-central1.run.app';

// const ConversationDisplay: React.FC<ConversationDisplayProps> = ({
//   audioRecorder,
//   connected,
// }) => {
//   const [transcriptEntries, setTranscriptEntries] = useState<TranscriptEntry[]>([]);
//   const { client } = useLiveAPIContext();
//   const conversationEndRef = useRef<HTMLDivElement | null>(null);
//   const transcriptAreaRef = useRef<HTMLDivElement | null>(null);
//   const [aiTranscriptionError, setAiTranscriptionError] = useState<string | null>(null);

//   const scrollToBottom = useCallback(() => {
//     if (transcriptAreaRef.current) {
//       transcriptAreaRef.current.scrollTop = transcriptAreaRef.current.scrollHeight;
//     }
//   }, []);

//   useEffect(() => {
//     scrollToBottom();
//   }, [transcriptEntries, scrollToBottom]);

//   // Handle AI audio -> backend WS -> Chirp_2
//   useEffect(() => {
//     if (!connected) return;
//     const ws = new WebSocket(WS_URL);
//     ws.binaryType = 'arraybuffer';

//     ws.onopen = () => {
//       console.log('AI transcription WS connected');
//     };

//     ws.onmessage = (event) => {
//       try {
//         const msg = JSON.parse(event.data);
//         if (msg.speaker === 'AI') {
//           setTranscriptEntries(prev => [
//             ...prev,
//             { id: `ai-${Date.now()}`, speaker: 'AI', text: msg.text, timestamp: Date.now() }
//           ]);

//           // Detect "end of interview"
//           if (msg.text.toLowerCase().includes('end of interview')) {
//             console.log('End Of Interview detected');
//             if (typeof window !== "undefined") {
//               window.dispatchEvent(new Event("interviewEnd"));
//             }
//           }
//         }
//       } catch {
//         console.warn('Non-JSON WS message', event.data);
//       }
//     };

//     ws.onerror = (err) => {
//       console.error('AI WS error', err);
//       setAiTranscriptionError('AI transcription WebSocket error.');
//     };

//     ws.onclose = () => {
//       console.log('AI WS closed');
//     };

//     const handleAiAudio = (audioDataChunk: ArrayBuffer) => {
//       if (ws.readyState === WebSocket.OPEN) {
//         ws.send(audioDataChunk); // send raw PCM16 to backend
//       }
//     };

//     client.on('audio', handleAiAudio);

//     return () => {
//       client.off('audio', handleAiAudio);
//       ws.close();
//     };
//   }, [client, connected]);

//   const addCandidateEntry = useCallback((text: string, isFinal: boolean) => {
//     if (isFinal && text.trim()) {
//       setTranscriptEntries(prev => {
//         const last = prev[prev.length - 1];
//         if (last && last.speaker === 'Candidate' && Date.now() - last.timestamp < 7000) {
//           return prev.map((entry, idx) =>
//             idx === prev.length - 1
//               ? { ...entry, text: entry.text + text, timestamp: Date.now() }
//               : entry
//           );
//         } else {
//           return [
//             ...prev,
//             { id: `candidate-${Date.now()}`, speaker: 'Candidate', text, timestamp: Date.now() }
//           ];
//         }
//       });
//     }
//   }, []);

//   return (
//     <div className="conversation-display">
//       <div
//         className="transcript-area"
//         ref={transcriptAreaRef}
//         style={{
//           overflowY: 'auto',
//           maxHeight: '500px',
//           borderRadius: '8px',
//           backgroundColor: 'white',
//         }}
//       >
//         {transcriptEntries.map(entry => (
//           <div key={entry.id} className={`transcript-entry speaker-${entry.speaker.toLowerCase()}`}>
//             <span className="speaker-label">{entry.speaker}:</span>
//             <p className="speaker-text">{entry.text}</p>
//           </div>
//         ))}
//         <div ref={conversationEndRef} />
//       </div>
//       {aiTranscriptionError && (
//         <p style={{ color: 'yellow', fontSize: '0.8em' }}>{aiTranscriptionError}</p>
//       )}
//       <LiveTranscript
//         audioRecorder={audioRecorder}
//         connected={connected}
//         onCandidateTranscript={addCandidateEntry}
//       />
//     </div>
//   );
// };

// export default ConversationDisplay;
