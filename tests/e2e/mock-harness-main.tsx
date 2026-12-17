import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '../../src/app/App';
import { MockTrashHarnessBridge } from '../../src/platform/mockTrashHarnessBridge';
import '../../src/styles/shredder.css';

// Isolated test-only harness mounted ONLY by tests/e2e/mock-harness.html (never bundled in dist/).
const mockBridge = new MockTrashHarnessBridge({
  undoWindowMs: 2500,
  commitLatencyMs: 900,
});

declare global {
  interface Window {
    __shredlyMockHarness?: MockTrashHarnessBridge;
  }
}
window.__shredlyMockHarness = mockBridge;

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root mount element #root not found');
}

createRoot(rootEl).render(
  <StrictMode>
    <App bridge={mockBridge} />
  </StrictMode>,
);
