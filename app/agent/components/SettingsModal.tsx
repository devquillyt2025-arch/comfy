"use client";

import { useState } from "react";

interface SettingsModalProps {
  apiKey: string;
  onSave: (key: string) => void;
  onClose: () => void;
}

export default function SettingsModal({ apiKey, onSave, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState(apiKey);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border border-[#475569] bg-[#0F172A] p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="cursor-pointer rounded px-1.5 py-1 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F8FAFC]"
          >
            ✕
          </button>
        </div>

        <label className="mb-1 block text-xs font-medium text-[#94A3B8]">Agent API key</label>
        <input
          type="password"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="AGENT_API_KEY"
          className="mb-4 w-full rounded-md border border-[#475569] bg-[#272F42] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#64748B] focus:border-[#22C55E] focus:outline-none"
        />

        <div className="mb-5 rounded-md border border-[#1E293B] bg-[#131B2E] px-3 py-2 text-xs text-[#94A3B8]">
          <div className="flex justify-between py-0.5">
            <span>Model</span>
            <span className="text-[#F8FAFC]">claude-sonnet-5</span>
          </div>
        </div>

        <button
          onClick={() => {
            onSave(draft);
            onClose();
          }}
          className="w-full cursor-pointer rounded-md bg-[#22C55E] px-4 py-2 text-sm font-medium text-[#0F172A] transition-colors hover:bg-[#22C55E]/90"
        >
          Save
        </button>
      </div>
    </div>
  );
}
