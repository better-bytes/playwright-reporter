#!/bin/bash

# Better Bytes Playwright Reporter - NPM Publishing Script

echo "🚀 Better Bytes Playwright Reporter - Publishing to NPM"
echo "========================================================"

# Check if user is logged in to npm
echo "Checking npm login status..."
npm whoami &> /dev/null
if [ $? -ne 0 ]; then
    echo "❌ You are not logged in to npm"
    echo "Please run: npm login"
    exit 1
fi

echo "✅ Logged in as: $(npm whoami)"

# Clean and build
echo ""
echo "🧹 Cleaning build artifacts..."
npm run clean

echo "🔨 Building package..."
npm run build

# Run tests if they exist
if [ -f "test" ] || [ -d "test" ]; then
    echo "🧪 Running tests..."
    npm test
fi

# Show what will be published
echo ""
echo "📦 Files to be published:"
npm pack --dry-run

# Confirm before publishing
echo ""
read -p "Do you want to publish this package? (y/n) " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]; then
    # Publish to npm
    echo "📤 Publishing to npm..."
    npm publish
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "✅ Successfully published to npm!"
        echo "View your package at: https://www.npmjs.com/package/better-bytes-playwright-reporter"
    else
        echo "❌ Publishing failed"
        exit 1
    fi
else
    echo "Publishing cancelled"
    exit 0
fi