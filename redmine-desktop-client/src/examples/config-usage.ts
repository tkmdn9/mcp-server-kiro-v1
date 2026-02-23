/**
 * Example: Configuration Management Usage
 * 
 * This file demonstrates how to use the configuration management commands.
 */

import { loadConfig, saveConfig, getAppDataDirPath } from '../tauri-commands';
import type { AppConfig, ServerConfig } from '../types';

/**
 * Example: Load existing configuration or get default
 */
export async function exampleLoadConfig() {
  try {
    const config = await loadConfig();
    console.log('Loaded configuration:', config);
    console.log('Number of servers:', config.servers.length);
    console.log('Theme:', config.preferences.theme);
    return config;
  } catch (error) {
    console.error('Failed to load config:', error);
    throw error;
  }
}

/**
 * Example: Add a new server configuration
 */
export async function exampleAddServer() {
  try {
    // Load current config
    const config = await loadConfig();
    
    // Create new server config
    const newServer: ServerConfig = {
      id: crypto.randomUUID(),
      name: 'My Redmine Server',
      command: 'python',
      args: ['-m', 'redmine_mcp'],
      env: {
        REDMINE_URL: 'https://redmine.example.com',
        REDMINE_API_KEY: 'your-api-key-here',
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    
    // Add to servers list
    config.servers.push(newServer);
    
    // Save updated config
    await saveConfig(config);
    console.log('Server added successfully:', newServer.name);
    
    return config;
  } catch (error) {
    console.error('Failed to add server:', error);
    throw error;
  }
}

/**
 * Example: Update an existing server configuration
 */
export async function exampleUpdateServer(serverId: string, updates: Partial<ServerConfig>) {
  try {
    const config = await loadConfig();
    
    const serverIndex = config.servers.findIndex(s => s.id === serverId);
    if (serverIndex === -1) {
      throw new Error(`Server with id ${serverId} not found`);
    }
    
    // Update server
    config.servers[serverIndex] = {
      ...config.servers[serverIndex],
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    await saveConfig(config);
    console.log('Server updated successfully');
    
    return config;
  } catch (error) {
    console.error('Failed to update server:', error);
    throw error;
  }
}

/**
 * Example: Delete a server configuration
 */
export async function exampleDeleteServer(serverId: string) {
  try {
    const config = await loadConfig();
    
    const initialLength = config.servers.length;
    config.servers = config.servers.filter(s => s.id !== serverId);
    
    if (config.servers.length === initialLength) {
      throw new Error(`Server with id ${serverId} not found`);
    }
    
    await saveConfig(config);
    console.log('Server deleted successfully');
    
    return config;
  } catch (error) {
    console.error('Failed to delete server:', error);
    throw error;
  }
}

/**
 * Example: Update user preferences
 */
export async function exampleUpdatePreferences(theme: 'light' | 'dark' | 'system') {
  try {
    const config = await loadConfig();
    
    config.preferences.theme = theme;
    
    await saveConfig(config);
    console.log('Preferences updated successfully');
    
    return config;
  } catch (error) {
    console.error('Failed to update preferences:', error);
    throw error;
  }
}

/**
 * Example: Get application data directory
 */
export async function exampleGetDataDir() {
  try {
    const dataDir = await getAppDataDirPath();
    console.log('Application data directory:', dataDir);
    return dataDir;
  } catch (error) {
    console.error('Failed to get data directory:', error);
    throw error;
  }
}
