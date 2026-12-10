import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import ToolsApp from './ToolsApp'
import '../styles/global.css'
import '../components/Nav.css'
import './tools.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToolsApp />
  </StrictMode>,
)
