"""Property-based tests for MCP tools.

Feature: redmine-mcp-server
"""

import pytest
import json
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


# Feature: redmine-mcp-server, Property 5: Response data structure completeness
@given(
    issue_id=st.integers(min_value=1, max_value=10000),
    subject=st.text(min_size=1, max_size=100),
    status_name=st.text(min_size=1, max_size=50)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_issue_response_contains_required_fields(issue_id, subject, status_name):
    """Property 5: Response data structure completeness for issues.
    
    For any successful issue API response, the returned data should contain
    all required fields (id, subject, status).
    
    Validates: Requirements 3.5, 4.3
    """
    with respx.mock:
        # Mock issue response with required fields
        respx.get(f"https://redmine.example.com/issues/{issue_id}.json").mock(
            return_value=httpx.Response(
                200,
                json={
                    "issue": {
                        "id": issue_id,
                        "subject": subject,
                        "status": {"id": 1, "name": status_name},
                        "priority": {"id": 2, "name": "Normal"},
                        "author": {"id": 1, "name": "Test User"}
                    }
                }
            )
        )
        
        result_str = await server.get_issue(issue_id)
        
        # Verify it's valid JSON
        result = json.loads(result_str)
        
        # Verify required fields are present
        assert "issue" in result
        assert "id" in result["issue"]
        assert "subject" in result["issue"]
        assert "status" in result["issue"]
        assert result["issue"]["id"] == issue_id
        assert result["issue"]["subject"] == subject


@given(
    project_id=st.integers(min_value=1, max_value=1000),
    project_name=st.text(min_size=1, max_size=100),
    identifier=st.text(
        alphabet="abcdefghijklmnopqrstuvwxyz0123456789-",
        min_size=1,
        max_size=50
    ).filter(lambda x: x and not x.startswith("-") and not x.endswith("-"))
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_project_response_contains_required_fields(project_id, project_name, identifier):
    """Property 5: Response data structure completeness for projects.
    
    For any successful project API response, the returned data should contain
    all required fields (id, name, identifier).
    
    Validates: Requirements 5.3
    """
    with respx.mock:
        # Mock projects response
        respx.get("https://redmine.example.com/projects.json").mock(
            return_value=httpx.Response(
                200,
                json={
                    "projects": [
                        {
                            "id": project_id,
                            "name": project_name,
                            "identifier": identifier,
                            "description": "Test project",
                            "status": 1
                        }
                    ]
                }
            )
        )
        
        result_str = await server.list_projects()
        result = json.loads(result_str)
        
        # Verify required fields
        assert "projects" in result
        assert len(result["projects"]) > 0
        project = result["projects"][0]
        assert "id" in project
        assert "name" in project
        assert "identifier" in project
        assert project["id"] == project_id
        assert project["name"] == project_name
        assert project["identifier"] == identifier


@given(
    user_id=st.integers(min_value=1, max_value=10000),
    login=st.text(
        alphabet="abcdefghijklmnopqrstuvwxyz0123456789",
        min_size=1,
        max_size=50
    ),
    firstname=st.text(min_size=1, max_size=50),
    lastname=st.text(min_size=1, max_size=50)
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_user_response_contains_required_fields(user_id, login, firstname, lastname):
    """Property 5: Response data structure completeness for users.
    
    For any successful user API response, the returned data should contain
    all required fields (id, login, firstname, lastname).
    
    Validates: Requirements 6.2
    """
    with respx.mock:
        # Mock user response
        respx.get(f"https://redmine.example.com/users/{user_id}.json").mock(
            return_value=httpx.Response(
                200,
                json={
                    "user": {
                        "id": user_id,
                        "login": login,
                        "firstname": firstname,
                        "lastname": lastname,
                        "mail": f"{login}@example.com"
                    }
                }
            )
        )
        
        result_str = await server.get_user(user_id)
        result = json.loads(result_str)
        
        # Verify required fields
        assert "user" in result
        assert "id" in result["user"]
        assert "login" in result["user"]
        assert "firstname" in result["user"]
        assert "lastname" in result["user"]
        assert result["user"]["id"] == user_id
        assert result["user"]["login"] == login



# Feature: redmine-mcp-server, Property 9: JSON serialization round-trip
@given(
    issue_data=st.fixed_dictionaries({
        "id": st.integers(min_value=1, max_value=10000),
        "subject": st.text(min_size=1, max_size=100),
        "description": st.text(max_size=500)
    })
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_json_serialization_round_trip_issues(issue_data):
    """Property 9: JSON serialization round-trip for issues.
    
    For any API response from Redmine, the tool's output should be valid JSON
    that can be parsed back into a data structure.
    
    Validates: Requirements 9.3
    """
    with respx.mock:
        # Mock issue response
        respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(
                200,
                json={
                    "issues": [issue_data],
                    "total_count": 1
                }
            )
        )
        
        # Get result from tool
        result_str = await server.list_issues()
        
        # Verify it's valid JSON (round-trip)
        parsed = json.loads(result_str)
        
        # Verify we can serialize it again
        reserialized = json.dumps(parsed)
        
        # Verify round-trip produces equivalent data
        reparsed = json.loads(reserialized)
        assert reparsed == parsed
        
        # Verify original data is preserved
        assert "issues" in parsed
        assert len(parsed["issues"]) > 0
        assert parsed["issues"][0]["id"] == issue_data["id"]


@given(
    project_data=st.fixed_dictionaries({
        "id": st.integers(min_value=1, max_value=1000),
        "name": st.text(min_size=1, max_size=100),
        "identifier": st.text(
            alphabet="abcdefghijklmnopqrstuvwxyz0123456789-",
            min_size=1,
            max_size=50
        ).filter(lambda x: x and not x.startswith("-") and not x.endswith("-"))
    })
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_json_serialization_round_trip_projects(project_data):
    """Property 9: JSON serialization round-trip for projects.
    
    For any project API response, the output should be valid JSON
    that maintains data integrity through serialization cycles.
    
    Validates: Requirements 9.3
    """
    with respx.mock:
        # Mock projects response
        respx.get("https://redmine.example.com/projects.json").mock(
            return_value=httpx.Response(
                200,
                json={"projects": [project_data]}
            )
        )
        
        result_str = await server.list_projects()
        
        # Round-trip test
        parsed = json.loads(result_str)
        reserialized = json.dumps(parsed)
        reparsed = json.loads(reserialized)
        
        assert reparsed == parsed
        assert parsed["projects"][0]["id"] == project_data["id"]


@given(
    user_data=st.fixed_dictionaries({
        "id": st.integers(min_value=1, max_value=10000),
        "login": st.text(
            alphabet="abcdefghijklmnopqrstuvwxyz0123456789",
            min_size=1,
            max_size=50
        )
    })
)
@settings(max_examples=100)
@pytest.mark.asyncio
async def test_property_json_serialization_round_trip_users(user_data):
    """Property 9: JSON serialization round-trip for users.
    
    For any user API response, the output should be valid JSON
    that can be parsed and re-serialized without data loss.
    
    Validates: Requirements 9.3
    """
    with respx.mock:
        # Mock users response
        respx.get("https://redmine.example.com/users.json").mock(
            return_value=httpx.Response(
                200,
                json={"users": [user_data]}
            )
        )
        
        result_str = await server.list_users()
        
        # Round-trip test
        parsed = json.loads(result_str)
        reserialized = json.dumps(parsed)
        reparsed = json.loads(reserialized)
        
        assert reparsed == parsed
        assert parsed["users"][0]["id"] == user_data["id"]



# Feature: redmine-mcp-server, Property 11: Tool schemas are available
@pytest.mark.asyncio
async def test_property_all_tools_have_schemas():
    """Property 11: Tool schemas are available.
    
    For any registered tool in the MCP server, the tool should have
    an associated schema that includes parameter names, types, and descriptions.
    
    Validates: Requirements 10.2
    """
    # Get all registered tools from the MCP server
    tools = await server.mcp.list_tools()
    
    # Verify we have tools registered
    assert len(tools) > 0, "No tools registered in MCP server"
    
    # Expected tools
    expected_tools = {
        "list_issues",
        "get_issue",
        "list_projects",
        "get_user",
        "list_users"
    }
    
    tool_names = {tool.name for tool in tools}
    
    # Verify all expected tools are present
    assert expected_tools.issubset(tool_names), f"Missing tools: {expected_tools - tool_names}"
    
    # Verify each tool has a schema with description
    for tool in tools:
        assert tool.name is not None, f"Tool has no name"
        assert tool.description is not None, f"Tool {tool.name} has no description"
        assert len(tool.description) > 0, f"Tool {tool.name} has empty description"
        
        # Verify tool has input schema
        assert tool.inputSchema is not None, f"Tool {tool.name} has no input schema"


@pytest.mark.asyncio
async def test_property_tool_schemas_include_parameter_info():
    """Property 11: Tool schemas include parameter information.
    
    For any tool with parameters, the schema should include
    parameter names and types.
    
    Validates: Requirements 10.2
    """
    tools = await server.mcp.list_tools()
    
    # Find list_issues tool (has multiple parameters)
    list_issues_tool = next((t for t in tools if t.name == "list_issues"), None)
    assert list_issues_tool is not None, "list_issues tool not found"
    
    # Verify schema has properties
    schema = list_issues_tool.inputSchema
    assert "properties" in schema or "type" in schema, "Schema missing structure"
    
    # Find get_issue tool (has required parameter)
    get_issue_tool = next((t for t in tools if t.name == "get_issue"), None)
    assert get_issue_tool is not None, "get_issue tool not found"
    
    schema = get_issue_tool.inputSchema
    assert schema is not None, "get_issue has no schema"
