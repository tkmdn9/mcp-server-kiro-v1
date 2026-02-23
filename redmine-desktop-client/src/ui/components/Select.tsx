import { SelectHTMLAttributes } from 'react';

export interface SelectOption {
  value: string | number;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: SelectOption[];
  fullWidth?: boolean;
}

export function Select({ 
  label, 
  error, 
  options,
  fullWidth = false,
  className = '',
  id,
  ...props 
}: SelectProps) {
  const selectId = id || `select-${Math.random().toString(36).substr(2, 9)}`;
  const classes = `select ${fullWidth ? 'select-full-width' : ''} ${error ? 'select-error' : ''} ${className}`.trim();

  return (
    <div className="select-container">
      {label && <label htmlFor={selectId} className="select-label">{label}</label>}
      <select id={selectId} className={classes} {...props}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {error && <span className="select-error-message">{error}</span>}
    </div>
  );
}
