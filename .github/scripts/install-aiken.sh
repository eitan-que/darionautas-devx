#!/usr/bin/env bash
# Install the pinned Aiken release for Linux x64, verifying its checksum.
set -euo pipefail
asset="aiken-x86_64-unknown-linux-musl.tar.gz"
base="https://github.com/aiken-lang/aiken/releases/download/${AIKEN_VERSION}"
work="$(mktemp -d)"
cd "$work"
curl -fsSLO "$base/$asset"
curl -fsSLO "$base/$asset.sha256"
sha256sum -c "$asset.sha256"
tar -xzf "$asset"
mkdir -p "$HOME/.local/bin"
install -m 0755 "$(find . -type f -name aiken | head -n 1)" "$HOME/.local/bin/aiken"
echo "$HOME/.local/bin" >> "$GITHUB_PATH"
"$HOME/.local/bin/aiken" --version
