import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0C0E17] px-5 text-white">
          <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#171A27] p-8 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#F56473]/25 bg-[#F56473]/10 text-[#F56473]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="mt-5 font-display text-xl font-semibold text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#A5AAB9]">
              An unexpected display error occurred. Reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#9164FF] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#8152f5]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
