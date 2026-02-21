"""Main entry point for Redmine MCP Server."""

import asyncio
import logging
import sys

from redmine_mcp_server.config import RedmineConfig
from redmine_mcp_server.client import RedmineClient
from redmine_mcp_server import server


async def main():
    """Main entry point for the Redmine MCP Server.
    
    This function:
    1. Sets up logging
    2. Loads configuration from environment variables
    3. Initializes the Redmine API client
    4. Starts the MCP server
    
    Raises:
        KeyError: If required environment variables are missing
        ValueError: If configuration values are invalid
        Exception: For other startup errors
    """
    # Setup logging
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
        handlers=[
            logging.StreamHandler(sys.stderr)
        ]
    )
    
    logger = logging.getLogger(__name__)
    
    try:
        # Load configuration from environment
        logger.info("Loading configuration from environment...")
        config = RedmineConfig.from_env()
        logger.info(f"Successfully loaded configuration for Redmine: {config.url}")
        
        # Log SSL verification status
        if not config.verify_ssl:
            logger.warning(
                "SSL certificate verification is disabled. "
                "This is insecure and should only be used in development!"
            )
        
        # Initialize Redmine API client
        logger.info("Initializing Redmine API client...")
        server.redmine_client = RedmineClient(config)
        logger.info("Redmine API client initialized successfully")
        
        # Start MCP server
        logger.info("Starting Redmine MCP Server...")
        
        # Run the MCP server using stdio transport (this blocks until shutdown)
        logger.info("Redmine MCP Server is running on stdio transport")
        await server.mcp.run_stdio_async()
            
    except KeyError as e:
        logger.error(f"Configuration error: Missing required environment variable: {e}")
        logger.error("Please ensure REDMINE_URL and REDMINE_API_KEY are set in your environment or .env file")
        sys.exit(1)
        
    except ValueError as e:
        logger.error(f"Configuration error: Invalid configuration value: {e}")
        sys.exit(1)
        
    except Exception as e:
        logger.error(f"Failed to start Redmine MCP Server: {e}", exc_info=True)
        sys.exit(1)


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logging.info("Redmine MCP Server stopped by user")
        sys.exit(0)
    except Exception as e:
        logging.error(f"Unexpected error: {e}", exc_info=True)
        sys.exit(1)


def cli():
    """CLI entry point for console script."""
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        logging.info("Redmine MCP Server stopped by user")
        sys.exit(0)
    except Exception as e:
        logging.error(f"Unexpected error: {e}", exc_info=True)
        sys.exit(1)
