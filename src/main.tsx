import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import BusinessWorkspaces from './BusinessWorkspaces.tsx';
import './index.css';

const path = window.location.pathname;
const isWorkspace = path === '/workbench' || path === '/platform' || path === '/merchant';

createRoot(document.getElementById('root')!).render(isWorkspace ? <BusinessWorkspaces /> : <App />);
