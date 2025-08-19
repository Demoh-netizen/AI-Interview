# Complete Project Documentation for AI Interview System

---

## Table of Contents

1. [Overview](#overview)  
2. [Frontend (AIInterview) Detailed Explanation](#frontend-aiinterview-detailed-explanation)  
   - Audio Transcription Flow  
   - Backend API Calls and Session Resumption  
   - Model Usage and Interview Flow  
3. [Backend (Node.js) Detailed Explanation](#backend-nodejs-detailed-explanation)  
   - Media Upload Endpoints  
   - User Authentication  
   - Transcription Service  
   - Cheat Detection  
4. [System Recruiter View (Django App) Detailed Explanation](#system-recruiter-view-django-app-detailed-explanation)  
   - Question Creation and Management  
   - User Management and CSV Upload  
   - Evaluation Process  
   - Email Notification System  
5. [Deployment Details](#deployment-details)  
   - Frontend Deployment on Firebase Hosting  
   - Backend Deployment on Google Cloud App Engine  
   - System Recruiter Deployment on Kubernetes with Docker  
6. [Django Secrets and Keys](#django-secrets-and-keys)  
7. [Summary and Flow Diagrams](#summary-and-flow-diagrams)  

---

## Overview

This documentation provides a comprehensive and detailed explanation of the AI Interview system project, covering the frontend, backend, and system recruiter view components. It includes code snippets, flow explanations, and deployment details to give a full understanding of the system architecture and functionality.

---

## Frontend (AIInterview) Detailed Explanation

### Audio Transcription Flow

- The frontend uses React with TypeScript.
- Audio is captured from the candidate's microphone using the `AudioRecorder` class.
- The `LiveTranscript.tsx` component manages live audio transcription:
  - It accumulates audio chunks in PCM format.
  - Converts PCM data to WAV Blob, then to base64.
  - Sends the base64 audio to Google Speech-to-Text API (`latest_long` model) for transcription.
  - Filters out common silence phrases to avoid noise in transcripts.
  - Calls `onCandidateTranscript` callback with the transcribed text.
- Status updates are shown in the UI to indicate transcription progress.

**Code Snippet from LiveTranscript.tsx:**

```typescript
const sendAudioForTranscription = useCallback(async (audioData: Uint8Array) => {
  // Converts PCM to WAV, then base64, sends to Google STT API
  // Receives transcript and calls onCandidateTranscript callback
}, [connected, onCandidateTranscript]);
```

### Backend API Calls and Session Resumption

- The `MultimodalLiveClient` class manages a WebSocket connection to Google generative language API.
- Supports session resumption by storing a handle in `localStorage` and sending it on reconnect.
- Emits events for audio data, content, tool calls, and session resumption updates.
- The React hook `useLiveAPI` wraps this client and manages connection lifecycle, audio streaming, and backend calls.
- On connection open, it sends interview start status to backend `/start-interview/`.
- Buffers AI audio chunks and uploads them to backend `/upload-ai` endpoint.
- On interview completion, calls `/complete-interview/` and triggers transcription processing on Google Cloud backend.
- Session resumption handle is updated on receiving server messages.

**Code Snippet from useLiveAPI.ts:**

```typescript
const connect = useCallback(async () => {
  const storedResumptionId = localStorage.getItem("sessionResumptionHandle");
  await client.connect({ ...config, sessionResumption: { handle: storedResumptionId ?? "" } });
  setConnected(true);
}, [client, config]);
```

### Model Usage and Interview Flow

- Model instructions and interview flow are defined in `systemInstructions/interviewer.ts`.
- The AI interviewer is configured as a human-like, empathetic guide with slow, simple English.
- Interview methodology includes rapport building, core interview loop with intelligent evaluation and probing, and exception handling for unknown answers.
- Questions are dynamically loaded from JSON question sets.
- The frontend sends user inputs and receives AI responses via the WebSocket connection managed by `MultimodalLiveClient`.

### Interview Start and Stop Flow

- The `ControlTray.tsx` component manages the interview start and stop controls.
- When the control tray is rendered, it initializes webcam and screen capture streams for video and audio.
- The "Start Interview" is triggered by clicking the connect button (hidden in UI but programmatically triggered).
- On connect, the WebSocket connection is established, and the interview session begins.
- The "Stop Interview" button dispatches a custom `interviewEnd` event to signal interview termination.
- Audio recording and streaming start on connection and stop on disconnection.
- Video recording is started and stopped via methods exposed by the control tray component.
- Cheat detection is performed by recording short video clips periodically and analyzing them via a video model API.
- Gaze aversion counts are sent to the backend for cheat detection tracking.

**Code Snippet from ControlTray.tsx:**

```tsx
<button
  onClick={() => window.dispatchEvent(new Event('interviewEnd'))}
  style={{ backgroundColor: "red", color: "white" }}
>
  Stop
</button>
```

- The control tray also manages audio volume visualization and debugging utilities.
- Combined audio streams from microphone and AI audio are mixed for recording and analysis.

---

## Backend (Node.js) Detailed Explanation

### Media Upload Endpoints

- Express.js server handles media uploads using `multer` with memory storage.
- Endpoints:
  - `/upload`: Upload user audio files to Google Cloud Storage (GCP).
  - `/upload-ai`: Upload AI response audio files to GCP.
  - `/upload-video`: Upload user video files to GCP.
- Files are saved in GCP bucket under paths structured by project, username, and conversation ID.

### User Authentication

- `/login` endpoint authenticates users by checking JSON user data files stored in GCP bucket.
- Passwords are stored in these JSON files.
- Returns success or failure response based on credentials.

### Transcription Service

- `/process-transcription` endpoint triggers transcription of all audio files for a user/project.
- Uses `transcriptionService.js` which:
  - Lists audio files in GCP bucket.
  - Downloads and sends audio to Google Speech-to-Text API.
  - Uploads transcriptions back to GCP as text files.
  - Combines all transcriptions into a single transcript and JSON transcript.
- Supports multiple audio formats with appropriate encoding.

### Cheat Detection

- `/cheat-detection` endpoint saves gaze aversion count data to GCP bucket as JSON.
- Used to detect candidate behavior during interview.

---

## System Recruiter View (Django App) Detailed Explanation

### Question Creation and Management

- Django app `question_generator` manages question sets and categories.
- Supports generating question sets using Groq API and saving as JSON files in GCP.
- Provides views to list projects, categories, question sets, and approve or delete question sets.
- Supports editing question sets and comparing multiple sets.

### User Management and CSV Upload

- Users are uploaded via CSV files.
- User data saved as JSON files in GCP bucket with auto-assigned question sets.
- Summary CSV is generated and updated with user info, status, and interview links.
- User status tracked: todo, interview_in_progress, completed, evaluated.

### Evaluation Process

- Evaluation views run evaluation scripts on transcripts stored in GCP.
- Supports different evaluation scripts based on project type (solver or other).
- Saves evaluation results as JSON and text files in GCP.
- Provides evaluation summary views with detailed flags and scores.

### Email Notification System

- Sends emails to users with username, password, and interview links.
- Links are base64 encoded URLs pointing to the frontend interview app.

---

## Deployment Details

### Frontend Deployment on Firebase Hosting

- Commands:
  ```
  cd AIInterview
  npm install
  npm run build
  firebase deploy --only hosting
  ```
- Deploys the React app to Firebase hosting at `happierwork.web.app`.

### Backend Deployment on Google Cloud App Engine

- Backend Node.js app deployed using:
  ```
  gcloud app deploy
  ```
- Hosted at `https://happierwork-ai-stages.el.r.appspot.com`.

### System Recruiter Deployment on Kubernetes with Docker

- Docker build and push commands:
  ```
  docker build -t asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest .
  docker push asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest
  ```
- Kubernetes deployment:
  ```
  kubectl apply -f system/k8s/deployment.yaml
  kubectl rollout restart deployment django-backend
  kubectl exec -it django-backend-<pod> -- /bin/bash
  ```
- Hosted at `http://34.47.143.187`.

---

## Django Secrets and Keys

- Django project stores sensitive keys and secrets in `django-secrets`.
- These include database credentials, API keys, and other environment variables.
- Used securely in Django settings for production deployment.

---

## Summary and Flow Diagrams

### Overall Flow

1. Candidate accesses frontend app on Firebase hosting.
2. Audio is recorded and streamed; live transcription via Google Speech-to-Text API.
3. Frontend communicates with backend via WebSocket and REST endpoints.
4. Backend stores audio and video files in GCP bucket.
5. Transcription service processes audio files asynchronously.
6. Recruiter uses Django app to create questions, upload users, and evaluate interviews.
7. Evaluation results and cheat detection data stored in GCP.
8. Emails sent to candidates with credentials and interview links.
9. System deployed across Firebase, Google Cloud App Engine, and Kubernetes.

### Flow Diagram (Simplified)

```
Candidate (Browser)
   |
   |-- AudioRecorder --> LiveTranscript (Google STT API)
   |
   |-- MultimodalLiveClient (WebSocket) <--> Google Generative Language API
   |
   |-- REST API calls --> Backend Node.js (Express)
         |-- Upload audio/video --> GCP Bucket
         |-- Trigger transcription --> transcriptionService
         |-- Save cheat detection data
   |
Recruiter (Django App)
   |-- Manage questions, users, evaluations
   |-- Store data in GCP Bucket
   |-- Send emails
```

---

This completes the detailed documentation of the AI Interview system project covering all requested aspects.
}, [connected, onCandidateTranscript]);

## Backend (Node.js) Detailed Explanation

### Media Upload Endpoints

- Express.js server handles media uploads using `multer` with memory storage.
- Endpoints:
  - `/upload`: Upload user audio files to Google Cloud Storage (GCP).
  - `/upload-ai`: Upload AI response audio files to GCP.
  - `/upload-video`: Upload user video files to GCP.
- Files are saved in GCP bucket under paths structured by project, username, and conversation ID.

### User Authentication

- `/login` endpoint authenticates users by checking JSON user data files stored in GCP bucket.
- Passwords are stored in these JSON files.
- Returns success or failure response based on credentials.

### Transcription Service

- `/process-transcription` endpoint triggers transcription of all audio files for a user/project.
- Uses `transcriptionService.js` which:
  - Lists audio files in GCP bucket.
  - Downloads and sends audio to Google Speech-to-Text API.
  - Uploads transcriptions back to GCP as text files.
  - Combines all transcriptions into a single transcript and JSON transcript.
- Supports multiple audio formats with appropriate encoding.

### Cheat Detection

- `/cheat-detection` endpoint saves gaze aversion count data to GCP bucket as JSON.
- Used to detect candidate behavior during interview.

---

## System Recruiter View (Django App) Detailed Explanation

### Question Creation and Management

- Django app `question_generator` manages question sets and categories.
- Supports generating question sets using Groq API and saving as JSON files in GCP.
- Provides views to list projects, categories, question sets, and approve or delete question sets.
- Supports editing question sets and comparing multiple sets.

### User Management and CSV Upload

- Users are uploaded via CSV files.
- User data saved as JSON files in GCP bucket with auto-assigned question sets.
- Summary CSV is generated and updated with user info, status, and interview links.
- User status tracked: todo, interview_in_progress, completed, evaluated.

### Evaluation Process

- Evaluation views run evaluation scripts on transcripts stored in GCP.
- Supports different evaluation scripts based on project type (solver or other).
- Saves evaluation results as JSON and text files in GCP.
- Provides evaluation summary views with detailed flags and scores.

### Email Notification System

- Sends emails to users with username, password, and interview links.
- Links are base64 encoded URLs pointing to the frontend interview app.

---

## Deployment Details

### Frontend Deployment on Firebase Hosting

- Commands:
  ```
  cd AIInterview
  npm install
  npm run build
  firebase deploy --only hosting
  ```
- Deploys the React app to Firebase hosting at `happierwork.web.app`.

### Backend Deployment on Google Cloud App Engine

- Backend Node.js app deployed using:
  ```
  gcloud app deploy
  ```
- Hosted at `https://happierwork-ai-stages.el.r.appspot.com`.

### System Recruiter Deployment on Kubernetes with Docker

- Docker build and push commands:
  ```
  docker build -t asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest .
  docker push asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest
  ```
- Kubernetes deployment:
  ```
  kubectl apply -f system/k8s/deployment.yaml
  kubectl rollout restart deployment django-backend
  kubectl exec -it django-backend-<pod> -- /bin/bash
  ```
- Hosted at `http://34.47.143.187`.

---

## Django Secrets and Keys

- Django project stores sensitive keys and secrets in `django-secrets`.
- These include database credentials, API keys, and other environment variables.
- Used securely in Django settings for production deployment.

---

## Summary and Flow Diagrams

### Overall Flow

1. Candidate accesses frontend app on Firebase hosting.
2. Audio is recorded and streamed; live transcription via Google Speech-to-Text API.
3. Frontend communicates with backend via WebSocket and REST endpoints.
4. Backend stores audio and video files in GCP bucket.
5. Transcription service processes audio files asynchronously.
6. Recruiter uses Django app to create questions, upload users, and evaluate interviews.
7. Evaluation results and cheat detection data stored in GCP.
8. Emails sent to candidates with credentials and interview links.
9. System deployed across Firebase, Google Cloud App Engine, and Kubernetes.

### Flow Diagram (Simplified)

```
Candidate (Browser)
   |
   |-- AudioRecorder --> LiveTranscript (Google STT API)
   |
   |-- MultimodalLiveClient (WebSocket) <--> Google Generative Language API
   |
   |-- REST API calls --> Backend Node.js (Express)
         |-- Upload audio/video --> GCP Bucket
         |-- Trigger transcription --> transcriptionService
         |-- Save cheat detection data
   |
Recruiter (Django App)
   |-- Manage questions, users, evaluations
   |-- Store data in GCP Bucket
   |-- Send emails
```

---

# Additional Detailed Documentation for AI Interview System

---

## Frontend Detailed Component Analysis

### AudioRecorder Class

The `AudioRecorder` class is responsible for capturing audio from the user's microphone. It manages audio streams, buffers audio data, and emits events for audio chunks and utterance boundaries.

- **Key Methods:**
  - `start()`: Initializes audio capture and processing.
  - `stop()`: Stops audio capture.
  - `on(event, callback)`: Registers event listeners for `data`, `utteranceStart`, and `utteranceEnd`.
  - `off(event, callback)`: Removes event listeners.

- **Audio Processing:**
  - Captures raw PCM audio data.
  - Buffers audio chunks and emits them periodically.
  - Detects utterance start and end based on audio activity.

### LiveTranscript Component

- Manages live transcription UI and logic.
- Uses Google Speech-to-Text API with `latest_long` model.
- Handles buffering of audio chunks for efficient transcription.
- Filters out common filler phrases to improve transcript quality.
- Displays transcription status to the user.

### MultimodalLiveClient Class

- Manages WebSocket connection to Google Generative Language API.
- Supports session resumption with persistent handles.
- Emits events for audio, content, tool calls, and session updates.
- Handles sending of realtime audio and video input.
- Manages reconnection and error handling.

### useLiveAPI Hook

- Wraps `MultimodalLiveClient` for React integration.
- Manages connection lifecycle and state.
- Buffers AI audio chunks and uploads them to backend.
- Sends interview start and completion status to backend.
- Handles session resumption and configuration locking.
- Provides volume metering and conversation ID management.

---

## Backend Detailed Endpoint and Service Analysis

### Media Upload Endpoints

- `/upload`: Uploads candidate audio files.
- `/upload-ai`: Uploads AI response audio files.
- `/upload-video`: Uploads candidate video files.
- All uploads use `multer` with memory storage and save files to Google Cloud Storage with structured paths.

### User Authentication

- `/login`: Authenticates users by checking JSON user data files in GCP.
- Passwords stored in JSON files.
- Returns success or failure responses.

### Transcription Service

- Lists audio files in GCP bucket for a user/project.
- Downloads audio files and sends to Google Speech-to-Text API.
- Supports multiple audio formats with appropriate encoding.
- Uploads transcriptions as text files to GCP.
- Combines transcriptions into a single transcript and JSON transcript.
- Handles rate limiting with delays between requests.

### Cheat Detection

- Saves gaze aversion counts to GCP as JSON.
- Used to monitor candidate behavior during interviews.

---

## System Recruiter View Detailed Analysis

### Question Management

- Generates question sets using Groq API.
- Saves question sets as JSON files in GCP.
- Provides views for listing, approving, editing, deleting, and comparing question sets.
- Supports solver round and software engineering question types.

### User Management

- Uploads users via CSV.
- Saves user data as JSON files with auto-assigned question sets.
- Generates and updates summary CSV with user info and status.
- Tracks user interview status.

### Evaluation Process

- Runs evaluation scripts on transcripts stored in GCP.
- Supports different evaluation scripts based on project type.
- Saves evaluation results as JSON and text files.
- Provides evaluation summary views with detailed flags and scores.

### Email Notification

- Sends emails with credentials and interview links.
- Links are base64 encoded URLs to frontend app.

---

## Deployment and Environment Details

### Frontend

- Built with React and TypeScript.
- Deployed on Firebase Hosting.
- Commands:
  ```
  cd AIInterview
  npm install
  npm run build
  firebase deploy --only hosting
  ```

### Backend

- Node.js Express server.
- Deployed on Google Cloud App Engine.
- Commands:
  ```
  gcloud app deploy
  ```

### System Recruiter

- Django app with PostgreSQL.
- Deployed with Docker and Kubernetes.
- Commands:
  ```
  docker build -t asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest .
  docker push asia-south1-docker.pkg.dev/happierwork-ai-stages/gae-standard/django-backend:latest
  kubectl apply -f system/k8s/deployment.yaml
  kubectl rollout restart deployment django-backend
  kubectl exec -it django-backend-<pod> -- /bin/bash
  ```

### Django Secrets

- Stored securely in `django-secrets`.
- Include database credentials, API keys, and environment variables.

---

## Detailed Flow Diagrams and Explanations

### Audio Transcription Flow

```mermaid
graph TD
  A[User Microphone] --> B[AudioRecorder]
  B --> C[LiveTranscript Component]
  C --> D[Google Speech-to-Text API]
  D --> E[Transcribed Text]
  E --> F[UI Display]
```

### Backend Communication Flow

```mermaid
graph TD
  A[Frontend] -->|WebSocket| B[MultimodalLiveClient]
  B --> C[Google Generative Language API]
  A -->|REST API| D[Backend Express Server]
  D --> E[Google Cloud Storage]
  D --> F[Transcription Service]
  F --> E
```

### Recruiter System Flow

```mermaid
graph TD
  A[Recruiter UI] --> B[Django Backend]
  B --> C[Google Cloud Storage]
  B --> D[Evaluation Scripts]
  D --> C
  B --> E[Email Service]
```

---

  E --> F[UI Display]
  gcloud app deploy
  firebase deploy --only hosting

