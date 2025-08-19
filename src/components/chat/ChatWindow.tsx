// import React, { useState, useEffect, useRef } from "react";
// import ChatMessage from "./ChatMessage";
// import ChatInput from "./ChatInput";
// import ControlTray from "../control-tray/ControlTray";
// import "./chat.scss";

// interface Message {
//   id: number;
//   text: string;
//   sender: "user" | "bot";
// }

// interface ChatWindowProps {
//   conversationId: string;
// }

// const ChatWindow: React.FC<ChatWindowProps> = ({ conversationId }) => {
//   const [messages, setMessages] = useState<Message[]>([]);
//   const videoRef = useRef<HTMLVideoElement>(null);

//   // Fetch transcription messages from backend
//   const fetchTranscriptions = async () => {
//     try {
//       const response = await fetch(`http://localhost:8000/transcripts/${conversationId}`);
//       if (!response.ok) {
//         console.error("Failed to fetch transcriptions");
//         return;
//       }
//       const data = await response.json();
//       // Map backend sender to frontend sender
//       const mappedMessages: Message[] = data.map((msg: any, index: number) => ({
//         id: index,
//         text: msg.text,
//         sender: msg.sender === "ai" ? "bot" : "user",
//       }));
//       setMessages(mappedMessages);
//     } catch (error) {
//       console.error("Error fetching transcriptions:", error);
//     }
//   };

//   useEffect(() => {
//     fetchTranscriptions();
//     // Optionally, poll every 5 seconds to update messages
//     const interval = setInterval(fetchTranscriptions, 5000);
//     return () => clearInterval(interval);
//   }, [conversationId]);

//   // Handler to add new transcription message immediately
//   const handleNewTranscription = (transcription: string, sender: "user" | "bot") => {
//     setMessages((prevMessages) => [
//       ...prevMessages,
//       {
//         id: prevMessages.length,
//         text: transcription,
//         sender: sender,
//       },
//     ]);
//   };

//   const handleSend = (messageText: string) => {
//     // Sending new messages manually is disabled in this version
//     // as messages come from transcription files
//   };

//   return (
//     <div className="chat-window">
//       <div className="chat-messages">
//         {messages.map((msg) => (
//           <ChatMessage key={msg.id} message={msg.text} sender={msg.sender} />
//         ))}
//       </div>
//       <ControlTray
//         videoRef={videoRef}
//         onTranscriptionReceived={handleNewTranscription}
//         supportsVideo={false}
//       />
//       <ChatInput onSend={handleSend} />
//     </div>
//   );
// };

// export default ChatWindow;
