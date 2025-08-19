# HappierWork AI Interview System - Complete Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [System Architecture](#system-architecture)
3. [Technology Stack](#technology-stack)
4. [Google Cloud Service Account Setup](#google-cloud-service-account-setup)
5. [Frontend Architecture (AIInterview)](#frontend-architecture-aiinterview)
6. [Backend Architecture (Node.js)](#backend-architecture-nodejs)
7. [System Recruiter View (Django App)](#system-recruiter-view-django-app)
8. [Interview Question Generation System](#interview-question-generation-system)
9. [Deployment Architecture](#deployment-architecture)
10. [API Endpoints Reference](#api-endpoints-reference)
11. [Security and Best Practices](#security-and-best-practices)
12. [Development and Deployment Commands](#development-and-deployment-commands)
13. [Flow Diagrams and System Interactions](#flow-diagrams-and-system-interactions)
14. [Troubleshooting and Monitoring](#troubleshooting-and-monitoring)

---

## Project Overview

The HappierWork AI Interview application is a comprehensive, cloud-native platform designed to facilitate AI-powered multimodal interviews. The system provides an end-to-end solution for conducting technical interviews with real-time AI interaction, automated transcription, and candidate evaluation capabilities.

### Core System Components

- **Frontend (AIInterview)**: React-based candidate interview interface
- **Backend (Node.js)**: Media processing and transcription services
- **System Recruiter (Django)**: Administrative interface for recruiters
- **Cloud Infrastructure**: Google Cloud Platform services integration

### Main Features

- **Project Management**: Create and manage interview projects with dedicated storage in Google Cloud Storage (GCS)
- **Question Generation**: AI-powered question set generation using Groq API with approval workflows
- **User Management**: CSV-based user upload with automated credential generation and email distribution
- **Multimodal Interviews**: Real-time audio/video interviews with live AI interaction via Google Generative Language API
- **Audio Transcription**: Live speech-to-text using Google Speech-to-Text API with intelligent filtering
- **Candidate Evaluation**: Automated transcript analysis with customizable evaluation scripts
- **Cheat Detection**: Video-based monitoring with gaze tracking and behavioral analysis
- **Session Management**: Interview resumption capabilities with persistent session handles
- **Email Integration**: Automated credential and interview link distribution
- **Cloud Storage Integration**: Comprehensive data management using Google Cloud Storage

---

## System Architecture

The system follows a microservices architecture pattern with three main tiers:

### Presentation Tier
- **React Frontend**: Deployed on Firebase Hosting
- **Firebase Cloud Functions**: API proxy layer for backend communication

### Application Tier
- **Node.js Backend**: Express server on Google App Engine
- **Django Backend**: Kubernetes-deployed application with PostgreSQL

### Data Tier
- **Google Cloud Storage**: Primary data storage for media files, transcripts, and project data
- **Secret Manager**: Secure credential storage

### External Integrations
- **Google Generative Language API**: Real-time AI conversation
- **Google Speech-to-Text API**: Live audio transcription
- **Email Services**: Automated notification system

---

## Technology Stack

### Frontend Technologies
- React 18 with TypeScript for type-safe development
- WebSocket API for real-time AI communication
- MediaRecorder API for audio/video capture
- Firebase SDK for hosting and cloud functions

### Backend Technologies
- Node.js 20 with Express.js framework
- Multer for multipart file upload handling
- Google Cloud Storage SDK for file management
- Google Speech-to-Text SDK for transcription services
- CORS middleware for cross-origin request handling

### System Recruiter Technologies
- Django 4.x web framework
- Django REST Framework for API development
- Django Storages with GCS backend

### Cloud Infrastructure
- Google Cloud Platform as primary cloud provider
- Firebase Hosting for frontend deployment
- Google App Engine for Node.js backend
- Google Kubernetes Engine (GKE) for Django application
- Cloud Build for CI/CD pipelines
- Cloud Monitoring for observability

### AI and ML Services
- Google Generative Language API for conversational AI
- Google Speech-to-Text API with latest_long model
- Groq API for question generation
- Custom evaluation models for candidate assessment

---

## Google Cloud Service Account Setup

### Service Account Overview

The application uses a dedicated service account for secure access to Google Cloud services with principle of least privilege access control.

**Service Account Details:**
- Email: `django-gke-sa@happierwork-ai-stages.iam.gserviceaccount.com`
- Project ID: `happierwork-ai-stages`
- Purpose: Secure authentication for Django backend to access GCS, Cloud SQL, and other GCP services

### Creating the Service Account

#### Using Google Cloud Console
1. Navigate to Google Cloud Console
2. Select project `happierwork-ai-stages`
3. Go to IAM & Admin > Service Accounts
4. Click Create Service Account
5. Enter details:
   - Service account name: `django-gke-sa`
   - Service account ID: `django-gke-sa` (auto-generated)
   - Description: "Service account for Django backend running on GKE"
6. Click Create and Continue

#### Using gcloud CLI
```bash
gcloud iam service-accounts create django-gke-sa \
    --description="Service account for Django backend running on GKE" \
    --display-name="Django GKE Service Account" \
    --project=happierwork-ai-stages
```

### Required IAM Roles and Permissions

#### Storage Permissions
```bash
# Storage Object Admin - for full GCS bucket access
gcloud projects add-iam-policy-binding happierwork-ai-stages \
    --member="serviceAccount:django-gke-sa@happierwork-ai-stages.iam.gserviceaccount.com" \
    --role="roles/storage.objectAdmin"

# Storage Legacy Bucket Reader - for bucket listing
gcloud projects add-iam-policy-binding happierwork-ai-stages \
    --member="serviceAccount:django-gke-sa@happierwork-ai-stages.iam.gserviceaccount.com" \
    --role="roles/storage.legacyBucketReader"
```

#### Kubernetes Permissions
```bash
# Kubernetes Engine Service Agent - for GKE operations
gcloud projects add-iam-policy-binding happierwork-ai-stages \
    --member="serviceAccount:django-gke-sa@happierwork-ai-stages.iam.gserviceaccount.com" \
    --role="roles/container.serviceAgent"
```

#### Secret Manager Permissions
```bash
# Secret Manager Secret Accessor - for accessing secrets
gcloud projects add-iam-policy-binding happierwork-ai-stages \
    --member="serviceAccount:django-gke-sa@happierwork-ai-stages.iam.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor"
```

### Service Account Key Generation

```bash
# Generate and download key
gcloud iam service-accounts keys create ~/django-gke-sa-key.json \
    --iam-account=django-gke-sa@happierwork-ai-stages.iam.gserviceaccount.com
```



### Kubernetes Secret Configuration

#### Create Kubernetes Secret from Service Account Key
```bash
kubectl create secret generic gcp-service-account-key \
    --from-file=key.json=~/django-gke-sa-key.json \
    --namespace=default
```

#### Alternative - Create from literal values
```bash
kubectl create secret generic gcp-service-account-key \
    --from-literal=key.json='{"type":"service_account","project_id":"happierwork-ai-stages",...}' \
    --namespace=default
```

### Environment Configuration

#### Django Settings Configuration
```python
# settings.py
import os
import json
from google.oauth2 import service_account

# Google Cloud Storage Configuration
if os.getenv('GOOGLE_APPLICATION_CREDENTIALS'):
    # For local development
    GS_CREDENTIALS = service_account.Credentials.from_service_account_file(
        os.getenv('GOOGLE_APPLICATION_CREDENTIALS')
    )
else:
    # For Kubernetes deployment
    try:
        with open('/etc/gcp/key.json', 'r') as f:
            service_account_info = json.load(f)
        GS_CREDENTIALS = service_account.Credentials.from_service_account_info(
            service_account_info
        )
    except FileNotFoundError:
        # Fallback to default credentials
        GS_CREDENTIALS = None

DEFAULT_FILE_STORAGE = 'storages.backends.gcloud.GoogleCloudStorage'
GS_BUCKET_NAME = 'your-bucket-name'
GS_PROJECT_ID = 'happierwork-ai-stages'
```

#### Kubernetes Deployment Configuration
```yaml
# Deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: django-backend
spec:
  template:
    spec:
      containers:
      - name: django-backend
        image: asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest
        volumeMounts:
        - name: gcp-service-account-volume
          mountPath: /etc/gcp
          readOnly: true
        env:
        - name: GOOGLE_APPLICATION_CREDENTIALS
          value: /etc/gcp/key.json
      volumes:
      - name: gcp-service-account-volume
        secret:
          secretName: gcp-service-account-key
```

---



# Docker Image Build and Push
docker build -t asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest .
docker push asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest

Kubernetes Deployment
# Create service account secret
kubectl create secret generic gcp-service-account-key \
    --from-file=key.json=~/django-gke-sa-key.json

# Apply deployments
kubectl apply -f system/k8s/Deployment.yaml
kubectl apply -f system/k8s/service.yaml

# Update deployment
kubectl rollout restart deployment django-backend

# Debug
kubectl exec -it <pod-name> -- /bin/bash

# Pods
kubectl get pods

Kubernetes Secrets
kubectl create secret generic django-secrets \
  --from-literal=django-secret-key='your-django-secret-key' \
  --from-literal=db-password='your-database-password' \
  --from-literal=groq-api-key='your-groq-api-key' \
  --dry-run=client -o yaml | kubectl apply -f -

# Frontend Deployment
npm install           # Install/update dependencies
npm run build         # Build your app for production (make sure this creates your build folder)
firebase deploy --only hosting


This documentation provides a comprehensive overview of the HappierWork AI Interview app, its architecture, deployment, and usage instructions, including detailed service account setup and IAM configuration.


## Frontend Architecture (AIInterview)

The frontend is a React-based single-page application that provides the candidate interview experience with real-time AI interaction and comprehensive media handling capabilities.

### Core Components Architecture

#### AudioRecorder Class

The AudioRecorder class manages audio capture and processing:

```typescript
class AudioRecorder {
  private mediaStream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  
  async start(): Promise<void> {
    // Initialize audio capture and processing
    this.mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.audioContext = new AudioContext({ sampleRate: 16000 });
    // Setup audio processing pipeline
  }
  
  stop(): void {
    // Cleanup audio resources
  }
  
  on(event: string, callback: Function): void {
    // Register event listeners for 'data', 'utteranceStart', 'utteranceEnd'
  }
}
```

**Key Features:**
- Captures raw PCM audio data at 16kHz sample rate
- Buffers audio chunks for efficient processing
- Detects utterance boundaries using voice activity detection
- Emits events for audio data and speech activity
- Handles microphone permissions and error states

#### LiveTranscript Component

Manages real-time speech-to-text transcription with intelligent filtering:

```typescript
const LiveTranscript: React.FC<LiveTranscriptProps> = ({
  onCandidateTranscript,
  connected
}) => {
  const [transcriptStatus, setTranscriptStatus] = useState<string>('Ready');
  const [accumulatedAudio, setAccumulatedAudio] = useState<Uint8Array[]>([]);
  
  const sendAudioForTranscription = useCallback(async (audioData: Uint8Array) => {
    // Convert PCM to WAV format
    const wavBlob = createWavBlob(audioData);
    const base64Audio = await blobToBase64(wavBlob);
    
    // Send to Google Speech-to-Text API
    const response = await fetch('/api/speech-to-text', {
      method: 'POST',
      body: JSON.stringify({
        audio: base64Audio,
        config: {
          encoding: 'WEBM_OPUS',
          sampleRateHertz: 16000,
          languageCode: 'en-US',
          model: 'latest_long'
        }
      })
    });
    
    const result = await response.json();
    if (result.transcript && !isSilencePhrase(result.transcript)) {
      onCandidateTranscript(result.transcript);
    }
  }, [connected, onCandidateTranscript]);
  
  return (
    <div className="live-transcript">
      <div className="status">Status: {transcriptStatus}</div>
      {/* Transcript display UI */}
    </div>
  );
};
```

**Features:**
- Live transcription using Google Speech-to-Text API with latest_long model
- Audio buffering and batch processing for efficiency
- Silence detection and filtering of common filler phrases
- Real-time status updates and error handling
- Integration with candidate response tracking

#### MultimodalLiveClient Class

Core WebSocket client for Google Generative Language API integration:

```typescript
class MultimodalLiveClient {
  private websocket: WebSocket | null = null;
  private eventEmitter: EventEmitter;
  private sessionResumptionHandle: string | null = null;
  
  async connect(config: LiveAPIConfig): Promise<void> {
    const websocketUrl = `${config.url}?key=${config.apiKey}`;
    this.websocket = new WebSocket(websocketUrl);
    
    this.websocket.onopen = () => {
      // Send session setup with resumption handle if available
      if (config.sessionResumption?.handle) {
        this.send({
          setup: {
            model: config.model,
            generationConfig: config.generationConfig,
            sessionResumption: config.sessionResumption
          }
        });
      }
      this.eventEmitter.emit('open');
    };
    
    this.websocket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };
  }
  
  private handleMessage(message: any): void {
    switch (message.type) {
      case 'content':
        this.eventEmitter.emit('content', message.content);
        break;
      case 'audio':
        this.eventEmitter.emit('audio', message.audio);
        break;
      case 'sessionResumption':
        this.sessionResumptionHandle = message.handle;
        localStorage.setItem('sessionResumptionHandle', message.handle);
        break;
      case 'toolCall':
        this.eventEmitter.emit('toolCall', message.toolCall);
        break;
    }
  }
  
  sendAudio(audioData: ArrayBuffer): void {
    if (this.websocket?.readyState === WebSocket.OPEN) {
      this.send({
        realtimeInput: {
          mediaChunks: [{
            mimeType: 'audio/pcm',
            data: btoa(String.fromCharCode(...new Uint8Array(audioData)))
          }]
        }
      });
    }
  }
}
```

**Capabilities:**
- WebSocket connection management with reconnection logic
- Session resumption using persistent handles stored in localStorage
- Real-time audio streaming to Google Generative Language API
- Event-driven architecture for handling AI responses
- Support for multimodal input (audio, video, text)
- Tool call handling and response processing

#### useLiveAPI Hook

React hook that wraps the MultimodalLiveClient for state management:

```typescript
const useLiveAPI = (config: LiveAPIConfig) => {
  const [client] = useState(() => new MultimodalLiveClient());
  const [connected, setConnected] = useState(false);
  const [conversationId] = useState(() => generateUniqueId());
  const [aiAudioBuffer, setAiAudioBuffer] = useState<ArrayBuffer[]>([]);
  
  const connect = useCallback(async () => {
    try {
      const storedResumptionId = localStorage.getItem("sessionResumptionHandle");
      await client.connect({
        ...config,
        sessionResumption: { handle: storedResumptionId ?? "" }
      });
      setConnected(true);
      
      // Send interview start status to backend
      await fetch('/api/start-interview/', {
        method: 'POST',
        body: JSON.stringify({
          project: config.project,
          username: config.username,
          conversationId: conversationId
        })
      });
    } catch (error) {
      console.error('Connection failed:', error);
      setConnected(false);
    }
  }, [client, config, conversationId]);
  
  const disconnect = useCallback(async () => {
    client.disconnect();
    setConnected(false);
    
    // Upload buffered AI audio
    if (aiAudioBuffer.length > 0) {
      const combinedAudio = combineAudioBuffers(aiAudioBuffer);
      await uploadAiAudio(combinedAudio, conversationId);
      setAiAudioBuffer([]);
    }
    
    // Send interview completion status
    await fetch('/api/complete-interview/', {
      method: 'POST',
      body: JSON.stringify({
        project: config.project,
        username: config.username,
        conversationId: conversationId
      })
    });
    
    // Trigger transcription processing
    await fetch('/api/process-transcription', {
      method: 'POST',
      body: JSON.stringify({
        project: config.project,
        username: config.username
      })
    });
  }, [client, aiAudioBuffer, conversationId, config]);
  
  // Buffer AI audio chunks
  useEffect(() => {
    const handleAiAudio = (audioData: ArrayBuffer) => {
      setAiAudioBuffer(prev => [...prev, audioData]);
    };
    
    client.on('audio', handleAiAudio);
    return () => client.off('audio', handleAiAudio);
  }, [client]);
  
  return {
    client,
    connect,
    disconnect,
    connected,
    conversationId
  };
};
```

### Interview Flow Management

#### ControlTray Component

Manages interview controls and media streams:

```typescript
const ControlTray: React.FC<ControlTrayProps> = ({ 
  onConnect, 
  onDisconnect, 
  connected 
}) => {
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [videoRecorder, setVideoRecorder] = useState<MediaRecorder | null>(null);
  const [gazeAversionCount, setGazeAversionCount] = useState(0);
  
  useEffect(() => {
    initializeStreams();
    return () => cleanupStreams();
  }, []);
  
  const initializeStreams = async () => {
    try {
      // Initialize webcam stream
      const webcam = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: true
      });
      setWebcamStream(webcam);
      
      // Initialize screen capture (optional)
      const screen = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      });
      setScreenStream(screen);
    } catch (error) {
      console.error('Failed to initialize media streams:', error);
    }
  };
  
  const startVideoRecording = () => {
    if (webcamStream) {
      const recorder = new MediaRecorder(webcamStream, {
        mimeType: 'video/webm;codecs=vp9'
      });
      
      recorder.ondataavailable = async (event) => {
        if (event.data.size > 0) {
          await uploadVideo(event.data);
        }
      };
      
      recorder.start(5000); // Record in 5-second chunks
      setVideoRecorder(recorder);
    }
  };
  
  const performCheatDetection = async () => {
    if (webcamStream) {
      const canvas = document.createElement('canvas');
      const video = document.createElement('video');
      video.srcObject = webcamStream;
      
      // Capture frame and analyze for gaze aversion
      const context = canvas.getContext('2d');
      context?.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      const imageData = canvas.toDataURL('image/jpeg');
      const gazeResult = await analyzeGaze(imageData);
      
      if (!gazeResult.lookingAtScreen) {
        setGazeAversionCount(prev => prev + 1);
      }
    }
  };
  
  // Periodic cheat detection
  useEffect(() => {
    if (connected) {
      const interval = setInterval(performCheatDetection, 2000);
      return () => clearInterval(interval);
    }
  }, [connected]);
  
  const handleInterviewEnd = () => {
    window.dispatchEvent(new Event('interviewEnd'));
    if (videoRecorder) {
      videoRecorder.stop();
    }
    
    // Send cheat detection results
    fetch('/api/cheat-detection', {
      method: 'POST',
      body: JSON.stringify({
        gazeAversionCount,
        timestamp: new Date().toISOString()
      })
    });
  };
  
  return (
    <div className="control-tray">
      <button
        onClick={connected ? handleInterviewEnd : onConnect}
        className={connected ? "stop-button" : "start-button"}
      >
        {connected ? "Stop Interview" : "Start Interview"}
      </button>
      <div className="status-indicators">
        <div className="connection-status">
          Status: {connected ? "Connected" : "Disconnected"}
        </div>
        <div className="gaze-counter">
          Gaze Aversions: {gazeAversionCount}
        </div>
      </div>
    </div>
  );
};
```

### System Instructions and AI Configuration

The AI interviewer is configured with comprehensive system instructions:

```typescript
export const interviewerInstructions = `
You are an experienced, empathetic technical interviewer conducting a structured interview. 

PERSONALITY AND TONE:
- Speak slowly and clearly in simple English
- Be warm, encouraging, and professional
- Show genuine interest in the candidate's responses
- Maintain a conversational yet focused approach

INTERVIEW METHODOLOGY:
1. RAPPORT BUILDING (2-3 minutes):
   - Welcome the candidate warmly
   - Brief introduction about yourself and the process
   - Ask an ice-breaker question to help them settle

2. CORE INTERVIEW LOOP:
   - Present questions one at a time from the provided question set
   - Listen actively to responses
   - Ask intelligent follow-up questions to probe deeper
   - Clarify technical concepts when needed
   - Encourage detailed explanations with examples

3. EVALUATION CRITERIA:
   - Technical accuracy and depth of knowledge
   - Problem-solving approach and methodology
   - Communication clarity and structure
   - Practical experience and examples
   - Ability to handle follow-up questions

4. EXCEPTION HANDLING:
   - If candidate says "I don't know", probe gently for partial knowledge
   - If response is unclear, ask for clarification politely
   - If candidate goes off-topic, guide them back gently

5. INTERVIEW CONCLUSION:
   - Thank the candidate for their time
   - Explain next steps in the process
   - End on a positive, encouraging note

TECHNICAL GUIDELINES:
- Adapt question difficulty based on candidate responses
- Focus on understanding rather than memorization
- Allow thinking time before expecting responses
- Encourage candidates to walk through their thought process
`;
```

---

## Backend Architecture (Node.js)

The Node.js backend serves as the media processing and transcription hub, handling file uploads, user authentication, and integration with Google Cloud services.

### Server Configuration and Middleware

```javascript
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const { Storage } = require('@google-cloud/storage');
const speech = require('@google-cloud/speech');

const app = express();
const port = process.env.PORT || 8080;

// Configure CORS for frontend domain
app.use(cors({
  origin: ['https://happierwork.web.app', 'http://localhost:3000'],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
});

// Initialize Google Cloud Storage
const storage = new Storage({
  projectId: 'happierwork-ai-stages',
  keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS
});

const bucket = storage.bucket('happierwork-interview-data');

// Initialize Speech-to-Text client
const speechClient = new speech.SpeechClient();

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
```

### Media Upload Endpoints

#### User Audio Upload

```javascript
app.post('/upload', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided' });
    }

    const { project, username, conversationId } = req.body;
    const timestamp = new Date().toISOString();
    const filename = `${project}/${username}/audio/${conversationId}_${timestamp}.webm`;

    // Upload to Google Cloud Storage
    const file = bucket.file(filename);
    const stream = file.createWriteStream({
      metadata: {
        contentType: req.file.mimetype,
        metadata: {
          project,
          username,
          conversationId,
          uploadTime: timestamp,
          fileType: 'user_audio'
        }
      }
    });

    stream.on('error', (error) => {
      console.error('Upload error:', error);
      res.status(500).json({ error: 'Upload failed' });
    });

    stream.on('finish', () => {
      console.log(`Audio uploaded successfully: ${filename}`);
      res.status(200).json({ 
        message: 'Audio uploaded successfully',
        filename,
        size: req.file.buffer.length
      });
    });

    stream.end(req.file.buffer);
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
```

#### AI Audio Upload

```javascript
app.post('/upload-ai', upload.single('audio'), async (req, res) => {
  try {
    const { project, username, conversationId } = req.body;
    const timestamp = new Date().toISOString();
    const filename = `${project}/${username}/ai_audio/${conversationId}_${timestamp}.wav`;

    const file = bucket.file(filename);
    const stream = file.createWriteStream({
      metadata: {
        contentType: 'audio/wav',
        metadata: {
          project,
          username,
          conversationId,
          uploadTime: timestamp,
          fileType: 'ai_audio'
        }
      }
    });

    stream.on('finish', () => {
      res.status(200).json({ 
        message: 'AI audio uploaded successfully',
        filename 
      });
    });

    stream.end(req.file.buffer);
  } catch (error) {
    console.error('AI audio upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
```

#### Video Upload

```javascript
app.post('/upload-video', upload.single('video'), async (req, res) => {
  try {
    const { project, username, conversationId } = req.body;
    const timestamp = new Date().toISOString();
    const filename = `${project}/${username}/video/${conversationId}_${timestamp}.webm`;

    const file = bucket.file(filename);
    const stream = file.createWriteStream({
      metadata: {
        contentType: req.file.mimetype,
        metadata: {
          project,
          username,
          conversationId,
          uploadTime: timestamp,
          fileType: 'video'
        }
      }
    });

    stream.on('finish', () => {
      res.status(200).json({ 
        message: 'Video uploaded successfully',
        filename 
      });
    });

    stream.end(req.file.buffer);
  } catch (error) {
    console.error('Video upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});
```

### User Authentication System

```javascript
app.post('/login', async (req, res) => {
  try {
    const { username, password, project } = req.body;
    
    if (!username || !password || !project) {
      return res.status(400).json({ 
        error: 'Username, password, and project are required' 
      });
    }

    // Fetch user data from GCS
    const userFile = bucket.file(`${project}/users/${username}.json`);
    const [exists] = await userFile.exists();
    
    if (!exists) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const [userData] = await userFile.download();
    const user = JSON.parse(userData.toString());

    // Verify password
    if (user.password !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check user status
    if (user.status === 'completed') {
      return res.status(403).json({ 
        error: 'Interview already completed' 
      });
    }

    // Update user status to in_progress
    user.status = 'interview_in_progress';
    user.last_login = new Date().toISOString();
    
    // Save updated user data
    await userFile.save(JSON.stringify(user, null, 2), {
      metadata: {
        contentType: 'application/json'
      }
    });

    // Update summary CSV
    await updateSummaryCSV(project, username, 'interview_in_progress');

    res.status(200).json({
      message: 'Login successful',
      user: {
        username: user.username,
        email: user.email,
        question_set: user.question_set,
        status: user.status
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Helper function to update summary CSV
async function updateSummaryCSV(project, username, status) {
  try {
    const summaryFile = bucket.file(`${project}/summary.csv`);
    const [exists] = await summaryFile.exists();
    
    if (exists) {
      const [csvData] = await summaryFile.download();
      let csvContent = csvData.toString();
      
      // Update the specific user's status
      const lines = csvContent.split('\n');
      const updatedLines = lines.map(line => {
        if (line.includes(username)) {
          const columns = line.split(',');
          columns[3] = status; // Assuming status is in 4th column
          return columns.join(',');
        }
        return line;
      });
      
      // Save updated CSV
      await summaryFile.save(updatedLines.join('\n'));
    }
  } catch (error) {
    console.error('Error updating summary CSV:', error);
  }
}
```

### Interview Session Management

#### Start Interview Endpoint

```javascript
app.post('/start-interview/', async (req, res) => {
  try {
    const { project, username, conversationId } = req.body;
    
    if (!project || !username || !conversationId) {
      return res.status(400).json({
        error: 'Project, username, and conversationId are required'
      });
    }

    // Create session data
    const sessionData = {
      project,
      username,
      conversationId,
      startTime: new Date().toISOString(),
      status: 'active',
      metadata: {
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
        sessionId: generateSessionId()
      }
    };

    // Save session data to GCS
    const sessionFile = bucket.file(`${project}/${username}/sessions/${conversationId}.json`);
    await sessionFile.save(JSON.stringify(sessionData, null, 2), {
      metadata: {
        contentType: 'application/json'
      }
    });

    // Log interview start
    console.log(`Interview started: ${project}/${username}/${conversationId}`);

    res.status(200).json({
      message: 'Interview session started successfully',
      sessionId: sessionData.metadata.sessionId,
      conversationId
    });

  } catch (error) {
    console.error('Start interview error:', error);
    res.status(500).json({ error: 'Failed to start interview session' });
  }
});

function generateSessionId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}
```

#### Complete Interview Endpoint

```javascript
app.post('/complete-interview/', async (req, res) => {
  try {
    const { project, username, conversationId } = req.body;
    
    // Update session data
    const sessionFile = bucket.file(`${project}/${username}/sessions/${conversationId}.json`);
    const [exists] = await sessionFile.exists();
    
    if (exists) {
      const [sessionData] = await sessionFile.download();
      const session = JSON.parse(sessionData.toString());
      
      session.endTime = new Date().toISOString();
      session.status = 'completed';
      session.duration = calculateDuration(session.startTime, session.endTime);
      
      await sessionFile.save(JSON.stringify(session, null, 2));
    }

    // Update user status
    const userFile = bucket.file(`${project}/users/${username}.json`);
    const [userExists] = await userFile.exists();
    
    if (userExists) {
      const [userData] = await userFile.download();
      const user = JSON.parse(userData.toString());
      
      user.status = 'completed';
      user.completion_time = new Date().toISOString();
      
      await userFile.save(JSON.stringify(user, null, 2));
      await updateSummaryCSV(project, username, 'completed');
    }

    res.status(200).json({
      message: 'Interview completed successfully'
    });

  } catch (error) {
    console.error('Complete interview error:', error);
    res.status(500).json({ error: 'Failed to complete interview' });
  }
});

function calculateDuration(startTime, endTime) {
  const start = new Date(startTime);
  const end = new Date(endTime);
  const durationMs = end.getTime() - start.getTime();
  
  return {
    milliseconds: durationMs,
    seconds: Math.floor(durationMs / 1000),
    minutes: Math.floor(durationMs / (1000 * 60)),
    formatted: formatDuration(durationMs)
  };
}

function formatDuration(ms) {
  const minutes = Math.floor(ms / (1000 * 60));
  const seconds = Math.floor((ms % (1000 * 60)) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}
```

### Transcription Service Implementation

#### Process Transcription Endpoint

```javascript
app.post('/process-transcription', async (req, res) => {
  try {
    const { project, username } = req.body;
    
    if (!project || !username) {
      return res.status(400).json({
        error: 'Project and username are required'
      });
    }

    console.log(`Starting transcription for: ${project}/${username}`);

    // Trigger transcription processing asynchronously
    processTranscriptionAsync(project, username);

    res.status(200).json({
      message: 'Transcription processing started',
      status: 'processing'
    });

  } catch (error) {
    console.error('Process transcription error:', error);
    res.status(500).json({ error: 'Failed to start transcription processing' });
  }
});

async function processTranscriptionAsync(project, username) {
  try {
    console.log(`Processing transcription for ${project}/${username}`);

    // List all audio files
    const audioFiles = await listAudioFiles(project, username);
    console.log(`Found ${audioFiles.length} audio files`);

    const transcriptions = [];
    const combinedTranscript = [];

    // Process each audio file
    for (let i = 0; i < audioFiles.length; i++) {
      const file = audioFiles[i];
      console.log(`Processing file ${i + 1}/${audioFiles.length}: ${file.name}`);

      try {
        // Download audio file
        const [audioData] = await file.download();
        
        // Determine audio format
        const mimeType = file.metadata.contentType || 'audio/webm';
        const encoding = getAudioEncoding(mimeType);
        
        // Configure transcription request
        const request = {
          audio: {
            content: audioData.toString('base64')
          },
          config: {
            encoding: encoding,
            sampleRateHertz: 16000,
            languageCode: 'en-US',
            model: 'latest_long',
            enableWordTimeOffsets: true,
            enableAutomaticPunctuation: true,
            maxAlternatives: 1
          }
        };

        // Send to Speech-to-Text API
        const [response] = await speechClient.recognize(request);
        
        if (response.results && response.results.length > 0) {
          const transcript = response.results
            .map(result => result.alternatives[0].transcript)
            .join(' ');
          
          const transcriptionData = {
            filename: file.name,
            transcript: transcript,
            confidence: response.results[0].alternatives[0].confidence,
            words: response.results[0].alternatives[0].words || [],
            timestamp: new Date().toISOString()
          };
          
          transcriptions.push(transcriptionData);
          
          // Determine speaker (user or AI) based on file path
          const speaker = file.name.includes('/ai_audio/') ? 'AI' : 'User';
          combinedTranscript.push({
            speaker: speaker,
            text: transcript,
            timestamp: extractTimestampFromFilename(file.name),
            confidence: transcriptionData.confidence
          });

          // Save individual transcription
          const transcriptFile = bucket.file(
            `${project}/${username}/transcripts/${file.name.split('/').pop()}.txt`
          );
          await transcriptFile.save(transcript);
        }

        // Rate limiting to avoid API quota issues
        if (i < audioFiles.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

      } catch (fileError) {
        console.error(`Error processing file ${file.name}:`, fileError);
        // Continue processing other files
      }
    }

    // Sort combined transcript by timestamp
    combinedTranscript.sort((a, b) => 
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );

    // Save combined transcript as text
    const combinedText = combinedTranscript
      .map(entry => `[${entry.speaker}]: ${entry.text}`)
      .join('\n\n');
    
    const combinedTranscriptFile = bucket.file(
      `${project}/${username}/combined_transcript.txt`
    );
    await combinedTranscriptFile.save(combinedText);

    // Save detailed transcript as JSON
    const detailedTranscriptFile = bucket.file(
      `${project}/${username}/detailed_transcript.json`
    );
    await detailedTranscriptFile.save(JSON.stringify({
      project,
      username,
      processed_at: new Date().toISOString(),
      total_files: audioFiles.length,
      successful_transcriptions: transcriptions.length,
      combined_transcript: combinedTranscript,
      individual_transcriptions: transcriptions
    }, null, 2));

    console.log(`Transcription completed for ${project}/${username}`);
    console.log(`Processed ${transcriptions.length}/${audioFiles.length} files successfully`);

  } catch (error) {
    console.error('Transcription processing error:', error);
  }
}

async function listAudioFiles(project, username) {
  const audioFiles = [];
  
  // List user audio files
  const [userAudioFiles] = await bucket.getFiles({
    prefix: `${project}/${username}/audio/`
  });
  audioFiles.push(...userAudioFiles);

  // List AI audio files
  const [aiAudioFiles] = await bucket.getFiles({
    prefix: `${project}/${username}/ai_audio/`
  });
  audioFiles.push(...aiAudioFiles);

  return audioFiles.filter(file => 
    file.name.endsWith('.webm') || 
    file.name.endsWith('.wav') || 
    file.name.endsWith('.mp3')
  );
}

function getAudioEncoding(mimeType) {
  const encodingMap = {
    'audio/webm': 'WEBM_OPUS',
    'audio/wav': 'LINEAR16',
    'audio/mp3': 'MP3',
    'audio/mpeg': 'MP3',
    'audio/ogg': 'OGG_OPUS'
  };
  
  return encodingMap[mimeType] || 'WEBM_OPUS';
}

function extractTimestampFromFilename(filename) {
  const timestampMatch = filename.match(/(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)/);
  return timestampMatch ? timestampMatch[1] : new Date().toISOString();
}
```

---

## System Recruiter View (Django App)

### Django Project Structure and Configuration

#### Project Architecture
```
system/
├── manage.py
├── requirements.txt
├── django_secrets/
│   ├── __init__.py
│   └── secrets.py
├── system/
│   ├── __init__.py
│   ├── settings.py
│   ├── urls.pyg
│   └── wsgi.py
├── question_generator/
│   ├── __init__.py
│   ├── admin.py
│   ├── apps.py
│   ├── models.py
│   ├── views.py
│   ├── urls.py
│   ├── forms.py
│   ├── services.py
│   └── templates/
└── staticfiles/
```

#### Django Settings Configuration (settings.py)

```python
import os
from django_secrets.secrets import *

BASE_DIR = Path(__file__).resolve().parent.parent

# Security settings
SECRET_KEY = DJANGO_SECRET_KEY
DEBUG = os.getenv('DEBUG', 'False') == 'True'
ALLOWED_HOSTS = ['*']

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'question_generator',
]

# Database configuration
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': DATABASE_NAME,
        'USER': DATABASE_USER,
        'PASSWORD': DATABASE_PASSWORD,
        'HOST': DATABASE_HOST,
        'PORT': DATABASE_PORT,
    }
}

# Google Cloud Storage configuration
GOOGLE_CLOUD_PROJECT = GCP_PROJECT_ID
DEFAULT_FILE_STORAGE = 'storages.backends.gcloud.GoogleCloudStorage'
GS_BUCKET_NAME = GCS_BUCKET_NAME
```

### Views and Endpoints Detailed Implementation

#### Landing and Project Management Views

**landing(request) - Landing Page**
- URL Pattern: `/`
- Method: GET
- Purpose: Renders the main landing page for the question generator app

```python
def landing(request):
    return render(request, 'question_generator/landing.html')
```

**list_projects(request) - Project Directory Listing**
- URL Pattern: `/api/projects/`
- Method: GET
- Purpose: Lists all project folders in Google Cloud Storage bucket
- Response: JSON array of project names

```python
def list_projects(request):
    try:
        # List all directories in GCS bucket root
        projects = []
        for blob in default_storage.bucket.list_blobs():
            if '/' in blob.name:
                project_name = blob.name.split('/')[0]
                if project_name not in projects:
                    projects.append(project_name)
        return JsonResponse({'projects': projects})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)
```

**create_project(request) - New Project Creation**
- URL Pattern: `/api/projects/create/`
- Method: POST
- Parameters:
  - `project_name`: Name of the new project
  - `project_type`: Type of project (solver/software_engineering/general)
- Purpose: Creates new project directory structure in GCS

```python
def create_project(request):
    if request.method == 'POST':
        project_name = request.POST.get('project_name')
        project_type = request.POST.get('project_type', 'general')
        
        # Create project directory structure
        directories = [
            f"{project_name}/question-set/",
            f"{project_name}/users/",
            f"{project_name}/evaluations/"
        ]
        
        if project_type == 'solver':
            directories.append(f"{project_name}/question-set/solver-round/")
        
        for directory in directories:
            default_storage.save(f"{directory}.gitkeep", ContentFile(b""))
        
        return JsonResponse({'success': True, 'project': project_name})
```

**open_project(request) - Project Access**
- URL Pattern: `/api/projects/open/`
- Method: POST
- Parameters: `project_name`: Name of project to open
- Purpose: Sets active project in session without password verification

```python
def open_project(request):
    if request.method == 'POST':
        project_name = request.POST.get('project_name')
        request.session['active_project'] = project_name
        return JsonResponse({'success': True, 'project': project_name})
```

#### Question Set Management Views

**list_solver_round_categories(request) - Solver Categories**
- URL Pattern: `/api/solver-categories/`
- Method: GET
- Purpose: Lists categories under solver-round question sets

```python
def list_solver_round_categories(request):
    project = request.session.get('active_project')
    if not project:
        return JsonResponse({'error': 'No active project'}, status=400)
    
    prefix = f"{project}/question-set/solver-round/"
    categories = set()
    
    for blob in default_storage.bucket.list_blobs(prefix=prefix):
        path_parts = blob.name[len(prefix):].split('/')
        if len(path_parts) > 1 and path_parts[0]:
            categories.add(path_parts[0])
    
    return JsonResponse({'categories': list(categories)})
```

**list_solver_round_question_sets(request, category) - Solver Question Sets**
- URL Pattern: `/api/solver-categories/<str:category>/question-sets/`
- Method: GET
- Purpose: Lists question set JSON files in a solver category

```python
def list_solver_round_question_sets(request, category):
    project = request.session.get('active_project')
    prefix = f"{project}/question-set/solver-round/{category}/"
    
    question_sets = []
    for blob in default_storage.bucket.list_blobs(prefix=prefix):
        if blob.name.endswith('.json'):
            filename = blob.name.split('/')[-1]
            question_sets.append({
                'filename': filename,
                'name': filename.replace('.json', ''),
                'path': blob.name
            })
    
    return JsonResponse({'question_sets': question_sets})
```

**generate(request) - Question Set Generation**
- URL Pattern: `/generate/`
- Method: GET/POST
- Purpose: Generates new question sets using Groq API
- Parameters:
  - `prompt`: Question generation prompt
  - `question_type`: Type of questions (solver/software_engineering/general)
  - `category`: Category for organization
  - `num_questions`: Number of questions to generate

```python
def generate(request):
    if request.method == 'POST':
        prompt = request.POST.get('prompt')
        question_type = request.POST.get('question_type', 'general')
        category = request.POST.get('category', 'default')
        num_questions = int(request.POST.get('num_questions', 5))
        
        # Initialize Groq client
        client = Groq(api_key=GROQ_API_KEY)
        
        # Generate questions based on type
        if question_type == 'solver':
            system_prompt = """Generate coding problem-solving questions..."""
        elif question_type == 'software_engineering':
            system_prompt = """Generate software engineering questions..."""
        else:
            system_prompt = """Generate general interview questions..."""
        
        # Call Groq API
        response = client.chat.completions.create(
            model="llama3-70b-8192",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": f"Generate {num_questions} questions about: {prompt}"}
            ]
        )
        
        # Parse and save question set
        questions = parse_groq_response(response.choices[0].message.content)
        question_set = {
            'metadata': {
                'prompt': prompt,
                'type': question_type,
                'category': category,
                'generated_at': timezone.now().isoformat(),
                'num_questions': len(questions)
            },
            'questions': questions
        }
        
        # Save to GCS
        filename = f"{prompt.replace(' ', '_')}_{timezone.now().strftime('%Y%m%d_%H%M%S')}.json"
        file_path = f"{request.session['active_project']}/question-set/{category}/{filename}"
        
        default_storage.save(file_path, ContentFile(json.dumps(question_set, indent=2)))
        
        return JsonResponse({'success': True, 'filename': filename})
```

**approve_question_set(request, prompt, set_name) - Question Set Approval**
- URL Pattern: `/question-sets/<str:prompt>/<str:set_name>/approve/`
- Method: POST
- Purpose: Approves a question set for use and un-approves others in same category

```python
def approve_question_set(request, prompt, set_name):
    project = request.session.get('active_project')
    file_path = f"{project}/question-set/{prompt}/{set_name}.json"
    
    # Load and update question set
    try:
        file_content = default_storage.open(file_path).read()
        question_set = json.loads(file_content)
        
        # Set approval status
        question_set['metadata']['approved'] = True
        question_set['metadata']['approved_at'] = timezone.now().isoformat()
        
        # Save updated file
        default_storage.save(file_path, ContentFile(json.dumps(question_set, indent=2)))
        
        # Un-approve other sets in same category
        category_prefix = f"{project}/question-set/{prompt}/"
        for blob in default_storage.bucket.list_blobs(prefix=category_prefix):
            if blob.name != file_path and blob.name.endswith('.json'):
                other_content = json.loads(blob.download_as_text())
                other_content['metadata']['approved'] = False
                default_storage.save(blob.name, ContentFile(json.dumps(other_content, indent=2)))
        
        return JsonResponse({'success': True})
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)
```

#### User Management and CSV Upload Views

**upload_csv(request) - User Data Upload**
- URL Pattern: `/upload-csv/`
- Method: POST
- Parameters: `csv_file`: CSV file containing user data
- Purpose: Processes CSV file and creates user JSON files with auto-assigned question sets

```python
def upload_csv(request):
    if request.method == 'POST' and request.FILES.get('csv_file'):
        csv_file = request.FILES['csv_file']
        project = request.session.get('active_project')
        
        # Read CSV data
        decoded_file = csv_file.read().decode('utf-8')
        csv_data = csv.DictReader(decoded_file.splitlines())
        
        users_created = []
        
        for row in csv_data:
            # Extract user data
            user_data = {
                'username': row.get('username'),
                'password': row.get('password'),
                'email': row.get('email'),
                'name': row.get('name'),
                'status': 'todo',
                'created_at': timezone.now().isoformat(),
                'interview_link': generate_interview_link(row.get('username'), project)
            }
            
            # Auto-assign question set
            approved_sets = get_approved_question_sets(project)
            if approved_sets:
                user_data['assigned_question_set'] = approved_sets[0]
            
            # Save user JSON file
            user_file_path = f"{project}/users/{user_data['username']}.json"
            default_storage.save(user_file_path, ContentFile(json.dumps(user_data, indent=2)))
            
            users_created.append(user_data)
        
        # Update summary CSV
        update_summary_csv(project, users_created)
        
        return JsonResponse({
            'success': True, 
            'users_created': len(users_created),
            'users': users_created
        })
```

**get_uploaded_users(request) - User Data Retrieval**
- URL Pattern: `/api/users/`
- Method: GET
- Purpose: Returns JSON data of all uploaded users for table display

```python
def get_uploaded_users(request):
    project = request.session.get('active_project')
    users_prefix = f"{project}/users/"
    
    users = []
    for blob in default_storage.bucket.list_blobs(prefix=users_prefix):
        if blob.name.endswith('.json'):
            try:
                user_data = json.loads(blob.download_as_text())
                
                # Add evaluation flags if available
                eval_file = f"{project}/evaluations/{user_data['username']}/evaluation.json"
                if default_storage.exists(eval_file):
                    eval_data = json.loads(default_storage.open(eval_file).read())
                    user_data['evaluation_flags'] = eval_data.get('flags', {})
                    user_data['evaluation_score'] = eval_data.get('overall_score', 0)
                
                users.append(user_data)
            except Exception as e:
                continue
    
    return JsonResponse({'users': users})
```

#### Interview Status Management Views

**start_interview(request) - Interview Start Status**
- URL Pattern: `/api/interview/start/`
- Method: POST
- Parameters: `username`: Username of candidate starting interview
- Purpose: Updates user status to "interview_in_progress"

```python
def start_interview(request):
    if request.method == 'POST':
        username = request.POST.get('username')
        project = request.POST.get('project')
        
        user_file_path = f"{project}/users/{username}.json"
        
        try:
            # Load user data
            user_data = json.loads(default_storage.open(user_file_path).read())
            
            # Update status
            user_data['status'] = 'interview_in_progress'
            user_data['interview_started_at'] = timezone.now().isoformat()
            
            # Save updated data
            default_storage.save(user_file_path, ContentFile(json.dumps(user_data, indent=2)))
            
            # Update summary CSV
            update_user_in_summary_csv(project, username, {'status': 'interview_in_progress'})
            
            return JsonResponse({'success': True})
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)
```

**complete_interview(request) - Interview Completion Status**
- URL Pattern: `/api/interview/complete/`
- Method: POST
- Parameters: `username`: Username of candidate completing interview
- Purpose: Updates user status to "completed"

```python
def complete_interview(request):
    if request.method == 'POST':
        username = request.POST.get('username')
        project = request.POST.get('project')
        
        user_file_path = f"{project}/users/{username}.json"
        
        try:
            # Load user data
            user_data = json.loads(default_storage.open(user_file_path).read())
            
            # Update status
            user_data['status'] = 'completed'
            user_data['interview_completed_at'] = timezone.now().isoformat()
            
            # Save updated data
            default_storage.save(user_file_path, ContentFile(json.dumps(user_data, indent=2)))
            
            # Update summary CSV
            update_user_in_summary_csv(project, username, {
                'status': 'completed',
                'completed_at': timezone.now().isoformat()
            })
            
            return JsonResponse({'success': True})
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)
```

#### Evaluation Management Views

**evaluate_candidate(request) - Candidate Evaluation**
- URL Pattern: `/api/evaluate/<str:candidate_name>/`
- Method: POST
- Purpose: Runs evaluation scripts on candidate transcripts

```python
def evaluate_candidate(request):
    if request.method == 'POST':
        candidate_name = request.POST.get('candidate_name')
        project = request.session.get('active_project')
        
        # Get transcript files
        transcript_prefix = f"{project}/{candidate_name}/"
        transcript_files = []
        
        for blob in default_storage.bucket.list_blobs(prefix=transcript_prefix):
            if 'transcript' in blob.name and blob.name.endswith('.txt'):
                transcript_files.append(blob.name)
        
        if not transcript_files:
            return JsonResponse({'error': 'No transcript files found'}, status=404)
        
        # Download and combine transcripts
        combined_transcript = ""
        for file_path in transcript_files:
            transcript_content = default_storage.open(file_path).read().decode('utf-8')
            combined_transcript += transcript_content + "\n"
        
        # Run evaluation based on project type
        project_type = get_project_type(project)
        
        if project_type == 'solver':
            evaluation_result = run_solver_evaluation(combined_transcript)
        else:
            evaluation_result = run_general_evaluation(combined_transcript)
        
        # Save evaluation results
        eval_dir = f"{project}/evaluations/{candidate_name}/"
        
        # Save JSON evaluation
        eval_json_path = f"{eval_dir}evaluation.json"
        default_storage.save(eval_json_path, ContentFile(json.dumps(evaluation_result, indent=2)))
        
        # Save text evaluation
        eval_text_path = f"{eval_dir}evaluation.txt"
        default_storage.save(eval_text_path, ContentFile(evaluation_result.get('detailed_feedback', '')))
        
        # Update user status
        update_user_in_summary_csv(project, candidate_name, {'status': 'evaluated'})
        
        return JsonResponse({
            'success': True, 
            'evaluation': evaluation_result,
            'files_saved': [eval_json_path, eval_text_path]
        })
```

**evaluation_summary(request, candidate_name) - Evaluation Summary Display**
- URL Pattern: `/evaluation/<str:candidate_name>/`
- Method: GET
- Purpose: Displays detailed evaluation summary for a candidate

```python
def evaluation_summary(request, candidate_name):
    project = request.session.get('active_project')
    eval_file_path = f"{project}/evaluations/{candidate_name}/evaluation.json"
    
    try:
        evaluation_data = json.loads(default_storage.open(eval_file_path).read())
        
        context = {
            'candidate_name': candidate_name,
            'evaluation': evaluation_data,
            'flags': evaluation_data.get('flags', {}),
            'scores': evaluation_data.get('scores', {}),
            'overall_score': evaluation_data.get('overall_score', 0),
            'detailed_feedback': evaluation_data.get('detailed_feedback', ''),
            'project': project
        }
        
        return render(request, 'question_generator/evaluation_summary.html', context)
    except Exception as e:
        return render(request, 'question_generator/error.html', {'error': str(e)})
```


# Interview System Documentation

## Utility and Helper Views

### send_mail_to_all(request) - Bulk Email Notification

- **URL Pattern:** `/api/send-emails/`
- **Method:** POST
- **Purpose:** Sends emails to all users with credentials and interview links

**Implementation:**

```python
def send_mail_to_all(request):
    if request.method == 'POST':
        project = request.session.get('active_project')
        users_prefix = f"{project}/users/"
        
        emails_sent = 0
        errors = []
        
        for blob in default_storage.bucket.list_blobs(prefix=users_prefix):
            if blob.name.endswith('.json'):
                try:
                    user_data = json.loads(blob.download_as_text())
                    
                    # Prepare email content
                    subject = f"Interview Invitation - {project}"
                    message = f"""
                    Dear {user_data.get('name', user_data['username'])},
                    
                    You have been invited to participate in an AI interview.
                    
                    Login Credentials:
                    Username: {user_data['username']}
                    Password: {user_data['password']}
                    
                    Interview Link: {user_data['interview_link']}
                    
                    Best regards,
                    Interview Team
                    """
                    
                    # Send email
                    send_mail(
                        subject,
                        message,
                        settings.DEFAULT_FROM_EMAIL,
                        [user_data['email']],
                        fail_silently=False,
                    )
                    
                    emails_sent += 1
                except Exception as e:
                    errors.append(f"Failed to send email to {user_data.get('email', 'unknown')}: {str(e)}")
        
        return JsonResponse({
            'success': True,
            'emails_sent': emails_sent,
            'errors': errors
        })
```

### download_summary_csv(request) - CSV Export

- **URL Pattern:** `/api/download-csv/`
- **Method:** GET
- **Purpose:** Serves the summary CSV file for download

**Implementation:**

```python
def download_summary_csv(request):
    project = request.session.get('active_project')
    csv_file_path = f"{project}/summary.csv"
    
    try:
        csv_content = default_storage.open(csv_file_path).read()
        
        response = HttpResponse(csv_content, content_type='text/csv')
        response['Content-Disposition'] = f'attachment; filename="{project}_summary.csv"'
        
        return response
    except Exception as e:
        return JsonResponse({'error': 'CSV file not found'}, status=404)
```

## Helper Functions and Utilities

### Google Cloud Storage Operations

```python
def get_approved_question_sets(project):
    """Get list of approved question sets for a project"""
    prefix = f"{project}/question-set/"
    approved_sets = []
    
    for blob in default_storage.bucket.list_blobs(prefix=prefix):
        if blob.name.endswith('.json'):
            try:
                question_set = json.loads(blob.download_as_text())
                if question_set.get('metadata', {}).get('approved', False):
                    approved_sets.append(blob.name)
            except:
                continue
    
    return approved_sets

def update_summary_csv(project, users_data):
    """Update or create summary CSV with user data"""
    csv_file_path = f"{project}/summary.csv"
    
    # Create CSV content
    fieldnames = ['username', 'name', 'email', 'status', 'interview_link', 'created_at']
    
    csv_content = StringIO()
    writer = csv.DictWriter(csv_content, fieldnames=fieldnames)
    writer.writeheader()
    
    for user in users_data:
        writer.writerow({
            'username': user['username'],
            'name': user.get('name', ''),
            'email': user.get('email', ''),
            'status': user.get('status', 'todo'),
            'interview_link': user.get('interview_link', ''),
            'created_at': user.get('created_at', '')
        })
    
    # Save to GCS
    default_storage.save(csv_file_path, ContentFile(csv_content.getvalue()))

def generate_interview_link(username, project):
    """Generate base64 encoded interview link"""
    base_url = "https://happierwork.web.app"
    link_data = {
        'username': username,
        'project': project
    }
    
    encoded_data = base64.b64encode(json.dumps(link_data).encode()).decode()
    return f"{base_url}?data={encoded_data}"
```

## Interview Question Generation System

### Overview

This system provides a comprehensive solution for generating interview questions using the Groq API. It supports multiple question types and can generate varied question sets for different interview scenarios.

### System Architecture

#### Core Components

- **Main Generator Function:** `generate_multiple_question_sets_with_groq()`
- **Specialized Generators:** Type-specific question generators
- **API Integration:** Groq API integration for AI-powered question generation
- **Utility Functions:** Supporting functions for password generation

### Functions Reference

#### 1. generate_multiple_question_sets_with_groq()

**Purpose:** Main function to generate multiple sets of interview questions with different variations.

**Parameters:**
- `prompt` (str): The topic or job description for question generation
- `question_type` (str): Type of questions to generate
  - `'generic'`: General interview questions based on prompt
  - `'solver_round'`: Logic and reasoning questions
  - `'software_engineering'`: Technical CS/programming questions
- `num_sets` (int): Number of question sets to generate (default: 10)
- `num_questions` (int): Questions per set (default: 5)

**Returns:** List of lists, where each inner list contains questions for one set

**Key Features:**
- **Temperature Variation:** For generic questions, automatically varies temperature (0.5 to 0.95) across sets to ensure diversity
- **Specialized Routing:** Automatically routes to specialized generators for specific question types
- **Batch Generation:** Efficiently generates multiple sets in one call

**Usage Example:**

```python
# Generate 5 sets of generic questions
question_sets = generate_multiple_question_sets_with_groq(
    prompt="Software Engineer position at a startup",
    question_type="generic",
    num_sets=5,
    num_questions=3
)

# Generate solver round questions
solver_sets = generate_multiple_question_sets_with_groq(
    prompt="",  # Not used for solver_round
    question_type="solver_round",
    num_sets=3,
    num_questions=5
)
```

#### 2. generate_software_engineering_questions()

**Purpose:** Generates technical interview questions focused on computer science fundamentals.

**Coverage Areas:**

**Data Structures & Algorithms (DSA)**
- Array vs Linked List comparisons
- Time/space complexity concepts
- Algorithm selection criteria

**Object-Oriented Programming (OOP)**
- Inheritance, polymorphism, encapsulation
- Class vs object distinctions
- Design patterns basics

**General Software Concepts**
- Software design principles
- Architecture basics
- Best practices

**Parameters:**
- `num_questions` (int): Number of questions to generate (default: 5)
- `temperature` (float): Randomness control (default: 0.6)

**Example Questions Generated:**
- "When would you choose a Linked List over an Array, and what are the trade-offs?"
- "Explain the concept of polymorphism with a practical code example in mind."
- "What is the difference between a class and an object?"

#### 3. generate_solver_round_questions()

**Purpose:** Creates logic and reasoning questions for problem-solving assessment.

**Question Types:**
- Basic mathematical reasoning
- Logic puzzles
- Simple riddles
- Constraint-based problems

**Design Philosophy:**
- Simple and clear questions
- Focus on fundamental logic
- Avoid overly complex or tricky problems
- Similar to classic interview brain teasers

**Example Questions:**
- "Your father's age is 30 and your age is 10. When will your age be half of his?"
- "If 10 workers take 10 days to complete a task, how many days will it take for 20 workers?"
- "A bat and a ball cost $1.10 total. The bat costs $1.00 more than the ball. How much does the ball cost?"

#### 4. generate_questions_with_groq()

**Purpose:** Base function for generating custom questions using Groq API.

**Features:**
- Flexible prompt-based generation
- JSON response parsing
- Fallback text parsing if JSON fails
- Error handling and recovery

**Parameters:**
- `prompt` (str): Instructions for question generation
- `num_questions` (int): Number of questions (default: 5)
- `temperature` (float): Creativity control (default: 0.7)

#### 5. generate_random_password()

**Purpose:** Utility function for generating secure random passwords.

**Features:**
- Uses letters, digits, and punctuation
- Default length of 8 characters
- Suitable for temporary passwords

## URL Routing System

The system provides a comprehensive web interface through Django URL patterns. Below is the complete routing structure:

### Core Application Routes

#### Project Management

```python
path('', views.landing, name='landing')                           # Landing page
path('list-projects/', views.list_projects, name='list_projects') # View all projects
path('create-project/', views.create_project, name='create_project') # Create new project
path('open-project/', views.open_project, name='open_project')    # Open existing project
```

#### Question Generation & Management

```python
path('generate/', views.generate, name='generate')               # Generate new questions
path('question-sets/', views.question_set_list, name='question_set_list') # List all question sets
path('download-summary-csv/', views.download_summary_csv, name='download_summary_csv') # Export data
```

#### Question Set Operations (New String-Based URLs)

```python
# Detail view and management
path('question-sets/<str:prompt>/<str:set_name>/', views.question_set_detail, name='question_set_detail')
path('question-sets/<str:prompt>/<str:set_name>/approve/', views.approve_question_set, name='approve_question_set')
path('question-sets/<str:prompt>/<str:set_name>/delete/', views.delete_question_set, name='delete_question_set')
path('question-sets/<str:prompt>/<str:set_name>/edit/', views.edit_question_set, name='edit_question_set')

# Comparison functionality
path('compare-sets/<str:prompt>/', views.compare_question_sets, name='compare_question_sets')
```

> **Note:** The system has migrated from PK-based URLs to string-based URLs using prompt and set_name parameters for better readability and SEO.

#### User & Candidate Management

```python
path('upload-csv/', views.upload_csv, name='upload_csv')          # Upload candidate data
path('uploaded-users/', views.get_uploaded_users, name='get_uploaded_users') # View uploaded users
path('list-mock-folders/', views.list_mock_folders, name='list_user_folders') # List user folders
```

#### Interview Process

```python
path('start-interview/', views.start_interview, name='start_interview')       # Begin interview
path('complete-interview/', views.complete_interview, name='complete_interview') # Finish interview
path('evaluate-user-folder/', views.evaluate_user_folder, name='evaluate_user_folder') # Evaluate responses
```

#### Evaluation & Results

```python
path('evaluate-candidate/', views.evaluate_candidate, name='evaluate_candidate')     # Evaluate individual
path('get-evaluated-candidates/', views.get_evaluated_candidates, name='get_evaluated_candidates') # List results
path('evaluation-summary/<str:candidate_name>/', views.evaluation_summary, name='evaluation_summary') # Detailed results
path('send-mail-to-all/', views.send_mail_to_all, name='send_mail_to_all')    # Send notifications
```

### API Endpoints

#### Question Categories & Sets

```python
path('question_sets/categories/', views.list_question_categories, name='list_question_categories')
path('question_sets/<str:category>/', views.list_question_sets, name='list_question_sets')
path('question_set_files/<str:category>/<str:filename>/', views.proxy_question_set_file, name='proxy_question_set_file')
path('update-user-question-set/', views.update_user_question_set, name='update_user_question_set')
```

#### Solver Round Management

```python
path('solver_round/categories/', views.list_solver_round_categories, name='list_solver_round_categories')
path('solver_round/<str:category>/', views.list_solver_round_question_sets, name='list_solver_round_question_sets')
path('update-user-solver-round-question-set/', views.update_user_solver_round_question_set, name='update_user_solver_round_question_set')
```

### URL Pattern Evolution

The system has undergone URL pattern modernization:

#### Legacy Patterns (Removed)

```python
# Old PK-based patterns - no longer used
path('question-sets/<int:pk>/', ...)
path('question-sets/<int:pk>/approve/', ...)
path('compare-sets/<int:prompt_id>/', ...)
```

#### Current Patterns (Active)

```python
# New string-based patterns - currently active
path('question-sets/<str:prompt>/<str:set_name>/', ...)
path('question-sets/<str:prompt>/<str:set_name>/approve/', ...)
path('compare-sets/<str:prompt>/', ...)
```

### URL Parameter Types

The system uses different parameter types for optimal functionality:

#### String Parameters (`<str:...>`)
Used for human-readable identifiers:
- `prompt`: Question set topic/description
- `set_name`: Unique identifier for question sets
- `category`: Question category name
- `filename`: File identifiers
- `candidate_name`: Candidate identifiers

#### Integer Parameters (`<int:...>`)
Previously used, now deprecated:
- Legacy PK-based routing (removed for better UX)

### Route Organization

Routes are organized by functionality:

- **Core Workflow:** Landing → Projects → Generation → Management
- **User Management:** Upload → List → Evaluate
- **Interview Process:** Start → Conduct → Complete → Evaluate
- **API Access:** Categories → Sets → Files → Updates