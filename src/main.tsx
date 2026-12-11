import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/roboto/wght.css';
import './tokens.css';
import './ui/ui.css';
import App from './App';
import { trackPointerFieldFocus } from './input-modality';
import './style.css';
import './buttons.css';
import './ui/reference-ui.css';
import './ui/description-panel.css';

import { NotifyProvider } from './ui/notify';

const root = document.getElementById('root');
if (!root) {
  throw new Error('The application root element is missing.');
}

trackPointerFieldFocus();

createRoot(root).render(
  <StrictMode>
    <NotifyProvider>
      <App />
    </NotifyProvider>
  </StrictMode>,
);
