"""Property-based tests for configuration management.

Feature: redmine-mcp-server
"""

import pytest
from hypothesis import given, settings, assume, strategies as st
from pydantic import ValidationError

from redmine_mcp_server.config import RedmineConfig
from tests.property.strategies import (
    valid_urls,
    invalid_urls,
    valid_api_keys,
    hex_api_keys,
    invalid_api_keys,
    valid_timeouts,
    invalid_timeouts,
)


# Feature: redmine-mcp-server, Property 1: Configuration validation rejects invalid inputs
@given(api_key=invalid_api_keys)
@settings(max_examples=100)
def test_property_config_rejects_invalid_api_key(api_key):
    """Property 1: Configuration validation rejects invalid inputs.
    
    For any configuration attempt with missing or invalid API key,
    the configuration should raise a validation error.
    
    Validates: Requirements 1.3
    """
    # Assume we have a valid URL for this test
    valid_url = "https://redmine.example.com"
    
    with pytest.raises((ValidationError, ValueError, TypeError)):
        RedmineConfig(
            url=valid_url,
            api_key=api_key
        )


@given(url=invalid_urls)
@settings(max_examples=100)
def test_property_config_rejects_invalid_url(url):
    """Property 1: Configuration validation rejects invalid inputs.
    
    For any configuration attempt with missing or invalid URL,
    the configuration should raise a validation error.
    
    Validates: Requirements 1.3
    """
    # Assume we have a valid API key for this test
    valid_api_key = "a" * 40
    
    with pytest.raises((ValidationError, ValueError, TypeError)):
        RedmineConfig(
            url=url,
            api_key=valid_api_key
        )


@given(
    url=valid_urls,
    api_key=valid_api_keys,
    verify_ssl=st.booleans(),
    timeout=valid_timeouts
)
@settings(max_examples=100)
def test_property_valid_config_succeeds(url, api_key, verify_ssl, timeout):
    """Property 1: Valid configuration is accepted.
    
    For any valid configuration parameters, the configuration
    should be created successfully.
    
    Validates: Requirements 1.2
    """
    config = RedmineConfig(
        url=url,
        api_key=api_key,
        verify_ssl=verify_ssl,
        timeout=timeout
    )
    
    assert config.url is not None
    assert config.api_key == api_key
    assert config.verify_ssl == verify_ssl
    assert config.timeout == timeout


@given(timeout=invalid_timeouts)
@settings(max_examples=100)
def test_property_config_rejects_invalid_timeout(timeout):
    """Property 1: Configuration validation rejects invalid timeouts.
    
    For any timeout value outside the valid range (1-300),
    the configuration should raise a validation error.
    
    Validates: Requirements 1.3
    """
    valid_url = "https://redmine.example.com"
    valid_api_key = "a" * 40
    
    with pytest.raises(ValidationError):
        RedmineConfig(
            url=valid_url,
            api_key=valid_api_key,
            timeout=timeout
        )


@given(api_key=hex_api_keys)
@settings(max_examples=100)
def test_property_hex_api_keys_accepted(api_key):
    """Property 1: Hexadecimal API keys are accepted.
    
    For any 40-character hexadecimal string, it should be
    accepted as a valid API key.
    
    Validates: Requirements 1.2
    """
    valid_url = "https://redmine.example.com"
    
    config = RedmineConfig(
        url=valid_url,
        api_key=api_key
    )
    
    assert config.api_key == api_key
    assert len(config.api_key) == 40



# Feature: redmine-mcp-server, Property 2: URL format validation
@given(url=valid_urls, api_key=valid_api_keys)
@settings(max_examples=100)
def test_property_valid_url_formats_accepted(url, api_key):
    """Property 2: URL format validation accepts valid URLs.
    
    For any valid HTTP/HTTPS URL, the configuration should
    accept it without errors.
    
    Validates: Requirements 1.4
    """
    config = RedmineConfig(
        url=url,
        api_key=api_key
    )
    
    assert config.url is not None
    assert str(config.url).startswith(("http://", "https://"))


@given(api_key=valid_api_keys)
@settings(max_examples=100)
def test_property_non_http_schemes_rejected(api_key):
    """Property 2: URL format validation rejects non-HTTP schemes.
    
    For any URL with a scheme other than HTTP/HTTPS,
    the configuration should reject it with a validation error.
    
    Validates: Requirements 1.4
    """
    invalid_scheme_urls = [
        "ftp://redmine.example.com",
        "file:///path/to/redmine",
        "ws://redmine.example.com",
        "wss://redmine.example.com",
    ]
    
    for url in invalid_scheme_urls:
        with pytest.raises(ValidationError):
            RedmineConfig(
                url=url,
                api_key=api_key
            )


@given(api_key=valid_api_keys)
@settings(max_examples=100)
def test_property_malformed_urls_rejected(api_key):
    """Property 2: URL format validation rejects malformed URLs.
    
    For any malformed URL string, the configuration should
    reject it with a validation error.
    
    Validates: Requirements 1.4
    """
    malformed_urls = [
        "not-a-url",
        "://missing-scheme.com",
        "http://",
        "",
        "redmine.example.com",  # Missing scheme
    ]
    
    for url in malformed_urls:
        with pytest.raises((ValidationError, ValueError)):
            RedmineConfig(
                url=url,
                api_key=api_key
            )
