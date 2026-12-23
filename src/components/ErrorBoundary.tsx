import { Component, type ReactNode } from 'react'
import { Button } from './ui'

/** Keeps the header and the other tools working when one page fails. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { console.error(error) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="empty-state" role="alert">
        <h1>This page stopped working</h1>
        <p className="muted">Your favourites and settings are safe. Try again, or choose another tool.</p>
        <div className="quick-picks">
          <Button variant="primary" onClick={() => this.setState({ failed: false })}>Try again</Button>
          <Button onClick={() => location.reload()}>Reload the page</Button>
        </div>
      </div>
    )
  }
}
