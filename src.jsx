import React from 'react';
import {createRoot} from 'react-dom/client';
import {App} from './app.jsx';

const root = document.getElementById('root');
// Replace the build-time snapshot (kept for crawlers and no-JS visitors) with the live app.
root.replaceChildren();
root.removeAttribute('data-prerendered');
createRoot(root).render(<App/>);
