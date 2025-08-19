import React from 'react';
import cn from 'classnames';
import './buttons-panel.scss';
import videoIcon from '../../assets/Frame.png';
import notepadIcon from '../../assets/note.png';
interface ButtonsPanelProps {
  currentView: 'video' | 'notepad';
  onChange: (view: 'video' | 'notepad') => void;
}

export default function ButtonsPanel({ currentView, onChange }: ButtonsPanelProps) {
  return (
    <div className="buttons-panel">
      <button
        className={`btn video ${currentView === 'video' ? 'active' : ''}`}
        disabled={currentView === 'video'}
        onClick={() => onChange('video')}
      >
        <img src={videoIcon} alt="Video Icon" className="btn-icon" />
        <span>Video</span>
      </button>
      <button
        className={`btn notepad ${currentView === 'notepad' ? 'active' : ''}`}
        disabled={currentView === 'notepad'}
        onClick={() => onChange('notepad')}
      >
        <img src={notepadIcon} alt="Notepad Icon" className="btn-icon" />
        <span>Notepad</span>
      </button>
    </div>
  );
}
