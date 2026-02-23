import { spawn, ChildProcess } from 'child_process';
import { ServerConfig, MCPCapabilities, MCPMessage, MCPResponse, MCPTool } from '../types';
import { getPlatformCommand, getTerminationSignal } from '../utils/platform';

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
}

export class MCPClient {
  private process: ChildProcess | null = null;
  private messageId: number = 0;
  private pendingRequests: Map<number, PendingRequest> = new Map();
  private buffer: string = '';
  private serverId: string = '';
  private defaultTimeout: number = 60000; // 60 seconds
  private capabilities: MCPCapabilities | null = null;

  /**
   * Spawn an MCP server process and establish stdio communication
   */
  async spawn(config: ServerConfig): Promise<void> {
    if (this.process) {
      throw new Error('MCP client already has an active process');
    }

    this.serverId = config.id;

    try {
      // Get platform-specific command
      const platformCmd = getPlatformCommand(config.command);
      const command = platformCmd.command;
      const args = [...platformCmd.args, ...config.args];

      // Spawn the process with stdio pipes
      this.process = spawn(command, args, {
        env: { ...process.env, ...config.env },
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      // Set up event handlers
      this.setupProcessHandlers();

      // Wait for process to be ready
      await this.waitForProcessReady();
    } catch (error) {
      this.cleanup();
      throw new Error(`Failed to spawn MCP server process: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Connect to an MCP server: spawn process and perform initialization handshake
   * 
   * MCP initialization sequence:
   * 1. Client -> Server: initialize request
   * 2. Server -> Client: initialize response (with capabilities)
   * 3. Client -> Server: initialized notification
   */
  async connect(config: ServerConfig): Promise<MCPCapabilities> {
    // Spawn the process
    await this.spawn(config);

    try {
      // Send initialize request
      await this.sendMessage({
        jsonrpc: '2.0',
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {
            roots: {
              listChanged: true,
            },
          },
          clientInfo: {
            name: 'redmine-desktop-client',
            version: '1.0.0',
          },
        },
      }, 30000); // 30 second timeout for initialization

      // Store capabilities from response
      // For now, initialize with empty arrays - will be populated by tools/list later
      this.capabilities = {
        tools: [],
        resources: [],
        prompts: [],
      };

      // Send initialized notification (no response expected)
      // Note: notifications don't have an id and don't expect a response
      if (this.process && this.process.stdin) {
        const notification = {
          jsonrpc: '2.0',
          method: 'notifications/initialized',
        };
        this.process.stdin.write(JSON.stringify(notification) + '\n');
      }

      return this.capabilities;
    } catch (error) {
      // Clean up on initialization failure
      this.kill();
      throw new Error(`MCP initialization failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get the stored capabilities from the last successful connection
   */
  getCapabilities(): MCPCapabilities | null {
    return this.capabilities;
  }

  /**
   * Kill the MCP server process
   */
  kill(): void {
    if (this.process) {
      // Reject all pending requests
      for (const [, pending] of this.pendingRequests.entries()) {
        clearTimeout(pending.timeout);
        pending.reject(new Error('MCP client process terminated'));
      }
      this.pendingRequests.clear();

      // Kill the process using platform-appropriate signal
      const signal = getTerminationSignal();
      this.process.kill(signal);
      this.process = null;
    }

    this.buffer = '';
    this.messageId = 0;
    this.capabilities = null;
  }

  /**
   * Send a JSON-RPC message to the MCP server
   */
  async sendMessage(message: MCPMessage, timeout: number = this.defaultTimeout): Promise<any> {
    if (!this.process || !this.process.stdin) {
      throw new Error('MCP client process is not running');
    }

    // Assign message ID if not present
    const id = message.id ?? ++this.messageId;
    const messageWithId = { ...message, id };

    // Create promise for response
    return new Promise((resolve, reject) => {
      // Set up timeout
      const timeoutHandle = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`MCP request timeout after ${timeout}ms`));
      }, timeout);

      // Store pending request
      this.pendingRequests.set(id, {
        resolve,
        reject,
        timeout: timeoutHandle,
      });

      // Send message as JSONL (newline-delimited JSON)
      const jsonString = JSON.stringify(messageWithId);
      this.process!.stdin!.write(jsonString + '\n');
    });
  }

  /**
   * Get the current message ID counter
   */
  getMessageId(): number {
    return this.messageId;
  }

  /**
   * Check if the process is running
   */
  isRunning(): boolean {
    return this.process !== null && !this.process.killed;
  }

  /**
   * Get the server ID
   */
  getServerId(): string {
    return this.serverId;
  }
  /**
   * List available tools from the MCP server
   */
  async listTools(): Promise<MCPTool[]> {
    if (!this.isRunning()) {
      throw new Error('MCP client process is not running');
    }

    try {
      const response = await this.sendMessage({
        jsonrpc: '2.0',
        method: 'tools/list',
      });

      // Update capabilities with the tools list
      if (this.capabilities && response.tools) {
        this.capabilities.tools = response.tools;
      }

      return response.tools || [];
    } catch (error) {
      throw new Error(`Failed to list tools: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Call an MCP tool with retry logic
   *
   * @param name - Tool name
   * @param args - Tool arguments
   * @param options - Optional configuration (timeout, maxRetries)
   * @returns Tool response
   */
  async callTool(
    name: string,
    args: Record<string, any>,
    options?: { timeout?: number; maxRetries?: number }
  ): Promise<any> {
    if (!this.isRunning()) {
      throw new Error('MCP client process is not running');
    }

    const timeout = options?.timeout ?? this.defaultTimeout;
    const maxRetries = options?.maxRetries ?? 3;

    return this.callToolWithRetry(name, args, timeout, maxRetries);
  }

  /**
   * Internal method to call tool with exponential backoff retry
   */
  private async callToolWithRetry(
    name: string,
    args: Record<string, any>,
    timeout: number,
    maxRetries: number
  ): Promise<any> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.sendMessage(
          {
            jsonrpc: '2.0',
            method: 'tools/call',
            params: {
              name,
              arguments: args,
            },
          },
          timeout
        );

        // MCP tool responses are wrapped in a content array
        // Extract the actual content from the response
        if (response.content && Array.isArray(response.content)) {
          return response;
        }

        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Don't retry on the last attempt
        if (attempt < maxRetries) {
          // Exponential backoff: 1s, 2s, 4s
          const delay = Math.pow(2, attempt - 1) * 1000;
          console.log(`Tool call failed (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms...`);
          await this.sleep(delay);
        }
      }
    }

    throw new Error(
      `Tool call failed after ${maxRetries} attempts: ${lastError?.message || 'Unknown error'}`
    );
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Set up process event handlers
   */
  private setupProcessHandlers(): void {
    if (!this.process) return;

    // Handle stdout data (JSON-RPC responses)
    this.process.stdout?.on('data', (data: Buffer) => {
      this.handleStdout(data);
    });

    // Handle stderr data (errors and logs)
    this.process.stderr?.on('data', (data: Buffer) => {
      this.handleStderr(data);
    });

    // Handle process exit
    this.process.on('exit', (code: number | null, signal: string | null) => {
      this.handleProcessExit(code, signal);
    });

    // Handle process errors
    this.process.on('error', (error: Error) => {
      this.handleProcessError(error);
    });
  }

  /**
   * Handle stdout data from the MCP server
   */
  private handleStdout(data: Buffer): void {
    // Append to buffer
    this.buffer += data.toString();

    // Process complete lines (JSONL format)
    let newlineIndex: number;
    while ((newlineIndex = this.buffer.indexOf('\n')) !== -1) {
      const line = this.buffer.substring(0, newlineIndex).trim();
      this.buffer = this.buffer.substring(newlineIndex + 1);

      if (line.length === 0) continue;

      try {
        const response: MCPResponse = JSON.parse(line);
        this.handleResponse(response);
      } catch (error) {
        console.error('Failed to parse MCP response:', line, error);
      }
    }
  }

  /**
   * Handle stderr data from the MCP server
   */
  private handleStderr(data: Buffer): void {
    const message = data.toString().trim();
    if (message) {
      console.error(`MCP server stderr [${this.serverId}]:`, message);
    }
  }

  /**
   * Handle process exit
   */
  private handleProcessExit(code: number | null, signal: string | null): void {
    console.log(`MCP server process exited [${this.serverId}]: code=${code}, signal=${signal}`);
    
    // Reject all pending requests
    for (const [, pending] of this.pendingRequests.entries()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error(`MCP server process exited: code=${code}, signal=${signal}`));
    }
    this.pendingRequests.clear();

    this.cleanup();
  }

  /**
   * Handle process errors
   */
  private handleProcessError(error: Error): void {
    console.error(`MCP server process error [${this.serverId}]:`, error);
    
    // Reject all pending requests
    for (const [, pending] of this.pendingRequests.entries()) {
      clearTimeout(pending.timeout);
      pending.reject(error);
    }
    this.pendingRequests.clear();

    this.cleanup();
  }

  /**
   * Handle a JSON-RPC response from the MCP server
   */
  private handleResponse(response: MCPResponse): void {
    const pending = this.pendingRequests.get(response.id);
    if (!pending) {
      console.warn(`Received response for unknown request ID: ${response.id}`);
      return;
    }

    // Clear timeout
    clearTimeout(pending.timeout);
    this.pendingRequests.delete(response.id);

    // Resolve or reject based on response
    if (response.error) {
      pending.reject(new Error(`MCP error: ${response.error.message} (code: ${response.error.code})`));
    } else {
      pending.resolve(response.result);
    }
  }

  /**
   * Wait for the process to be ready (basic check)
   */
  private async waitForProcessReady(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.process) {
        reject(new Error('Process not spawned'));
        return;
      }

      // Wait a short time for the process to start
      const timeout = setTimeout(() => {
        if (this.process && !this.process.killed) {
          resolve();
        } else {
          reject(new Error('Process failed to start'));
        }
      }, 1000);

      // If process exits immediately, reject
      this.process.once('exit', (code) => {
        clearTimeout(timeout);
        reject(new Error(`Process exited immediately with code ${code}`));
      });
    });
  }

  /**
   * Clean up resources
   */
  private cleanup(): void {
    this.process = null;
    this.buffer = '';
    this.capabilities = null;
  }
}
