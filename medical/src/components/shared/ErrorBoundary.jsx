import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="cp-state-page">
          <div className="cp-state-card">
            <h1>Something went wrong</h1>
            <p>An unexpected error interrupted this page. Try reloading to continue.</p>
            <button
              type="button"
              className="cp-btn cp-btn--primary"
              onClick={() => window.location.assign('/')}
            >
              Return to Home
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
