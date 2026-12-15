import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { Lang } from '../lib/i18n';
import { getSubscriptionStatus, PRIMARY_DESK_CATALOG, ADDON_CATALOG } from '../lib/pricing-and-districts';

interface ChatMessageRow {
  id: number | string;
  tier: 'public' | 'premium';
  language: string;
  role: 'user' | 'assistant' | string;
  messageText: string;
  isOffScope: boolean;
  createdAt?: string;
}

interface ChatbotWidgetProps {
  tier: 'public' | 'premium';
  onRequestAuth?: () => void;
}

const COPY: Record<
  Lang,
  {
    publicName: string;
    proName: string;
    publicSub: string;
    proSub: string;
    publicGreeting: string;
    proGreeting: (modules: string[]) => string;
    proNoModuleNotice: string;
    placeholder: string;
    offScopeBadge: string;
    clearBtn: string;
    sendAria: string;
    signInPrompt: string;
    signInBtn: string;
    thinking: string;
  }
> = {
  en: {
    publicName: 'Neethi AI',
    proName: 'Neethi AI Pro',
    publicSub: '12 Public Legal Areas, Public Process & Settings',
    proSub: 'Subscribed Premium Modules, Public Tier & Neethi Process',
    publicGreeting:
      'Ask concise questions on the 12 Sri Lankan Public Tier legal areas, the 8-step Public process, or General Settings. Answers are summarized in clear key points.',
    proGreeting: (modules) =>
      `Neethi AI Pro is active for your subscribed modules (${modules.join(', ')}), plus all 12 Public Tier areas and Neethi settings. Replies stay concise with key points.`,
    proNoModuleNotice:
      'No active Premium desk or add-on is subscribed yet. Neethi AI Pro can assist with Public Tier areas and subscription setup until you activate a module.',
    placeholder: 'Ask a concise question...',
    offScopeBadge: 'Caution - Outside Permitted Scope',
    clearBtn: 'Clear Chat',
    sendAria: 'Send question',
    signInPrompt: 'Sign in to ask Neethi AI and save your scoped assistant conversation.',
    signInBtn: 'Sign In to Chat',
    thinking: 'Summarizing key points...',
  },
  si: {
    publicName: 'Neethi AI',
    proName: 'Neethi AI Pro',
    publicSub: 'මහජන නීති අංශ 12, ක්‍රියාවලිය සහ සැකසුම්',
    proSub: 'දායක වූ Premium අංශ, මහජන අංශය සහ Neethi ක්‍රියාවලිය',
    publicGreeting:
      'ශ්‍රී ලංකාවේ මහජන නීති අංශ 12, පියවර 8 ක්‍රියාවලිය හෝ සාමාන්‍ය සැකසුම් පිළිබඳ කෙටි ප්‍රශ්න අසන්න. පිළිතුරු ප්‍රධාන කරුණු සාරාංශයකින් ලබා දේ.',
    proGreeting: (modules) =>
      `ඔබ දායක වූ Premium අංශ (${modules.join(', ')}), මහජන නීති අංශ 12 සහ Neethi ක්‍රියාවලිය සඳහා Neethi AI Pro සූදානම්ය. පිළිතුරු කෙටි කරුණු ලෙස ලැබේ.`,
    proNoModuleNotice:
      'තවමත් සක්‍රීය Premium අංශයකට දායක වී නොමැත. මොඩියුලයක් සක්‍රීය කරන තෙක් මහජන අංශය සහ දායකත්ව විමසීම් සඳහා සහාය වේ.',
    placeholder: 'කෙටි ප්‍රශ්නයක් අසන්න...',
    offScopeBadge: 'අවවාදයයි - අදාළ විෂය පථයෙන් බැහැරයි',
    clearBtn: 'මකන්න',
    sendAria: 'ප්‍රශ්නය යවන්න',
    signInPrompt: 'Neethi AI සමඟ කතාබස් කිරීමට සහ සංවාද සුරැකීමට පිවිසෙන්න.',
    signInBtn: 'පිවිසෙන්න',
    thinking: 'ප්‍රධාන කරුණු සාරාංශ කරමින්...',
  },
  ta: {
    publicName: 'Neethi AI',
    proName: 'Neethi AI Pro',
    publicSub: '12 பொதுச் சட்டப் பிரிவுகள், செயல்முறை & அமைப்புகள்',
    proSub: 'சந்தா பெற்ற Premium பிரிவுகள், பொதுப் பிரிவு & Neethi செயல்முறை',
    publicGreeting:
      'இலங்கையின் 12 பொதுச் சட்டப் பிரிவுகள், 8-படி செயல்முறை அல்லது பொது அமைப்புகள் குறித்து சுருக்கமாகக் கேளுங்கள். பதில்கள் முக்கிய குறிப்புகளாக வழங்கப்படும்.',
    proGreeting: (modules) =>
      `நீங்கள் சந்தா பெற்ற Premium பிரிவுகள் (${modules.join(', ')}), 12 பொதுப் பிரிவுகள் மற்றும் Neethi அமைப்புகளுக்கு Neethi AI Pro தயாராக உள்ளது. பதில்கள் சுருக்கமான குறிப்புகளாக இருக்கும்.`,
    proNoModuleNotice:
      'செயலில் உள்ள Premium சந்தா இன்னும் இல்லை. பிரிவை இயக்கும் வரை பொதுப் பிரிவு மற்றும் சந்தா விவரங்களுக்கு உதவ முடியும்.',
    placeholder: 'சுருக்கமான கேள்வியைக் கேளுங்கள்...',
    offScopeBadge: 'எச்சரிக்கை - அனுமதிக்கப்பட்ட வரம்புக்கு அப்பாற்பட்டது',
    clearBtn: 'அழி',
    sendAria: 'கேள்வியை அனுப்பு',
    signInPrompt: 'Neethi AI உடன் உரையாட மற்றும் வரலாற்றைச் சேமிக்க உள்நுழையவும்.',
    signInBtn: 'உள்நுழையவும்',
    thinking: 'முக்கிய குறிப்புகள் தொகுக்கப்படுகின்றன...',
  },
};

