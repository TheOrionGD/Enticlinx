import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex min-h-[40vh] items-center justify-center p-8">
          <div className="text-center space-y-6 max-w-md">
            <div className="flex items-center justify-center">
              <div className="flex h-16 w-16 items-center justify-center bg-red-600/10 border border-red-600/20 rounded-none">
                <AlertCircle className="h-8 w-8 text-red-600" />
              </div>
            </div>
            <div>
              <h2 className="text-[11px] font-bold text-text-primary uppercase tracking-[0.2em] mb-2">System Error</h2>
              <p className="text-[10px] text-text-secondary uppercase tracking-wider leading-relaxed">
                An unexpected error occurred in this module. This has been logged for investigation.
              </p>
            </div>
            {this.state.error && (
              <div className="bg-light-cyan border border-cool-steel p-4 rounded-none">
                <p className="text-[9px] font-mono text-red-600/70 break-all">
                  {this.state.error.message}
                </p>
              </div>
            )}
            <Button onClick={this.handleReset} variant="secondary" size="sm">
              <RefreshCw className="h-3.5 w-3.5 mr-2" />
              Reset Module
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

