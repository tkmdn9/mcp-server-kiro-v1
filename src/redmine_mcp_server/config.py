"""Configuration management for Redmine MCP Server."""

import os
import logging
from typing import Optional
from pydantic import BaseModel, HttpUrl, Field, field_validator
from dotenv import load_dotenv


logger = logging.getLogger(__name__)


class RedmineConfig(BaseModel):
    """Redmine connection configuration.
    
    Attributes:
        url: Redmine instance URL (must be HTTP or HTTPS)
        api_key: Redmine API key (must be 40 characters)
        verify_ssl: Whether to verify SSL certificates (default: True)
        timeout: Request timeout in seconds (default: 30)
    """
    
    url: HttpUrl = Field(..., description="Redmine instance URL")
    api_key: str = Field(..., min_length=40, max_length=40, description="Redmine API key")
    verify_ssl: bool = Field(default=True, description="Verify SSL certificates")
    timeout: int = Field(default=30, ge=1, le=300, description="Request timeout in seconds")
    
    @field_validator('url')
    @classmethod
    def validate_url_scheme(cls, v: HttpUrl) -> HttpUrl:
        """Validate that URL uses HTTP or HTTPS scheme."""
        if v.scheme not in ('http', 'https'):
            raise ValueError(f"URL scheme must be 'http' or 'https', got '{v.scheme}'")
        return v
    
    @field_validator('api_key')
    @classmethod
    def validate_api_key_format(cls, v: str) -> str:
        """Validate API key format (40 hexadecimal characters)."""
        if not v:
            raise ValueError("API key cannot be empty")
        if len(v) != 40:
            raise ValueError(f"API key must be exactly 40 characters, got {len(v)}")
        # Check if it's hexadecimal (common format for Redmine API keys)
        try:
            int(v, 16)
        except ValueError:
            # If not hex, just ensure it's alphanumeric
            if not v.isalnum():
                raise ValueError("API key must contain only alphanumeric characters")
        return v
    
    @classmethod
    def from_env(cls, env_file: Optional[str] = None) -> "RedmineConfig":
        """Load configuration from environment variables.
        
        Args:
            env_file: Optional path to .env file (default: .env in current directory)
        
        Returns:
            RedmineConfig instance
        
        Raises:
            KeyError: If required environment variables are missing
            ValueError: If configuration values are invalid
        
        Environment Variables:
            REDMINE_URL: Redmine instance URL (required)
            REDMINE_API_KEY: Redmine API key (required)
            REDMINE_VERIFY_SSL: Verify SSL certificates (optional, default: true)
            REDMINE_TIMEOUT: Request timeout in seconds (optional, default: 30)
        """
        # Load .env file if it exists
        load_dotenv(env_file)
        
        # Get required variables
        url = os.environ.get("REDMINE_URL")
        api_key = os.environ.get("REDMINE_API_KEY")
        
        # Check for missing required variables
        missing = []
        if not url:
            missing.append("REDMINE_URL")
        if not api_key:
            missing.append("REDMINE_API_KEY")
        
        if missing:
            raise KeyError(
                f"Missing required environment variable(s): {', '.join(missing)}. "
                f"Please set them in your environment or .env file."
            )
        
        # Get optional variables with defaults
        verify_ssl_str = os.getenv("REDMINE_VERIFY_SSL", "true").lower()
        verify_ssl = verify_ssl_str in ("true", "1", "yes", "on")
        
        timeout_str = os.getenv("REDMINE_TIMEOUT", "30")
        try:
            timeout = int(timeout_str)
        except ValueError:
            raise ValueError(
                f"REDMINE_TIMEOUT must be an integer, got '{timeout_str}'"
            )
        
        # Log warning if SSL verification is disabled
        if not verify_ssl:
            logger.warning(
                "SSL certificate verification is disabled. "
                "This is insecure and should only be used in development!"
            )
        
        return cls(
            url=url,
            api_key=api_key,
            verify_ssl=verify_ssl,
            timeout=timeout
        )
