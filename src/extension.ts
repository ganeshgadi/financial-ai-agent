import * as vscode from 'vscode';
import axios from 'axios';

// ── Extension Entry Point ─────────────────────────────────────────────────────
export function activate(context: vscode.ExtensionContext) {
    console.log('Financial AI Agent is now active!');

    // Register the chat panel command
    const openChatCommand = vscode.commands.registerCommand(
        'financial-ai-agent.openChat',
        () => {
            FinancialAgentPanel.createOrShow(context.extensionUri);
        }
    );

    // Register quick commands
    const checkPortfolioCommand = vscode.commands.registerCommand(
        'financial-ai-agent.checkPortfolio',
        () => {
            FinancialAgentPanel.createOrShow(context.extensionUri);
            FinancialAgentPanel.sendMessage('Show me my complete portfolio performance');
        }
    );

    const marketSummaryCommand = vscode.commands.registerCommand(
        'financial-ai-agent.marketSummary',
        () => {
            FinancialAgentPanel.createOrShow(context.extensionUri);
            FinancialAgentPanel.sendMessage('Give me a market summary for today');
        }
    );

    context.subscriptions.push(
        openChatCommand,
        checkPortfolioCommand,
        marketSummaryCommand
    );

    // Add status bar item
    const statusBar = vscode.window.createStatusBarItem(
        vscode.StatusBarAlignment.Right,
        100
    );
    statusBar.text = '💹 Financial Agent';
    statusBar.command = 'financial-ai-agent.openChat';
    statusBar.tooltip = 'Open Financial AI Agent';
    statusBar.show();
    context.subscriptions.push(statusBar);
}

export function deactivate() {}

// ── Webview Panel ─────────────────────────────────────────────────────────────
class FinancialAgentPanel {
    public static currentPanel: FinancialAgentPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;
    private _disposables: vscode.Disposable[] = [];
    private _conversationHistory: Array<{role: string, content: string}> = [];

    public static createOrShow(extensionUri: vscode.Uri) {
        const column = vscode.ViewColumn.Beside;

        if (FinancialAgentPanel.currentPanel) {
            FinancialAgentPanel.currentPanel._panel.reveal(column);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'financialAgent',
            '💹 Financial AI Agent',
            column,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
            }
        );

