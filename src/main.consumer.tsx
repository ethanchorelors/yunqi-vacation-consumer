import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const blockedWorkspacePath = /^\/(?:workbench|platform|merchant)(?:\/|$)/;

if (blockedWorkspacePath.test(window.location.pathname)) {
  window.location.replace('/');
} else {
  const root = document.getElementById('root');
  if (!root) {
    throw new Error('Consumer app root element was not found.');
  }
  createRoot(root).render(<App />);
}
