import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { TicketListPage } from './TicketListPage';
import { useAppStore } from '../store';
import { ticketAPI } from '../api';

// Mock the store
vi.mock('../store', () => ({
  useAppStore: vi.fn(),
}));

// Mock the API
vi.mock('../api', () => ({
  ticketAPI: {
    list: vi.fn(),
  },
}));

describe('TicketListPage', () => {
  const mockStore = {
    servers: [
      { id: '1', name: 'Test Server', command: 'test', args: [], env: {} },
    ],
    activeServerId: null,
    tickets: [],
    loading: false,
    error: null,
    setActiveServerId: vi.fn(),
    setTickets: vi.fn(),
    setLoading: vi.fn(),
    setError: vi.fn(),
    clearError: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (useAppStore as any).mockReturnValue(mockStore);
  });

  it('should display empty state when no server is selected', () => {
    render(<TicketListPage />);
    expect(screen.getByText('Please select a server to view tickets')).toBeInTheDocument();
  });

  it('should display loading spinner when loading', () => {
    (useAppStore as any).mockReturnValue({
      ...mockStore,
      loading: true,
      activeServerId: '1',
    });

    render(<TicketListPage />);
    expect(screen.getByText('Loading tickets...')).toBeInTheDocument();
  });

  it('should display error message when there is an error', () => {
    (useAppStore as any).mockReturnValue({
      ...mockStore,
      error: 'Failed to load tickets',
      activeServerId: '1',
    });

    render(<TicketListPage />);
    expect(screen.getByText('Failed to load tickets')).toBeInTheDocument();
  });

  it('should display empty state when no tickets found', () => {
    (useAppStore as any).mockReturnValue({
      ...mockStore,
      activeServerId: '1',
      tickets: [],
    });

    render(<TicketListPage />);
    expect(screen.getByText('No tickets found')).toBeInTheDocument();
  });

  it('should display tickets when available', () => {
    const mockTickets = [
      {
        id: 1,
        subject: 'Test Ticket',
        status: 'Open',
        priority: 'High',
        assignee: 'John Doe',
        updated_on: '2024-01-01T00:00:00Z',
      },
    ];

    (useAppStore as any).mockReturnValue({
      ...mockStore,
      activeServerId: '1',
      tickets: mockTickets,
    });

    const { container } = render(<TicketListPage />);
    // Check that the ticket list container is rendered
    expect(screen.getByText('Showing 1 ticket')).toBeInTheDocument();
    // Check that the table is rendered
    const table = container.querySelector('.ticket-table');
    expect(table).toBeInTheDocument();
    // Check that filters are shown
    expect(screen.getByText('Apply Filters')).toBeInTheDocument();
  });

  it('should display server selection dropdown', () => {
    render(<TicketListPage />);
    expect(screen.getByLabelText('Server')).toBeInTheDocument();
  });
});
