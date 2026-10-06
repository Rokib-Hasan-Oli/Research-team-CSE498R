import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ChatProvider } from './context/ChatContext.jsx';
import { TeamProvider } from './context/TeamContext.jsx';
import { registerServiceWorker } from './lib/notify.js';
import './styles.css';

registerServiceWorker();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <TeamProvider>
          <ChatProvider>
            <App />
          </ChatProvider>
        </TeamProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
