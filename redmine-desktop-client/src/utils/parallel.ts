/**
 * Utilities for parallel processing of MCP tool calls
 */

import { MCPClient } from '../mcp/client';

export interface ToolCall {
  name: string;
  args: Record<string, any>;
}

export interface ToolCallResult {
  name: string;
  success: boolean;
  data?: any;
  error?: string;
}

/**
 * Execute multiple MCP tool calls in parallel
 * 
 * @param client - MCP client instance
 * @param calls - Array of tool calls to execute
 * @returns Array of results in the same order as calls
 */
export async function executeParallel(
  client: MCPClient,
  calls: ToolCall[]
): Promise<ToolCallResult[]> {
  // Execute all calls in parallel using Promise.all
  const promises = calls.map(async (call): Promise<ToolCallResult> => {
    try {
      const result = await client.callTool(call.name, call.args);
      return {
        name: call.name,
        success: true,
        data: result,
      };
    } catch (error) {
      return {
        name: call.name,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  });

  return Promise.all(promises);
}

/**
 * Execute multiple MCP tool calls in parallel with a concurrency limit
 * This prevents overwhelming the MCP server with too many simultaneous requests
 * 
 * @param client - MCP client instance
 * @param calls - Array of tool calls to execute
 * @param concurrency - Maximum number of concurrent calls (default: 5)
 * @returns Array of results in the same order as calls
 */
export async function executeParallelWithLimit(
  client: MCPClient,
  calls: ToolCall[],
  concurrency: number = 5
): Promise<ToolCallResult[]> {
  const results: ToolCallResult[] = new Array(calls.length);
  const executing: Promise<void>[] = [];

  for (let i = 0; i < calls.length; i++) {
    const call = calls[i];
    const index = i;

    // Create a promise for this call
    const promise = (async () => {
      try {
        const result = await client.callTool(call.name, call.args);
        results[index] = {
          name: call.name,
          success: true,
          data: result,
        };
      } catch (error) {
        results[index] = {
          name: call.name,
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    })();

    executing.push(promise);

    // If we've reached the concurrency limit, wait for one to complete
    if (executing.length >= concurrency) {
      await Promise.race(executing);
      // Remove completed promises
      const completed = executing.filter((p) => {
        // Check if promise is settled by racing it with a resolved promise
        return Promise.race([p, Promise.resolve()]).then(() => true);
      });
      executing.splice(0, executing.length, ...completed);
    }
  }

  // Wait for all remaining promises to complete
  await Promise.all(executing);

  return results;
}

/**
 * Execute multiple MCP tool calls with different clients in parallel
 * Useful for fetching data from multiple MCP servers simultaneously
 * 
 * @param calls - Array of { client, toolName, args } objects
 * @returns Array of results in the same order as calls
 */
export async function executeMultiClient(
  calls: Array<{ client: MCPClient; toolName: string; args: Record<string, any> }>
): Promise<ToolCallResult[]> {
  const promises = calls.map(async ({ client, toolName, args }): Promise<ToolCallResult> => {
    try {
      const result = await client.callTool(toolName, args);
      return {
        name: toolName,
        success: true,
        data: result,
      };
    } catch (error) {
      return {
        name: toolName,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  });

  return Promise.all(promises);
}

/**
 * Execute tool calls with timeout
 * If any call takes longer than the timeout, it will be rejected
 * 
 * @param client - MCP client instance
 * @param calls - Array of tool calls to execute
 * @param timeoutMs - Timeout in milliseconds (default: 30000 = 30 seconds)
 * @returns Array of results in the same order as calls
 */
export async function executeWithTimeout(
  client: MCPClient,
  calls: ToolCall[],
  timeoutMs: number = 30000
): Promise<ToolCallResult[]> {
  const promises = calls.map(async (call): Promise<ToolCallResult> => {
    try {
      const result = await Promise.race([
        client.callTool(call.name, call.args),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs)
        ),
      ]);
      return {
        name: call.name,
        success: true,
        data: result,
      };
    } catch (error) {
      return {
        name: call.name,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  });

  return Promise.all(promises);
}
