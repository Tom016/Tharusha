import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import ToolsApp from './ToolsApp'
import { isInviteHash } from './invite/model'
import '../styles/global.css'
import '../components/Nav.css'
import './tools.css'

// tools.html#invite=… is a guest invitation, not the tool grid. The guest view is its own chunk.
const GuestApp = lazy(() => import('./invite/GuestApp'))
const guest = isInviteHash(window.location.hash)

// Switching between an invite link and the tools page in the same tab needs a fresh render tree.
window.addEventListener('hashchange', () => {
  if (isInviteHash(window.location.hash) !== guest) window.location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {guest ? (
      <Suspense fallback={<div className="inv-loading" aria-busy="true" />}>
        <GuestApp />
      </Suspense>
    ) : (
      <ToolsApp />
    )}
  </StrictMode>,
)
