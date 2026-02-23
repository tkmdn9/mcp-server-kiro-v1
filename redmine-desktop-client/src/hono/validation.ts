// Server configuration validation logic
import { ServerConfig } from '../types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate a server configuration
 * 
 * Checks:
 * - Required fields are present and non-empty
 * - Field formats are correct
 * - Data types are valid
 * 
 * @param config - The server configuration to validate
 * @returns ValidationResult with valid flag and error messages
 */
export function validateServerConfig(config: any): ValidationResult {
  const errors: string[] = [];
  
  // Check if config is an object
  if (!config || typeof config !== 'object') {
    return {
      valid: false,
      errors: ['Configuration must be an object'],
    };
  }
  
  // Validate name (required, non-empty string)
  if (!config.name || (typeof config.name === 'string' && config.name.trim().length === 0)) {
    errors.push('name is required');
  } else if (typeof config.name !== 'string') {
    errors.push('name must be a string');
  } else if (config.name.length > 100) {
    errors.push('name must be 100 characters or less');
  }
  
  // Validate command (required, non-empty string)
  if (!config.command || (typeof config.command === 'string' && config.command.trim().length === 0)) {
    errors.push('command is required');
  } else if (typeof config.command !== 'string') {
    errors.push('command must be a string');
  }
  
  // Validate args (optional, must be array of strings if present)
  if (config.args !== undefined && config.args !== null) {
    if (!Array.isArray(config.args)) {
      errors.push('args must be an array');
    } else {
      for (let i = 0; i < config.args.length; i++) {
        if (typeof config.args[i] !== 'string') {
          errors.push(`args[${i}] must be a string`);
        }
      }
    }
  }
  
  // Validate env (optional, must be object with string values if present)
  if (config.env !== undefined && config.env !== null) {
    if (typeof config.env !== 'object' || Array.isArray(config.env)) {
      errors.push('env must be an object');
    } else {
      for (const [key, value] of Object.entries(config.env)) {
        if (typeof key !== 'string') {
          errors.push('env keys must be strings');
        }
        if (typeof value !== 'string') {
          errors.push(`env.${key} must be a string`);
        }
      }
    }
  }
  
  // Validate id (optional, must be non-empty string if present)
  if (config.id !== undefined && config.id !== null) {
    if (typeof config.id !== 'string') {
      errors.push('id must be a string');
    } else if (config.id.trim().length === 0) {
      errors.push('id cannot be empty');
    }
  }
  
  // Validate createdAt (optional, must be valid ISO date string if present)
  if (config.createdAt !== undefined && config.createdAt !== null) {
    if (typeof config.createdAt !== 'string') {
      errors.push('createdAt must be a string');
    } else if (isNaN(Date.parse(config.createdAt))) {
      errors.push('createdAt must be a valid ISO date string');
    }
  }
  
  // Validate updatedAt (optional, must be valid ISO date string if present)
  if (config.updatedAt !== undefined && config.updatedAt !== null) {
    if (typeof config.updatedAt !== 'string') {
      errors.push('updatedAt must be a string');
    } else if (isNaN(Date.parse(config.updatedAt))) {
      errors.push('updatedAt must be a valid ISO date string');
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate multiple server configurations
 * 
 * @param configs - Array of server configurations to validate
 * @returns ValidationResult with valid flag and error messages
 */
export function validateServerConfigs(configs: any): ValidationResult {
  const errors: string[] = [];
  
  // Check if configs is an array
  if (!Array.isArray(configs)) {
    return {
      valid: false,
      errors: ['Configurations must be an array'],
    };
  }
  
  // Validate each configuration
  configs.forEach((config, index) => {
    const result = validateServerConfig(config);
    if (!result.valid) {
      result.errors.forEach(error => {
        errors.push(`Config[${index}]: ${error}`);
      });
    }
  });
  
  // Check for duplicate IDs
  const ids = configs
    .filter(config => config && config.id)
    .map(config => config.id);
  
  const duplicateIds = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (duplicateIds.length > 0) {
    errors.push(`Duplicate IDs found: ${duplicateIds.join(', ')}`);
  }
  
  // Check for duplicate names
  const names = configs
    .filter(config => config && config.name)
    .map(config => config.name);
  
  const duplicateNames = names.filter((name, index) => names.indexOf(name) !== index);
  if (duplicateNames.length > 0) {
    errors.push(`Duplicate names found: ${duplicateNames.join(', ')}`);
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}
