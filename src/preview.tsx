// MB_PREVIEW_ONLY. Entry for preview.html (home testing). Not part of the deployed web app.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import PreviewApp from './ui/PreviewApp';
import './styles.css';
import './theme.css';
import './battlefield/battlefield.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PreviewApp />
  </StrictMode>,
);
