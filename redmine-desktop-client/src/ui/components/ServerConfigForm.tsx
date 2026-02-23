import { useState, FormEvent } from 'react';
import { Button } from './Button';
import { Input } from './Input';
import type { ServerConfig } from '../store';

export interface ServerConfigFormProps {
  server: ServerConfig | null;
  onSubmit: (config: Omit<ServerConfig, 'id'> | ServerConfig) => void;
  onCancel: () => void;
}

interface FormData {
  name: string;
  command: string;
  args: string;
  env: string;
}

interface FormErrors {
  name?: string;
  command?: string;
  args?: string;
  env?: string;
}

export function ServerConfigForm({ server, onSubmit, onCancel }: ServerConfigFormProps) {
  const [formData, setFormData] = useState<FormData>({
    name: server?.name || '',
    command: server?.command || '',
    args: server?.args.join(' ') || '',
    env: server?.env ? Object.entries(server.env).map(([k, v]) => `${k}=${v}`).join('\n') : '',
  });

  const [errors, setErrors] = useState<FormErrors>({});

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    // Validate name
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    // Validate command
    if (!formData.command.trim()) {
      newErrors.command = 'Command is required';
    }

    // Validate environment variables format
    if (formData.env.trim()) {
      const envLines = formData.env.split('\n').filter(line => line.trim());
      for (const line of envLines) {
        if (!line.includes('=')) {
          newErrors.env = 'Environment variables must be in KEY=VALUE format (one per line)';
          break;
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    // Parse args
    const args = formData.args
      .trim()
      .split(/\s+/)
      .filter(arg => arg.length > 0);

    // Parse environment variables
    const env: Record<string, string> = {};
    if (formData.env.trim()) {
      const envLines = formData.env.split('\n').filter(line => line.trim());
      for (const line of envLines) {
        const [key, ...valueParts] = line.split('=');
        if (key && valueParts.length > 0) {
          env[key.trim()] = valueParts.join('=').trim();
        }
      }
    }

    const config = {
      ...(server ? { id: server.id } : {}),
      name: formData.name.trim(),
      command: formData.command.trim(),
      args,
      env,
    };

    onSubmit(config as any);
  };

  const handleChange = (field: keyof FormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error for this field when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content server-config-form">
        <div className="modal-header">
          <h2>{server ? 'Edit Server' : 'Add Server'}</h2>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-body">
            <Input
              label="Server Name *"
              value={formData.name}
              onChange={(e) => handleChange('name', e.target.value)}
              error={errors.name}
              placeholder="My Redmine Server"
              fullWidth
              autoFocus
            />

            <Input
              label="Command *"
              value={formData.command}
              onChange={(e) => handleChange('command', e.target.value)}
              error={errors.command}
              placeholder="python"
              fullWidth
            />

            <Input
              label="Arguments"
              value={formData.args}
              onChange={(e) => handleChange('args', e.target.value)}
              error={errors.args}
              placeholder="-m redmine_mcp"
              fullWidth
            />

            <div className="input-container">
              <label className="input-label">Environment Variables</label>
              <textarea
                className={`textarea ${errors.env ? 'textarea-error' : ''}`}
                value={formData.env}
                onChange={(e) => handleChange('env', e.target.value)}
                placeholder="REDMINE_URL=https://redmine.example.com&#10;REDMINE_API_KEY=your_api_key"
                rows={6}
              />
              {errors.env && <span className="input-error-message">{errors.env}</span>}
              <span className="input-hint">One variable per line in KEY=VALUE format</span>
            </div>
          </div>

          <div className="modal-footer">
            <Button type="button" onClick={onCancel} variant="secondary">
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {server ? 'Save Changes' : 'Add Server'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
