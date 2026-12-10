import { createRoot } from 'react-dom/client'
import { loaded } from './data/circuit'
import { ErrorScreen } from './ui/ErrorScreen'
import './index.css'

const root = createRoot(document.getElementById('root')!)

if (loaded.ok) {
  // Loaded lazily so nothing reads the circuit before it has passed validation.
  // No <StrictMode>: its double-run effects break drei's <Html> labels.
  void import('./App').then(({ App }) => root.render(<App />))
} else {
  root.render(<ErrorScreen errors={loaded.errors} />)
}
