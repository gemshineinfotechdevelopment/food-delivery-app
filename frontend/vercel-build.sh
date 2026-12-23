#!/usr/bin/env bash
set -euo pipefail

export PATH="/tmp/flutter/bin:$PATH"

API_URL="${API_BASE_URL:-http://localhost:3000}"
echo "Building Flutter Web with API_BASE_URL=$API_URL"

flutter build web --release --dart-define="API_BASE_URL=$API_URL"
