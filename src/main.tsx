import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { loaded } from './data/circuit'
import { ErrorScreen } from './ui/ErrorScreen'
import './index.css'

const root = createRoot(document.getElementById('root')!)

if (loaded.ok) {
  // Loaded lazily so nothing reads the circuit before it has passed validation.
  void import('./App').then(({ App }) =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
} else {
  root.render(<ErrorScreen errors={loaded.errors} />)
}
