import { Component, type ReactNode } from 'react';
import { Button } from '../ui/button';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center p-6">
          <div className="glass-panel max-w-md rounded-2xl p-6 text-center">
            <h1 className="font-display text-2xl font-bold text-amber-300">
              Something melted in the snow
            </h1>
            <p className="mt-2 text-sm text-slate-300">{this.state.message}</p>
            <Button className="mt-4" onClick={() => window.location.reload()}>
              Reload App
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
