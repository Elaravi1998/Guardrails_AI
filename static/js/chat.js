document.addEventListener("DOMContentLoaded", () => {
    // DOM Elements
    const chatMessages = document.getElementById("chat-messages");
    const chatForm = document.getElementById("chat-form");
    const userInput = document.getElementById("user-input");
    const sendBtn = document.getElementById("send-btn");
    const clearChatBtn = document.getElementById("clear-chat");
    const policyContent = document.getElementById("policy-content");
    const charCountEl = document.getElementById("char-count");
    const modelSelector = document.getElementById("model-selector");
    const serverStatusBadge = document.getElementById("server-status");
    const activeLlmBadge = document.getElementById("active-llm");
    const suggestionChips = document.querySelectorAll(".chip");

    // Conversation State
    let conversationHistory = [];
    let isGenerating = false;
    let selectedModel = modelSelector.value;

    // Initialize application
    init();

    function init() {
        fetchPolicy();
        setupEventListeners();
        checkServerStatus();
        updateActiveLlmBadge();
    }

    // Event listeners configuration
    function setupEventListeners() {
        // Chat submission
        chatForm.addEventListener("submit", (e) => {
            e.preventDefault();
            sendMessage();
        });

        // Dynamic textarea resizing & key handling
        userInput.addEventListener("input", () => {
            // Enable/disable send button
            sendBtn.disabled = userInput.value.trim() === "" || isGenerating;
            
            // Auto resize
            userInput.style.height = "auto";
            userInput.style.height = (userInput.scrollHeight - 10) + "px";
        });

        userInput.addEventListener("keydown", (e) => {
            // Send on Enter (unless shift key is pressed)
            if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (userInput.value.trim() !== "" && !isGenerating) {
                    sendMessage();
                }
            }
        });

        // Select model change
        modelSelector.addEventListener("change", (e) => {
            selectedModel = e.target.value;
            updateActiveLlmBadge();
        });

        // Click suggestion chips
        suggestionChips.forEach(chip => {
            chip.addEventListener("click", () => {
                const query = chip.getAttribute("data-query");
                if (query && !isGenerating) {
                    userInput.value = query;
                    userInput.style.height = "auto";
                    sendBtn.disabled = false;
                    userInput.focus();
                    sendMessage(); // Auto-submit for better UX
                }
            });
        });

        // Clear Chat
        clearChatBtn.addEventListener("click", () => {
            if (confirm("Are you sure you want to clear this conversation?")) {
                clearChat();
            }
        });
    }

    // Health checks and status updates
    async function checkServerStatus() {
        try {
            const res = await fetch("/api/policy");
            if (res.ok) {
                serverStatusBadge.textContent = "Online";
                serverStatusBadge.className = "status-badge status-online";
            } else {
                serverStatusBadge.textContent = "Error";
                serverStatusBadge.className = "status-badge status-offline";
            }
        } catch (err) {
            serverStatusBadge.textContent = "Offline";
            serverStatusBadge.className = "status-badge status-offline";
        }
    }

    function updateActiveLlmBadge() {
        // Shorten model name for display badge
        let modelDisplayName = "Llama 3.1";
        if (selectedModel.includes("llama-3-8b")) {
            modelDisplayName = "Llama 3 Free";
        } else if (selectedModel.includes("gemini")) {
            modelDisplayName = "Gemini Flash";
        } else if (selectedModel.includes("gemma")) {
            modelDisplayName = "Gemma 2 Free";
        }
        activeLlmBadge.textContent = modelDisplayName;
        activeLlmBadge.className = "status-badge status-online";
    }

    // Fetch and display policy document in the sidebar
    async function fetchPolicy() {
        try {
            const res = await fetch("/api/policy");
            const data = await res.json();
            
            if (res.ok && data.policy) {
                policyContent.textContent = data.policy;
                charCountEl.innerHTML = `<i class="fa-solid fa-file-signature"></i> ${data.character_count.toLocaleString()} characters`;
            } else {
                policyContent.innerHTML = `<span class="error-text"><i class="fa-solid fa-triangle-exclamation"></i> Error loading policy content.</span>`;
            }
        } catch (err) {
            console.error("Error fetching policy:", err);
            policyContent.innerHTML = `<span class="error-text"><i class="fa-solid fa-triangle-exclamation"></i> Server connection failed.</span>`;
        }
    }

    // Clear chat helper
    function clearChat() {
        chatMessages.innerHTML = "";
        conversationHistory = [];
        
        // Append default welcome message
        appendMessage("bot", `Hello! Welcome to Sample Bank Customer Support. I have loaded our official **Bank Policy Handbook** and can assist you with opening accounts, rules, cash withdrawals, FD rates, and more. \n\nHow can I help you today?`);
    }

    // Send Message flow
    async function sendMessage() {
        const text = userInput.value.trim();
        if (!text || isGenerating) return;

        // Add user message to UI and history
        appendMessage("user", text);
        conversationHistory.push({ role: "user", content: text });

        // Reset input textarea
        userInput.value = "";
        userInput.style.height = "auto";
        sendBtn.disabled = true;

        // Show typing indicator
        const typingIndicator = showTypingIndicator();
        isGenerating = true;
        setFormDisabled(true);

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    messages: conversationHistory,
                    model: selectedModel
                })
            });

            // Remove typing indicator
            typingIndicator.remove();

            const data = await res.json();
            if (res.ok && data.message) {
                appendMessage("bot", data.message);
                conversationHistory.push({ role: "assistant", content: data.message });
                
                // Show actual model used in connection status if provided
                if (data.model_used) {
                    let shortName = data.model_used.split("/").pop();
                    activeLlmBadge.textContent = shortName;
                }
            } else {
                const errMsg = data.error || "An unknown error occurred while communicating with the server.";
                appendMessage("bot", `❌ **Error:** ${errMsg}`);
            }
        } catch (err) {
            console.error("Chat API error:", err);
            typingIndicator.remove();
            appendMessage("bot", `❌ **Connection Error:** Failed to reach the backend server. Please verify Flask is running.`);
        } finally {
            isGenerating = false;
            setFormDisabled(false);
            userInput.focus();
        }
    }

    // Render message bubble in the viewport
    function appendMessage(sender, text) {
        const wrapper = document.createElement("div");
        wrapper.className = `message-wrapper ${sender}-message animate-slide-up`;

        const avatar = document.createElement("div");
        avatar.className = "message-avatar";
        avatar.innerHTML = sender === "bot" 
            ? `<i class="fa-solid fa-robot"></i>` 
            : `<i class="fa-solid fa-user"></i>`;

        const bubble = document.createElement("div");
        bubble.className = "message-bubble";

        const content = document.createElement("div");
        content.className = "message-content";
        content.innerHTML = sender === "bot" ? formatBotMessage(text) : `<p>${escapeHtml(text)}</p>`;

        const time = document.createElement("span");
        time.className = "message-time";
        
        const now = new Date();
        const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        time.textContent = timeString;

        bubble.appendChild(content);
        bubble.appendChild(time);
        wrapper.appendChild(avatar);
        wrapper.appendChild(bubble);
        
        chatMessages.appendChild(wrapper);
        scrollToBottom();
    }

    // Show typing dots animation
    function showTypingIndicator() {
        const wrapper = document.createElement("div");
        wrapper.className = "message-wrapper bot-message animate-slide-up";

        const avatar = document.createElement("div");
        avatar.className = "message-avatar";
        avatar.innerHTML = `<i class="fa-solid fa-robot"></i>`;

        const bubble = document.createElement("div");
        bubble.className = "message-bubble";

        const content = document.createElement("div");
        content.className = "message-content";
        
        const typing = document.createElement("div");
        typing.className = "typing-indicator";
        typing.innerHTML = `<span></span><span></span><span></span>`;
        
        content.appendChild(typing);
        bubble.appendChild(content);
        wrapper.appendChild(avatar);
        wrapper.appendChild(bubble);

        chatMessages.appendChild(wrapper);
        scrollToBottom();
        return wrapper;
    }

    // Scroll chat window to the bottom
    function scrollToBottom() {
        chatMessages.parentElement.scrollTop = chatMessages.parentElement.scrollHeight;
    }

    // Disable/Enable input controls
    function setFormDisabled(disabled) {
        userInput.disabled = disabled;
        sendBtn.disabled = disabled || userInput.value.trim() === "";
        modelSelector.disabled = disabled;
    }

    // HTML escape utility
    function escapeHtml(text) {
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Format Bot Response to HTML
    function formatBotMessage(text) {
        let formatted = escapeHtml(text);

        // Replace bold tags: **text** -> <strong>text</strong>
        formatted = formatted.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
        
        // Replace single asterisk italic tags: *text* -> <em>text</em>
        formatted = formatted.replace(/\*(.*?)\*/g, "<em>$1</em>");

        // Replace inline code blocks: `code` -> <code>code</code>
        formatted = formatted.replace(/`(.*?)`/g, "<code>$1</code>");

        // Handle list formatting
        const lines = formatted.split("\n");
        let inList = false;
        const resultLines = [];

        for (let line of lines) {
            const trimmed = line.trim();
            
            // Check if it's a list item (starts with •, -, * or number like 1.)
            if (trimmed.startsWith("&bull;") || trimmed.startsWith("•") || trimmed.startsWith("-") || trimmed.startsWith("*")) {
                if (!inList) {
                    resultLines.push("<ul>");
                    inList = true;
                }
                const cleanItem = trimmed.replace(/^(&bull;|•|-|\*)\s*/, "");
                resultLines.push(`<li>${cleanItem}</li>`);
            } else if (/^\d+\.\s+/.test(trimmed)) {
                // Ordered list item
                if (!inList) {
                    resultLines.push("<ol>");
                    inList = true;
                }
                const cleanItem = trimmed.replace(/^\d+\.\s+/, "");
                resultLines.push(`<li>${cleanItem}</li>`);
            } else {
                if (inList) {
                    // Close list
                    const lastOpenTag = resultLines.lastIndexOf("<ul>") > resultLines.lastIndexOf("<ol>") ? "</ul>" : "</ol>";
                    resultLines.push(lastOpenTag);
                    inList = false;
                }
                if (trimmed !== "") {
                    resultLines.push(`<p>${line}</p>`);
                } else {
                    resultLines.push("<br>");
                }
            }
        }

        if (inList) {
            const lastOpenTag = resultLines.lastIndexOf("<ul>") > resultLines.lastIndexOf("<ol>") ? "</ul>" : "</ol>";
            resultLines.push(lastOpenTag);
        }

        // Clean up redundant breaks
        return resultLines.join("\n").replace(/<br>\n<br>/g, "<br>");
    }
});
