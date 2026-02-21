"""Property-based tests for Redmine API client.

Feature: redmine-mcp-server
"""

import pytest
import respx
import httpx
from hypothesis import given, settings
from hypothesis import strategies as st

from redmine_mcp_server.config import RedmineConfig
from redmine_mcp_server.client import RedmineClient
from tests.property.strategies import valid_api_keys


# Feature: redmine-mcp-server, Property 3: API key header presence
@given(api_key=valid_api_keys)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_api_key_header_present(api_key):
    """Property 3: API key header presence.
    
    For any HTTP request made by the API client, the request headers
    should include the X-Redmine-API-Key header with the configured API key value.
    
    Validates: Requirements 2.1
    """
    # Create config with the generated API key
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key=api_key
    )
    
    client = RedmineClient(config)
    
    # Verify the header is set in the client
    assert "X-Redmine-API-Key" in client.headers
    assert client.headers["X-Redmine-API-Key"] == api_key
    
    # Mock a request and verify the header is sent
    with respx.mock:
        mock_route = respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(
                200,
                json={"issues": [], "total_count": 0}
            )
        )
        
        await client.get_issues()
        
        # Verify the request was made with the API key header
        assert mock_route.called
        request = mock_route.calls.last.request
        assert "X-Redmine-API-Key" in request.headers
        assert request.headers["X-Redmine-API-Key"] == api_key


@given(
    api_key=valid_api_keys,
    project_id=st.one_of(st.none(), st.integers(min_value=1, max_value=1000)),
    status_id=st.one_of(st.none(), st.sampled_from(["open", "closed", "*"]))
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_all_requests_include_api_key(api_key, project_id, status_id):
    """Property 3: All API requests include API key header.
    
    For any API method call with any parameters, the request should
    always include the X-Redmine-API-Key header.
    
    Validates: Requirements 2.1
    """
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key=api_key
    )
    
    client = RedmineClient(config)
    
    with respx.mock:
        # Mock the issues endpoint
        mock_route = respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(
                200,
                json={"issues": [], "total_count": 0}
            )
        )
        
        # Make request with various parameters
        await client.get_issues(project_id=project_id, status_id=status_id)
        
        # Verify API key header is present
        assert mock_route.called
        request = mock_route.calls.last.request
        assert request.headers["X-Redmine-API-Key"] == api_key



# Feature: redmine-mcp-server, Property 6: Error responses include descriptive messages
@given(
    status_code=st.sampled_from([400, 401, 403, 404, 422, 429, 500, 502, 503]),
    error_message=st.text(min_size=1, max_size=100)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_http_errors_include_status_code(status_code, error_message):
    """Property 6: Error responses include descriptive messages.
    
    For any HTTP error status returned by Redmine (4xx, 5xx), the client
    should raise an HTTPStatusError that includes the status code.
    
    Validates: Requirements 3.6, 7.1, 7.2
    """
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key="a" * 40
    )
    
    client = RedmineClient(config)
    
    with respx.mock:
        # Mock an error response
        respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(
                status_code,
                json={"error": error_message}
            )
        )
        
        # Verify that HTTPStatusError is raised
        with pytest.raises(httpx.HTTPStatusError) as exc_info:
            await client.get_issues()
        
        # Verify the error contains the status code
        assert exc_info.value.response.status_code == status_code


@given(api_key=valid_api_keys)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_network_errors_are_raised(api_key):
    """Property 6: Network errors are properly raised.
    
    For any network error (connection failure, timeout), the client
    should raise an appropriate httpx exception.
    
    Validates: Requirements 7.1, 7.2
    """
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key=api_key
    )
    
    client = RedmineClient(config)
    
    with respx.mock:
        # Mock a connection error
        respx.get("https://redmine.example.com/issues.json").mock(
            side_effect=httpx.ConnectError("Connection failed")
        )
        
        # Verify that ConnectError is raised
        with pytest.raises(httpx.ConnectError):
            await client.get_issues()



# Feature: redmine-mcp-server, Property 4: Filter parameters are passed to API
@given(
    project_id=st.one_of(st.none(), st.integers(min_value=1, max_value=1000)),
    status_id=st.one_of(st.none(), st.sampled_from(["open", "closed", "*"])),
    limit=st.integers(min_value=1, max_value=100),
    offset=st.integers(min_value=0, max_value=1000)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_filter_parameters_passed_to_api(project_id, status_id, limit, offset):
    """Property 4: Filter parameters are passed to API.
    
    For any filter parameters (project_id, status_id, limit, offset) provided
    to list_issues, those parameters should be included in the API request query string.
    
    Validates: Requirements 3.3, 3.4, 3.7
    """
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key="a" * 40
    )
    
    client = RedmineClient(config)
    
    with respx.mock:
        mock_route = respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(
                200,
                json={"issues": [], "total_count": 0}
            )
        )
        
        # Make request with parameters
        await client.get_issues(
            project_id=project_id,
            status_id=status_id,
            limit=limit,
            offset=offset
        )
        
        # Verify the request was made
        assert mock_route.called
        request = mock_route.calls.last.request
        
        # Parse query parameters from URL
        from urllib.parse import parse_qs, urlparse
        parsed_url = urlparse(str(request.url))
        query_params = parse_qs(parsed_url.query)
        
        # Verify limit and offset are always present
        assert "limit" in query_params
        assert int(query_params["limit"][0]) == limit
        
        assert "offset" in query_params
        assert int(query_params["offset"][0]) == offset
        
        # Verify optional parameters are included when provided
        if project_id is not None:
            assert "project_id" in query_params
            assert int(query_params["project_id"][0]) == project_id
        
        if status_id is not None:
            assert "status_id" in query_params
            assert query_params["status_id"][0] == status_id


@given(
    issue_id=st.integers(min_value=1, max_value=10000)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_issue_id_parameter_passed(issue_id):
    """Property 4: Issue ID parameter is correctly passed.
    
    For any issue_id provided to get_issue, the correct endpoint
    should be called with that ID.
    
    Validates: Requirements 4.2
    """
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key="a" * 40
    )
    
    client = RedmineClient(config)
    
    with respx.mock:
        mock_route = respx.get(f"https://redmine.example.com/issues/{issue_id}.json").mock(
            return_value=httpx.Response(
                200,
                json={"issue": {"id": issue_id, "subject": "Test"}}
            )
        )
        
        await client.get_issue(issue_id)
        
        # Verify the correct endpoint was called
        assert mock_route.called
        request = mock_route.calls.last.request
        assert f"/issues/{issue_id}.json" in str(request.url)


@given(
    user_id=st.integers(min_value=1, max_value=10000)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_user_id_parameter_passed(user_id):
    """Property 4: User ID parameter is correctly passed.
    
    For any user_id provided to get_user, the correct endpoint
    should be called with that ID.
    
    Validates: Requirements 6.2
    """
    config = RedmineConfig(
        url="https://redmine.example.com",
        api_key="a" * 40
    )
    
    client = RedmineClient(config)
    
    with respx.mock:
        mock_route = respx.get(f"https://redmine.example.com/users/{user_id}.json").mock(
            return_value=httpx.Response(
                200,
                json={"user": {"id": user_id, "login": "test"}}
            )
        )
        
        await client.get_user(user_id)
        
        # Verify the correct endpoint was called
        assert mock_route.called
        request = mock_route.calls.last.request
        assert f"/users/{user_id}.json" in str(request.url)
