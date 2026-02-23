/**
 * Platform-specific utilities
 * Provides cross-platform compatibility for process management and file paths
 */

/**
 * Detect the current platform
 */
export type Platform = 'windows' | 'macos' | 'linux' | 'unknown';

export function getPlatform(): Platform {
  const platform = process.platform;
  
  switch (platform) {
    case 'win32':
      return 'windows';
    case 'darwin':
      return 'macos';
    case 'linux':
      return 'linux';
    default:
      return 'unknown';
  }
}

/**
 * Check if running on Windows
 */
export function isWindows(): boolean {
  return getPlatform() === 'windows';
}

/**
 * Check if running on macOS
 */
export function isMacOS(): boolean {
  return getPlatform() === 'macos';
}

/**
 * Check if running on Linux
 */
export function isLinux(): boolean {
  return getPlatform() === 'linux';
}

/**
 * Get platform-specific command for spawning processes
 * On Windows, we may need to use 'cmd.exe' or handle .bat/.cmd files differently
 */
export function getPlatformCommand(command: string): { command: string; args: string[] } {
  if (isWindows()) {
    // On Windows, if the command doesn't have an extension, try to find it
    // For Python, Node.js, etc., the command should work as-is
    // For .bat or .cmd files, we need to use cmd.exe
    if (command.endsWith('.bat') || command.endsWith('.cmd')) {
      return {
        command: 'cmd.exe',
        args: ['/c', command],
      };
    }
  }
  
  return {
    command,
    args: [],
  };
}

/**
 * Get platform-specific signal for process termination
 */
export function getTerminationSignal(): NodeJS.Signals {
  // SIGTERM is supported on all platforms
  // On Windows, it's converted to a process termination
  return 'SIGTERM';
}

/**
 * Get platform-specific kill signal
 */
export function getKillSignal(): NodeJS.Signals {
  if (isWindows()) {
    // On Windows, SIGKILL is not supported, use SIGTERM
    return 'SIGTERM';
  }
  return 'SIGKILL';
}

/**
 * Normalize file path for the current platform
 */
export function normalizePath(path: string): string {
  if (isWindows()) {
    // Convert forward slashes to backslashes on Windows
    return path.replace(/\//g, '\\');
  }
  // On Unix-like systems, use forward slashes
  return path.replace(/\\/g, '/');
}

/**
 * Get platform-specific path separator
 */
export function getPathSeparator(): string {
  return isWindows() ? '\\' : '/';
}

/**
 * Get platform-specific environment variable separator
 */
export function getEnvPathSeparator(): string {
  return isWindows() ? ';' : ':';
}

/**
 * Check if a command is available on the system
 * This is useful for validating MCP server commands before spawning
 */
export async function isCommandAvailable(command: string): Promise<boolean> {
  const { spawn } = await import('child_process');
  
  return new Promise((resolve) => {
    const checkCommand = isWindows() ? 'where' : 'which';
    const proc = spawn(checkCommand, [command], {
      stdio: 'ignore',
    });
    
    proc.on('close', (code) => {
      resolve(code === 0);
    });
    
    proc.on('error', () => {
      resolve(false);
    });
  });
}
