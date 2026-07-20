#!/bin/bash

# Clear the screen for a clean output
clear

echo "========================================="
echo "       🚀 Starting Access-AI...         "
echo "========================================="

# Navigate to the directory where this script is located
cd "$(dirname "$0")"

# 1. Check if Docker is running
echo "🔍 Checking if Docker is running..."
if ! docker info > /dev/null 2>&1; then
  echo "❌ Error: Docker is not running!"
  echo "👉 Please open the 'Docker' app from your Applications folder and wait for it to start."
  echo "Once you see the whale icon in your top menu bar, try running this script again."
  exit 1
fi
echo "✅ Docker is running!"

# 2. Check if the .env file exists in the API folder
if [ ! -f apps/api/.env ]; then
  echo "⚠️  Wait! You don't have an .env file set up yet."
  echo "Creating one for you from the template..."
  cp apps/api/.env.example apps/api/.env
  echo "✅ Created apps/api/.env"
  echo "⚠️  IMPORTANT: You must open apps/api/.env and add your AI_API_KEY for the AI to work!"
  echo "-----------------------------------------"
fi

# 3. Check if containers are already running
echo "🔍 Checking server status..."
if docker compose ps | grep -q "Up"; then
  echo "✅ The Access-AI server is ALREADY running!"
else
  echo "📦 Booting up the magic Docker box and starting the server..."
  # Start docker compose in detached mode
  docker compose up --build -d
fi

echo ""
echo "========================================="
echo "🎉 Access-AI is ready!"
echo "👉 Open your web browser and go to:"
echo "   http://localhost:7702"
echo "========================================="
echo ""
echo "💡 When you are done, run the stop script:"
echo "   ./stop.sh"
echo ""
