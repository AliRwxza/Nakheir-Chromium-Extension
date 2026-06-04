#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

# Extension and Host definitions
EXT_ID="hnmflchioomibgbohkhkkogmiebogmdp"
HOST_NAME="com.bale.vault"
DESCRIPTION="Nakheir: a Bale Stealth Shield"

# Set up absolute paths based on the script's location
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
VAULT_DIR="$DIR/vault"
EXE_PATH="$VAULT_DIR/vault" # Removed .exe for standard Linux binary naming
MANIFEST_PATH="$VAULT_DIR/$HOST_NAME.json"

echo "=== Bale Stealth Shield (Nakheir): Native Host Setup ==="

read -p "Enter Extension ID [$DEFAULT_EXT_ID]: " input_id
EXT_ID="${input_id:-$DEFAULT_EXT_ID}"

# 1. Compile the C++ host
echo -e "\n[INFO] Compiling the native messaging host..."
mkdir -p "$VAULT_DIR"

if g++ -O3 vault.cpp monocypher.c -I . -o "$EXE_PATH" -static; then
    echo "[SUCCESS] Compilation successful."
    # Ensure the compiled binary has execution permissions
    chmod +x "$EXE_PATH"
else
    echo "[ERROR] Compilation failed."
    exit 1
fi

# 2. Create the Native Messaging Manifest
echo -e "\n[INFO] Generating manifest..."
# Using a heredoc to write the JSON. No need to escape backslashes on Linux.
cat <<EOF > "$MANIFEST_PATH"
{
  "name": "$HOST_NAME",
  "description": "$DESCRIPTION",
  "path": "$EXE_PATH",
  "type": "stdio",
  "allowed_origins": [
    "chrome-extension://$EXT_ID/"
  ]
}
EOF
echo "[SUCCESS] Manifest created at: $MANIFEST_PATH"

# 3. Register with Linux Browsers (Current User)
# Native hosts on Linux are registered by placing the manifest in specific config directories.
CHROME_CONFIG_DIR="$HOME/.config/google-chrome/NativeMessagingHosts"
CHROMIUM_CONFIG_DIR="$HOME/.config/chromium/NativeMessagingHosts"

register_host() {
    local config_dir=$1
    # Check if the browser configuration folder exists
    if [ -d "$(dirname "$config_dir")" ]; then
        mkdir -p "$config_dir"
        # Create a symbolic link to the manifest rather than copying it
        ln -sf "$MANIFEST_PATH" "$config_dir/$HOST_NAME.json"
        echo "[SUCCESS] Host registered for browser at: $config_dir"
    fi
}

echo -e "\n[INFO] Registering with browsers..."
register_host "$CHROME_CONFIG_DIR"
register_host "$CHROMIUM_CONFIG_DIR"

echo -e "\n[SUCCESS] Setup complete! The Nakheir extension can now communicate with the native host."