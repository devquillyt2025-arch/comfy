"use client";

import { useEffect, useRef, useState } from "react";
import Sidebar from "./components/Sidebar";
import SettingsModal from "./components/SettingsModal";
import type { ChatMessage, Conversation, Usage } from "./types";

const STORAGE_KEY = "agent_api_key";

export default function AgentPage() {
  const [apiKey, setApiKey] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setApiKey(saved);
      else setSettingsOpen(true);
    } catch {
      // localStorage unavailable — ignore, key input still works this session
    }
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (apiKey) {
      loadConversations();
      loadUsage();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  function saveKey(value: string) {
    setApiKey(value);
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // ignore
    }
  }

  async function loadConversations() {
    const res = await fetch("/api/agent/conversations", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    setConversations(data.conversations ?? []);
  }

  async function loadUsage() {
    const res = await fetch("/api/agent/usage", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    setUsage(data);
  }

  async function selectConversation(id: string) {
    setActiveConversationId(id);
    setLoading(true);
    try {
      const res = await fetch(`/api/agent/conversations/${id}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages([{ role: "error", text: data.error ?? "Failed to load conversation." }]);
        return;
      }
      setMessages(
        (data.messages as Array<{ role: ChatMessage["role"]; content: string; input_tokens: number | null; output_tokens: number | null }>).map(
          (m) => ({
            role: m.role,
            text: m.content,
            inputTokens: m.input_tokens,
            outputTokens: m.output_tokens,
          })
        )
      );
    } finally {
      setLoading(false);
    }
  }

  function newChat() {
    setActiveConversationId(null);
    setMessages([]);
  }

  async function deleteConversation(id: string) {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (id === activeConversationId) newChat();
    await fetch(`/api/agent/conversations/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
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
        body: JSON.stringify({ message: text, conversationId: activeConversationId }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          { role: "error", text: data.error ?? `Request failed (${res.status})` },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: data.response,
            inputTokens: data.usage?.inputTokens,
            outputTokens: data.usage?.outputTokens,
          },
        ]);
        const isNewConversation = !activeConversationId;
        setActiveConversationId(data.conversationId);
        if (isNewConversation) loadConversations();
        else
          setConversations((prev) =>
            prev.map((c) => (c.id === data.conversationId ? { ...c, updated_at: new Date().toISOString() } : c))
          );
        loadUsage();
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

  const activeTitle = conversations.find((c) => c.id === activeConversationId)?.title ?? "New chat";
  const totalTokens = messages.reduce(
    (sum, m) => sum + (m.inputTokens ?? 0) + (m.outputTokens ?? 0),
    0
  );

  return (
    <div className="flex h-dvh bg-[#0F172A] text-[#F8FAFC]">
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        usage={usage}
        onSelect={selectConversation}
        onNewChat={newChat}
        onDelete={deleteConversation}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-[#1E293B] px-4 py-3">
          <h1 className="truncate text-sm font-medium tracking-wide">{activeTitle}</h1>
          {totalTokens > 0 && (
            <span className="shrink-0 rounded-full border border-[#475569] bg-[#1E293B] px-2.5 py-1 text-[11px] text-[#94A3B8]">
              {totalTokens.toLocaleString()} tokens
            </span>
          )}
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6">
          <div className="mx-auto flex max-w-2xl flex-col gap-4">
            {messages.length === 0 && (
              <p className="text-sm text-[#94A3B8]">
                {apiKey
                  ? "Send a message to exercise the agent loop — retrieval, tool calls, and logging all run on each turn."
                  : "Open Settings and add your AGENT_API_KEY to get started."}
              </p>
            )}

            {messages.map((m, i) => (
              <div
                key={m.id ?? i}
                className={`flex max-w-[85%] flex-col gap-1 ${
                  m.role === "user" ? "self-end items-end" : "self-start items-start"
                }`}
              >
                <div
                  className={`whitespace-pre-wrap rounded-lg px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#1E293B] text-[#F8FAFC]"
                      : m.role === "error"
                        ? "border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]"
                        : "bg-[#272F42] text-[#F8FAFC]"
                  }`}
                >
                  {m.text}
                </div>
                {(m.inputTokens || m.outputTokens) && (
                  <span className="px-1 text-[11px] text-[#64748B]">
                    {m.inputTokens ?? 0} in · {m.outputTokens ?? 0} out
                  </span>
                )}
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

        <footer className="border-t border-[#1E293B] px-4 py-3">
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

      {settingsOpen && (
        <SettingsModal apiKey={apiKey} onSave={saveKey} onClose={() => setSettingsOpen(false)} />
      )}
    </div>
  );
}
