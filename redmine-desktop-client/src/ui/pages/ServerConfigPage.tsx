import { useEffect, useState } from 'react';
import { useAppStore } from '../store';
import { serverAPI, mcpAPI, APIError } from '../api';
import { Button } from '../components/Button';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ErrorMessage } from '../components/ErrorMessage';
import { ServerConfigForm } from '../components/ServerConfigForm';
import { DeleteConfirmDialog } from '../components/DeleteConfirmDialog';
import type { ServerConfig } from '../store';

export function ServerConfigPage() {
  const { servers, setServers, setLoading, setError, loading, error, clearError } = useAppStore();
  const [showForm, setShowForm] = useState(false);
  const [editingServer, setEditingServer] = useState<ServerConfig | null>(null);
  const [deletingServer, setDeletingServer] = useState<ServerConfig | null>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);

  // Load servers on mount
  useEffect(() => {
    loadServers();
  }, []);

  const loadServers = async () => {
    setLoading(true);
    clearError();
    try {
      const serverList = await serverAPI.list();
      setServers(serverList);
    } catch (err) {
      if (err instanceof APIError) {
        setError(err.message);
      } else {
        setError('Failed to load servers');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setEditingServer(null);
    setShowForm(true);
  };

  const handleEdit = (server: ServerConfig) => {
    setEditingServer(server);
    setShowForm(true);
  };

  const handleDelete = (server: ServerConfig) => {
    setDeletingServer(server);
  };

  const handleConnect = async (serverId: string) => {
    setConnectingId(serverId);
    clearError();
    try {
      await mcpAPI.connect(serverId);
      // Success - could show a success message or update UI
    } catch (err) {
      if (err instanceof APIError) {
        setError(`Connection failed: ${err.message}`);
      } else {
        setError('Failed to connect to server');
      }
    } finally {
      setConnectingId(null);
    }
  };

  const handleFormSubmit = async (config: Omit<ServerConfig, 'id'> | ServerConfig) => {
    clearError();
    try {
      if (editingServer) {
        // Update existing server
        await serverAPI.update(editingServer.id, config);
      } else {
        // Create new server
        await serverAPI.create(config as Omit<ServerConfig, 'id'>);
      }
      setShowForm(false);
      setEditingServer(null);
      await loadServers();
    } catch (err) {
      if (err instanceof APIError) {
        setError(err.message);
      } else {
        setError('Failed to save server configuration');
      }
    }
  };

  const handleFormCancel = () => {
    setShowForm(false);
    setEditingServer(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingServer) return;
    
    clearError();
    try {
      await serverAPI.delete(deletingServer.id);
      setDeletingServer(null);
      await loadServers();
    } catch (err) {
      if (err instanceof APIError) {
        setError(err.message);
      } else {
        setError('Failed to delete server');
      }
      setDeletingServer(null);
    }
  };

  const handleDeleteCancel = () => {
    setDeletingServer(null);
  };

  if (loading && servers.length === 0) {
    return <LoadingSpinner message="Loading servers..." />;
  }

  return (
    <div className="server-config-page">
      <div className="page-header">
        <h1>Server Configuration</h1>
        <Button onClick={handleAdd} variant="primary">
          Add Server
        </Button>
      </div>

      {error && (
        <ErrorMessage 
          message={error} 
          onDismiss={clearError}
          onRetry={loadServers}
        />
      )}

      {showForm && (
        <ServerConfigForm
          server={editingServer}
          onSubmit={handleFormSubmit}
          onCancel={handleFormCancel}
        />
      )}

      {deletingServer && (
        <DeleteConfirmDialog
          serverName={deletingServer.name}
          onConfirm={handleDeleteConfirm}
          onCancel={handleDeleteCancel}
        />
      )}

      <div className="server-list">
        {servers.length === 0 ? (
          <div className="empty-state">
            <p>No servers configured</p>
            <p className="empty-state-hint">Click "Add Server" to get started</p>
          </div>
        ) : (
          <div className="server-cards">
            {servers.map((server) => (
              <div key={server.id} className="server-card">
                <div className="server-card-header">
                  <h3>{server.name}</h3>
                  <div className="server-card-actions">
                    <Button 
                      onClick={() => handleConnect(server.id)}
                      variant="primary"
                      size="small"
                      disabled={connectingId === server.id}
                    >
                      {connectingId === server.id ? 'Connecting...' : 'Connect'}
                    </Button>
                    <Button 
                      onClick={() => handleEdit(server)}
                      variant="secondary"
                      size="small"
                    >
                      Edit
                    </Button>
                    <Button 
                      onClick={() => handleDelete(server)}
                      variant="danger"
                      size="small"
                    >
                      Delete
                    </Button>
                  </div>
                </div>
                <div className="server-card-body">
                  <div className="server-info">
                    <span className="server-info-label">Command:</span>
                    <span className="server-info-value">{server.command}</span>
                  </div>
                  {server.args.length > 0 && (
                    <div className="server-info">
                      <span className="server-info-label">Arguments:</span>
                      <span className="server-info-value">{server.args.join(' ')}</span>
                    </div>
                  )}
                  {Object.keys(server.env).length > 0 && (
                    <div className="server-info">
                      <span className="server-info-label">Environment:</span>
                      <span className="server-info-value">
                        {Object.keys(server.env).length} variable(s)
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
