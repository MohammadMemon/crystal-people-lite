'use client';

import { useEffect, useRef, useState } from 'react';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface ChatWidgetProps {
  role: 'manager' | 'employee';
  userName: string;
  month?: string;
  context: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const QUICK_PROMPTS: Record<'manager' | 'employee', string[]> = {
  manager: [
    'Who needs attention this month?',
    'Compare this month vs last month',
    'Draft 1-on-1 talking points',
  ],
  employee: [
    'Summarize my strengths',
    'What should I focus on next?',
    'How is my attendance trending?',
  ],
};

// ponytail: ephemeral session chat, persist to Supabase only if multi-session history is needed
export default function ChatWidget({
  role,
  userName,
  month,
  context,
  open: controlledOpen,
  onOpenChange,
}: ChatWidgetProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  };
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, loading]);

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || loading) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'chat',
          role,
          userName,
          month,
          context,
          messages: nextMessages,
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        setError(data.error ?? 'Could not get a reply.');
      } else {
        setMessages((prev) => [...prev, { role: 'assistant', text: data.text! }]);
      }
    } catch {
      setError('Network error while contacting assistant.');
    } finally {
      setLoading(false);
    }
  }

  if (isControlled && !open) return null;

  return (
    <div className={isControlled ? 'fixed top-16 right-4 z-50 sm:right-6' : 'fixed bottom-5 right-5 z-40'}>
      {open ? (
        <div className="flex h-[480px] w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-white shadow-xl sm:w-[360px]">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#0F766E] px-4 py-3 text-white">
            <div>
              <p className="text-sm font-semibold leading-tight">Crystal Assistant</p>
              <p className="text-[11px] text-teal-100">
                Grounded in your {role === 'manager' ? 'team' : 'personal'} check-ins
              </p>
            </div>
            <div className="flex items-center gap-1">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                  }}
                  className="rounded px-2 py-1 text-[11px] text-teal-100 hover:bg-white/10 hover:text-white"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="rounded p-1 text-teal-100 hover:bg-white/10 hover:text-white"
              >
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                </svg>
              </button>
            </div>
          </div>

          <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto bg-[#F8F8F7] p-3.5">
            {messages.length === 0 ? (
              <div className="space-y-3 pt-2">
                <p className="text-xs leading-relaxed text-slate-600">
                  Ask anything about {role === 'manager' ? 'team scores, drops, or 1-on-1 prep' : 'your scores, trends, or next focus'}.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS[role].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="rounded-full border border-[#E2E8F0] bg-white px-2.5 py-1 text-left text-xs text-slate-700 transition hover:border-[#0F766E] hover:text-[#0F766E]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#0F766E] text-white'
                        : 'border border-[#E2E8F0] bg-white text-slate-800'
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs text-slate-400">
                  Thinking…
                </div>
              </div>
            )}

            {error && (
              <p className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                {error}
              </p>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex items-center gap-2 border-t border-slate-100 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about check-ins…"
              className="flex-1 rounded-md border border-[#E2E8F0] bg-[#F8F8F7] px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F766E] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-md bg-[#0F766E] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#115E59] disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[#0F766E] px-4 py-2.5 text-sm font-medium text-white shadow-lg transition hover:bg-[#115E59]"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M10 2c-4.418 0-8 3.134-8 7 0 1.88.85 3.588 2.238 4.844l-.657 2.628a.75.75 0 00.985.887l2.927-1.097A8.93 8.93 0 0010 16c4.418 0 8-3.134 8-7s-3.582-7-8-7z"
              clipRule="evenodd"
            />
          </svg>
          Ask about {role === 'manager' ? 'team' : 'reviews'}
        </button>
      )}
    </div>
  );
}
