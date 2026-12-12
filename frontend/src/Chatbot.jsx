
import { useState, useEffect, useRef } from "react";
import { sendChatMessage } from "./api";

function Chatbot() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hello! I am your AI financial assistant. Ask me anything about your transactions, income, expenses, or balance.",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef(null);

  const suggestedQuestions = [
    "What is my current balance?",
    "What is my total income?",
    "How much did I spend this month?",
    "Which category has my highest spending?",
  ];

  // Automatically scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [messages, loading]);

  // Send question to backend
  async function handleSend(question) {
    const message = question.trim();

    if (!message || loading) return;

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        text: message,
      },
    ]);

    setInput("");
    setLoading(true);

    try {
      const response = await sendChatMessage(message);

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: response.answer,
        },
      ]);
    } catch {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          text: "Sorry, the AI service is temporarily unavailable. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  // Handle form submission
  function handleSubmit(e) {
    e.preventDefault();
    handleSend(input);
  }

  return (
    <section className="chatbot">

      {/* Chatbot Header */}
      <div className="chatbot-header">
        <div className="chatbot-avatar">🤖</div>

        <div>
          <h2>Banking AI Assistant</h2>
          <p>Your intelligent financial assistant</p>
        </div>
      </div>

      {/* Chat Messages */}
      <div
        className="chatbot-messages"
        role="log"
        aria-live="polite"
      >
        {messages.map((message, index) => (
          <div
            key={index}
            className={`chat-message ${message.role}`}
          >
            <div className="message-avatar">
              {message.role === "assistant" ? "🤖" : "👤"}
            </div>

            <div className="message-bubble">
              {message.text}
            </div>
          </div>
        ))}

        {loading && (
          <div className="chat-message assistant">
            <div className="message-avatar">🤖</div>

            <div className="message-bubble">
              Analyzing your financial data...
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Questions */}
      <div className="suggested-questions">
        <p>Suggested Questions</p>

        <div className="question-buttons">
          {suggestedQuestions.map((question) => (
            <button
              key={question}
              type="button"
              disabled={loading}
              onClick={() => handleSend(question)}
            >
              {question}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Input */}
      <form
        className="chatbot-input"
        onSubmit={handleSubmit}
      >
        <input
          type="text"
          placeholder="Ask about your finances..."
          aria-label="Ask about your finances"
          value={input}
          maxLength={1000}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
        >
          {loading ? "Sending..." : "Send ➤"}
        </button>
      </form>

      <p className="chatbot-disclaimer">
        AI-generated answers may contain mistakes.
        Always verify important financial information.
      </p>

    </section>
  );
}

export default Chatbot;