        FinancialAgentPanel.currentPanel = new FinancialAgentPanel(panel, extensionUri);
    }

    public static sendMessage(message: string) {
        if (FinancialAgentPanel.currentPanel) {
            FinancialAgentPanel.currentPanel._panel.webview.postMessage({
                type: 'autoSend',
                message: message
            });
        }
    }

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
        this._panel = panel;
        this._panel.webview.html = this._getWebviewContent();

        // Handle messages from the webview
        this._panel.webview.onDidReceiveMessage(
            async (message) => {
                switch (message.type) {
                    case 'userMessage':
                        await this._handleUserMessage(message.text);
                        break;
                }
            },
            null,
            this._disposables
        );

        this._panel.onDidDispose(
            () => this.dispose(),
            null,
            this._disposables
        );
    }

    // ── Handle user messages ──────────────────────────────────────────────────
    private async _handleUserMessage(userText: string) {
        // Show user message
        this._panel.webview.postMessage({
            type: 'userMessage',
            text: userText
        });

        // Show thinking indicator
        this._panel.webview.postMessage({ type: 'thinking' });

        try {
            // Get API key from settings
            const config = vscode.workspace.getConfiguration('financialAgent');
            const apiKey = config.get<string>('anthropicApiKey') || '';

            if (!apiKey) {
                this._panel.webview.postMessage({
                    type: 'agentMessage',
                    text: '⚠️ Please set your Anthropic API key in VS Code settings.\n\nGo to: Settings → Search "Financial Agent" → Enter your API key'
                });
                return;
            }

            // Add to conversation history
            this._conversationHistory.push({
                role: 'user',
                content: userText
            });

            // Call Claude API
            const response = await axios.post(
                'https://api.anthropic.com/v1/messages',
                {
                    model: 'claude-sonnet-4-6',
                    max_tokens: 1024,
                    system: `You are an expert financial AI assistant embedded in VS Code.
You help developers analyze stocks and cryptocurrencies.
You track these stocks: AAPL, GOOGL, TSLA, MSFT, AMZN
You track these cryptos: BTC, SOL, XRP, TOSHI, BLZ, B3

When asked about prices, trends or recommendations:
- Give clear BUY SELL or HOLD recommendations
- Explain your reasoning briefly
- Use emojis to make responses scannable
- Keep responses concise for the VS Code panel

Always add disclaimer: Not financial advice.`,
                    messages: this._conversationHistory
                },
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'x-api-key': apiKey,
                        'anthropic-version': '2023-06-01'
                    }
                }
            );

            const agentReply = response.data.content[0].text;

            // Add to history
            this._conversationHistory.push({
                role: 'assistant',
                content: agentReply
            });

            // Send reply to webview
            this._panel.webview.postMessage({
                type: 'agentMessage',
                text: agentReply
            });

        } catch (error: any) {
            this._panel.webview.postMessage({
                type: 'agentMessage',
                text: `❌ Error: ${error.message}\n\nPlease check your API key in settings.`
            });
        }
    }

    // ── Webview HTML ──────────────────────────────────────────────────────────
    private _getWebviewContent(): string {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Financial AI Agent</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
            font-family: var(--vscode-font-family);
            background: var(--vscode-editor-background);
            color: var(--vscode-editor-foreground);
            height: 100vh;
            display: flex;
            flex-direction: column;
        }

        /* Header */
        .header {
            background: var(--vscode-titleBar-activeBackground);
            padding: 12px 16px;
            border-bottom: 1px solid var(--vscode-panel-border);
        }

        .header h2 {
            font-size: 14px;
            font-weight: 600;
            color: var(--vscode-titleBar-activeForeground);
        }

        .header p {
            font-size: 11px;
            color: var(--vscode-descriptionForeground);
            margin-top: 2px;
        }

        /* Quick actions */
        .quick-actions {
            display: flex;
            gap: 6px;
            padding: 8px 12px;
            border-bottom: 1px solid var(--vscode-panel-border);
            flex-wrap: wrap;
        }

        .quick-btn {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
            border: none;
            padding: 4px 10px;
            border-radius: 4px;
            font-size: 11px;
            cursor: pointer;
            white-space: nowrap;
        }

        .quick-btn:hover {
            background: var(--vscode-button-secondaryHoverBackground);
        }

        /* Chat messages */
        .chat-container {
            flex: 1;
            overflow-y: auto;
            padding: 12px;
            display: flex;
            flex-direction: column;
            gap: 12px;
        }

        .message {
            max-width: 90%;
            padding: 10px 12px;
            border-radius: 8px;
            font-size: 12px;
            line-height: 1.6;
            white-space: pre-wrap;
            word-wrap: break-word;
        }

        .user-message {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            align-self: flex-end;
            border-radius: 8px 8px 2px 8px;
        }

        .agent-message {
            background: var(--vscode-editor-inactiveSelectionBackground);
            color: var(--vscode-editor-foreground);
            align-self: flex-start;
            border-radius: 8px 8px 8px 2px;
            border-left: 3px solid var(--vscode-activityBarBadge-background);
        }

        .thinking {
            background: var(--vscode-editor-inactiveSelectionBackground);
            color: var(--vscode-descriptionForeground);
            align-self: flex-start;
            border-radius: 8px;
            font-style: italic;
            font-size: 11px;
            padding: 8px 12px;
        }

        .welcome {
            background: var(--vscode-editor-inactiveSelectionBackground);
            border-radius: 8px;
            padding: 16px;
            border-left: 3px solid #00d4ff;
        }

        .welcome h3 {
            font-size: 13px;
            margin-bottom: 8px;
            color: #00d4ff;
        }

        .welcome p {
            font-size: 11px;
            color: var(--vscode-descriptionForeground);
            line-height: 1.6;
        }

        /* Input area */
        .input-area {
            padding: 10px 12px;
            border-top: 1px solid var(--vscode-panel-border);
            display: flex;
            gap: 8px;
            align-items: flex-end;
        }

        .input-area textarea {
            flex: 1;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 4px;
            padding: 8px;
            font-size: 12px;
            font-family: var(--vscode-font-family);
            resize: none;
            min-height: 36px;
            max-height: 120px;
            outline: none;
        }

        .input-area textarea:focus {
            border-color: var(--vscode-focusBorder);
        }

        .send-btn {
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            padding: 8px 14px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 12px;
            font-weight: 600;
            white-space: nowrap;
            height: 36px;
        }

        .send-btn:hover {
            background: var(--vscode-button-hoverBackground);
        }

        .send-btn:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    </style>
