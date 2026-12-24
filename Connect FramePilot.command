#!/bin/sh
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if command -v node >/dev/null; then
  node scripts/connect.mjs
else
  echo "Install Node.js 22 or newer from https://nodejs.org/ and try again."
fi
printf 'Press Enter to close. '
read -r answer
