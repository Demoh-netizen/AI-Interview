import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AudioRecorder } from '../../lib/audio-recorder';

const GOOGLE_API_KEY = 'AIzaSyAzrE3ECptGNZmPgHiKe20Ri0y0SbpWz_s';
const EXPECTED_LANGUAGE = 'en-US';
const MIN_BUFFER_DURATION_MS = 8000;

const COMMON_SILENCE_PHRASES = new Set([
  "thank you", "thank you.", "okay", "ok", "ok.", "wow.",
  "uh huh", "uh huh.", "um hmm", "um hmm.", "um", "uh", "er", "oh",
  "you're welcome", ".", "bye", "bye.", "goodbye", "hello", "hello.",
  "yes", "no", "no.", "sure", "yeah", "you"
]);

function pcmToWavBlob(pcmData: Uint8Array, sampleRate: number, numChannels: number, bitsPerSample: number): Blob {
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
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

interface LiveTranscriptProps {
  audioRecorder?: AudioRecorder;
  connected: boolean;
  onCandidateTranscript: (text: string, isFinal: boolean) => void;
}

const LiveTranscript: React.FC<LiveTranscriptProps> = ({
  audioRecorder,
  connected,
  onCandidateTranscript,
}) => {
  const [currentStatus, setCurrentStatus] = useState('Initializing...');
  const [isProcessingAudio, setIsProcessingAudio] = useState(false);

  const accumulatedAudioChunksRef = useRef<Uint8Array[]>([]);
  const accumulatedDurationRef = useRef(0);
  const isUtteranceActiveRef = useRef(false);
  const intervalIdRef = useRef<NodeJS.Timeout | null>(null);

  const sendAudioForTranscription = useCallback(async (audioData: Uint8Array) => {
    if (!connected || audioData.length === 0) return;

    setIsProcessingAudio(true);
    setCurrentStatus('Transcribing candidate...');

    try {
      const sampleRate = 16000;
      const audioBlob = pcmToWavBlob(audioData, sampleRate, 1, 16);
      const base64Audio = await blobToBase64(audioBlob);

      const response = await fetch(`https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: {
            encoding: 'LINEAR16',
            sampleRateHertz: sampleRate,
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
        const textLower = transcript.toLowerCase();
        const wordCount = transcript.split(/\s+/).filter(Boolean).length;
        if (!COMMON_SILENCE_PHRASES.has(textLower) || wordCount > 2) {
          onCandidateTranscript(transcript + ' ', true);
        }
        setCurrentStatus('Listening (Candidate)...');
      } else {
        setCurrentStatus('No transcript received.');
      }
    } catch (err) {
      console.error('Google STT error:', err);
      setCurrentStatus('Transcription failed.');
    } finally {
      setIsProcessingAudio(false);
    }
  }, [connected, onCandidateTranscript]);

  useEffect(() => {
    if (!audioRecorder) {
      setCurrentStatus('Audio recorder not available.');
      return;
    }

    if (!connected) {
      accumulatedAudioChunksRef.current = [];
      accumulatedDurationRef.current = 0;
      isUtteranceActiveRef.current = false;
      if (intervalIdRef.current) clearInterval(intervalIdRef.current);
      setCurrentStatus('Connect to start transcription.');
      return;
    }

    const processAndSendBuffer = (forceSend = false) => {
      if (accumulatedAudioChunksRef.current.length > 0 &&
          (accumulatedDurationRef.current >= MIN_BUFFER_DURATION_MS || forceSend)) {
        const totalLength = accumulatedAudioChunksRef.current.reduce((acc, chunk) => acc + chunk.length, 0);
        if (totalLength < 500 && !forceSend) return;

        const completeBuffer = new Uint8Array(totalLength);
        let offset = 0;
        accumulatedAudioChunksRef.current.forEach(chunk => {
          completeBuffer.set(chunk, offset);
          offset += chunk.length;
        });

        accumulatedAudioChunksRef.current = [];
        accumulatedDurationRef.current = 0;

        if (!isProcessingAudio) sendAudioForTranscription(completeBuffer);
      }
    };

    const onUtteranceStart = () => {
      isUtteranceActiveRef.current = true;
      accumulatedAudioChunksRef.current = [];
      accumulatedDurationRef.current = 0;
      setCurrentStatus('Listening (Candidate)...');
      if (!intervalIdRef.current) {
        intervalIdRef.current = setInterval(() => processAndSendBuffer(false), MIN_BUFFER_DURATION_MS);
      }
    };

    const onUtteranceEnd = () => {
      isUtteranceActiveRef.current = false;
      if (intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
      processAndSendBuffer(true);
      setCurrentStatus('Waiting for next utterance...');
    };

    const onAudioChunk = (base64Data: string) => {
      if (!isUtteranceActiveRef.current) return;
      const byteCharacters = atob(base64Data);
      const byteArray = new Uint8Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteArray[i] = byteCharacters.charCodeAt(i);
      }
      accumulatedAudioChunksRef.current.push(byteArray);
      const chunkDurationMs = (byteArray.length / 2) / 16000 * 1000;
      accumulatedDurationRef.current += chunkDurationMs;
    };

    audioRecorder.on('utteranceStart', onUtteranceStart);
    audioRecorder.on('utteranceEnd', onUtteranceEnd);
    audioRecorder.on('data', onAudioChunk);

    return () => {
      if (audioRecorder) {
        audioRecorder.off('utteranceStart', onUtteranceStart);
        audioRecorder.off('utteranceEnd', onUtteranceEnd);
        audioRecorder.off('data', onAudioChunk);
      }
      if (intervalIdRef.current) {
        clearInterval(intervalIdRef.current);
        intervalIdRef.current = null;
      }
    };
  }, [audioRecorder, connected, sendAudioForTranscription]);

  return (
    <div className="candidate-transcript-status" style={{ margin: '10px 0 5px 0', padding: '5px', borderTop: '1px dashed #444' }}>
      <p style={{ fontSize: '0.8em', margin: '0', color: '#aaa' }}>Candidate Mic: {currentStatus}</p>
    </div>
  );
};

export default LiveTranscript;




// import React, { useState, useEffect, useRef } from 'react';
// import { AudioRecorder } from '../../lib/audio-recorder';

// const EXPECTED_LANGUAGE = 'en-US';
// const WS_URL = 'wss://websocket-service-1045698140930.us-central1.run.app'; // Change to wss://yourdomain.com in production

// interface LiveTranscriptProps {
//   audioRecorder?: AudioRecorder;
//   connected: boolean;
//   onCandidateTranscript: (text: string, isFinal: boolean) => void;
// }

// const LiveTranscript: React.FC<LiveTranscriptProps> = ({
//   audioRecorder,
//   connected,
//   onCandidateTranscript,
// }) => {
//   const [currentStatus, setCurrentStatus] = useState('Initializing...');
//   const wsRef = useRef<WebSocket | null>(null);

//   useEffect(() => {
//     if (!connected) {
//       setCurrentStatus('Not connected');
//       if (wsRef.current) {
//         wsRef.current.close();
//         wsRef.current = null;
//       }
//       return;
//     }

//     // Open WebSocket connection to backend
//     const ws = new WebSocket(WS_URL);
//     ws.binaryType = 'arraybuffer';
//     wsRef.current = ws;

//     ws.onopen = () => {
//       setCurrentStatus('WebSocket connected, streaming...');
//     };

//     ws.onmessage = (event) => {
//       try {
//         const msg = JSON.parse(event.data);
//         if (msg.transcript) {
//           onCandidateTranscript(msg.transcript + ' ', msg.isFinal);
//         }
//       } catch {
//         console.warn('Non-JSON WS message', event.data);
//       }
//     };

//     ws.onerror = (err) => {
//       console.error('WS error', err);
//       setCurrentStatus('WebSocket error');
//     };

//     ws.onclose = () => {
//       setCurrentStatus('WebSocket closed');
//     };

//     return () => {
//       ws.close();
//     };
//   }, [connected, onCandidateTranscript]);

//   useEffect(() => {
//     if (!audioRecorder || !wsRef.current) {
//       return;
//     }

//     const sendChunk = (base64Data: string) => {
//       if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
//       const byteCharacters = atob(base64Data);
//       const byteArray = new Uint8Array(byteCharacters.length);
//       for (let i = 0; i < byteCharacters.length; i++) {
//         byteArray[i] = byteCharacters.charCodeAt(i);
//       }
//       wsRef.current.send(byteArray.buffer); // send raw PCM16 chunk
//     };

//     audioRecorder.on('data', sendChunk);

//     audioRecorder.on('utteranceEnd', () => {
//       // Signal end-of-utterance so backend can restart stream
//       if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
//         wsRef.current.send(JSON.stringify({ type: 'eou' }));
//       }
//     });

//     return () => {
//       audioRecorder.off('data', sendChunk);
//       audioRecorder.off('utteranceEnd');
//     };
//   }, [audioRecorder]);

//   return (
//     <div
//       className="candidate-transcript-status"
//       style={{
//         margin: '10px 0 5px 0',
//         padding: '5px',
//         borderTop: '1px dashed #444',
//       }}
//     >
//       <p style={{ fontSize: '0.8em', margin: '0', color: '#aaa' }}>
//         Candidate Mic: {currentStatus}
//       </p>
//     </div>
//   );
// };

// export default LiveTranscript;
