export interface LoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
  message?: string;
}

export function LoadingSpinner({ size = 'medium', message }: LoadingSpinnerProps) {
  const sizeClasses = {
    small: 'spinner-small',
    medium: 'spinner-medium',
    large: 'spinner-large',
  };

  const sizeValues = {
    small: 24,
    medium: 40,
    large: 60,
  };

  const spinnerSize = sizeValues[size];

  return (
    <div className="loading-spinner-container" style={{ 
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center',
      gap: '12px',
    }}>
      <div className={`loading-spinner ${sizeClasses[size]}`}>
        <div 
          className="spinner"
          style={{
            width: `${spinnerSize}px`,
            height: `${spinnerSize}px`,
            border: `${Math.max(2, spinnerSize / 10)}px solid #e0e0e0`,
            borderTop: `${Math.max(2, spinnerSize / 10)}px solid #1976d2`,
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }}
        />
      </div>
      {message && <p className="loading-message" style={{ 
        margin: 0, 
        fontSize: '14px', 
        color: '#666' 
      }}>
        {message}
      </p>}
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
