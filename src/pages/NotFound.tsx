import * as I from '@/icons'
import { Link } from '@/lib/router'

export default function NotFound() {
  return (
    <div className="empty-state">
      <span className="empty-icon"><I.FileText size={32} /></span>
      <h1>This page doesn’t exist</h1>
      <p className="muted">The address may be mistyped, or the tool may have moved.</p>
      <Link href="/" className="btn btn-primary btn-md">See all tools</Link>
    </div>
  )
}
