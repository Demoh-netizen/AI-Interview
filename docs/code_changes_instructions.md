# Instructions for Code Changes to Implement Audio Capture, Upload, and Transcription

## 1. src/lib/audio-recorder.ts

- Add a property `conversation` to hold conversation entries:
  ```ts
  private conversation: { speaker: string; message: string; timestamp: number }[] = [];
  ```

- Add method to add conversation entries:
  ```ts
  addConversationEntry(speaker: string, message: string, timestamp: number) {
    this.conversation.push({ speaker, message, timestamp });
  }
  ```

- Add method to send conversation transcript to backend:
  ```ts
  sendConversationTranscript() {
    fetch('http://localhost:8000/upload-conversation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation: this.conversation }),
    })
      .then(res => res.json())
      .then(data => console.log('Transcript saved:', data))
      .catch(err => console.error('Error saving transcript:', err));
  }
  ```

- Modify `stop()` method to call `sendConversationTranscript()` after stopping recording and reset conversation:
  ```ts
  stop() {
    const handleStop = () => {
      // existing stop logic...

      this.sendConversationTranscript();
      this.conversation = [];
    };

    if (this.starting) {
      this.starting.then(handleStop);
      return;
    }

    handleStop();
  }
  ```

## 2. src/hooks/use-live-api.ts

- Add a ref to hold conversation messages:
  ```ts
  const conversationRef = useRef<{ speaker: string; message: string; timestamp: number }[]>([]);
  ```

- Add function to add user message:
  ```ts
  const addUserMessage = (message: string) => {
    conversationRef.current.push({ speaker: 'user', message, timestamp: Date.now() });
  };
  ```

- Modify AI turn complete handler to add AI message and send AI audio:
  ```ts
  const onTurnComplete = (aiMessage: string) => {
    conversationRef.current.push({ speaker: 'AI', message: aiMessage, timestamp: Date.now() });

    // existing AI audio upload logic...
  };
  ```

- Add method to send conversation transcript to backend:
  ```ts
  const sendConversationTranscript = () => {
    fetch('http://localhost:8000/upload-conversation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation: conversationRef.current }),
    })
      .then(res => res.json())
      .then(data => console.log('Transcript saved:', data))
      .catch(err => console.error('Error saving transcript:', err));
  };
  ```

## 3. backend/server.js

- Add JSON body parser middleware if not present:
  ```js
  app.use(express.json({ limit: '10mb' }));
  ```

- Add new POST endpoint `/upload-conversation`:
  ```js
  const transcriptDir = path.join(__dirname, 'transcript');
  if (!fs.existsSync(transcriptDir)) {
    fs.mkdirSync(transcriptDir);
  }

  app.post('/upload-conversation', (req, res) => {
    const { conversation } = req.body;
    if (!conversation || !Array.isArray(conversation)) {
      return res.status(400).json({ message: 'Invalid conversation data' });
    }

    let transcriptText = '';
    conversation.forEach(entry => {
      transcriptText += `${entry.speaker}: ${entry.message}\n`;
    });

    const timestamp = Date.now();
    const folderPath = path.join(transcriptDir, `transcript_${timestamp}`);
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath);
    }

    const transcriptFilePath = path.join(folderPath, 'transcript.txt');
    fs.writeFileSync(transcriptFilePath, transcriptText, 'utf8');

    res.json({ message: 'Transcript saved successfully', path: transcriptFilePath });
  });
  ```

---

Please add these changes manually to your respective files. Let me know if you need full file contents or further assistance.
