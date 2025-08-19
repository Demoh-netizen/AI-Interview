// import React, { useState, FormEvent } from "react";

// interface ChatInputProps {
//   onSend: (message: string) => void;
// }

// const ChatInput: React.FC<ChatInputProps> = ({ onSend }) => {
//   const [input, setInput] = useState("");

//   const handleSubmit = (e: FormEvent) => {
//     e.preventDefault();
//     if (input.trim() === "") return;
//     onSend(input.trim());
//     setInput("");
//   };

//   return (
//     <form className="chat-input" onSubmit={handleSubmit}>
//       <input
//         type="text"
//         placeholder="Type your message..."
//         value={input}
//         onChange={(e) => setInput(e.target.value)}
//       />
//       <button type="submit">Send</button>
//     </form>
//   );
// };

// export default ChatInput;
