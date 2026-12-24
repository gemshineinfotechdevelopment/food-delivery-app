#!/usr/bin/env bash
set -euo pipefail

export PATH="/tmp/flutter/bin:$PATH"

API_URL="${API_BASE_URL:-https://food-delivery-app-cbz2.vercel.app}"
echo "Building Flutter Web with API_BASE_URL=$API_URL"

flutter build web --release --dart-define="API_BASE_URL=$API_URL"
