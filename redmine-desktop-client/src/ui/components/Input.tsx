import { InputHTMLAttributes } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  fullWidth?: boolean;
}

export function Input({ 
  label, 
  error, 
  fullWidth = false,
  className = '',
  ...props 
}: InputProps) {
  const classes = `input ${fullWidth ? 'input-full-width' : ''} ${error ? 'input-error' : ''} ${className}`.trim();

  return (
    <div className="input-container">
      {label && <label className="input-label">{label}</label>}
      <input className={classes} {...props} />
      {error && <span className="input-error-message">{error}</span>}
    </div>
  );
}
