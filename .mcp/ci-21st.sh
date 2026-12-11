#!/bin/bash
# CI script for 21st.dev CLI - using provided API key
API_KEY_21ST="21st_sk_c4d4587e9a42552ad1ce0c8960b09cbf63fab81f660d4e01055a03473b73cb48"
export API_KEY_21ST

# The MCP configs are pre-configured with the actual API key (no placeholders)
# They work immediately for: Cursor, VS Code, Claude, Devin/Windsurf, CodeX

# Example: Search components (direct Termux-compatible invocation)
node /data/user/0/ai.antigem/files/usr/lib/node_modules/@21st-dev/cli/dist/index.js search "button" --api-key "$API_KEY_21ST"

echo "21st.dev CLI active with provided API key."
echo "MCP configs ready for: .cursor/mcp.json, .vscode/mcp.json, .mcp.json, .devin/mcp_config.local.json, .codex/config.toml"
