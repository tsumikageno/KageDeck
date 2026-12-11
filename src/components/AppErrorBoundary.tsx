import {Component, type ErrorInfo, type ReactNode} from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {error: null};

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {error};
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[KageDeck] Unhandled interface error:', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({error: null});
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    const {error} = this.state;
    if (!error) return this.props.children;

    const isDevelopment = Boolean(import.meta.env?.DEV);

    return (
      <main
        role="alert"
        className="flex min-h-screen items-center justify-center bg-black px-6 py-12 text-[#f4f1ef]"
      >
        <section className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#0a0a0b] p-8 shadow-2xl sm:p-10">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#f2c6d4]">
            KAGEDECK · RECOVERY MODE
          </p>
          <h1 className="mt-5 font-display text-4xl font-light sm:text-5xl">
            Something went off track.
          </h1>
          <p className="mt-4 text-sm leading-7 text-[#a8a3a1]">
            The interface hit an unexpected error. Your saved library and preferences
            have not been intentionally cleared. Try rendering the screen again, or
            reload KageDeck to start a fresh session.
          </p>

          {isDevelopment && (
            <pre className="mt-6 max-h-56 overflow-auto rounded-lg border border-white/10 bg-black p-4 text-xs leading-5 text-[#f2c6d4]">
              {error.message}
              {error.stack ? `\n\n${error.stack}` : ''}
            </pre>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="rounded-full bg-[#f2c6d4] px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-black transition hover:bg-white"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-full border border-white/15 px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-[#f4f1ef] transition hover:border-[#f2c6d4] hover:text-[#f2c6d4]"
            >
              Reload app
            </button>
          </div>
          <p className="mt-8 font-mono text-[10px] tracking-[0.18em] text-[#6f6b69]">
            NO CAP. JUST CARRY.
          </p>
        </section>
      </main>
    );
  }
}
