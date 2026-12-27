import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('SIKE ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0c120d] text-on-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full glass-panel border rounded-2xl p-6 flex flex-col gap-3 text-center">
            <h1 className="font-headline text-lg font-semibold text-on-surface">
              Something went wrong
            </h1>
            <p className="text-xs text-on-surface-variant break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 h-10 px-4 rounded-lg glass-btn-primary text-on-primary text-xs font-semibold mx-auto"
            >
              Reload SIKE
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
