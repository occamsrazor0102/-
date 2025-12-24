#!/bin/bash

set -e

echo "=== PrivateCrypMix Setup Script ==="
echo ""

# Check dependencies
echo "Checking dependencies..."

if ! command -v node &> /dev/null; then
    echo "Error: Node.js is not installed"
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo "Error: npm is not installed"
    exit 1
fi

if ! command -v forge &> /dev/null; then
    echo "Warning: Foundry is not installed. Smart contract compilation will fail."
    echo "Install from: https://book.getfoundry.sh/getting-started/installation"
fi

if ! command -v circom &> /dev/null; then
    echo "Warning: Circom is not installed. Circuit compilation will fail."
    echo "Install from: https://docs.circom.io/getting-started/installation/"
fi

echo "Dependencies check complete."
echo ""

# Install dependencies
echo "Installing root dependencies..."
npm install

echo ""
echo "Installing frontend dependencies..."
cd frontend && npm install && cd ..

echo ""
echo "Installing relayer dependencies..."
cd relayer && npm install && cd ..

echo ""
echo "Installing circuit dependencies..."
cd circuits && npm install && cd ..

# Install Foundry dependencies
if command -v forge &> /dev/null; then
    echo ""
    echo "Installing Foundry dependencies..."
    cd contracts
    forge install OpenZeppelin/openzeppelin-contracts --no-commit 2>/dev/null || true
    cd ..
fi

# Create environment files
echo ""
echo "Creating environment files..."

if [ ! -f frontend/.env ]; then
    cp frontend/.env.example frontend/.env
    echo "Created frontend/.env"
fi

if [ ! -f relayer/.env ]; then
    cp relayer/.env.example relayer/.env
    echo "Created relayer/.env"
fi

echo ""
echo "=== Setup Complete ==="
echo ""
echo "Next steps:"
echo "1. Edit frontend/.env and relayer/.env with your configuration"
echo "2. Compile smart contracts: cd contracts && forge build"
echo "3. Run tests: cd contracts && forge test"
echo "4. Start frontend: cd frontend && npm run dev"
echo "5. Start relayer: cd relayer && npm run dev"
echo ""
