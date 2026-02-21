"""Property-based tests for input validation.

Feature: redmine-mcp-server
"""

import pytest
import respx
import httpx
from hypothesis import given, settings
from hypothesis import strategies as st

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


# Feature: redmine-mcp-server, Property 8: Input validation prevents invalid API calls
@given(issue_id=st.integers(max_value=0))
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_invalid_issue_id_rejected(issue_id):
    """Property 8: Input validation prevents invalid API calls.
    
    For any invalid input parameter (negative or zero issue_id),
    the tool should return a validation error without making an API request.
    
    Validates: Requirements 9.1, 9.2
    """
    with respx.mock:
        # Mock should NOT be called
        mock_route = respx.get(f"https://redmine.example.com/issues/{issue_id}.json").mock(
            return_value=httpx.Response(200, json={"issue": {"id": issue_id}})
        )
        
        result = await server.get_issue(issue_id)
        
        # Verify validation error is returned
        assert "Error" in result
        assert "Validation failed" in result
        
        # Verify API was NOT called
        assert not mock_route.called


@given(user_id=st.integers(max_value=0))
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_invalid_user_id_rejected(user_id):
    """Property 8: Input validation prevents invalid API calls.
    
    For any invalid user_id (negative or zero), the tool should
    return a validation error without making an API request.
    
    Validates: Requirements 9.1, 9.2
    """
    with respx.mock:
        # Mock should NOT be called
        mock_route = respx.get(f"https://redmine.example.com/users/{user_id}.json").mock(
            return_value=httpx.Response(200, json={"user": {"id": user_id}})
        )
        
        result = await server.get_user(user_id)
        
        # Verify validation error
        assert "Error" in result
        assert "Validation failed" in result
        
        # Verify API was NOT called
        assert not mock_route.called


@given(
    limit=st.one_of(
        st.integers(max_value=0),  # Too small
        st.integers(min_value=101, max_value=1000)  # Too large
    )
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_invalid_limit_rejected(limit):
    """Property 8: Input validation prevents invalid limit values.
    
    For any limit value outside the valid range (1-100),
    the tool should return a validation error.
    
    Validates: Requirements 9.1, 9.2
    """
    with respx.mock:
        # Mock should NOT be called
        mock_route = respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(200, json={"issues": []})
        )
        
        result = await server.list_issues(limit=limit)
        
        # Verify validation error
        assert "Error" in result
        assert "Validation failed" in result
        
        # Verify API was NOT called
        assert not mock_route.called


@given(offset=st.integers(max_value=-1))
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_invalid_offset_rejected(offset):
    """Property 8: Input validation prevents invalid offset values.
    
    For any negative offset value, the tool should return
    a validation error.
    
    Validates: Requirements 9.1, 9.2
    """
    with respx.mock:
        # Mock should NOT be called
        mock_route = respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(200, json={"issues": []})
        )
        
        result = await server.list_issues(offset=offset)
        
        # Verify validation error
        assert "Error" in result
        assert "Validation failed" in result
        
        # Verify API was NOT called
        assert not mock_route.called


@given(project_id=st.integers(max_value=0))
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_invalid_project_id_rejected(project_id):
    """Property 8: Input validation prevents invalid project_id values.
    
    For any non-positive project_id, the tool should return
    a validation error.
    
    Validates: Requirements 9.1, 9.2
    """
    with respx.mock:
        # Mock should NOT be called
        mock_route = respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(200, json={"issues": []})
        )
        
        result = await server.list_issues(project_id=project_id)
        
        # Verify validation error
        assert "Error" in result
        assert "Validation failed" in result
        
        # Verify API was NOT called
        assert not mock_route.called


