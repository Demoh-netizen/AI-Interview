# HappierWork AI Interview App Documentation

## 1. Overview
The HappierWork AI Interview app is a web-based platform designed to conduct AI-powered multimodal interviews. It combines video, audio recording, and AI-driven conversational capabilities to simulate an interactive interview experience.

The system consists of two main parts:
- **Frontend:** A React application deployed on Firebase Hosting.
- **Backend:** A Node.js Express server deployed on Google App Engine.

The frontend communicates with the backend via a Firebase Cloud Function proxy, and the backend manages audio uploads, user authentication, and transcription services.

---

## 2. Frontend Architecture and Flow

### Technology Stack
- React with TypeScript
- React Router for client-side routing
- Zustand for state management
- WebSocket connection to Google Generative Language API for live AI interaction
- Firebase Hosting for deployment
- Firebase Cloud Functions for API proxy

### Key Components
- **App.tsx:** Main entry point managing routing and global state.
- **Login:** Handles user authentication.
- **PermissionsGate:** Ensures microphone and camera permissions.
- **AppContent:** Main interview interface managing video, audio recording, and AI interaction.
- **ControlTray:** UI controls for connecting/disconnecting and managing video/audio.
- **SidePanel, ButtonPanel, Notepad:** Supporting UI components for interview experience.
- **Altair:** Component related to AI interaction visualization.
- **Contexts:** Manage user state, live API connection, and query parameters.

### Flow
- User logs in via the Login page.
- Permissions for microphone and camera are requested and gated.
- Interview page loads, automatically connecting to the live AI API after 5 seconds.
- Dynamic interview questions are fetched from the backend via the API proxy.
- User video and audio are captured and streamed.
- AI responses are generated live via WebSocket connection to Google Generative Language API.
- On interview completion, user is navigated to a Thank You page.

---

## 3. Backend Architecture and Flow

### Technology Stack
- Node.js with Express
- Google Cloud Storage for audio file storage
- Google Cloud SQL (PostgreSQL) for user data (previously, now replaced with GCP bucket JSON files)
- Multer for handling file uploads
- Google Cloud App Engine for deployment

### Key Features
- **Audio Upload Endpoints:** `/upload` and `/upload-ai` accept user and AI audio files and store them in Google Cloud Storage.
- **Login Endpoint:** Validates user credentials by checking JSON files stored in GCP bucket.
- **Transcription Endpoint:** `/process-transcription` triggers transcription of audio recordings using a transcription service.
- **CORS:** Configured to allow requests only from the frontend origin.
- **Server:** Listens on port 8080 or environment port.

---

## 4. Deployment Details

### Frontend
- Hosted on Firebase Hosting.
- `firebase.json` configures hosting and rewrites API requests to Firebase Cloud Function `apiProxy`.
- Cloud Function `apiProxy` forwards API requests to backend server.

### Backend
- Deployed on Google App Engine with Node.js 20 runtime.
- `app.yaml` configures runtime and handlers.
- Backend server accessible at IP `34.47.143.187`.

### API Proxy
- Firebase Cloud Function `apiProxy` acts as a reverse proxy forwarding requests from frontend to backend.
- Ensures seamless API communication and avoids CORS issues.

---

## 5. API Endpoints

| Endpoint                  | Method | Description                                  |
|---------------------------|--------|----------------------------------------------|
| `/upload`                 | POST   | Upload user audio file to Google Cloud Storage |
| `/upload-ai`              | POST   | Upload AI audio file to Google Cloud Storage   |
| `/login`                  | POST   | Authenticate user by verifying credentials     |
| `/process-transcription`  | POST   | Trigger transcription of audio recordings      |
| `/`                       | GET    | Health check endpoint                           |

---

## 6. Integration with Google Generative Language API

- Frontend establishes a WebSocket connection to Google Generative Language API.
- Uses API key stored in environment variables (`REACT_APP_GEMINI_API_KEY`).
- Enables live AI content generation during interviews.

---

## 7. Summary

The HappierWork AI Interview app provides a robust platform for AI-driven interviews with real-time video, audio, and AI interaction. It leverages modern cloud infrastructure for scalable deployment and efficient resource management.

The architecture cleanly separates frontend and backend concerns, with a proxy function ensuring smooth communication. The backend handles audio storage, user authentication, and transcription, while the frontend manages user experience and live AI interaction.

---

## 8. Additional Notes

- The backend no longer uses Django; it is a Node.js Express server.
- Audio files are stored securely in Google Cloud Storage buckets.
- The app uses environment variables for sensitive keys and configuration.
- The system supports dynamic interview question sets fetched from the backend.
