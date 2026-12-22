import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import './tokens.css';
import './shadcn.css';
import './ui/ui.css';
import App from './App';
import { trackPointerFieldFocus } from './input-modality';
import './style.css';
import './buttons.css';
import './ui/reference-ui.css';
import './ui/description-panel.css';
import './ui/erpnext-adoption.css';

import { NotifyProvider } from './ui/notify';
import { OperationProgressLayer } from './ui/OperationProgressLayer';
import { installOperationProgressFetch, startPageLoadProgress } from './ui/operationProgress';

const root = document.getElementById('root');
if (!root) {
  throw new Error('The application root element is missing.');
}

trackPointerFieldFocus();
installOperationProgressFetch();
startPageLoadProgress();

createRoot(root).render(
  <StrictMode>
    <NotifyProvider>
      <App />
      <OperationProgressLayer />
    </NotifyProvider>
  </StrictMode>,
);
