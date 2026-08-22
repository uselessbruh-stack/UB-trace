import React from 'react';
import './Header.css';

export const Header: React.FC = () => {
  return (
    <header className="app-header">
      <div className="app-header__brand">
        <span className="app-header__logo">◈</span>
        <h1 className="app-header__title">UB-TRACE</h1>
        <span className="app-header__version">v1.0</span>
      </div>
      <div className="app-header__subtitle">
        MATHEMATICAL GRAPHING WORKSPACE
      </div>
    </header>
  );
};
