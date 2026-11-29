
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { StudySyncProvider } from './hooks/useStudySync'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StudySyncProvider>
      <App />
    </StudySyncProvider>
  </React.StrictMode>,
)
