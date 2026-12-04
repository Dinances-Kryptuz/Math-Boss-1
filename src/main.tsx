import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SchoolApp from './ui/SchoolApp';
import { createSchoolCloud } from './school/schoolCloud';
import { gasTransport } from './school/transport';
import './styles.css';
import './theme.css';
import './battlefield/battlefield.css';

// Production entry: runs inside the Apps Script web app and talks to the server only through google.script.run.
const cloud = createSchoolCloud(gasTransport());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SchoolApp cloud={cloud} />
  </StrictMode>,
);