@given(
    issue_id=st.integers(min_value=1, max_value=10000)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_valid_issue_id_accepted(issue_id):
    """Property 8: Valid input parameters are accepted.
    
    For any valid issue_id (positive integer), the tool should
    accept it and make an API call.
    
    Validates: Requirements 9.1
    """
    with respx.mock:
        mock_route = respx.get(f"https://redmine.example.com/issues/{issue_id}.json").mock(
            return_value=httpx.Response(200, json={"issue": {"id": issue_id}})
        )
        
        result = await server.get_issue(issue_id)
        
        # Verify no validation error
        assert "Validation failed" not in result
        
        # Verify API was called
        assert mock_route.called


@given(
    limit=st.integers(min_value=1, max_value=100),
    offset=st.integers(min_value=0, max_value=1000)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_valid_pagination_parameters_accepted(limit, offset):
    """Property 8: Valid pagination parameters are accepted.
    
    For any valid limit (1-100) and offset (>=0), the tool should
    accept them and make an API call.
    
    Validates: Requirements 9.1
    """
    with respx.mock:
        mock_route = respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(200, json={"issues": []})
        )
        
        result = await server.list_issues(limit=limit, offset=offset)
        
        # Verify no validation error
        assert "Validation failed" not in result
        
        # Verify API was called
        assert mock_route.called



# Feature: redmine-mcp-server, Property 10: Graceful handling of missing fields
@given(
    issue_id=st.integers(min_value=1, max_value=10000),
    has_description=st.booleans(),
    has_assigned_to=st.booleans(),
    has_priority=st.booleans()
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_missing_optional_fields_handled(issue_id, has_description, has_assigned_to, has_priority):
    """Property 10: Graceful handling of missing fields.
    
    For any API response with missing or null optional fields,
    the tool should handle it without raising exceptions and return
    the available data.
    
    Validates: Requirements 9.4
    """
    # Build issue data with optional fields conditionally included
    issue_data = {
        "id": issue_id,
        "subject": "Test issue"
    }
    
    if has_description:
        issue_data["description"] = "Test description"
    
    if has_assigned_to:
        issue_data["assigned_to"] = {"id": 1, "name": "Test User"}
    
    if has_priority:
        issue_data["priority"] = {"id": 2, "name": "Normal"}
    
    with respx.mock:
        respx.get(f"https://redmine.example.com/issues/{issue_id}.json").mock(
            return_value=httpx.Response(
                200,
                json={"issue": issue_data}
            )
        )
        
        # Should not raise an exception
        result = await server.get_issue(issue_id)
        
        # Verify no error
        assert "Error" not in result or "Validation failed" not in result
        
        # Verify we can parse the JSON
        import json
        parsed = json.loads(result)
        
        # Verify required fields are present
        assert "issue" in parsed
        assert parsed["issue"]["id"] == issue_id


@given(
    project_id=st.integers(min_value=1, max_value=1000),
    has_description=st.booleans(),
    has_homepage=st.booleans()
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_missing_project_fields_handled(project_id, has_description, has_homepage):
    """Property 10: Missing project fields are handled gracefully.
    
    For any project response with missing optional fields,
    the tool should return available data without errors.
    
    Validates: Requirements 9.4
    """
    project_data = {
        "id": project_id,
        "name": "Test Project",
        "identifier": "test-project"
    }
    
    if has_description:
        project_data["description"] = "Test description"
    
    if has_homepage:
        project_data["homepage"] = "https://example.com"
    
    with respx.mock:
        respx.get("https://redmine.example.com/projects.json").mock(
            return_value=httpx.Response(
                200,
                json={"projects": [project_data]}
            )
        )
        
        result = await server.list_projects()
        
        # Should not raise an exception
        assert "Error" not in result or "Validation failed" not in result
        
        # Verify we can parse the JSON
        import json
        parsed = json.loads(result)
        assert "projects" in parsed


@given(
    user_id=st.integers(min_value=1, max_value=10000),
    has_mail=st.booleans(),
    has_created_on=st.booleans()
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_missing_user_fields_handled(user_id, has_mail, has_created_on):
    """Property 10: Missing user fields are handled gracefully.
    
    For any user response with missing optional fields,
    the tool should return available data without errors.
    
    Validates: Requirements 9.4
    """
    user_data = {
        "id": user_id,
        "login": "testuser",
        "firstname": "Test",
        "lastname": "User"
    }
    
    if has_mail:
        user_data["mail"] = "test@example.com"
    
    if has_created_on:
        user_data["created_on"] = "2024-01-01T00:00:00Z"
    
    with respx.mock:
        respx.get(f"https://redmine.example.com/users/{user_id}.json").mock(
            return_value=httpx.Response(
                200,
                json={"user": user_data}
            )
        )
        
        result = await server.get_user(user_id)
        
        # Should not raise an exception
        assert "Error" not in result or "Validation failed" not in result
        
        # Verify we can parse the JSON
        import json
        parsed = json.loads(result)
        assert "user" in parsed
        assert parsed["user"]["id"] == user_id