</head>
<body>

    <!-- Header -->
    <div class="header">
        <h2>💹 Financial AI Agent</h2>
        <p>Ask about stocks, crypto, and your portfolio</p>
    </div>

    <!-- Quick Action Buttons -->
    <div class="quick-actions">
        <button class="quick-btn" onclick="sendQuick('What is the market outlook today?')">
            📊 Market Today
        </button>
        <button class="quick-btn" onclick="sendQuick('Show me my portfolio performance')">
            💼 My Portfolio
        </button>
        <button class="quick-btn" onclick="sendQuick('Should I buy or sell AAPL today?')">
            🍎 AAPL
        </button>
        <button class="quick-btn" onclick="sendQuick('What is Bitcoin doing today?')">
            ₿ Bitcoin
        </button>
        <button class="quick-btn" onclick="sendQuick('Give me your top recommendation today')">
            🎯 Top Pick
        </button>
    </div>

    <!-- Chat Messages -->
    <div class="chat-container" id="chatContainer">
        <div class="welcome">
            <h3>👋 Welcome to your Financial AI Agent!</h3>
            <p>
                I can help you with:<br><br>
                📈 Stock analysis — AAPL, GOOGL, TSLA, MSFT, AMZN<br>
                🪙 Crypto analysis — BTC, SOL, XRP, TOSHI, BLZ, B3<br>
                💼 Portfolio performance tracking<br>
                🎯 BUY / SELL / HOLD recommendations<br>
                📰 News sentiment analysis<br><br>
                Try asking: "Should I buy Tesla today?"
            </p>
        </div>
    </div>

    <!-- Input Area -->
    <div class="input-area">
        <textarea
            id="userInput"
            placeholder="Ask about stocks, crypto, portfolio..."
            rows="1"
            onkeydown="handleKeyDown(event)"
            oninput="autoResize(this)"
        ></textarea>
        <button class="send-btn" id="sendBtn" onclick="sendMessage()">
            Send 🚀
        </button>
    </div>

<script>
    const vscode = acquireVsCodeApi();
    const chatContainer = document.getElementById('chatContainer');
    const userInput = document.getElementById('userInput');
    const sendBtn = document.getElementById('sendBtn');
    let isThinking = false;
    let thinkingEl = null;

    // Handle messages from extension
    window.addEventListener('message', event => {
        const message = event.data;
        switch (message.type) {
            case 'userMessage':
                addMessage(message.text, 'user');
                break;
            case 'agentMessage':
                removeThinking();
                addMessage(message.text, 'agent');
                setThinking(false);
                break;
            case 'thinking':
                showThinking();
                break;
            case 'autoSend':
                userInput.value = message.message;
                sendMessage();
                break;
        }
    });

    function addMessage(text, type) {
        const div = document.createElement('div');
        div.className = type === 'user' ? 'message user-message' : 'message agent-message';
        div.textContent = text;
        chatContainer.appendChild(div);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function showThinking() {
        thinkingEl = document.createElement('div');
        thinkingEl.className = 'thinking';
        thinkingEl.textContent = '🧠 Analyzing markets...';
        chatContainer.appendChild(thinkingEl);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function removeThinking() {
        if (thinkingEl) {
            thinkingEl.remove();
            thinkingEl = null;
        }
    }

    function setThinking(val) {
        isThinking = val;
        sendBtn.disabled = val;
        userInput.disabled = val;
    }

    function sendMessage() {
        const text = userInput.value.trim();
        if (!text || isThinking) return;
        setThinking(true);
        userInput.value = '';
        autoResize(userInput);
        vscode.postMessage({ type: 'userMessage', text: text });
    }

    function sendQuick(text) {
        if (isThinking) return;
        userInput.value = text;
        sendMessage();
    }

    function handleKeyDown(e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    }

    function autoResize(el) {
        el.style.height = 'auto';
        el.style.height = Math.min(el.scrollHeight, 120) + 'px';
    }
</script>
</body>
</html>`;
    }

    public dispose() {
        FinancialAgentPanel.currentPanel = undefined;
        this._panel.dispose();
        while (this._disposables.length) {
            const disposable = this._disposables.pop();
            if (disposable) disposable.dispose();
        }
    }
}