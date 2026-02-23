import { useState } from 'react';

export interface ErrorDialogProps {
  title: string;
  message: string;
  details?: string;
  onClose: () => void;
  onRetry?: () => void;
}

export function ErrorDialog({ title, message, details, onClose, onRetry }: ErrorDialogProps) {
  const [showDetails, setShowDetails] = useState(false);

  return (
    <>
      {/* Backdrop */}
      <div
        className="error-dialog-backdrop"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          zIndex: 10000,
        }}
        onClick={onClose}
      />

      {/* Dialog */}
      <div
        className="error-dialog"
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          background: 'white',
          borderRadius: '8px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
          maxWidth: '500px',
          width: '90%',
          maxHeight: '80vh',
          overflow: 'auto',
          zIndex: 10001,
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        {/* Header */}
        <div
          className="error-dialog-header"
          style={{
            padding: '20px',
            borderBottom: '1px solid #e0e0e0',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '24px' }}>⚠️</span>
          <h2 style={{ margin: 0, fontSize: '18px', color: '#d32f2f', flex: 1 }}>
            {title}
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              color: '#666',
              padding: 0,
              lineHeight: '1',
            }}
          >
            ×
          </button>
        </div>

        {/* Content */}
        <div className="error-dialog-content" style={{ padding: '20px' }}>
          <p style={{ margin: '0 0 16px 0', color: '#333', lineHeight: '1.6' }}>
            {message}
          </p>

          {details && (
            <div style={{ marginTop: '16px' }}>
              <button
                onClick={() => setShowDetails(!showDetails)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#1976d2',
                  cursor: 'pointer',
                  padding: '4px 0',
                  fontSize: '14px',
                  textDecoration: 'underline',
                }}
              >
                {showDetails ? 'Hide' : 'Show'} Technical Details
              </button>

              {showDetails && (
                <pre
                  style={{
                    marginTop: '12px',
                    padding: '12px',
                    background: '#f5f5f5',
                    borderRadius: '4px',
                    fontSize: '12px',
                    color: '#666',
                    overflow: 'auto',
                    maxHeight: '200px',
                    whiteSpace: 'pre-wrap',
                    wordWrap: 'break-word',
                  }}
                >
                  {details}
                </pre>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="error-dialog-footer"
          style={{
            padding: '16px 20px',
            borderTop: '1px solid #e0e0e0',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '12px',
          }}
        >
          {onRetry && (
            <button
              onClick={() => {
                onRetry();
                onClose();
              }}
              style={{
                padding: '8px 16px',
                background: '#1976d2',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500',
              }}
            >
              Retry
            </button>
          )}
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px',
              background: '#e0e0e0',
              color: '#333',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: '500',
            }}
          >
            Close
          </button>
        </div>
      </div>
    </>
  );
}
