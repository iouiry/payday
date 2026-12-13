// What Payday shows when something goes wrong, instead of a blank page or a silent failure.
import { Component, useEffect, useState, type ReactNode } from 'react';

/** A page that crashed or couldn't load (e.g. offline right after an update). */
export class PageError extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev: { resetKey: string }) {
    // Moving to another page gives it a fresh try.
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="card problem" role="alert">
        <h1>This page didn't load</h1>
        <p>Your data is safe on this device. Check your internet connection, then reload Payday.</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
          Reload Payday
        </button>
      </div>
    );
  }
}

/** Storage is blocked, so nothing can be saved: say so instead of loading forever. */
export function StorageBlocked({ message }: { message: string }) {
  return (
    <div className="problem-page">
      <div className="card problem" role="alert">
        <h1>Payday can't save on this device</h1>
        <p>
          This browser is blocking site storage, which Payday needs to keep your numbers. Private or incognito windows often do this. Open
          Payday in a normal window, or allow site data for this site, then reload.
        </p>
        <p className="muted small">Details: {message}</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
          Reload Payday
        </button>
      </div>
    </div>
  );
}

/** Any save that fails anywhere in the app shows here, so it never fails silently. */
export function SaveErrors() {
  const [error, setError] = useState('');
  useEffect(() => {
    const onReject = (e: PromiseRejectionEvent) => {
      const msg = e.reason instanceof Error ? e.reason.message : String(e.reason ?? '');
      setError(/quota/i.test(msg) ? 'This device is out of storage space.' : msg || 'Something went wrong.');
    };
    window.addEventListener('unhandledrejection', onReject);
    return () => window.removeEventListener('unhandledrejection', onReject);
  }, []);
  if (!error) return null;
  return (
    <div className="save-error" role="alert">
      <p>
        <b>That change wasn't saved.</b> {error} Try again, and export a backup in Settings if it keeps happening.
      </p>
      <button type="button" className="btn btn-sm btn-line" onClick={() => setError('')}>
        Dismiss
      </button>
    </div>
  );
}

/** Last line of defence for the whole app: blocked storage gets its own explanation. */
export class AppError extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    if (/indexeddb|database|storage|security|quota|openfailed|missingapi/i.test(`${e.name} ${e.message}`)) return <StorageBlocked message={e.message} />;
    return (
      <div className="problem-page">
        <div className="card problem" role="alert">
          <h1>Payday hit a problem</h1>
          <p>Your data is safe on this device. Reload to carry on.</p>
          <p className="muted small">Details: {e.message}</p>
          <button type="button" className="btn btn-primary" onClick={() => location.reload()}>
            Reload Payday
          </button>
        </div>
      </div>
    );
  }
}
