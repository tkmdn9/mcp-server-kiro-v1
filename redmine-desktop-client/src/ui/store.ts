import { create } from 'zustand';

// Types
export interface ServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
}

export interface Ticket {
  id: number;
  subject: string;
  status: string;
  priority: string;
  assignee?: string;
  updated_on: string;
}

export interface TicketDetail extends Ticket {
  description: string;
  author: string;
  created_on: string;
  custom_fields: Array<{ id: number; name: string; value: any }>;
  journals: Array<{
    id: number;
    user: { id: number; name: string };
    notes: string;
    created_on: string;
  }>;
  attachments: Array<{
    id: number;
    filename: string;
    filesize: number;
    content_type: string;
  }>;
}

export interface AppState {
  // Server management
  servers: ServerConfig[];
  activeServerId: string | null;
  
  // Ticket data
  tickets: Ticket[];
  selectedTicket: TicketDetail | null;
  
  // UI state
  loading: boolean;
  error: string | null;
  
  // Actions
  setServers: (servers: ServerConfig[]) => void;
  setActiveServerId: (id: string | null) => void;
  setTickets: (tickets: Ticket[]) => void;
  setSelectedTicket: (ticket: TicketDetail | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  // Initial state
  servers: [],
  activeServerId: null,
  tickets: [],
  selectedTicket: null,
  loading: false,
  error: null,
  
  // Actions
  setServers: (servers) => set({ servers }),
  setActiveServerId: (id) => set({ activeServerId: id }),
  setTickets: (tickets) => set({ tickets }),
  setSelectedTicket: (ticket) => set({ selectedTicket: ticket }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  clearError: () => set({ error: null }),
}));
