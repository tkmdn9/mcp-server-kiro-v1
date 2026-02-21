"""Hypothesis strategies for property-based testing."""

from hypothesis import strategies as st


# URL strategies
valid_schemes = st.sampled_from(["http", "https"])
invalid_schemes = st.sampled_from(["ftp", "file", "ws", "wss", ""])

valid_domains = st.text(
    alphabet="abcdefghijklmnopqrstuvwxyz0123456789-",
    min_size=1,
    max_size=20
).filter(lambda x: x and not x.startswith("-") and not x.endswith("-") and x[0].isalnum() and x[-1].isalnum())

valid_urls = st.builds(
    lambda scheme, domain: f"{scheme}://{domain}.example.com",
    scheme=valid_schemes,
    domain=valid_domains
)

invalid_urls = st.one_of(
    st.none(),
    st.just(""),
    st.just("not-a-url"),
    st.just("://missing-scheme.com"),
    st.builds(
        lambda scheme, domain: f"{scheme}://{domain}.example.com",
        scheme=invalid_schemes,
        domain=valid_domains
    )
)

# API key strategies
valid_api_keys = st.text(
    alphabet="0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
    min_size=40,
    max_size=40
)

hex_api_keys = st.text(
    alphabet="0123456789abcdef",
    min_size=40,
    max_size=40
)

invalid_api_keys = st.one_of(
    st.none(),
    st.just(""),
    st.text(max_size=39),  # Too short
    st.text(min_size=41, max_size=50),  # Too long
    st.text(
        alphabet=st.characters(whitelist_categories=("Ll", "Lu", "Nd")),
        min_size=40,
        max_size=40
    ).filter(lambda x: len(x) != 40)  # Wrong length
)

# Boolean strategies
bool_strings_true = st.sampled_from(["true", "True", "TRUE", "1", "yes", "Yes", "YES", "on", "On", "ON"])
bool_strings_false = st.sampled_from(["false", "False", "FALSE", "0", "no", "No", "NO", "off", "Off", "OFF"])

# Timeout strategies
valid_timeouts = st.integers(min_value=1, max_value=300)
invalid_timeouts = st.one_of(
    st.integers(max_value=0),  # Too small
    st.integers(min_value=301, max_value=1000)  # Too large
)

# RedmineConfig strategies
def valid_redmine_config():
    """Strategy for generating valid RedmineConfig instances."""
    return st.builds(
        lambda url, api_key, verify_ssl, timeout: {
            "url": url,
            "api_key": api_key,
            "verify_ssl": verify_ssl,
            "timeout": timeout
        },
        url=valid_urls,
        api_key=valid_api_keys,
        verify_ssl=st.booleans(),
        timeout=valid_timeouts
    ).map(lambda kwargs: __import__("redmine_mcp_server.config", fromlist=["RedmineConfig"]).RedmineConfig(**kwargs))
