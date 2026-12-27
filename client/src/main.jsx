import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource-variable/anek-bangla';
import './styles.css';
import { ThemeProvider } from './lib/theme.jsx';
import { LanguageProvider } from './lib/language.jsx';
import { AuthProvider } from './lib/auth.jsx';
import { CrashScreen } from './components/ui.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ThemeProvider>
      <LanguageProvider>
        <CrashScreen>
          <BrowserRouter><AuthProvider><App /></AuthProvider></BrowserRouter>
        </CrashScreen>
      </LanguageProvider>
    </ThemeProvider>
  </StrictMode>,
);
