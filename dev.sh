#!/bin/bash

# Get the absolute path of the project directory
PROJECT_DIR=$(pwd)

# Open a new Terminal window for the API
osascript -e "tell application \"Terminal\" to do script \"cd \\\"$PROJECT_DIR\\\" && npm run dev:api\""

# Open a new Terminal window for the Web app
osascript -e "tell application \"Terminal\" to do script \"cd \\\"$PROJECT_DIR\\\" && npm run dev:web\""

echo "✅ Opened two new Terminal windows for the API and Web server!"
