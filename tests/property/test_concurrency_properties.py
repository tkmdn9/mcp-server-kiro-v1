"""Property-based tests for concurrent request handling.

These tests verify Property 7: Concurrent requests complete successfully.
"""

import asyncio
import httpx
import pytest
from hypothesis import given, settings, strategies as st, HealthCheck

from redmine_mcp_server.config import RedmineConfig
from redmine_mcp_server.client import RedmineClient
from tests.property.strategies import valid_redmine_config


@pytest.mark.asyncio
@given(config=valid_redmine_config())
@settings(max_examples=100, suppress_health_check=[HealthCheck.function_scoped_fixture])
async def test_concurrent_get_issues_requests(config: RedmineConfig, respx_mock):
    """Property 7: Multiple concurrent get_issues requests should all complete successfully.
    
    Validates: Requirements 8.2, 8.3
    """
    # Clear any existing mocks and set up new one for this config
    respx_mock.clear()
    respx_mock.get(url__regex=r".*/issues\.json.*").mock(
        return_value=httpx.Response(
            200,
            json={
                "issues": [{"id": 1, "subject": "Test"}],
                "total_count": 1,
                "offset": 0,
                "limit": 25
            }
        )
    )
    
    client = RedmineClient(config)
    
    # Create multiple concurrent requests
    tasks = [client.get_issues() for _ in range(10)]
    
    # All requests should complete without errors
    results = await asyncio.gather(*tasks, return_exceptions=True)
    
    # Verify all requests succeeded
    assert len(results) == 10
    for result in results:
        assert not isinstance(result, Exception), f"Request failed: {result}"
        assert "issues" in result
        assert "total_count" in result


@pytest.mark.asyncio
@given(config=valid_redmine_config())
@settings(max_examples=100, suppress_health_check=[HealthCheck.function_scoped_fixture])
async def test_concurrent_mixed_requests(config: RedmineConfig, respx_mock):
    """Property 7: Mixed concurrent requests (different endpoints) should all complete.
    
    Validates: Requirements 8.2, 8.3
    """
    # Clear any existing mocks and set up new ones for this config
    respx_mock.clear()
    respx_mock.get(url__regex=r".*/issues\.json.*").mock(
        return_value=httpx.Response(
            200,
            json={
                "issues": [{"id": 1, "subject": "Test"}],
                "total_count": 1,
                "offset": 0,
                "limit": 25
            }
        )
    )
    respx_mock.get(url__regex=r".*/projects\.json.*").mock(
        return_value=httpx.Response(
            200,
            json={
                "projects": [{"id": 1, "name": "Test Project"}],
                "total_count": 1,
                "offset": 0,
                "limit": 25
            }
        )
    )
    respx_mock.get(url__regex=r".*/users\.json.*").mock(
        return_value=httpx.Response(
            200,
            json={
                "users": [{"id": 1, "login": "testuser"}],
                "total_count": 1,
                "offset": 0,
                "limit": 25
            }
        )
    )
    
    client = RedmineClient(config)
    
    # Create mixed concurrent requests
    tasks = [
        client.get_issues(),
        client.get_projects(),
        client.get_users(),
        client.get_issues(),
        client.get_projects(),
    ]
    
    # All requests should complete without errors
    results = await asyncio.gather(*tasks, return_exceptions=True)
    
    # Verify all requests succeeded
    assert len(results) == 5
    for result in results:
        assert not isinstance(result, Exception), f"Request failed: {result}"
        assert isinstance(result, dict)


@pytest.mark.asyncio
@given(
    config=valid_redmine_config(),
    num_requests=st.integers(min_value=1, max_value=20)
)
@settings(max_examples=100, suppress_health_check=[HealthCheck.function_scoped_fixture])
async def test_concurrent_requests_scale(
    config: RedmineConfig,
    num_requests: int,
    respx_mock
):
    """Property 7: System should handle varying numbers of concurrent requests.
    
    Validates: Requirements 8.2, 8.3
    """
    # Clear any existing mocks and set up new one for this config
    respx_mock.clear()
    respx_mock.get(url__regex=r".*/issues\.json.*").mock(
        return_value=httpx.Response(
            200,
            json={
                "issues": [],
                "total_count": 0,
                "offset": 0,
                "limit": 25
            }
        )
    )
    
    client = RedmineClient(config)
    
    # Create variable number of concurrent requests
    tasks = [client.get_issues() for _ in range(num_requests)]
    
    # All requests should complete
    results = await asyncio.gather(*tasks, return_exceptions=True)
    
    # Verify correct number of results
    assert len(results) == num_requests
    
    # Verify all succeeded
    for result in results:
        assert not isinstance(result, Exception)
        assert "issues" in result
