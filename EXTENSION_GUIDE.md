# Financial AI Agent — VS Code Extension Build Guide

## Overview
This guide documents every step taken to convert the Financial AI Agent
into a VS Code extension that runs directly inside VS Code.

---

## Prerequisites
- Node.js (v18.x or higher)
- VS Code installed
- npm configured with correct permissions
- Anthropic API key

---

## Step 1: Fix npm Permissions
Global npm installs failed due to permission issues on Mac.
```bash
# Create directory for global npm packages
mkdir -p ~/.npm-global

# Configure npm to use it
npm config set prefix '~/.npm-global'

# Add to PATH
echo 'export PATH=~/.npm-global/bin:$PATH' >> ~/.zprofile

# Activate immediately
source ~/.zprofile
```

---

## Step 2: Install VS Code Extension Tools
```bash
npm install -g yo generator-code vsce
```

- **yo** — Project scaffolding tool
- **generator-code** — VS Code extension template generator
- **vsce** — VS Code Extension packager

Verify:
```bash
yo --version       # should show 7.x.x
vsce --version     # should show 2.x.x
```

---

## Step 3: Generate Extension Scaffold
```bash
cd ~
yo code
```

Answers used during generation:
```
Type:          New Extension (TypeScript)
Name:          Financial AI Agent
Identifier:    financial-ai-agent
Description:   AI powered stock and crypto analysis agent
Git repo:      Yes
Bundler:       webpack
Package mgr:   npm
```

---

## Step 4: Install Dependencies
```bash
cd ~/financial-ai-agent

# Fix version conflicts
npm install --legacy-peer-deps

# Install axios for API calls
npm install axios

# Install mocha types to fix test errors
npm install --save-dev @types/mocha --legacy-peer-deps
```

---

## Step 5: Fix tsconfig.json
Updated to exclude test files and avoid TypeScript errors:
```json
{
  "compilerOptions": {
    "module": "Node16",
    "target": "ES2020",
    "outDir": "out",
    "lib": ["ES2020"],
    "sourceMap": true,
    "rootDir": "src",
    "strict": true
  },
  "exclude": [
    "node_modules",
    ".vscode-test",
    "src/test"
  ]
}
```

---

## Step 6: Update package.json
Key sections added/updated:

### Commands registered:
- `financial-ai-agent.openChat` — Opens the chat panel
- `financial-ai-agent.checkPortfolio` — Opens and asks about portfolio
- `financial-ai-agent.marketSummary` — Opens and asks about market

### Configuration added:
- `financialAgent.anthropicApiKey` — User's Anthropic API key stored in VS Code settings

### Fixed devDependencies versions:
```json
"@typescript-eslint/eslint-plugin": "^8.x",
"@typescript-eslint/parser": "^8.x",
"typescript": "^5.x"
```

---

## Step 7: Build src/extension.ts
The main extension file has 3 key parts:

### Part 1 — activate() function
- Registers 3 commands
- Creates status bar item (💹 Financial Agent)
- Entry point when extension loads

### Part 2 — FinancialAgentPanel class
- Creates a WebviewPanel (the chat UI)
- Handles messages between UI and extension
- Calls Claude API via axios
- Maintains conversation history

### Part 3 — Webview HTML
- Full chat UI built in HTML/CSS/JS
- Uses VS Code CSS variables for theming
- Quick action buttons for common queries
- Auto-resizing textarea input
- Enter to send, Shift+Enter for new line

---

## Step 8: Compile the Extension
```bash
npm run compile
```

Note: `supports-color` warning is harmless — just a webpack warning
about an optional dependency in axios. Extension works fine.

---

## Step 9: Test the Extension

### Method 1 — F5 in VS Code:
1. Open project in VS Code: `code ~/financial-ai-agent`
2. Press `Fn+F5` (or Run → Start Debugging)
3. Select "VS Code Extension Development"
4. New window opens: [Extension Development Host]

### Method 2 — Terminal:
```bash
code --extensionDevelopmentPath=$(pwd)
```

### In the new window:
1. `Cmd+,` → Search "Financial Agent" → Add API key
2. `Cmd+Shift+P` → "💹 Open Financial AI Agent"
3. Start chatting!

---

## Step 10: Add API Key
1. Open VS Code Settings (`Cmd+,`)
2. Search: "Financial Agent"
3. Paste Anthropic API key in `financialAgent.anthropicApiKey`

---

## Extension Architecture
```
User types question
        ↓
Webview (HTML/JS) captures input
        ↓
postMessage → extension.ts
        ↓
axios.post → Anthropic API
        ↓
Claude analyzes & responds
        ↓
postMessage → Webview
        ↓
Response shown in chat UI
```

---

## Project Structure
```
financial-ai-agent/
├── src/
│   └── extension.ts      ← Main extension code
├── dist/
│   └── extension.js      ← Compiled output
├── package.json          ← Extension manifest & config
├── tsconfig.json         ← TypeScript configuration
├── webpack.config.js     ← Webpack bundler config
└── EXTENSION_GUIDE.md    ← This file!
```

---

## Features Built
- 💬 Chat panel inside VS Code sidebar
- 🧠 Claude AI integration via Anthropic API
- 📊 Quick action buttons for common queries
- 💼 Portfolio tracking
- 📈 Stock analysis (AAPL GOOGL TSLA MSFT AMZN)
- 🪙 Crypto analysis (BTC SOL XRP TOSHI BLZ B3)
- 🎨 VS Code themed UI (respects dark/light mode)
- ⌨️ Enter to send, Shift+Enter for new line
- 💹 Status bar shortcut

---

## Known Issues
- `supports-color` webpack warning — harmless, can be ignored
- API key stored in plain text in VS Code settings

---

## Future Improvements
- Connect to real time Yahoo Finance + CoinGecko APIs
- Add price alert notifications
- Add portfolio charts
- Publish to VS Code Marketplace
- Add MCP server integration
