"""Unit tests for Redmine API client."""

import pytest
import respx
import httpx

from redmine_mcp_server.config import RedmineConfig
from redmine_mcp_server.client import RedmineClient


@pytest.fixture
def config():
    """Create a test configuration."""
    return RedmineConfig(
        url="https://redmine.example.com",
        api_key="a" * 40,
        verify_ssl=True,
        timeout=30
    )


@pytest.fixture
def client(config):
    """Create a test client."""
    return RedmineClient(config)


class TestRedmineClientInit:
    """Test RedmineClient initialization."""
    
    def test_client_initialization(self, config):
        """Test client is properly initialized with config."""
        client = RedmineClient(config)
        
        assert client.config == config
        assert client.base_url == "https://redmine.example.com"
        assert "X-Redmine-API-Key" in client.headers
        assert client.headers["X-Redmine-API-Key"] == "a" * 40
        assert client.headers["Content-Type"] == "application/json"
        assert client.headers["Accept"] == "application/json"
    
    def test_base_url_strips_trailing_slash(self):
        """Test that trailing slash is removed from base URL."""
        config = RedmineConfig(
            url="https://redmine.example.com/",
            api_key="b" * 40
        )
        client = RedmineClient(config)
        
        assert client.base_url == "https://redmine.example.com"


class TestGetIssues:
    """Test get_issues method."""
    
    @pytest.mark.asyncio
    async def test_get_issues_success(self, client):
        """Test successful issues retrieval."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "issues": [
                            {"id": 1, "subject": "Test issue"}
                        ],
                        "total_count": 1,
                        "offset": 0,
                        "limit": 25
                    }
                )
            )
            
            result = await client.get_issues()
            
            assert "issues" in result
            assert len(result["issues"]) == 1
            assert result["issues"][0]["id"] == 1
            assert result["total_count"] == 1
    
    @pytest.mark.asyncio
    async def test_get_issues_with_project_filter(self, client):
        """Test issues retrieval with project filter."""
        with respx.mock:
            mock_route = respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    200,
                    json={"issues": [], "total_count": 0}
                )
            )
            
            await client.get_issues(project_id=5)
            
            assert mock_route.called
            request = mock_route.calls.last.request
            assert "project_id=5" in str(request.url)
    
    @pytest.mark.asyncio
    async def test_get_issues_with_status_filter(self, client):
        """Test issues retrieval with status filter."""
        with respx.mock:
            mock_route = respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    200,
                    json={"issues": [], "total_count": 0}
                )
            )
            
            await client.get_issues(status_id="open")
            
            assert mock_route.called
            request = mock_route.calls.last.request
            assert "status_id=open" in str(request.url)
    
    @pytest.mark.asyncio
    async def test_get_issues_with_pagination(self, client):
        """Test issues retrieval with pagination parameters."""
        with respx.mock:
            mock_route = respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    200,
                    json={"issues": [], "total_count": 0}
                )
            )
            
            await client.get_issues(limit=50, offset=100)
            
            assert mock_route.called
            request = mock_route.calls.last.request
            assert "limit=50" in str(request.url)
            assert "offset=100" in str(request.url)


class TestGetIssue:
    """Test get_issue method."""
    
    @pytest.mark.asyncio
    async def test_get_issue_success(self, client):
        """Test successful single issue retrieval."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues/123.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "issue": {
                            "id": 123,
                            "subject": "Test issue",
                            "description": "Test description",
                            "journals": [],
                            "attachments": []
                        }
                    }
                )
            )
            
            result = await client.get_issue(123)
            
            assert "issue" in result
            assert result["issue"]["id"] == 123
            assert result["issue"]["subject"] == "Test issue"
    
    @pytest.mark.asyncio
    async def test_get_issue_includes_journals_and_attachments(self, client):
        """Test that get_issue requests journals and attachments."""
        with respx.mock:
            mock_route = respx.get("https://redmine.example.com/issues/456.json").mock(
                return_value=httpx.Response(
                    200,
                    json={"issue": {"id": 456}}
                )
            )
            
            await client.get_issue(456)
            
            assert mock_route.called
            request = mock_route.calls.last.request
            assert "include=journals" in str(request.url)
            assert "attachments" in str(request.url)
    
    @pytest.mark.asyncio
    async def test_get_issue_not_found(self, client):
        """Test 404 error when issue doesn't exist."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues/999.json").mock(
                return_value=httpx.Response(
                    404,
                    json={"error": "Not found"}
                )
            )
            
            with pytest.raises(httpx.HTTPStatusError) as exc_info:
                await client.get_issue(999)
            
            assert exc_info.value.response.status_code == 404
    
    @pytest.mark.asyncio
    async def test_get_issue_permission_denied(self, client):
        """Test 403 error when user lacks permission."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues/789.json").mock(
                return_value=httpx.Response(
                    403,
                    json={"error": "Forbidden"}
                )
            )
            
            with pytest.raises(httpx.HTTPStatusError) as exc_info:
                await client.get_issue(789)
            
            assert exc_info.value.response.status_code == 403


