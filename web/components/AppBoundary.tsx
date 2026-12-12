import { Component, type ReactNode } from 'react';
import { reportDiagnostic } from '../data/diagnostics';
export class AppBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { reportDiagnostic('client_error', 1); }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main className="startup-fallback"><h1>Let’s Get You Back to Learning</h1><p>AlgoFrame encountered an unexpected problem. Reload to start again.</p><button type="button" className="play-chip" onClick={() => window.location.reload()}>Reload AlgoFrame</button><a href="https://github.com/yasirumadhuwantha/algoframe/issues/new" target="_blank" rel="noopener noreferrer">Report an Issue</a></main>;
  }
}
