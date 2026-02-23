import { useState, useEffect, useMemo, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useAppStore } from '../store';
import { ticketAPI } from '../api';
import { Select } from '../components/Select';
import { Button } from '../components/Button';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';

type SortField = 'id' | 'subject' | 'status' | 'priority' | 'updated_on';
type SortDirection = 'asc' | 'desc';

interface TicketFilters {
  status?: string;
  priority?: string;
}

export function TicketListPage() {
  const { 
    servers, 
    activeServerId, 
    tickets, 
    loading, 
    error,
    setActiveServerId,
    setTickets,
    setLoading,
    setError,
    clearError
  } = useAppStore();

  // Local state for sorting and filtering
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [filters, setFilters] = useState<TicketFilters>({});
  const [tempFilters, setTempFilters] = useState<TicketFilters>({});

  // Virtual scrolling setup
  const parentRef = useRef<HTMLDivElement>(null);

  // Load tickets when active server changes
  useEffect(() => {
    if (activeServerId) {
      loadTickets();
    }
  }, [activeServerId]);

  const loadTickets = async () => {
    if (!activeServerId) return;

    setLoading(true);
    clearError();

    try {
      const fetchedTickets = await ticketAPI.list({
        server_id: activeServerId,
        status_id: filters.status,
      });
      setTickets(fetchedTickets);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load tickets';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // Sort and filter tickets
  const processedTickets = useMemo(() => {
    let result = [...tickets];

    // Apply filters
    if (filters.status) {
      result = result.filter(ticket => ticket.status === filters.status);
    }
    if (filters.priority) {
      result = result.filter(ticket => ticket.priority === filters.priority);
    }

    // Apply sorting
    result.sort((a, b) => {
      const aValue = a[sortField];
      const bValue = b[sortField];

      let comparison = 0;
      if (aValue < bValue) comparison = -1;
      if (aValue > bValue) comparison = 1;

      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return result;
  }, [tickets, filters, sortField, sortDirection]);

  // Virtual scrolling configuration
  const virtualizer = useVirtualizer({
    count: processedTickets.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 50,
    overscan: 5,
  });

  // Handle sort column click
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Handle filter application
  const handleApplyFilters = () => {
    setFilters(tempFilters);
  };

  // Handle server selection
  const handleServerChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const serverId = e.target.value;
    setActiveServerId(serverId || null);
  };

  // Get unique status and priority values for filter dropdowns
  const uniqueStatuses = useMemo(() => {
    const statuses = new Set(tickets.map(t => t.status));
    return Array.from(statuses).sort();
  }, [tickets]);

  const uniquePriorities = useMemo(() => {
    const priorities = new Set(tickets.map(t => t.priority));
    return Array.from(priorities).sort();
  }, [tickets]);

  // Render sort indicator
  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? ' ▲' : ' ▼';
  };

  // Loading state
  if (loading) {
    return (
      <div className="ticket-list-page">
        <LoadingSpinner size="large" message="Loading tickets..." />
      </div>
    );
  }

  return (
    <div className="ticket-list-page">
      <div className="ticket-list-header">
        <h1>Tickets</h1>
        
        {/* Server selection */}
        <div className="server-selection">
          <Select
            label="Server"
            value={activeServerId || ''}
            onChange={handleServerChange}
            options={[
              { value: '', label: 'Select a server...' },
              ...servers.map(server => ({
                value: server.id,
                label: server.name,
              })),
            ]}
            fullWidth
          />
        </div>

        {/* Filters */}
        {activeServerId && (
          <div className="ticket-filters">
            <div className="filter-controls">
              <Select
                label="Status"
                value={tempFilters.status || ''}
                onChange={(e) => setTempFilters(prev => ({
                  ...prev,
                  status: e.target.value || undefined,
                }))}
                options={[
                  { value: '', label: 'All Statuses' },
                  ...uniqueStatuses.map(status => ({
                    value: status,
                    label: status,
                  })),
                ]}
              />

              <Select
                label="Priority"
                value={tempFilters.priority || ''}
                onChange={(e) => setTempFilters(prev => ({
                  ...prev,
                  priority: e.target.value || undefined,
                }))}
                options={[
                  { value: '', label: 'All Priorities' },
                  ...uniquePriorities.map(priority => ({
                    value: priority,
                    label: priority,
                  })),
                ]}
              />

              <Button onClick={handleApplyFilters}>
                Apply Filters
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Error state */}
      {error && (
        <ErrorMessage
          message={error}
          onRetry={loadTickets}
          onDismiss={clearError}
        />
      )}

      {/* Empty state */}
      {!loading && !error && activeServerId && processedTickets.length === 0 && (
        <div className="empty-state">
          <p>No tickets found</p>
          {(filters.status || filters.priority) && (
            <p className="empty-state-hint">Try adjusting your filters</p>
          )}
        </div>
      )}

      {/* No server selected state */}
      {!activeServerId && (
        <div className="empty-state">
          <p>Please select a server to view tickets</p>
        </div>
      )}

      {/* Ticket list with virtual scrolling */}
      {!loading && !error && activeServerId && processedTickets.length > 0 && (
        <div className="ticket-list-container">
          <div className="ticket-list-info">
            Showing {processedTickets.length} ticket{processedTickets.length !== 1 ? 's' : ''}
          </div>

          <div
            ref={parentRef}
            className="ticket-list-scroll"
            style={{
              height: '600px',
              overflow: 'auto',
            }}
          >
            <table className="ticket-table">
              <thead>
                <tr>
                  <th 
                    onClick={() => handleSort('id')}
                    className="sortable"
                  >
                    ID{renderSortIndicator('id')}
                  </th>
                  <th 
                    onClick={() => handleSort('subject')}
                    className="sortable"
                  >
                    Subject{renderSortIndicator('subject')}
                  </th>
                  <th 
                    onClick={() => handleSort('status')}
                    className="sortable"
                  >
                    Status{renderSortIndicator('status')}
                  </th>
                  <th 
                    onClick={() => handleSort('priority')}
                    className="sortable"
                  >
                    Priority{renderSortIndicator('priority')}
                  </th>
                  <th 
                    onClick={() => handleSort('updated_on')}
                    className="sortable"
                  >
                    Updated{renderSortIndicator('updated_on')}
                  </th>
                </tr>
              </thead>
              <tbody
                style={{
                  height: `${virtualizer.getTotalSize()}px`,
                  position: 'relative',
                }}
              >
                {virtualizer.getVirtualItems().map((virtualRow) => {
                  const ticket = processedTickets[virtualRow.index];
                  return (
                    <tr
                      key={ticket.id}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: `${virtualRow.size}px`,
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                    >
                      <td>{ticket.id}</td>
                      <td>{ticket.subject}</td>
                      <td>{ticket.status}</td>
                      <td>{ticket.priority}</td>
                      <td>{new Date(ticket.updated_on).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
