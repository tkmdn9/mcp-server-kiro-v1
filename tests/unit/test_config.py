"""Unit tests for configuration management."""

import pytest
import os
import logging
from unittest.mock import patch
from pydantic import ValidationError

from redmine_mcp_server.config import RedmineConfig


class TestRedmineConfigDirect:
    """Test RedmineConfig class direct instantiation."""
    
    def test_valid_config_creation(self):
        """Test creating a valid configuration."""
        config = RedmineConfig(
            url="https://redmine.example.com",
            api_key="a" * 40,
            verify_ssl=True,
            timeout=30
        )
        
        assert str(config.url) == "https://redmine.example.com/"
        assert config.api_key == "a" * 40
        assert config.verify_ssl is True
        assert config.timeout == 30
    
    def test_config_with_defaults(self):
        """Test configuration uses default values."""
        config = RedmineConfig(
            url="https://redmine.example.com",
            api_key="b" * 40
        )
        
        assert config.verify_ssl is True  # Default
        assert config.timeout == 30  # Default
    
    def test_http_url_accepted(self):
        """Test that HTTP URLs are accepted."""
        config = RedmineConfig(
            url="http://redmine.example.com",
            api_key="c" * 40
        )
        
        assert str(config.url).startswith("http://")
    
    def test_https_url_accepted(self):
        """Test that HTTPS URLs are accepted."""
        config = RedmineConfig(
            url="https://redmine.example.com",
            api_key="d" * 40
        )
        
        assert str(config.url).startswith("https://")
    
    def test_invalid_url_scheme_rejected(self):
        """Test that non-HTTP/HTTPS schemes are rejected."""
        with pytest.raises(ValidationError) as exc_info:
            RedmineConfig(
                url="ftp://redmine.example.com",
                api_key="e" * 40
            )
        
        error_msg = str(exc_info.value).lower()
        assert "url scheme" in error_msg and ("http" in error_msg or "https" in error_msg)
    
    def test_malformed_url_rejected(self):
        """Test that malformed URLs are rejected."""
        with pytest.raises(ValidationError):
            RedmineConfig(
                url="not-a-url",
                api_key="f" * 40
            )
    
    def test_empty_url_rejected(self):
        """Test that empty URL is rejected."""
        with pytest.raises(ValidationError):
            RedmineConfig(
                url="",
                api_key="g" * 40
            )
    
    def test_api_key_too_short_rejected(self):
        """Test that API keys shorter than 40 characters are rejected."""
        with pytest.raises(ValidationError) as exc_info:
            RedmineConfig(
                url="https://redmine.example.com",
                api_key="short"
            )
        
        assert "at least 40 characters" in str(exc_info.value).lower()
    
    def test_api_key_too_long_rejected(self):
        """Test that API keys longer than 40 characters are rejected."""
        with pytest.raises(ValidationError) as exc_info:
            RedmineConfig(
                url="https://redmine.example.com",
                api_key="a" * 50
            )
        
        assert "at most 40 characters" in str(exc_info.value).lower()
    
    def test_empty_api_key_rejected(self):
        """Test that empty API key is rejected."""
        with pytest.raises(ValidationError):
            RedmineConfig(
                url="https://redmine.example.com",
                api_key=""
            )
    
    def test_hex_api_key_accepted(self):
        """Test that hexadecimal API keys are accepted."""
        hex_key = "0123456789abcdef" * 2 + "01234567"  # 40 hex chars
        config = RedmineConfig(
            url="https://redmine.example.com",
            api_key=hex_key
        )
        
        assert config.api_key == hex_key
    
    def test_alphanumeric_api_key_accepted(self):
        """Test that alphanumeric API keys are accepted."""
        alphanum_key = "AbCdEf0123456789" * 2 + "AbCdEf01"  # 40 chars
        config = RedmineConfig(
            url="https://redmine.example.com",
            api_key=alphanum_key
        )
        
        assert config.api_key == alphanum_key
    
    def test_timeout_minimum_boundary(self):
        """Test timeout minimum boundary (1 second)."""
        config = RedmineConfig(
            url="https://redmine.example.com",
            api_key="h" * 40,
            timeout=1
        )
        
        assert config.timeout == 1
    
    def test_timeout_maximum_boundary(self):
        """Test timeout maximum boundary (300 seconds)."""
        config = RedmineConfig(
            url="https://redmine.example.com",
            api_key="i" * 40,
            timeout=300
        )
        
        assert config.timeout == 300
    
    def test_timeout_below_minimum_rejected(self):
        """Test that timeout below 1 is rejected."""
        with pytest.raises(ValidationError):
            RedmineConfig(
                url="https://redmine.example.com",
                api_key="j" * 40,
                timeout=0
            )
    
    def test_timeout_above_maximum_rejected(self):
        """Test that timeout above 300 is rejected."""
        with pytest.raises(ValidationError):
            RedmineConfig(
                url="https://redmine.example.com",
                api_key="k" * 40,
                timeout=301
            )


