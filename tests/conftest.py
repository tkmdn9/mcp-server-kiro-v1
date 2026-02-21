"""Shared pytest fixtures for all tests."""

import pytest
import logging


@pytest.fixture(autouse=True)
def setup_logging():
    """Setup logging for tests."""
    logging.basicConfig(
        level=logging.DEBUG,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )


@pytest.fixture
def valid_env_vars():
    """Valid environment variables for testing."""
    return {
        "REDMINE_URL": "https://redmine.example.com",
        "REDMINE_API_KEY": "a" * 40,
        "REDMINE_VERIFY_SSL": "true",
        "REDMINE_TIMEOUT": "30"
    }


@pytest.fixture
def minimal_env_vars():
    """Minimal required environment variables."""
    return {
        "REDMINE_URL": "https://redmine.example.com",
        "REDMINE_API_KEY": "b" * 40
    }
