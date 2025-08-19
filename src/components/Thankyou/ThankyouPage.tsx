import React, { useEffect } from 'react';
import './ThankyouPage.scss';
import { useLiveAPIContext } from '../../contexts/LiveAPIContext';
import HappierLogo from '../../assets/Logo on White BG.svg';
import PaymentIcon from '../../assets/Payment successfully backed up.svg';

const ThankYouPage: React.FC = () => {
  return (
    <div className="thank-you-page">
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
              <h1 className="thank-you-title">Thank You for Your Time</h1>
              <p className="thank-you-description">
                Your interview is complete. Our team will review your responses and get in touch with you soon.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ThankYouPage;
