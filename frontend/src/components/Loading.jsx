import React from 'react';
import './Loading.css';

const Loading = ({ message = 'Curating Masterpieces...', fullPage = false }) => {
  return (
    <div className={`loading-container ${fullPage ? 'full-page' : ''}`}>
      <div className="carpet-loom-spinner">
        <div className="spinner-ring outer"></div>
        <div className="spinner-ring inner"></div>
        <div className="spinner-center"></div>
      </div>
      <p className="loading-message">{message}</p>
    </div>
  );
};

export default Loading;
