import React, { useEffect } from 'react';
import './reopen.scss';
import { useLiveAPIContext } from '../../contexts/LiveAPIContext';
import HappierLogo from '../../assets/Logo on White BG.svg';
import PaymentIcon from '../../assets/Payment successfully backed up.svg';

const Reopen: React.FC = () => {
  return (
    <div className="reopen-page">
      {/* Header */}
      <header className="page-header">
        <img 
          src={HappierLogo}
          alt="Happier Logo" 
          className="happier-logo"
        />
      </header>

      {/* Main Content Frame */}
      <div className="main-frame">
        <div className="content-frame">
          {/* Icon Frame */}
          <div className="icon-frame">
            <img 
              src={PaymentIcon}
              alt="Happier Icon" 
              className="happier-icon"
            />
          </div>

          {/* Text Content Frame */}
          <div className="text-content-frame">
            <div className="text-wrapper">
              <h1 className="reopen-title">You’ve Already Completed the Interview</h1>
              <p className="reopen-description">
               We’ve received your responses and our team is reviewing them.
We’ll be in touch shortly regarding the next steps.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Reopen;
