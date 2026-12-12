import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AppBoundary } from '../web/components/AppBoundary';
import { startDiagnostics } from '../web/data/diagnostics';

void startDiagnostics(import.meta.env.PROD);
createRoot(document.getElementById('root')!).render(<AppBoundary><App /></AppBoundary>);
