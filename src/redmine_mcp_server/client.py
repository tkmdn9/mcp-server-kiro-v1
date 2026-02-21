"""Redmine API client for making HTTP requests."""

import logging
from typing import Dict, Any, Optional
import httpx

from redmine_mcp_server.config import RedmineConfig


logger = logging.getLogger(__name__)


class RedmineClient:
    """Client for interacting with Redmine REST API.
    
    This client handles authentication, request formatting, and error handling
    for all Redmine API operations.
    
    Attributes:
        config: Redmine configuration
        base_url: Base URL for API requests
        headers: Default headers including authentication
    """
    
    def __init__(self, config: RedmineConfig):
        """Initialize the Redmine API client.
        
        Args:
            config: RedmineConfig instance with connection details
        """
        self.config = config
        self.base_url = str(config.url).rstrip('/')
        self.headers = {
            "X-Redmine-API-Key": config.api_key,
            "Content-Type": "application/json",
            "Accept": "application/json"
        }
    
    async def _request(
        self,
        method: str,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
        json_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """Make an HTTP request to the Redmine API.
        
        This is the core method that handles all HTTP communication with Redmine.
        It manages authentication, SSL verification, timeouts, and error handling.
        
        Args:
            method: HTTP method (GET, POST, PUT, DELETE, etc.)
            endpoint: API endpoint path (e.g., "/issues.json")
            params: Optional query parameters
            json_data: Optional JSON body for POST/PUT requests
        
        Returns:
            Parsed JSON response as a dictionary
        
        Raises:
            httpx.HTTPStatusError: For HTTP error responses (4xx, 5xx)
            httpx.ConnectError: For connection failures
            httpx.TimeoutException: For request timeouts
            httpx.RequestError: For other request errors
        """
        url = f"{self.base_url}{endpoint}"
        
        logger.debug(f"Making {method} request to {url}")
        if params:
            logger.debug(f"Query parameters: {params}")
        
        try:
            async with httpx.AsyncClient(
                verify=self.config.verify_ssl,
                timeout=self.config.timeout
            ) as client:
                response = await client.request(
                    method=method,
                    url=url,
                    headers=self.headers,
                    params=params,
                    json=json_data
                )
                
                logger.debug(f"Response status: {response.status_code}")
                
                # Raise exception for HTTP errors
                response.raise_for_status()
                
                # Parse and return JSON response
                return response.json()
                
        except httpx.HTTPStatusError as e:
            # HTTP error responses (4xx, 5xx)
            status_code = e.response.status_code
            logger.error(f"HTTP {status_code} error for {method} {url}: {e.response.text}")
            
            # Re-raise with context
            raise
            
        except httpx.ConnectError as e:
            # Connection failures (DNS, network, etc.)
            logger.error(f"Connection error for {method} {url}: {str(e)}")
            raise
            
        except httpx.TimeoutException as e:
            # Request timeout
            logger.error(f"Timeout error for {method} {url}: {str(e)}")
            raise
            
        except httpx.RequestError as e:
            # Other request errors
            logger.error(f"Request error for {method} {url}: {str(e)}")
            raise
    
    async def get_issues(
        self,
        project_id: Optional[int] = None,
        status_id: Optional[str] = None,
        limit: int = 25,
        offset: int = 0
    ) -> Dict[str, Any]:
        """Retrieve a list of issues from Redmine.
        
        Args:
            project_id: Optional project ID to filter by
            status_id: Optional status filter ('open', 'closed', '*' for all)
            limit: Maximum number of issues to return (default: 25)
            offset: Pagination offset (default: 0)
        
        Returns:
            Dictionary containing 'issues' list and pagination info
        
        Example response:
            {
                "issues": [...],
                "total_count": 100,
                "offset": 0,
                "limit": 25
            }
        """
        params: Dict[str, Any] = {
            "limit": limit,
            "offset": offset
        }
        
        if project_id is not None:
            params["project_id"] = project_id
        
        if status_id is not None:
            params["status_id"] = status_id
        
        return await self._request("GET", "/issues.json", params=params)
    
    async def get_issue(self, issue_id: int) -> Dict[str, Any]:
        """Retrieve detailed information about a specific issue.
        
        Args:
            issue_id: The ID of the issue to retrieve
        
        Returns:
            Dictionary containing issue details including journals and attachments
        
        Raises:
            httpx.HTTPStatusError: 404 if issue not found, 403 if permission denied
        
        Example response:
            {
                "issue": {
                    "id": 123,
                    "subject": "Issue title",
                    "description": "Issue description",
                    "journals": [...],
                    "attachments": [...]
                }
            }
        """
        params = {
            "include": "journals,attachments"
        }
        
        return await self._request(
            "GET",
            f"/issues/{issue_id}.json",
            params=params
        )
    
    async def get_projects(self) -> Dict[str, Any]:
        """Retrieve a list of all accessible projects.
        
        Returns:
            Dictionary containing 'projects' list
        
        Example response:
            {
                "projects": [
                    {
                        "id": 1,
                        "name": "Project Name",
                        "identifier": "project-slug",
                        "description": "Project description",
                        "status": 1
                    }
                ]
            }
        """
        return await self._request("GET", "/projects.json")
    
    async def get_user(self, user_id: int) -> Dict[str, Any]:
        """Retrieve information about a specific user.
        
        Args:
            user_id: The ID of the user to retrieve
        
        Returns:
            Dictionary containing user details
        
        Raises:
            httpx.HTTPStatusError: 404 if user not found
        
        Example response:
            {
                "user": {
                    "id": 1,
                    "login": "jdoe",
                    "firstname": "John",
                    "lastname": "Doe",
                    "mail": "jdoe@example.com"
                }
            }
        """
        return await self._request("GET", f"/users/{user_id}.json")
    
    async def get_users(self) -> Dict[str, Any]:
        """Retrieve a list of all accessible users.
        
        Returns:
            Dictionary containing 'users' list
        
        Example response:
            {
                "users": [
                    {
                        "id": 1,
                        "login": "jdoe",
                        "firstname": "John",
                        "lastname": "Doe"
                    }
                ]
            }
        """
        return await self._request("GET", "/users.json")
