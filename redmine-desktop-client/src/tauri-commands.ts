/**
 * Tauri Command Bindings
 * 
 * This file provides TypeScript bindings for Tauri commands implemented in Rust.
 */

import { invoke } from '@tauri-apps/api/core';
import type { AppConfig } from './types';

/**
 * Load configuration from file
 * Returns default configuration if file doesn't exist
 */
export async function loadConfig(): Promise<AppConfig> {
  return await invoke<AppConfig>('load_config');
}

/**
 * Save configuration to file
 */
export async function saveConfig(config: AppConfig): Promise<void> {
  await invoke('save_config', { config });
}

/**
 * Get the application data directory path
 */
export async function getAppDataDirPath(): Promise<string> {
  return await invoke<string>('get_app_data_dir_path');
}
