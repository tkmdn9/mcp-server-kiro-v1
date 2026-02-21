"""Unit tests for MCP tools."""

import pytest
import json
import respx
import httpx

from redmine_mcp_server.config import RedmineConfig
from redmine_mcp_server.client import RedmineClient
from redmine_mcp_server import server


@pytest.fixture(autouse=True)
async def setup_client():
    """Setup global client for tests."""
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key="a" * 40
    )
    server.redmine_client = RedmineClient(config)
    yield
    server.redmine_client = None


class TestListIssues:
    """Test list_issues tool."""
    
    @pytest.mark.asyncio
    async def test_list_issues_success(self):
        """Test successful issues listing."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "issues": [
                            {"id": 1, "subject": "Test issue"}
                        ],
                        "total_count": 1
                    }
                )
            )
            
            result = await server.list_issues()
            
            assert "Error" not in result
            data = json.loads(result)
            assert "issues" in data
            assert len(data["issues"]) == 1
    
    @pytest.mark.asyncio
    async def test_list_issues_with_filters(self):
        """Test issues listing with filters."""
        with respx.mock:
            mock_route = respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    200,
                    json={"issues": [], "total_count": 0}
                )
            )
            
            result = await server.list_issues(project_id=5, status_id="open", limit=10)
            
            assert "Error" not in result
            assert mock_route.called
    
    @pytest.mark.asyncio
    async def test_list_issues_authentication_error(self):
        """Test 401 authentication error."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(401, json={"error": "Unauthorized"})
            )
            
            result = await server.list_issues()
            
            assert "Error" in result
            assert "Authentication failed" in result
    
    @pytest.mark.asyncio
    async def test_list_issues_connection_error(self):
        """Test connection error."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                side_effect=httpx.ConnectError("Connection failed")
            )
            
            result = await server.list_issues()
            
            assert "Error" in result
            assert "Connection failed" in result
    
    @pytest.mark.asyncio
    async def test_list_issues_no_client(self):
        """Test error when client not initialized."""
        server.redmine_client = None
        
        result = await server.list_issues()
        
        assert "Error" in result
        assert "not initialized" in result


class TestGetIssue:
    """Test get_issue tool."""
    
    @pytest.mark.asyncio
    async def test_get_issue_success(self):
        """Test successful issue retrieval."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues/123.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "issue": {
                            "id": 123,
                            "subject": "Test issue",
                            "description": "Test description"
                        }
                    }
                )
            )
            
            result = await server.get_issue(123)
            
            assert "Error" not in result
            data = json.loads(result)
            assert "issue" in data
            assert data["issue"]["id"] == 123
    
    @pytest.mark.asyncio
    async def test_get_issue_not_found(self):
        """Test 404 not found error."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues/999.json").mock(
                return_value=httpx.Response(404, json={"error": "Not found"})
            )
            
            result = await server.get_issue(999)
            
            assert "Error" in result
            assert "Issue #999 not found" in result
    
    @pytest.mark.asyncio
    async def test_get_issue_permission_denied(self):
        """Test 403 permission denied error."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues/456.json").mock(
                return_value=httpx.Response(403, json={"error": "Forbidden"})
            )
            
            result = await server.get_issue(456)
            
            assert "Error" in result
            assert "Permission denied" in result
            assert "456" in result


class TestListProjects:
    """Test list_projects tool."""
    
    @pytest.mark.asyncio
    async def test_list_projects_success(self):
        """Test successful projects listing."""
        with respx.mock:
            respx.get("https://redmine.example.com/projects.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "projects": [
                            {
                                "id": 1,
                                "name": "Test Project",
                                "identifier": "test-project"
                            }
                        ]
                    }
                )
            )
            
            result = await server.list_projects()
            
            assert "Error" not in result
            data = json.loads(result)
            assert "projects" in data
            assert len(data["projects"]) == 1
    
    @pytest.mark.asyncio
    async def test_list_projects_authentication_error(self):
        """Test authentication error."""
        with respx.mock:
            respx.get("https://redmine.example.com/projects.json").mock(
                return_value=httpx.Response(401, json={"error": "Unauthorized"})
            )
            
            result = await server.list_projects()
            
            assert "Error" in result
            assert "Authentication failed" in result


class TestGetUser:
    """Test get_user tool."""
    
    @pytest.mark.asyncio
    async def test_get_user_success(self):
        """Test successful user retrieval."""
        with respx.mock:
            respx.get("https://redmine.example.com/users/42.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "user": {
                            "id": 42,
                            "login": "jdoe",
                            "firstname": "John",
                            "lastname": "Doe"
                        }
                    }
                )
            )
            
            result = await server.get_user(42)
            
            assert "Error" not in result
            data = json.loads(result)
            assert "user" in data
            assert data["user"]["id"] == 42
    
    @pytest.mark.asyncio
    async def test_get_user_not_found(self):
        """Test user not found error."""
        with respx.mock:
            respx.get("https://redmine.example.com/users/999.json").mock(
                return_value=httpx.Response(404, json={"error": "Not found"})
            )
            
            result = await server.get_user(999)
            
            assert "Error" in result
            assert "User #999 not found" in result


class TestListUsers:
    """Test list_users tool."""
    
    @pytest.mark.asyncio
    async def test_list_users_success(self):
        """Test successful users listing."""
        with respx.mock:
            respx.get("https://redmine.example.com/users.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "users": [
                            {"id": 1, "login": "user1"},
                            {"id": 2, "login": "user2"}
                        ]
                    }
                )
            )
            
            result = await server.list_users()
            
            assert "Error" not in result
            data = json.loads(result)
            assert "users" in data
            assert len(data["users"]) == 2
    
    @pytest.mark.asyncio
    async def test_list_users_permission_denied(self):
        """Test permission denied error."""
        with respx.mock:
            respx.get("https://redmine.example.com/users.json").mock(
                return_value=httpx.Response(403, json={"error": "Forbidden"})
            )
            
            result = await server.list_users()
            
            assert "Error" in result
            assert "Permission denied" in result


class TestToolSchemas:
    """Test tool schema availability."""
    
    @pytest.mark.asyncio
    async def test_all_tools_registered(self):
        """Test that all expected tools are registered."""
        tools = await server.mcp.list_tools()
        tool_names = {tool.name for tool in tools}
        
        expected_tools = {
            "list_issues",
            "get_issue",
            "list_projects",
            "get_user",
            "list_users"
        }
        
        assert expected_tools.issubset(tool_names)
    
    @pytest.mark.asyncio
    async def test_tools_have_descriptions(self):
        """Test that all tools have descriptions."""
        tools = await server.mcp.list_tools()
        
        for tool in tools:
            assert tool.description is not None
            assert len(tool.description) > 0
