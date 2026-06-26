import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

import { ErrorBoundary } from './components/ErrorBoundary.jsx'

try {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  )
} catch (e) {
  document.body.innerHTML = `<div style="color:red; padding:20px;"><h1>Startup Error</h1><pre>${e.message}\n${e.stack}</pre></div>`;
  console.error(e);
}

window.addEventListener('error', (e) => {
  document.body.innerHTML += `<div style="color:red; padding:20px;"><h1>Runtime Error</h1><pre>${e.message}</pre></div>`;
});
