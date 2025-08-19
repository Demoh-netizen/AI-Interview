/**
 * Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import cn from "classnames";
import { useState } from "react";
import { RiSidebarFoldLine, RiSidebarUnfoldLine } from "react-icons/ri";
import { useLiveAPIContext } from "../../contexts/LiveAPIContext";
import "./side-panel.scss";

import { AudioRecorder } from '../../lib/audio-recorder';
import ConversationDisplay from '../conversation/ConversationDisplay';

interface SidePanelProps {
  audioRecorder: AudioRecorder;
}

export default function SidePanel({ audioRecorder }: SidePanelProps) {
  const { connected } = useLiveAPIContext();
  const [open, setOpen] = useState(true);

  return (
    <div className={`side-panel ${open ? "open" : ""}`}>
      <header className="top">
        <h2>Live transcripts</h2>
      </header>

      <div className="side-panel-main-content">
        <ConversationDisplay
          audioRecorder={audioRecorder}
          connected={connected}
        />
      </div>
    </div>
  );
}
