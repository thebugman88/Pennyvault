import React from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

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

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while communicating with PennyVault services.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string };
        if (parsed.error) {
          friendly = `Database permission or connection issue (${parsed.operationType ?? 'read'}): ${parsed.error}`;
        }
      } catch {
        if (this.state.message) {
          friendly = this.state.message;
        }
      }

      return (
        <div className="min-h-screen bg-[#111317] text-[#F1F3F5] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#181B21] border border-[#2A2F3A] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#D89060]">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-semibold">Vault Session Interrupted</h2>
            </div>
            <p className="text-sm text-[#9BA3B0] leading-relaxed break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] font-semibold text-sm transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload PennyVault
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
