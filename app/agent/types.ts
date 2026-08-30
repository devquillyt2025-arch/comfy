export interface Conversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id?: string;
  role: "user" | "assistant" | "error";
  text: string;
  inputTokens?: number | null;
  outputTokens?: number | null;
}

export interface DailyUsage {
  date: string;
  inputTokens: number;
  outputTokens: number;
}

export interface Usage {
  totalInputTokens: number;
  totalOutputTokens: number;
  daily: DailyUsage[];
}
