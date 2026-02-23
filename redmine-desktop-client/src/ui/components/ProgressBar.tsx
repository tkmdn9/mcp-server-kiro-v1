export interface ProgressBarProps {
  progress: number; // 0-100
  message?: string;
  showPercentage?: boolean;
  color?: string;
  height?: number;
}

export function ProgressBar({
  progress,
  message,
  showPercentage = true,
  color = '#1976d2',
  height = 8,
}: ProgressBarProps) {
  // Clamp progress between 0 and 100
  const clampedProgress = Math.min(100, Math.max(0, progress));

  return (
    <div className="progress-bar-container" style={{ width: '100%' }}>
      {message && (
        <div
          className="progress-message"
          style={{
            marginBottom: '8px',
            fontSize: '14px',
            color: '#666',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{message}</span>
          {showPercentage && <span>{Math.round(clampedProgress)}%</span>}
        </div>
      )}
      <div
        className="progress-bar-track"
        style={{
          width: '100%',
          height: `${height}px`,
          background: '#e0e0e0',
          borderRadius: `${height / 2}px`,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          className="progress-bar-fill"
          style={{
            width: `${clampedProgress}%`,
            height: '100%',
            background: color,
            borderRadius: `${height / 2}px`,
            transition: 'width 0.3s ease-out',
          }}
        />
      </div>
    </div>
  );
}

// Indeterminate progress bar (for unknown duration)
export interface IndeterminateProgressBarProps {
  message?: string;
  color?: string;
  height?: number;
}

export function IndeterminateProgressBar({
  message,
  color = '#1976d2',
  height = 4,
}: IndeterminateProgressBarProps) {
  return (
    <div className="indeterminate-progress-container" style={{ width: '100%' }}>
      {message && (
        <div
          className="progress-message"
          style={{
            marginBottom: '8px',
            fontSize: '14px',
            color: '#666',
          }}
        >
          {message}
        </div>
      )}
      <div
        className="indeterminate-progress-track"
        style={{
          width: '100%',
          height: `${height}px`,
          background: '#e0e0e0',
          borderRadius: `${height / 2}px`,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          className="indeterminate-progress-fill"
          style={{
            position: 'absolute',
            height: '100%',
            width: '30%',
            background: color,
            borderRadius: `${height / 2}px`,
            animation: 'indeterminateProgress 1.5s ease-in-out infinite',
          }}
        />
      </div>
      <style>{`
        @keyframes indeterminateProgress {
          0% {
            left: -30%;
          }
          100% {
            left: 100%;
          }
        }
      `}</style>
    </div>
  );
}
