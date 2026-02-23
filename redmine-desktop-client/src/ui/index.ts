// UI components and state management
export { useAppStore } from './store';
export type { AppState, ServerConfig, Ticket, TicketDetail } from './store';
export { TicketListPage } from './pages/TicketListPage';
export { ServerConfigPage } from './pages/ServerConfigPage';
export { TicketDetailPage } from './pages/TicketDetailPage';

// API communication layer
export { serverAPI, mcpAPI, ticketAPI, projectAPI, userAPI, APIError } from './api';
export type { APIResponse, TicketFilters, Project, User } from './api';

// Hooks
export { useAPI, useAPIWithStore } from './hooks/useAPI';
export type { UseAPIState, UseAPIReturn } from './hooks/useAPI';

// Common components
export { LoadingSpinner, ErrorMessage, Button, Input, Select } from './components';
export type { 
  LoadingSpinnerProps, 
  ErrorMessageProps, 
  ButtonProps, 
  InputProps, 
  SelectProps, 
  SelectOption 
} from './components';

/**
 * Initialize the UI
 * Mounts the React application to the DOM
 */
export function initializeUI(): void {
  import('react-dom/client').then(({ createRoot }) => {
    import('../App').then(({ default: App }) => {
      const rootElement = document.getElementById('root');
      if (!rootElement) {
        throw new Error('Root element not found');
      }
      
      const root = createRoot(rootElement);
      root.render(<App />);
    });
  });
}

