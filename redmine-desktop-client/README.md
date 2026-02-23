# Redmine Desktop Client

A cross-platform desktop application for Redmine built with Tauri, Hono, and MCP (Model Context Protocol).

## Architecture

- **Tauri Backend (Rust)**: Native functionality, file system access, process management
- **Hono Server (TypeScript)**: RESTful API, MCP client implementation, business logic
- **Frontend UI (React)**: User interface, state management
- **MCP Client**: stdio communication with MCP servers

## Tech Stack

- Tauri 2.x
- Hono (TypeScript)
- React
- Vitest (Testing)
- fast-check (Property-based testing)
- winston (Logging)

## Directory Structure

```
redmine-desktop-client/
├── src/
│   ├── hono/          # Hono server implementation
│   ├── mcp/           # MCP client implementation
│   ├── ui/            # React UI components
│   └── ...            # Other frontend files
├── src-tauri/         # Tauri Rust backend
└── ...
```

## Prerequisites

- Node.js 18.x or 20.x
- Rust (for Tauri)
- npm

## Installation

```bash
npm install
```

## Development

```bash
# Run in development mode
npm run tauri dev
```

## Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run tests with UI
npm run test:ui
```

## Building

```bash
npm run build
npm run tauri build
```

## Requirements

See `.kiro/specs/redmine-desktop-client/requirements.md` for detailed requirements.

## Design

See `.kiro/specs/redmine-desktop-client/design.md` for architecture and design details.
