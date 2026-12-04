#!/bin/bash
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Download the LTS version from https://nodejs.org, install it, then run this file again."
  read -n 1 -s -r -p "Press any key to close..."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies. This can take a few minutes..."
  npm install || { echo "Installation failed. Check your internet connection."; read -n 1 -s -r -p "Press any key to close..."; exit 1; }
fi

echo "Starting the site at http://localhost:3000"
npm run dev
