import React from 'react';

type State = { hasError: boolean; error?: Error };

interface ErrorBoundaryProps {
  children?: React.ReactNode;
}

export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, State> {
  props!: ErrorBoundaryProps;
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  reloadPage = () => {
    window.location.reload();
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-neutral-50 px-4 py-12">
          <section className="w-full max-w-lg rounded-3xl border border-neutral-200 bg-white p-6 text-center shadow-xl sm:p-8">
            <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-2xl" aria-hidden="true">
              !
            </div>
            <h1 className="text-2xl font-bold text-neutral-950">We couldn't load this page</h1>
            <p className="mt-3 text-sm leading-6 text-neutral-600">
              The app may have been updated while this page was open. Reload to get the latest version.
            </p>
            <button
              type="button"
              onClick={this.reloadPage}
              className="mt-6 min-h-11 rounded-xl bg-teal-600 px-6 py-3 font-semibold text-white shadow-sm transition hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
            >
              Reload page
            </button>
            {import.meta.env.DEV && this.state.error ? (
              <details open className="mt-6 text-left">
                <summary className="cursor-pointer text-sm font-medium text-neutral-600">Technical details</summary>
                <pre className="mt-3 max-h-48 overflow-auto rounded-xl bg-neutral-950 p-4 text-xs leading-5 text-red-300">
                  {String(this.state.error)}
                </pre>
              </details>
            ) : null}
          </section>
        </main>
      );
    }

    return this.props.children as React.ReactElement;
  }
}
