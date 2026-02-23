import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useAppStore } from '../store';
import { ticketAPI } from '../api';

export function TicketDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { selectedTicket, loading, error, setSelectedTicket, setLoading, setError } = useAppStore();

  useEffect(() => {
    async function loadTicketDetail() {
      if (!id) {
        setError('No ticket ID provided');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const ticketId = parseInt(id, 10);
        if (isNaN(ticketId)) {
          throw new Error('Invalid ticket ID');
        }

        const ticket = await ticketAPI.get(ticketId);
        setSelectedTicket(ticket);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load ticket details';
        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    }

    loadTicketDetail();
  }, [id, setSelectedTicket, setLoading, setError]);

  if (loading) {
    return <div className="loading">Loading ticket details...</div>;
  }

  if (error) {
    return <div className="error">Error: {error}</div>;
  }

  if (!selectedTicket) {
    return <div className="no-data">No ticket found</div>;
  }

  // Sort journals chronologically (oldest first)
  const sortedJournals = [...selectedTicket.journals].sort((a, b) => 
    new Date(a.created_on).getTime() - new Date(b.created_on).getTime()
  );

  return (
    <div className="ticket-detail">
      <h1>Ticket #{selectedTicket.id}: {selectedTicket.subject}</h1>
      
      <section className="ticket-info">
        <h2>Details</h2>
        <div className="info-grid">
          <div className="info-item">
            <strong>Status:</strong> {selectedTicket.status}
          </div>
          <div className="info-item">
            <strong>Priority:</strong> {selectedTicket.priority}
          </div>
          <div className="info-item">
            <strong>Author:</strong> {selectedTicket.author}
          </div>
          {selectedTicket.assignee && (
            <div className="info-item">
              <strong>Assignee:</strong> {selectedTicket.assignee}
            </div>
          )}
          <div className="info-item">
            <strong>Created:</strong> {new Date(selectedTicket.created_on).toLocaleString()}
          </div>
          <div className="info-item">
            <strong>Updated:</strong> {new Date(selectedTicket.updated_on).toLocaleString()}
          </div>
        </div>
      </section>

      <section className="ticket-description">
        <h2>Description</h2>
        <div className="description-content">{selectedTicket.description}</div>
      </section>

      {selectedTicket.custom_fields && selectedTicket.custom_fields.length > 0 && (
        <section className="custom-fields">
          <h2>Custom Fields</h2>
          <div className="custom-fields-list">
            {selectedTicket.custom_fields.map((field) => (
              <div key={field.id} className="custom-field-item">
                <strong>{field.name}:</strong> <span>{String(field.value ?? '')}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {sortedJournals.length > 0 && (
        <section className="ticket-comments">
          <h2>Comments</h2>
          <div className="comments-list">
            {sortedJournals.map((journal) => (
              <div key={journal.id} className="comment-item">
                <div className="comment-header">
                  <strong>{journal.user.name}</strong>
                  <span className="comment-date">
                    {new Date(journal.created_on).toLocaleString()}
                  </span>
                </div>
                {journal.notes && (
                  <div className="comment-body">{journal.notes}</div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {selectedTicket.attachments && selectedTicket.attachments.length > 0 && (
        <section className="ticket-attachments">
          <h2>Attachments</h2>
          <ul className="attachments-list">
            {selectedTicket.attachments.map((attachment) => (
              <li key={attachment.id} className="attachment-item">
                <span className="attachment-name">{attachment.filename}</span>
                <span className="attachment-size">
                  ({Math.round(attachment.filesize / 1024)} KB)
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