export const ChatbotWidget: React.FC<ChatbotWidgetProps> = ({ tier, onRequestAuth }) => {
  const { lang, isAuthenticated, profile, apiFetch } = useApp();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const copy = COPY[lang] || COPY.en;
  const subStatus = getSubscriptionStatus(profile || {});
  const subscribedLabels = subStatus.isEntitled
    ? [
        ...subStatus.activeDesks.map(
          (id) => PRIMARY_DESK_CATALOG.find((d) => d.id === id)?.nameEn || id
        ),
        ...subStatus.activeAddons.map(
          (id) => ADDON_CATALOG.find((a) => a.id === id)?.nameEn || id
        ),
      ]
    : [];

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) {
      setMessages([]);
      return;
    }
    setLoadingHistory(true);
    try {
      const rows = await apiFetch<ChatMessageRow[]>(`/api/assistant/history?tier=${tier}`);
      setMessages(Array.isArray(rows) ? rows : []);
    } catch {
      // ignore initial history load failures
    } finally {
      setLoadingHistory(false);
    }
  }, [apiFetch, isAuthenticated, tier]);

  useEffect(() => {
    if (open) {
      loadHistory();
    }
  }, [open, tier, loadHistory]);

  useEffect(() => {
    if (open && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, sending]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = input.trim();
    if (!q || sending) return;
    if (!isAuthenticated) {
      onRequestAuth?.();
      return;
    }

    setError(null);
    setSending(true);
    const optimisticId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: optimisticId,
        tier,
        language: lang,
        role: 'user',
        messageText: q,
        isOffScope: false,
      },
    ]);
    setInput('');

    try {
      const data = await apiFetch<{
        userMessage: ChatMessageRow;
        assistantMessage: ChatMessageRow;
        isOffScope: boolean;
      }>('/api/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({ tier, question: q, language: lang }),
      });

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        data.userMessage,
        data.assistantMessage,
      ]);
    } catch (err: unknown) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setInput(q);
      setError(err instanceof Error ? err.message : 'Unable to reach assistant.');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    if (!isAuthenticated) return;
    try {
      await apiFetch(`/api/assistant/history?tier=${tier}`, { method: 'DELETE' });
      setMessages([]);
      setError(null);
    } catch {
      // ignore
    }
  };

  const assistantTitle = tier === 'premium' ? copy.proName : copy.publicName;
  const assistantSub = tier === 'premium' ? copy.proSub : copy.publicSub;
  const greetingText =
    tier === 'premium'
      ? subscribedLabels.length > 0
        ? copy.proGreeting(subscribedLabels)
        : copy.proNoModuleNotice
      : copy.publicGreeting;

  return (
    <div className="fixed right-3 sm:right-5 bottom-20 md:bottom-5 z-40 flex flex-col items-end">
      {open && (
        <div
          role="dialog"
          aria-label={assistantTitle}
          className="mb-3 w-[min(94vw,400px)] max-h-[72vh] flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 shadow-2xl overflow-hidden"
        >
          {/* Chatroom Header */}
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-950 dark:bg-zinc-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                {tier === 'premium' ? (
                  <Sparkles className="h-4 w-4 text-amber-300" />
                ) : (
                  <Bot className="h-4 w-4 text-white" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold tracking-tight truncate">{assistantTitle}</span>
                  <span className="rounded bg-white/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                    {lang.toUpperCase()}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-300 truncate">{assistantSub}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  title={copy.clearBtn}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close assistant"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Chat Body */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 bg-zinc-50/70 dark:bg-zinc-950">
            {/* Scope Greeting */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
              <div className="font-bold text-zinc-950 dark:text-white mb-1">{assistantTitle}</div>
              <p>{greetingText}</p>
            </div>

            {!isAuthenticated ? (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-center space-y-3">
                <p className="text-xs text-zinc-600 dark:text-zinc-400">{copy.signInPrompt}</p>
                {onRequestAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onRequestAuth();
                    }}
                    className="min-h-[44px] w-full rounded-xl bg-zinc-950 dark:bg-white px-4 py-2 text-xs font-bold text-white dark:text-zinc-950"
                  >
                    {copy.signInBtn}
                  </button>
                )}
              </div>
            ) : loadingHistory ? (
              <div className="flex items-center justify-center py-6 text-xs text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                <span>...</span>
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.role === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 rounded-br-sm'
                          : m.isOffScope
                            ? 'border border-amber-300 dark:border-amber-700/80 bg-amber-50/90 dark:bg-amber-950/30 text-amber-950 dark:text-amber-100 rounded-bl-sm'
                            : 'border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 rounded-bl-sm'
                      }`}
                    >
                      {!isUser && m.isOffScope && (
                        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>{copy.offScopeBadge}</span>
                        </div>
                      )}
                      <div>{m.messageText}</div>
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{copy.thinking}</span>
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Input Row */}
          {isAuthenticated && (
            <form
              onSubmit={handleSend}
              className="flex items-center gap-2 border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={copy.placeholder}
                disabled={sending}
                className="min-h-[44px] flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 text-xs text-zinc-950 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label={copy.sendAria}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 disabled:opacity-40 transition-opacity"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={assistantTitle}
        className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-zinc-800 dark:border-zinc-200 bg-zinc-950 dark:bg-white px-4 py-2.5 text-xs font-bold text-white dark:text-zinc-950 shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-transform"
      >
        {open ? (
          <X className="h-4 w-4 shrink-0" />
        ) : tier === 'premium' ? (
          <Sparkles className="h-4 w-4 shrink-0 text-amber-300 dark:text-amber-600" />
        ) : (
          <Bot className="h-4 w-4 shrink-0" />
        )}
        <span>{assistantTitle}</span>
      </button>
    </div>
  );
};
