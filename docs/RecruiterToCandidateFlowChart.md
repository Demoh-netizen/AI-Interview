# Flow Chart: Recruiter to Candidate Interaction Across AIInterview, Backend, and System

This document illustrates the end-to-end flow of the interview process from the recruiter's actions through the backend and frontend (candidate) systems. It highlights key components, data flow, and interactions across the three main folders: AIInterview (frontend), backend (Node.js), and system (Django recruiter app).

---

## Overview

The flow starts with the recruiter managing questions and candidates in the Django system, proceeds through backend services handling media and transcription, and culminates in the candidate interacting with the AIInterview frontend for the live interview.

---

## Flow Chart Description

```mermaid
graph TD

  subgraph Recruiter System (Django)
    A1[Create/Manage Question Sets]
    A2[Upload Candidate CSV & Assign Questions]
    A3[Send Interview Credentials via Email]
    A4[Monitor Candidate Status & Evaluation]
    A5[Trigger Evaluation Scripts]
  end

  subgraph Backend Services (Node.js)
    B1[Receive Media Uploads (/upload, /upload-ai, /upload-video)]
    B2[Store Media in Google Cloud Storage]
    B3[Trigger Transcription (/process-transcription)]
    B4[Save Transcripts & Evaluation Data]
    B5[Cheat Detection Data Handling (/cheat-detection)]
  end

  subgraph Candidate Frontend (AIInterview)
    C1[Candidate Accesses Interview App (Firebase Hosting)]
    C2[Audio & Video Capture (AudioRecorder, Webcam, Screen Capture)]
    C3[Live Audio Transcription (Google Speech-to-Text API)]
    C4[WebSocket Communication (MultimodalLiveClient)]
    C5[Send Media & Receive AI Interviewer Responses]
    C6[Interview Control (Start/Stop via ControlTray)]
  end

  %% Recruiter to Backend
  A2 -->|Upload CSV & Assign Questions| B2
  A3 -->|Send Credentials & Links| C1
  A5 -->|Trigger Evaluation| B4

  %% Backend to Candidate Frontend
  B2 -->|Media Storage| C5
  B3 -->|Transcription Results| B4
  B4 -->|Evaluation Data| A4

  %% Candidate Frontend to Backend
  C2 -->|Upload Media| B1
  C3 -->|Send Transcripts| B1
  C5 -->|WebSocket & REST API Calls| B1
  C6 -->|Interview Start/Stop Signals| B1

  %% Recruiter Monitoring
  A4 -->|View Evaluation & Status| Recruiter

```

---

## Detailed Flow Steps

### Recruiter System (Django)

- Creates and manages question sets using Groq API.
- Uploads candidate CSV files; system auto-assigns question sets.
- Sends interview credentials and links to candidates via email.
- Monitors candidate interview status and evaluation results.
- Triggers evaluation scripts on transcripts stored in GCS.

### Backend Services (Node.js)

- Receives media uploads (audio/video) from candidate frontend.
- Stores media files securely in Google Cloud Storage.
- Processes transcription requests using Google Speech-to-Text API.
- Saves transcripts and evaluation data back to GCS.
- Handles cheat detection data sent from frontend.

### Candidate Frontend (AIInterview)

- Candidate accesses the interview app hosted on Firebase.
- Captures audio and video streams using browser APIs.
- Performs live audio transcription using Google Speech-to-Text API.
- Communicates with backend and AI interviewer via WebSocket.
- Sends media uploads and receives AI-generated interview questions and responses.
- Controls interview session start and stop via UI controls.

---

## Summary

This flow chart and description provide a holistic view of the AI Interview system's architecture and data flow, connecting recruiter actions to candidate experience through backend services.
