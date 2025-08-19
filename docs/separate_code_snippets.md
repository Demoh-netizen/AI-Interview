# Separate Code Snippets for Each File

## 1. src/lib/audio-recorder.ts

```ts
// Add this property inside AudioRecorder class
private conversation: { speaker: string; message: string; timestamp: number }[] = [];

// Add this method inside AudioRecorder class
addConversationEntry(speaker: string, message: string, timestamp: number) {
  this.conversation.push({ speaker, message, timestamp });
}

// Add this method inside AudioRecorder class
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

// Modify stop() method inside AudioRecorder class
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

---

## 2. src/hooks/use-live-api.ts

```ts
// Inside useLiveAPI function

// Add this ref to hold conversation messages
const conversationRef = useRef<{ speaker: string; message: string; timestamp: number }[]>([]);

// Add this function to add user message
const addUserMessage = (message: string) => {
  conversationRef.current.push({ speaker: 'user', message, timestamp: Date.now() });
};

// Modify onTurnComplete handler to add AI message
const onTurnComplete = (aiMessage: string) => {
  conversationRef.current.push({ speaker: 'AI', message: aiMessage, timestamp: Date.now() });

  // existing AI audio upload logic...
};

// Add this method to send conversation transcript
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

---

## 3. backend/server.js

```js
const transcriptDir = path.join(__dirname, 'transcript');
if (!fs.existsSync(transcriptDir)) {
  fs.mkdirSync(transcriptDir);
}

app.use(express.json({ limit: '10mb' }));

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

Please add these snippets manually to your respective files. Let me know if you need full file contents or further assistance.
