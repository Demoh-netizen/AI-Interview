import React, { useRef } from 'react';
import './notepad.scss';

export default function Notepad() {
  const editorRef = useRef<HTMLDivElement>(null);

  const execCommand = (command: string, value?: string) => {
    document.execCommand(command, false, value);
    editorRef.current?.focus();
  };
  return (
  <div className="notepad-container">
    <div className="toolbar">
      <button onClick={() => execCommand('bold')}><b>B</b></button>
      <button onClick={() => execCommand('italic')}><i>I</i></button>
      <button onClick={() => execCommand('underline')}><u>U</u></button>
      <button onClick={() => execCommand('foreColor', 'red')} style={{ color: 'red' }}>A</button>
      <button onClick={() => execCommand('insertUnorderedList')}>• List</button>
      <button onClick={() => execCommand('insertOrderedList')}>1. List</button>
    </div>

    {/* Make this wrapper relative for placeholder styling */}
    <div style={{ position: 'relative', flexGrow: 1 }}>
      <div
        className="editor"
        contentEditable
        ref={editorRef}
        suppressContentEditableWarning={true}
        spellCheck={true}
        data-placeholder="Write whatever is on your mind..."
      />
    </div>
  </div>
);

}

