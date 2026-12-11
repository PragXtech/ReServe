import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Mic, MicOff, Volume2, VolumeX, X } from 'lucide-react';
import { useReServe } from '../../context/ReServeContext';
import type { UserRole } from '../../types/reserve';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const ROLE_PROMPTS: Record<UserRole | 'guest', string[]> = {
  guest: ['Find nearby NGOs', 'Check donation status', 'How does matching work?'],
  donor: ['Find nearby NGOs', 'Check donation status', 'Estimate plates for 25 kg biryani'],
  ngo: ['Match 200 plates tonight', 'Check runner ETA', 'Verify food safety window'],
  delivery: ['Fastest pickup checklist', 'Summarize my earnings', 'Handover OTP process'],
  buyer: ['Show late-night offers', 'Check my 15-order reward', 'Track my active order'],
};

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function ReServeAIAssistant({
  roleOverride,
  compact = false,
  onClose,
}: {
  roleOverride?: UserRole | 'guest';
  compact?: boolean;
  onClose?: () => void;
}) {
  const { currentUser, donations, deliveries, sellListings, orders, ngos } = useReServe();
  const activeRole = roleOverride || currentUser?.role || 'guest';
  const prompts = ROLE_PROMPTS[activeRole];

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'How can I help you today? Ask by typing or tap the microphone for voice assistance.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const buildContextSummary = () => {
    const activeDonations = donations.filter((d) => d.status !== 'Completed').length;
    const totalPlatesListed = donations.reduce((s, d) => s + d.estimatedPlates, 0);
    const activeDeliveries = deliveries.filter(
      (d) => d.status !== 'Handed Over' && d.status !== 'Rejected',
    ).length;
    const lateNightCount = sellListings.filter((s) => s.isLateNightOffer).length;
    const buyerMilestone = currentUser?.lateNightOrdersCount ?? 0;
    return [
      `User: ${currentUser?.name || 'Guest'} (${activeRole})`,
      `Active surplus donations: ${activeDonations} (Total plates: ${totalPlatesListed})`,
      `Nearby NGOs: ${ngos.slice(0, 3).map((n) => `${n.name} (${n.location})`).join('; ') || 'None loaded'}`,
      `Active deliveries: ${activeDeliveries}`,
      `Late-night discounted offers available: ${lateNightCount}`,
      `Buyer active orders: ${orders.filter((o) => o.status !== 'Delivered').length}, Late-night milestone: ${buyerMilestone}/15`,
    ].join('\n');
  };

  const speakText = (text: string) => {
    if (!voiceOutput || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.02;
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || loading) return;

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, sender: 'user', text: query };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: query,
          role: activeRole,
          contextSummary: buildContextSummary(),
          history: messages.slice(-6).map((m) => ({ sender: m.sender, text: m.text })),
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        source?: 'gemini' | 'fallback';
        fallbackReason?: string;
        error?: string;
      };
      if (!response.ok || !data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            sender: 'assistant',
            text:
              data.error ||
              'Unable to reach ReServe AI right now. Please check server secrets or try again.',
            isError: true,
          },
        ]);
      } else {
        const replyText =
          data.source === 'fallback'
            ? `${data.reply}${data.fallbackReason ? ` (${data.fallbackReason})` : ''}`
            : data.reply;
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, sender: 'assistant', text: replyText },
        ]);
        speakText(data.reply);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: 'assistant',
          text: 'Network error contacting the ReServe AI Assistant endpoint. Please retry shortly.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!RecognitionCtor) {
      setMessages((prev) => [
        ...prev,
        {
          id: `v-${Date.now()}`,
          sender: 'assistant',
          text: 'Voice recognition is not supported in this browser. You can type your request below.',
          isError: true,
        },
      ]);
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  return (
    <div
      className={`reserve-card rounded-2xl p-4 flex flex-col justify-between ${
        compact ? 'h-full min-h-[255px]' : 'min-h-[340px]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-full reserve-accent-bg text-white flex items-center justify-center text-xs font-display font-bold shrink-0">
            R
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
              ReServe AI Assistant
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Voice &amp; Operations Helper
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setVoiceOutput((v) => !v)}
            title={voiceOutput ? 'Mute spoken replies' : 'Speak assistant replies aloud'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Toggle voice output"
          >
            {voiceOutput ? (
              <Volume2 className="w-4 h-4 text-emerald-700" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Close assistant"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div
        ref={scrollRef}
        className={`flex-1 overflow-y-auto py-3 space-y-2.5 ${
          compact ? 'max-h-[155px]' : 'max-h-[230px]'
        }`}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                msg.sender === 'user'
                  ? 'reserve-accent-bg text-white'
                  : msg.isError
                    ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800'
                    : 'bg-[#F3F7F4] dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {messages.length === 1 && !loading && (
          <div className="flex flex-col items-end gap-1.5 pt-1">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="text-xs px-3 py-1.5 rounded-lg bg-[#F1F6F3] dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200 border border-slate-200/70 dark:border-slate-700 transition-colors cursor-pointer text-right"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-xl px-3 py-2 text-xs bg-[#F3F7F4] dark:bg-slate-800 text-slate-500">
              Thinking...
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
            listening
              ? 'bg-rose-600 text-white'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700'
          }`}
          title={listening ? 'Stop voice capture' : 'Speak to ReServe AI'}
          aria-label="Voice input"
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={listening ? 'Listening...' : 'Ask anything...'}
          className="flex-1 min-w-0 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="p-2 rounded-lg reserve-accent-strong-bg text-white hover:opacity-95 disabled:opacity-45 transition-opacity cursor-pointer shrink-0"
          aria-label="Send message"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
