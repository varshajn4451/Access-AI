#!/bin/bash

echo "========================================="
echo "       🛑 Stopping Access-AI...         "
echo "========================================="

# Navigate to the directory where this script is located
cd "$(dirname "$0")"

echo "Safely shutting down the Docker containers..."
docker compose down

echo ""
echo "========================================="
echo "✅ Access-AI has been completely turned off."
echo "   Have a great day!"
echo "========================================="
