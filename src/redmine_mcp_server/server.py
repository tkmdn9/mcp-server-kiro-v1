"""MCP server with Redmine tools."""

import json
import logging
from typing import Optional

import httpx
from mcp.server.fastmcp import FastMCP

from redmine_mcp_server.client import RedmineClient


logger = logging.getLogger(__name__)

# Create FastMCP server instance
mcp = FastMCP("redmine")

# Global client instance (will be initialized in main)
redmine_client: Optional[RedmineClient] = None


@mcp.tool()
async def list_issues(
    project_id: Optional[int] = None,
    status_id: Optional[str] = None,
    limit: int = 25,
    offset: int = 0
) -> str:
    """Retrieve a list of issues from Redmine.
    
    Args:
        project_id: Optional project ID to filter by
        status_id: Optional status filter ('open', 'closed', '*' for all)
        limit: Maximum number of issues to return (default: 25, max: 100)
        offset: Pagination offset (default: 0)
    
    Returns:
        JSON string containing issues list and pagination info
    
    Example:
        list_issues(project_id=1, status_id="open", limit=10)
    """
    if redmine_client is None:
        return "Error: Redmine client not initialized"
    
    # Validate input parameters
    if project_id is not None and project_id < 1:
        return "Error: Validation failed - project_id must be a positive integer"
    
    if limit < 1 or limit > 100:
        return "Error: Validation failed - limit must be between 1 and 100"
    
    if offset < 0:
        return "Error: Validation failed - offset must be non-negative"
    
    try:
        result = await redmine_client.get_issues(
            project_id=project_id,
            status_id=status_id,
            limit=limit,
            offset=offset
        )
        return json.dumps(result, ensure_ascii=False, indent=2)
    
    except httpx.HTTPStatusError as e:
        status_code = e.response.status_code
        if status_code == 401:
            return "Error: Authentication failed - check API key"
        elif status_code == 403:
            return "Error: Permission denied"
        elif status_code == 404:
            return "Error: Resource not found"
        else:
            return f"Error: HTTP {status_code} - {e.response.text}"
    
    except httpx.ConnectError as e:
        return f"Error: Connection failed - {str(e)}"
    
    except httpx.TimeoutException as e:
        return f"Error: Request timeout - {str(e)}"
    
    except Exception as e:
        logger.error(f"Unexpected error in list_issues: {e}", exc_info=True)
        return f"Error: {str(e)}"


@mcp.tool()
async def get_issue(issue_id: int) -> str:
    """Retrieve detailed information about a specific issue.
    
    Args:
        issue_id: The ID of the issue to retrieve
    
    Returns:
        JSON string containing complete issue details including journals and attachments
    
    Example:
        get_issue(123)
    """
    if redmine_client is None:
        return "Error: Redmine client not initialized"
    
    # Validate input parameters
    if issue_id < 1:
        return "Error: Validation failed - issue_id must be a positive integer"
    
    try:
        result = await redmine_client.get_issue(issue_id)
        return json.dumps(result, ensure_ascii=False, indent=2)
    
    except httpx.HTTPStatusError as e:
        status_code = e.response.status_code
        if status_code == 404:
            return f"Error: Issue #{issue_id} not found"
        elif status_code == 403:
            return f"Error: Permission denied for issue #{issue_id}"
        elif status_code == 401:
            return "Error: Authentication failed - check API key"
        else:
            return f"Error: HTTP {status_code} - {e.response.text}"
    
    except httpx.ConnectError as e:
        return f"Error: Connection failed - {str(e)}"
    
    except httpx.TimeoutException as e:
        return f"Error: Request timeout - {str(e)}"
    
    except Exception as e:
        logger.error(f"Unexpected error in get_issue: {e}", exc_info=True)
        return f"Error: {str(e)}"


@mcp.tool()
async def list_projects() -> str:
    """Retrieve a list of all accessible projects from Redmine.
    
    Returns:
        JSON string containing projects list
    
    Example:
        list_projects()
    """
    if redmine_client is None:
        return "Error: Redmine client not initialized"
    
    try:
        result = await redmine_client.get_projects()
        return json.dumps(result, ensure_ascii=False, indent=2)
    
    except httpx.HTTPStatusError as e:
        status_code = e.response.status_code
        if status_code == 401:
            return "Error: Authentication failed - check API key"
        elif status_code == 403:
            return "Error: Permission denied"
        else:
            return f"Error: HTTP {status_code} - {e.response.text}"
    
    except httpx.ConnectError as e:
        return f"Error: Connection failed - {str(e)}"
    
    except httpx.TimeoutException as e:
        return f"Error: Request timeout - {str(e)}"
    
    except Exception as e:
        logger.error(f"Unexpected error in list_projects: {e}", exc_info=True)
        return f"Error: {str(e)}"


@mcp.tool()
async def get_user(user_id: int) -> str:
    """Retrieve information about a specific user.
    
    Args:
        user_id: The ID of the user to retrieve
    
    Returns:
        JSON string containing user details
    
    Example:
        get_user(42)
    """
    if redmine_client is None:
        return "Error: Redmine client not initialized"
    
    # Validate input parameters
    if user_id < 1:
        return "Error: Validation failed - user_id must be a positive integer"
    
    try:
        result = await redmine_client.get_user(user_id)
        return json.dumps(result, ensure_ascii=False, indent=2)
    
    except httpx.HTTPStatusError as e:
        status_code = e.response.status_code
        if status_code == 404:
            return f"Error: User #{user_id} not found"
        elif status_code == 401:
            return "Error: Authentication failed - check API key"
        elif status_code == 403:
            return "Error: Permission denied"
        else:
            return f"Error: HTTP {status_code} - {e.response.text}"
    
    except httpx.ConnectError as e:
        return f"Error: Connection failed - {str(e)}"
    
    except httpx.TimeoutException as e:
        return f"Error: Request timeout - {str(e)}"
    
    except Exception as e:
        logger.error(f"Unexpected error in get_user: {e}", exc_info=True)
        return f"Error: {str(e)}"


@mcp.tool()
async def list_users() -> str:
    """Retrieve a list of all accessible users from Redmine.
    
    Returns:
        JSON string containing users list
    
    Example:
        list_users()
    """
    if redmine_client is None:
        return "Error: Redmine client not initialized"
    
    try:
        result = await redmine_client.get_users()
        return json.dumps(result, ensure_ascii=False, indent=2)
    
    except httpx.HTTPStatusError as e:
        status_code = e.response.status_code
        if status_code == 401:
            return "Error: Authentication failed - check API key"
        elif status_code == 403:
            return "Error: Permission denied"
        else:
            return f"Error: HTTP {status_code} - {e.response.text}"
    
    except httpx.ConnectError as e:
        return f"Error: Connection failed - {str(e)}"
    
    except httpx.TimeoutException as e:
        return f"Error: Request timeout - {str(e)}"
    
    except Exception as e:
        logger.error(f"Unexpected error in list_users: {e}", exc_info=True)
        return f"Error: {str(e)}"
