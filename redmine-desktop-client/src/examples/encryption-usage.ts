/**
 * Example usage of encryption functionality
 * 
 * This file demonstrates how to use the Tauri encryption commands
 * to securely store and retrieve sensitive data like API keys.
 */

import { invoke } from '@tauri-apps/api/core';

// ============================================================================
// Type Definitions
// ============================================================================

interface ServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
}

interface EncryptionResult {
  success: boolean;
  error?: string;
}

// ============================================================================
// Basic Encryption Operations
// ============================================================================

/**
 * Encrypt and store sensitive data in the platform keychain
 * 
 * @param serverId - Unique identifier for the server
 * @param data - Sensitive data to encrypt (e.g., API key, password)
 * @returns Promise that resolves when data is stored
 * @throws Error if encryption fails
 */
export async function encryptSensitiveData(
  serverId: string,
  data: string
): Promise<void> {
  try {
    await invoke('encrypt_sensitive_data', {
      serverId,
      data
    });
    console.log(`✓ Encrypted data for server: ${serverId}`);
  } catch (error) {
    console.error(`✗ Failed to encrypt data for server ${serverId}:`, error);
    throw new Error(`Encryption failed: ${error}`);
  }
}

/**
 * Decrypt and retrieve sensitive data from the platform keychain
 * 
 * @param serverId - Unique identifier for the server
 * @returns Promise that resolves with the decrypted data
 * @throws Error if decryption fails or data not found
 */
export async function decryptSensitiveData(
  serverId: string
): Promise<string> {
  try {
    const data = await invoke<string>('decrypt_sensitive_data', {
      serverId
    });
    console.log(`✓ Decrypted data for server: ${serverId}`);
    return data;
  } catch (error) {
    console.error(`✗ Failed to decrypt data for server ${serverId}:`, error);
    throw new Error(`Decryption failed: ${error}`);
  }
}

/**
 * Delete sensitive data from the platform keychain
 * 
 * @param serverId - Unique identifier for the server
 * @returns Promise that resolves when data is deleted
 * @throws Error if deletion fails
 */
export async function deleteSensitiveData(
  serverId: string
): Promise<void> {
  try {
    await invoke('delete_sensitive_data', {
      serverId
    });
    console.log(`✓ Deleted data for server: ${serverId}`);
  } catch (error) {
    console.error(`✗ Failed to delete data for server ${serverId}:`, error);
    throw new Error(`Deletion failed: ${error}`);
  }
}

// ============================================================================
// Server Configuration Integration
// ============================================================================

/**
 * Save server configuration with encrypted sensitive data
 * 
 * This function:
 * 1. Extracts sensitive data from the configuration
 * 2. Stores sensitive data in the keychain
 * 3. Saves the configuration without sensitive data
 * 
 * @param config - Server configuration to save
 * @returns Promise that resolves when configuration is saved
 */
export async function saveServerConfigSecure(
  config: ServerConfig
): Promise<void> {
  const sensitiveFields = ['REDMINE_API_KEY', 'PASSWORD', 'TOKEN'];
  const sensitiveData: Record<string, string> = {};

  // Extract sensitive data from environment variables
  for (const field of sensitiveFields) {
    if (config.env[field]) {
      sensitiveData[field] = config.env[field];
      delete config.env[field];
    }
  }

  // Store sensitive data in keychain
  if (Object.keys(sensitiveData).length > 0) {
    const dataToEncrypt = JSON.stringify(sensitiveData);
    await encryptSensitiveData(config.id, dataToEncrypt);
  }

  // Save configuration without sensitive data
  await invoke('save_config', { config });
  
  console.log(`✓ Saved server configuration: ${config.name}`);
}

/**
 * Load server configuration with decrypted sensitive data
 * 
 * This function:
 * 1. Loads the configuration from storage
 * 2. Retrieves sensitive data from the keychain
 * 3. Merges sensitive data back into the configuration
 * 
 * @param serverId - Unique identifier for the server
 * @returns Promise that resolves with the complete configuration
 */
export async function loadServerConfigSecure(
  serverId: string
): Promise<ServerConfig> {
  // Load configuration from storage
  const config = await invoke<ServerConfig>('load_config', { serverId });

  // Try to retrieve sensitive data from keychain
  try {
    const encryptedData = await decryptSensitiveData(serverId);
    const sensitiveData = JSON.parse(encryptedData) as Record<string, string>;

    // Merge sensitive data back into configuration
    config.env = { ...config.env, ...sensitiveData };
    
    console.log(`✓ Loaded server configuration with sensitive data: ${config.name}`);
  } catch (error) {
    console.warn(`⚠ No sensitive data found for server ${serverId}`);
    // Continue without sensitive data
  }

  return config;
}

/**
 * Delete server configuration and its sensitive data
 * 
 * This function:
 * 1. Deletes sensitive data from the keychain
 * 2. Deletes the configuration from storage
 * 
 * @param serverId - Unique identifier for the server
 * @returns Promise that resolves when configuration is deleted
 */