class TestGetProjects:
    """Test get_projects method."""
    
    @pytest.mark.asyncio
    async def test_get_projects_success(self, client):
        """Test successful projects retrieval."""
        with respx.mock:
            respx.get("https://redmine.example.com/projects.json").mock(
                return_value=httpx.Response(
                    200,
                    json={
                        "projects": [
                            {
                                "id": 1,
                                "name": "Test Project",
                                "identifier": "test-project",
                                "description": "A test project",
                                "status": 1
                            }
                        ]
                    }
                )
            )
            
            result = await client.get_projects()
            
            assert "projects" in result
            assert len(result["projects"]) == 1
            assert result["projects"][0]["name"] == "Test Project"


class TestGetUser:
    """Test get_user method."""
    
    @pytest.mark.asyncio
    async def test_get_user_success(self, client):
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
                            "lastname": "Doe",
                            "mail": "jdoe@example.com"
                        }
                    }
                )
            )
            
            result = await client.get_user(42)
            
            assert "user" in result
            assert result["user"]["id"] == 42
            assert result["user"]["login"] == "jdoe"
    
    @pytest.mark.asyncio
    async def test_get_user_not_found(self, client):
        """Test 404 error when user doesn't exist."""
        with respx.mock:
            respx.get("https://redmine.example.com/users/999.json").mock(
                return_value=httpx.Response(
                    404,
                    json={"error": "Not found"}
                )
            )
            
            with pytest.raises(httpx.HTTPStatusError) as exc_info:
                await client.get_user(999)
            
            assert exc_info.value.response.status_code == 404


class TestGetUsers:
    """Test get_users method."""
    
    @pytest.mark.asyncio
    async def test_get_users_success(self, client):
        """Test successful users list retrieval."""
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
            
            result = await client.get_users()
            
            assert "users" in result
            assert len(result["users"]) == 2


class TestErrorHandling:
    """Test error handling in API client."""
    
    @pytest.mark.asyncio
    async def test_authentication_error(self, client):
        """Test 401 authentication error."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    401,
                    json={"error": "Unauthorized"}
                )
            )
            
            with pytest.raises(httpx.HTTPStatusError) as exc_info:
                await client.get_issues()
            
            assert exc_info.value.response.status_code == 401
    
    @pytest.mark.asyncio
    async def test_connection_error(self, client):
        """Test connection error handling."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                side_effect=httpx.ConnectError("Connection failed")
            )
            
            with pytest.raises(httpx.ConnectError):
                await client.get_issues()
    
    @pytest.mark.asyncio
    async def test_timeout_error(self, client):
        """Test timeout error handling."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                side_effect=httpx.TimeoutException("Request timeout")
            )
            
            with pytest.raises(httpx.TimeoutException):
                await client.get_issues()
    
    @pytest.mark.asyncio
    async def test_server_error(self, client):
        """Test 500 server error."""
        with respx.mock:
            respx.get("https://redmine.example.com/issues.json").mock(
                return_value=httpx.Response(
                    500,
                    json={"error": "Internal server error"}
                )
            )
            
            with pytest.raises(httpx.HTTPStatusError) as exc_info:
                await client.get_issues()
            
            assert exc_info.value.response.status_code == 500
