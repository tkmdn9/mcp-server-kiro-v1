/**
 * Main entry point for the application
 * Starts Hono server before initializing the UI
 */

import { initializeApp, shutdownApp } from './startup';
import { ErrorCode } from './types';

// Global reference to server close function
let serverClose: (() => Promise<void>) | undefined;

/**
 * Display error dialog and exit gracefully
 */
function displayFatalError(title: string, message: string, details?: string): void {
  // Create error dialog
  const errorDialog = document.createElement('div');
  errorDialog.style.cssText = `
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: white;
    padding: 24px;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    max-width: 500px;
    z-index: 10000;
    font-family: system-ui, -apple-system, sans-serif;
  `;
  
  errorDialog.innerHTML = `
    <h2 style="margin: 0 0 16px 0; color: #d32f2f; font-size: 20px;">
      ⚠️ ${title}
    </h2>
    <p style="margin: 0 0 12px 0; color: #333; line-height: 1.5;">
      ${message}
    </p>
    ${details ? `
      <details style="margin: 12px 0; padding: 12px; background: #f5f5f5; border-radius: 4px;">
        <summary style="cursor: pointer; font-weight: 500; color: #666;">
          Technical Details
        </summary>
        <pre style="margin: 8px 0 0 0; font-size: 12px; color: #666; white-space: pre-wrap; word-wrap: break-word;">
${details}
        </pre>
      </details>
    ` : ''}
    <button id="exit-button" style="
      margin-top: 16px;
      padding: 8px 16px;
      background: #d32f2f;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 14px;
      font-weight: 500;
    ">
      Exit Application
    </button>
  `;
  
  document.body.appendChild(errorDialog);
  
  // Handle exit button
  const exitButton = document.getElementById('exit-button');
  if (exitButton) {
    exitButton.addEventListener('click', () => {
      window.close();
    });
  }
}

/**
 * Start the application
 */
async function main() {
  try {
    console.log('Starting Redmine Desktop Client...');
    
    // Initialize application (load config, start Hono server)
    const result = await initializeApp(3000);
    
    if (!result.success) {
      console.error('Failed to start application:', result.error);
      
      // Determine error type and display appropriate message
      let errorTitle = 'Startup Failed';
      let errorMessage = 'The application failed to start. Please try again.';
      
      if (result.error?.includes('HONO_SERVER_START_FAILED') || result.error?.includes('EADDRINUSE')) {
        errorTitle = 'Server Start Failed';
        errorMessage = 'Failed to start the local server. Port 3000 may already be in use. Please close any other instances of this application and try again.';
      } else if (result.error?.includes('CONFIG_LOAD_FAILED')) {
        errorTitle = 'Configuration Error';
        errorMessage = 'Failed to load application configuration. The configuration file may be corrupted. A new configuration will be created on next startup.';
      }
      
      displayFatalError(errorTitle, errorMessage, result.error);
      return;
    }
    
    console.log(`Application started successfully on port ${result.port}`);
    serverClose = result.close;
    
    // Initialize UI
    const { initializeUI } = await import('./ui');
    initializeUI();
    
  } catch (error) {
    console.error('Fatal error during startup:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    displayFatalError(
      'Fatal Error',
      'An unexpected error occurred during startup. The application cannot continue.',
      errorStack || errorMessage
    );
  }
}

/**
 * Handle application shutdown
 */
window.addEventListener('beforeunload', async () => {
  if (serverClose) {
    try {
      await shutdownApp(serverClose);
    } catch (error) {
      console.error('Error during shutdown:', error);
    }
  }
});

// Start the application
main();
