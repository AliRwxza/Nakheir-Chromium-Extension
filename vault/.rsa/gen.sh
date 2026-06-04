#!/bin/bash

# Exit on error
set -e

# Get the directory of the script
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"

# Check if openssl is installed
if ! command -v openssl &> /dev/null; then
    echo "[ERROR] openssl is not installed. Please install it first."
    exit 1
fi

echo "=== Generating 2048-bit RSA Key Pair ==="

# Generate private key
openssl genrsa -out "$DIR/private_key.pem" 2048
echo "[SUCCESS] Generated private_key.pem"

# Extract public key
openssl rsa -pubout -in "$DIR/private_key.pem" -out "$DIR/public_key.pem"
echo "[SUCCESS] Generated public_key.pem"

echo "Keys successfully created in $DIR"