class TestRedmineConfigFromEnv:
    """Test RedmineConfig.from_env() class method."""
    
    def test_from_env_success(self, monkeypatch, valid_env_vars):
        """Test loading configuration from environment variables."""
        for key, value in valid_env_vars.items():
            monkeypatch.setenv(key, value)
        
        config = RedmineConfig.from_env()
        
        assert str(config.url) == "https://redmine.example.com/"
        assert config.api_key == "a" * 40
        assert config.verify_ssl is True
        assert config.timeout == 30
    
    def test_from_env_minimal(self, monkeypatch, minimal_env_vars):
        """Test loading with only required environment variables."""
        for key, value in minimal_env_vars.items():
            monkeypatch.setenv(key, value)
        
        config = RedmineConfig.from_env()
        
        assert str(config.url) == "https://redmine.example.com/"
        assert config.api_key == "b" * 40
        assert config.verify_ssl is True  # Default
        assert config.timeout == 30  # Default
    
    def test_from_env_missing_url_raises_error(self, monkeypatch):
        """Test that missing REDMINE_URL raises KeyError."""
        monkeypatch.setenv("REDMINE_API_KEY", "c" * 40)
        monkeypatch.delenv("REDMINE_URL", raising=False)
        
        with pytest.raises(KeyError) as exc_info:
            RedmineConfig.from_env()
        
        assert "REDMINE_URL" in str(exc_info.value)
    
    def test_from_env_missing_api_key_raises_error(self, monkeypatch):
        """Test that missing REDMINE_API_KEY raises KeyError."""
        monkeypatch.setenv("REDMINE_URL", "https://redmine.example.com")
        monkeypatch.delenv("REDMINE_API_KEY", raising=False)
        
        with pytest.raises(KeyError) as exc_info:
            RedmineConfig.from_env()
        
        assert "REDMINE_API_KEY" in str(exc_info.value)
    
    def test_from_env_missing_both_raises_error(self, monkeypatch):
        """Test that missing both required vars raises KeyError."""
        monkeypatch.delenv("REDMINE_URL", raising=False)
        monkeypatch.delenv("REDMINE_API_KEY", raising=False)
        
        with pytest.raises(KeyError) as exc_info:
            RedmineConfig.from_env()
        
        error_msg = str(exc_info.value)
        assert "REDMINE_URL" in error_msg
        assert "REDMINE_API_KEY" in error_msg
    
    def test_from_env_verify_ssl_true_variants(self, monkeypatch, minimal_env_vars):
        """Test various true values for REDMINE_VERIFY_SSL."""
        for key, value in minimal_env_vars.items():
            monkeypatch.setenv(key, value)
        
        true_values = ["true", "True", "TRUE", "1", "yes", "Yes", "YES", "on", "On", "ON"]
        
        for true_val in true_values:
            monkeypatch.setenv("REDMINE_VERIFY_SSL", true_val)
            config = RedmineConfig.from_env()
            assert config.verify_ssl is True, f"Failed for value: {true_val}"
    
    def test_from_env_verify_ssl_false_variants(self, monkeypatch, minimal_env_vars):
        """Test various false values for REDMINE_VERIFY_SSL."""
        for key, value in minimal_env_vars.items():
            monkeypatch.setenv(key, value)
        
        false_values = ["false", "False", "FALSE", "0", "no", "No", "NO", "off", "Off", "OFF"]
        
        for false_val in false_values:
            monkeypatch.setenv("REDMINE_VERIFY_SSL", false_val)
            config = RedmineConfig.from_env()
            assert config.verify_ssl is False, f"Failed for value: {false_val}"
    
    def test_from_env_ssl_disabled_logs_warning(self, monkeypatch, minimal_env_vars, caplog):
        """Test that disabling SSL verification logs a warning."""
        for key, value in minimal_env_vars.items():
            monkeypatch.setenv(key, value)
        monkeypatch.setenv("REDMINE_VERIFY_SSL", "false")
        
        with caplog.at_level(logging.WARNING):
            config = RedmineConfig.from_env()
        
        assert config.verify_ssl is False
        assert any("SSL" in record.message and "insecure" in record.message.lower() 
                   for record in caplog.records)
    
    def test_from_env_custom_timeout(self, monkeypatch, minimal_env_vars):
        """Test custom timeout value."""
        for key, value in minimal_env_vars.items():
            monkeypatch.setenv(key, value)
        monkeypatch.setenv("REDMINE_TIMEOUT", "60")
        
        config = RedmineConfig.from_env()
        
        assert config.timeout == 60
    
    def test_from_env_invalid_timeout_raises_error(self, monkeypatch, minimal_env_vars):
        """Test that non-integer timeout raises ValueError."""
        for key, value in minimal_env_vars.items():
            monkeypatch.setenv(key, value)
        monkeypatch.setenv("REDMINE_TIMEOUT", "not-a-number")
        
        with pytest.raises(ValueError) as exc_info:
            RedmineConfig.from_env()
        
        assert "REDMINE_TIMEOUT" in str(exc_info.value)
        assert "integer" in str(exc_info.value).lower()
    
    def test_from_env_invalid_url_raises_error(self, monkeypatch):
        """Test that invalid URL in environment raises ValidationError."""
        monkeypatch.setenv("REDMINE_URL", "not-a-valid-url")
        monkeypatch.setenv("REDMINE_API_KEY", "d" * 40)
        
        with pytest.raises(ValidationError):
            RedmineConfig.from_env()
    
    def test_from_env_invalid_api_key_raises_error(self, monkeypatch):
        """Test that invalid API key in environment raises ValidationError."""
        monkeypatch.setenv("REDMINE_URL", "https://redmine.example.com")
        monkeypatch.setenv("REDMINE_API_KEY", "short")
        
        with pytest.raises(ValidationError):
            RedmineConfig.from_env()
