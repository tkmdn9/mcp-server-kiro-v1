/**
 * Example: Using MCP Tool Invocation
 * 
 * This example demonstrates how to use the callTool and listTools methods
 * to interact with an MCP server.
 */

import { MCPClient } from '../mcp/client';
import { ServerConfig } from '../types';

async function exampleToolUsage() {
  const client = new MCPClient();

  // Example server configuration
  const config: ServerConfig = {
    id: 'redmine-server-1',
    name: 'Redmine MCP Server',
    command: 'python',
    args: ['-m', 'redmine_mcp'],
    env: {
      REDMINE_URL: 'https://redmine.example.com',
      REDMINE_API_KEY: 'your-api-key-here',
    },
  };

  try {
    // Connect to the MCP server
    console.log('Connecting to MCP server...');
    const capabilities = await client.connect(config);
    console.log('Connected! Capabilities:', capabilities);

    // List available tools
    console.log('\nListing available tools...');
    const tools = await client.listTools();
    console.log(`Found ${tools.length} tools:`);
    tools.forEach(tool => {
      console.log(`  - ${tool.name}: ${tool.description}`);
    });

    // Call a tool: list_issues
    console.log('\nCalling list_issues tool...');
    const issuesResponse = await client.callTool('list_issues', {
      project_id: 1,
      status_id: 'open',
      limit: 10,
    });
    console.log('Issues response:', issuesResponse);

    // Call a tool with custom timeout and retry settings
    console.log('\nCalling get_issue tool with custom settings...');
    const issueResponse = await client.callTool(
      'get_issue',
      { issue_id: 123 },
      {
        timeout: 30000, // 30 seconds
        maxRetries: 5,  // 5 retry attempts
      }
    );
    console.log('Issue response:', issueResponse);

    // Disconnect
    console.log('\nDisconnecting...');
    client.kill();
    console.log('Disconnected successfully');

  } catch (error) {
    console.error('Error:', error);
    client.kill();
  }
}

// Example: Handling tool call failures with retry
async function exampleRetryBehavior() {
  const client = new MCPClient();

  const config: ServerConfig = {
    id: 'test-server',
    name: 'Test Server',
    command: 'python',
    args: ['-m', 'test_mcp'],
    env: {},
  };

  try {
    await client.connect(config);

    // This will automatically retry up to 3 times with exponential backoff
    // Retry delays: 1s, 2s, 4s
    const response = await client.callTool('flaky_tool', { param: 'value' });
    console.log('Tool call succeeded:', response);

  } catch (error) {
    // If all retries fail, an error is thrown
    console.error('Tool call failed after all retries:', error);
  } finally {
    client.kill();
  }
}

// Run examples
if (require.main === module) {
  console.log('=== MCP Tool Usage Example ===\n');
  exampleToolUsage().catch(console.error);

  // Uncomment to run retry example
  // console.log('\n=== Retry Behavior Example ===\n');
  // exampleRetryBehavior().catch(console.error);
}

export { exampleToolUsage, exampleRetryBehavior };