export async function deleteServerConfigSecure(
  serverId: string
): Promise<void> {
  // Delete sensitive data from keychain (ignore errors if not found)
  try {
    await deleteSensitiveData(serverId);
  } catch (error) {
    console.warn(`⚠ No sensitive data to delete for server ${serverId}`);
  }

  // Delete configuration from storage
  await invoke('delete_config', { serverId });
  
  console.log(`✓ Deleted server configuration: ${serverId}`);
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if sensitive data exists for a server
 * 
 * @param serverId - Unique identifier for the server
 * @returns Promise that resolves with true if data exists, false otherwise
 */
export async function hasSensitiveData(serverId: string): Promise<boolean> {
  try {
    await decryptSensitiveData(serverId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Update sensitive data for a server
 * 
 * @param serverId - Unique identifier for the server
 * @param newData - New sensitive data to store
 * @returns Promise that resolves when data is updated
 */
export async function updateSensitiveData(
  serverId: string,
  newData: string
): Promise<void> {
  // Delete old data (if exists)
  try {
    await deleteSensitiveData(serverId);
  } catch {
    // Ignore if data doesn't exist
  }

  // Store new data
  await encryptSensitiveData(serverId, newData);
  
  console.log(`✓ Updated sensitive data for server: ${serverId}`);
}

/**
 * Migrate sensitive data from plain text configuration to keychain
 * 
 * This function helps migrate existing configurations that store
 * sensitive data in plain text to use the keychain instead.
 * 
 * @param configs - Array of server configurations to migrate
 * @returns Promise that resolves with migration results
 */
export async function migrateSensitiveData(
  configs: ServerConfig[]
): Promise<EncryptionResult[]> {
  const results: EncryptionResult[] = [];

  for (const config of configs) {
    try {
      await saveServerConfigSecure(config);
      results.push({ success: true });
    } catch (error) {
      results.push({
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }

  const successCount = results.filter(r => r.success).length;
  console.log(`✓ Migrated ${successCount}/${configs.length} configurations`);

  return results;
}

// ============================================================================
// Example Usage
// ============================================================================

/**
 * Example: Complete workflow for managing server configurations
 */
export async function exampleWorkflow(): Promise<void> {
  console.log('=== Encryption Example Workflow ===\n');

  // 1. Create a new server configuration
  const serverConfig: ServerConfig = {
    id: 'server-001',
    name: 'Production Redmine',
    command: 'python',
    args: ['-m', 'redmine_mcp'],
    env: {
      REDMINE_URL: 'https://redmine.example.com',
      REDMINE_API_KEY: 'super-secret-api-key-12345', // This will be encrypted
      LOG_LEVEL: 'info'
    }
  };

  try {
    // 2. Save configuration (sensitive data will be encrypted)
    console.log('1. Saving server configuration...');
    await saveServerConfigSecure(serverConfig);

    // 3. Load configuration (sensitive data will be decrypted)
    console.log('\n2. Loading server configuration...');
    const loadedConfig = await loadServerConfigSecure(serverConfig.id);
    console.log('   Loaded config:', {
      name: loadedConfig.name,
      hasApiKey: !!loadedConfig.env.REDMINE_API_KEY
    });

    // 4. Check if sensitive data exists
    console.log('\n3. Checking for sensitive data...');
    const hasData = await hasSensitiveData(serverConfig.id);
    console.log(`   Has sensitive data: ${hasData}`);

    // 5. Update sensitive data
    console.log('\n4. Updating API key...');
    const newSensitiveData = JSON.stringify({
      REDMINE_API_KEY: 'new-api-key-67890'
    });
    await updateSensitiveData(serverConfig.id, newSensitiveData);

    // 6. Verify update
    console.log('\n5. Verifying update...');
    const updatedConfig = await loadServerConfigSecure(serverConfig.id);
    console.log('   Updated API key:', updatedConfig.env.REDMINE_API_KEY);

    // 7. Clean up
    console.log('\n6. Cleaning up...');
    await deleteServerConfigSecure(serverConfig.id);

    console.log('\n✓ Example workflow completed successfully!');
  } catch (error) {
    console.error('\n✗ Example workflow failed:', error);
    throw error;
  }
}

// ============================================================================
// Error Handling Examples
// ============================================================================

/**
 * Example: Handling encryption errors gracefully
 */
export async function exampleErrorHandling(): Promise<void> {
  console.log('=== Error Handling Examples ===\n');

  // Example 1: Handling missing data
  console.log('1. Attempting to decrypt non-existent data...');
  try {
    await decryptSensitiveData('non-existent-server');
  } catch (error) {
    console.log('   ✓ Caught expected error:', error);
  }

  // Example 2: Handling deletion of non-existent data
  console.log('\n2. Attempting to delete non-existent data...');
  try {
    await deleteSensitiveData('non-existent-server');
    console.log('   ✓ Deletion succeeded (no error for missing data)');
  } catch (error) {
    console.log('   ✗ Unexpected error:', error);
  }

  // Example 3: Graceful degradation
  console.log('\n3. Loading config without sensitive data...');
  const config: ServerConfig = {
    id: 'test-server',
    name: 'Test Server',
    command: 'python',
    args: [],
    env: { REDMINE_URL: 'https://test.example.com' }
  };

  try {
    const loadedConfig = await loadServerConfigSecure(config.id);
    console.log('   ✓ Config loaded (without sensitive data):', loadedConfig.name);
  } catch (error) {
    console.log('   ⚠ Config not found, using default');
  }
}
