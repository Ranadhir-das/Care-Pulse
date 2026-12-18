import React from 'react';
import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page Not Found');

  return (
    <main id="main-content" className="cp-state-page">
      <div className="cp-state-card">
        <p className="cp-state-code">404</p>
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or has been moved.</p>
        <div className="cp-state-actions">
          <Link to="/" className="cp-btn cp-btn--primary">
            Back to home
          </Link>
          <Link to="/specialists" className="cp-btn cp-btn--secondary">
            Browse specialists
          </Link>
        </div>
      </div>
    </main>
  );
}
