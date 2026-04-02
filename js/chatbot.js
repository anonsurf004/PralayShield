// ============================================================
// PralayShield — AI Emergency Assistant Chatbot
// OpenAI-powered emergency response assistant
// ============================================================

const Chatbot = (() => {
  let isOpen = false;
  let history = [];
  let isTyping = false;

  // ── Initial greeting ──────────────────────────────────────
  const GREETING = `🛡️ **Namaste! I'm PRALAY-AI**, your intelligent disaster management assistant for India.

I can help you with:
- 🌊 **Flood & cyclone** emergency protocols
- 🪨 **Earthquake** response and safety guidelines  
- 🔥 **Fire & industrial** hazard management
- 🌡️ **Heatwave & drought** advisories
- 📡 **Real-time sensor** data interpretation
- 🚑 **Emergency contacts** and resource coordination

Ask me anything about disaster management or current alerts!`;

  // ── Toggle Panel ──────────────────────────────────────────
  function togglePanel() {
    const panel = document.getElementById("chatbot-panel");
    if (!panel) return;
    isOpen = !isOpen;
    if (isOpen) {
      panel.classList.add("open");
      setTimeout(() => document.getElementById("chatbot-input")?.focus(), 300);
    } else {
      panel.classList.remove("open");
    }
  }

  // ── Add Message to UI ─────────────────────────────────────
  function addMessage(role, content) {
    const container = document.getElementById("chatbot-messages");
    if (!container) return;

    const now = new Date();
    const timeStr = now.getHours().toString().padStart(2, "0") + ":" + now.getMinutes().toString().padStart(2, "0");

    const msgEl = document.createElement("div");
    msgEl.className = `chat-msg ${role}`;

    // Convert simple markdown to HTML
    const formatted = content
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br>");

    if (role === "ai") {
      msgEl.innerHTML = `
        <div>
          <div class="chat-sender">PRALAY-AI</div>
          <div class="chat-bubble">${formatted}</div>
          <div class="chat-time">${timeStr}</div>
        </div>
      `;
    } else {
      msgEl.innerHTML = `
        <div>
          <div class="chat-sender" style="text-align:right;">You</div>
          <div class="chat-bubble">${formatted}</div>
          <div class="chat-time">${timeStr}</div>
        </div>
      `;
    }

    container.appendChild(msgEl);
    container.scrollTop = container.scrollHeight;

    // Add to history
    history.push({ role: role === "ai" ? "assistant" : "user", content });
  }

  // ── Show/Hide Typing Indicator ────────────────────────────
  function showTyping() {
    const container = document.getElementById("chatbot-messages");
    if (!container) return;

    const typingEl = document.createElement("div");
    typingEl.className = "chat-msg ai";
    typingEl.id = "typing-indicator";
    typingEl.innerHTML = `
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    `;
    container.appendChild(typingEl);
    container.scrollTop = container.scrollHeight;
  }

  function hideTyping() {
    const el = document.getElementById("typing-indicator");
    if (el) el.remove();
  }

  // ── Send Message ──────────────────────────────────────────
  async function sendMessage(text) {
    const input = document.getElementById("chatbot-input");
    const msg = (text || input?.value || "").trim();
    if (!msg || isTyping) return;

    if (input) input.value = "";
    addMessage("user", msg);
    isTyping = true;
    showTyping();

    // Simulate thinking delay
    const delay = 800 + Math.random() * 600;
    await new Promise(r => setTimeout(r, delay));

    try {
      const response = await API.fetchAIResponse(msg, history.slice(-8));
      hideTyping();
      addMessage("ai", response);
    } catch (e) {
      hideTyping();
      addMessage("ai", "⚠️ I'm experiencing connectivity issues. Please check emergency contacts:\n\n**National Emergency: 112**\nNDMA Helpline: 1078\nFire: 101 | Police: 100 | Ambulance: 108");
    }

    isTyping = false;
  }

  // ── Quick Action ──────────────────────────────────────────
  function sendQuickMessage(msg) {
    sendMessage(msg);
  }

  // ── Clear Chat ────────────────────────────────────────────
  function clearChat() {
    const container = document.getElementById("chatbot-messages");
    if (container) container.innerHTML = "";
    history = [];
    // Re-add greeting
    setTimeout(() => addMessage("ai", GREETING), 100);
  }

  // ── Handle Enter Key ──────────────────────────────────────
  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  // ── Init ──────────────────────────────────────────────────
  function init() {
    // Bind events
    const fab = document.getElementById("chatbot-fab");
    if (fab) fab.addEventListener("click", togglePanel);

    const closeBtn = document.getElementById("chatbot-close");
    if (closeBtn) closeBtn.addEventListener("click", togglePanel);

    const sendBtn = document.getElementById("chatbot-send");
    if (sendBtn) sendBtn.addEventListener("click", () => sendMessage());

    const inputEl = document.getElementById("chatbot-input");
    if (inputEl) inputEl.addEventListener("keydown", handleKeyDown);

    // Initial greeting after a short delay
    setTimeout(() => addMessage("ai", GREETING), 600);
  }

  return { init, togglePanel, sendMessage, sendQuickMessage, clearChat };
})();
