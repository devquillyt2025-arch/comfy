"use client";

import { useEffect, useRef, useState } from "react";

interface ChatMessage {
  role: "user" | "assistant" | "error";
  text: string;
}

const STORAGE_KEY = "agent_api_key";

export default function AgentPage() {
  const [apiKey, setApiKey] = useState("");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setApiKey(saved);
    } catch {
      // localStorage unavailable — ignore, key input still works this session
    }
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function saveKey(value: string) {
    setApiKey(value);
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // ignore
    }
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "error", text: data.error ?? `Request failed (${res.status})` },
        ]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", text: data.response }]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "error", text: "Network error — could not reach the agent." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-[#0F172A] text-[#F8FAFC]">
      <header className="flex items-center justify-between gap-3 border-b border-[#475569] px-4 py-3">
        <h1 className="text-sm font-medium tracking-wide">Agent Core — Test Harness</h1>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => saveKey(e.target.value)}
          placeholder="AGENT_API_KEY"
          aria-label="Agent API key"
          className="w-44 rounded-md border border-[#475569] bg-[#272F42] px-3 py-1.5 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#22C55E] focus:outline-none sm:w-56"
        />
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {messages.length === 0 && (
            <p className="text-sm text-[#94A3B8]">
              Enter your AGENT_API_KEY above, then send a message to exercise the agent loop —
              retrieval, tool calls, and logging all run on each turn.
            </p>
          )}

          {messages.map((m, i) => (
            <div
              key={i}
              className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-2.5 text-sm leading-relaxed ${
                m.role === "user"
                  ? "self-end bg-[#1E293B] text-[#F8FAFC]"
                  : m.role === "error"
                    ? "self-start border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]"
                    : "self-start bg-[#272F42] text-[#F8FAFC]"
              }`}
            >
              {m.text}
            </div>
          ))}

          {loading && (
            <div className="self-start rounded-lg bg-[#272F42] px-4 py-2.5 text-sm text-[#94A3B8]">
              Thinking…
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </main>

      <footer className="border-t border-[#475569] px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Message the agent…"
            rows={1}
            aria-label="Message"
            className="min-h-11 flex-1 resize-none rounded-md border border-[#475569] bg-[#272F42] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#22C55E] focus:outline-none"
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            className="min-h-11 cursor-pointer rounded-md bg-[#22C55E] px-4 py-2 text-sm font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#22C55E]/90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Send
          </button>
        </div>
      </footer>
    </div>
  );
}
