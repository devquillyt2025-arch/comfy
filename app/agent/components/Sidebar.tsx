"use client";

import UsagePanel from "./UsagePanel";
import type { Conversation, Usage } from "../types";

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  usage: Usage | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onOpenSettings: () => void;
}

export default function Sidebar({
  conversations,
  activeConversationId,
  usage,
  onSelect,
  onNewChat,
  onDelete,
  onOpenSettings,
}: SidebarProps) {
  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-[#1E293B] bg-[#0B1220]">
      <UsagePanel usage={usage} />

      <div className="p-3">
        <button
          onClick={onNewChat}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[#475569] bg-[#1E293B] px-3 py-2 text-sm font-medium text-[#F8FAFC] transition-colors hover:bg-[#272F42]"
        >
          + New chat
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-2">
        {conversations.length === 0 && (
          <p className="px-2 py-4 text-xs text-[#64748B]">No conversations yet.</p>
        )}
        {conversations.map((c) => (
          <div
            key={c.id}
            className={`group mb-1 flex items-center gap-1 rounded-md px-2 py-2 text-sm ${
              c.id === activeConversationId
                ? "bg-[#1E293B] text-[#F8FAFC]"
                : "text-[#94A3B8] hover:bg-[#131B2E] hover:text-[#F8FAFC]"
            }`}
          >
            <button
              onClick={() => onSelect(c.id)}
              className="flex min-w-0 flex-1 cursor-pointer flex-col items-start text-left"
            >
              <span className="w-full truncate">{c.title}</span>
              <span className="text-[11px] text-[#64748B]">{formatRelativeTime(c.updated_at)}</span>
            </button>
            <button
              onClick={() => onDelete(c.id)}
              aria-label={`Delete ${c.title}`}
              title="Delete conversation"
              className="cursor-pointer rounded px-1.5 py-1 text-[#64748B] opacity-0 transition-opacity hover:bg-[#EF4444]/10 hover:text-[#FCA5A5] group-hover:opacity-100"
            >
              ✕
            </button>
          </div>
        ))}
      </nav>

      <div className="border-t border-[#1E293B] p-3">
        <button
          onClick={onOpenSettings}
          className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-sm text-[#94A3B8] transition-colors hover:bg-[#1E293B] hover:text-[#F8FAFC]"
        >
          ⚙ Settings
        </button>
      </div>
    </aside>
  );
}
