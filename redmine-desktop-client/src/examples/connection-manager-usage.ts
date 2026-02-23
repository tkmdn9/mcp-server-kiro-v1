/**
 * Example usage of ConnectionManager
 * 
 * This file demonstrates how to use the ConnectionManager to manage
 * multiple MCP server connections independently.
 */

import { ConnectionManager } from '../mcp/connection-manager';
import { ServerConfig } from '../types';

async function main() {
  // Create a connection manager instance
  const manager = new ConnectionManager();

  // Define server configurations
  const redmineServer1: ServerConfig = {
    id: 'redmine-prod',
    name: 'Production Redmine',
    command: 'python',
    args: ['-m', 'redmine_mcp'],
    env: {
      REDMINE_URL: 'https://redmine.example.com',
      REDMINE_API_KEY: 'your-api-key-here',
    },
  };

  const redmineServer2: ServerConfig = {
    id: 'redmine-dev',
    name: 'Development Redmine',
    command: 'python',
    args: ['-m', 'redmine_mcp'],
    env: {
      REDMINE_URL: 'https://redmine-dev.example.com',
      REDMINE_API_KEY: 'your-dev-api-key-here',
    },
  };

  try {
    // Connect to first server
    console.log('Connecting to production server...');
    const state1 = await manager.connect(redmineServer1);
    console.log('Connected:', state1.serverId, 'Status:', state1.status);
    console.log('Capabilities:', state1.capabilities);

    // Connect to second server (independent connection)
    console.log('\nConnecting to development server...');
    const state2 = await manager.connect(redmineServer2);
    console.log('Connected:', state2.serverId, 'Status:', state2.status);

    // Get all connections
    console.log('\nAll connections:');
    const allConnections = manager.getAllConnections();
    allConnections.forEach(conn => {
      console.log(`- ${conn.serverId}: ${conn.status}`);
    });

    // Check connection status
    console.log('\nChecking connection status:');
    console.log('Prod connected?', manager.isConnected(redmineServer1.id));
    console.log('Dev connected?', manager.isConnected(redmineServer2.id));

    // Get a client instance to make tool calls
    const prodClient = manager.getClient(redmineServer1.id);
    if (prodClient) {
      console.log('\nListing tools from production server...');
      const tools = await prodClient.listTools();
      console.log('Available tools:', tools.map(t => t.name));

      // Call a tool
      console.log('\nCalling list_issues tool...');
      const response = await prodClient.callTool('list_issues', {
        limit: 5,
      });
      console.log('Response:', response);

      // Update activity timestamp
      manager.updateActivity(redmineServer1.id);
    }

    // Disconnect from one server (doesn't affect the other)
    console.log('\nDisconnecting from production server...');
    manager.disconnect(redmineServer1.id);
    console.log('Prod connected?', manager.isConnected(redmineServer1.id));
    console.log('Dev connected?', manager.isConnected(redmineServer2.id));

    // Get connection state
    const prodState = manager.getConnectionState(redmineServer1.id);
    console.log('\nProduction server state:', {
      status: prodState?.status,
      connectedAt: prodState?.connectedAt,
      lastActivity: prodState?.lastActivity,
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    // Clean up all connections
    console.log('\nDisconnecting all servers...');
    manager.disconnectAll();
    console.log('All connections closed');
  }
}

// Example: Handling connection failures
async function handleConnectionFailures() {
  const manager = new ConnectionManager();

  const invalidServer: ServerConfig = {
    id: 'invalid-server',
    name: 'Invalid Server',
    command: 'nonexistent-command',
    args: [],
    env: {},
  };

  try {
    await manager.connect(invalidServer);
  } catch (error) {
    console.error('Connection failed:', error);
    
    // Check error state
    const state = manager.getConnectionState(invalidServer.id);
    console.log('Connection state:', {
      status: state?.status,
      error: state?.error,
    });
  }
}

// Example: Managing multiple connections with error handling
async function multipleConnectionsWithErrorHandling() {
  const manager = new ConnectionManager();

  const servers: ServerConfig[] = [
    {
      id: 'server-1',
      name: 'Server 1',
      command: 'python',
      args: ['-m', 'server1'],
      env: {},
    },
    {
      id: 'server-2',
      name: 'Server 2',
      command: 'python',
      args: ['-m', 'server2'],
      env: {},
    },
    {
      id: 'server-3',
      name: 'Server 3',
      command: 'python',
      args: ['-m', 'server3'],
      env: {},
    },
  ];

  // Connect to all servers (failures don't affect other connections)
  const results = await Promise.allSettled(
    servers.map(server => manager.connect(server))
  );

  // Check results
  results.forEach((result, index) => {
    const server = servers[index];
    if (result.status === 'fulfilled') {
      console.log(`✓ ${server.name} connected successfully`);
    } else {
      console.log(`✗ ${server.name} failed:`, result.reason.message);
    }
  });

  // Get summary of all connections
  const allConnections = manager.getAllConnections();
  const connected = allConnections.filter(c => c.status === 'connected').length;
  const failed = allConnections.filter(c => c.status === 'error').length;
  
  console.log(`\nSummary: ${connected} connected, ${failed} failed`);

  // Clean up
  manager.disconnectAll();
}

// Run examples
if (require.main === module) {
  main()
    .then(() => console.log('\nExample completed'))
    .catch(error => console.error('Example failed:', error));
}

export { main, handleConnectionFailures, multipleConnectionsWithErrorHandling };
