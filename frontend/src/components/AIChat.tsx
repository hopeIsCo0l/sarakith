'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MessageCircle, X, Send, Zap, Bot, User, ArrowRight, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { WHATSAPP_LINK, PRIMARY_PHONE } from '@/lib/constants';
import { parseLoad } from '@/lib/loadParser';
import { APPLIANCE_HINTS, buildRecommendation } from '@/lib/assistantReply';

interface Message {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  options?: string[];
}

type Stage = 'greeting' | 'intent' | 'wattage' | 'appliances' | 'summary' | 'free';

/** Loads above this need an engineer rather than a quick estimate. */
const MAX_CHAT_WATTS = 100_000;

const INITIAL_MESSAGES: Message[] = [
  {
    id: '1',
    role: 'assistant',
    content:
      "Hi! I'm Sara AI — your solar assistant. Tell me what you're looking for and I'll help size a system or point you to the right equipment.",
    options: [
      'Home solar system',
      'Business / commercial',
      'Specific product (panel, inverter, battery)',
      'Just need a size estimate',
    ],
  },
];

export const AIChat: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [stage, setStage] = useState<Stage>('greeting');
  const [intent, setIntent] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const openChat = useCallback(() => setIsOpen(true), []);

  useEffect(() => {
    const handler = () => openChat();
    window.addEventListener('open-ai-chat', handler);
    return () => window.removeEventListener('open-ai-chat', handler);
  }, [openChat]);

  useEffect(() => {
    if (isOpen && listRef.current) {
      // Show a long reply from its first line; short ones still land at the bottom.
      const list = listRef.current;
      const last = list.lastElementChild;
      if (last) {
        list.scrollTop += last.getBoundingClientRect().top - list.getBoundingClientRect().top - 12;
      }
    }
  }, [messages, isOpen, isTyping]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  const pushAssistant = (content: string, options?: string[]) => {
    setIsTyping(true);
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: String(Date.now()) + Math.random(),
          role: 'assistant',
          content,
          options,
        },
      ]);
      setIsTyping(false);
    }, 450 + Math.random() * 350);
  };

  const handleUserText = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    setMessages((prev) => [
      ...prev,
      { id: String(Date.now()), role: 'user', content: trimmed },
    ]);
    setInput('');

    const lower = trimmed.toLowerCase();

    // A load can be typed at any point. Outside the sizing step, one appliance mentioned
    // without a wattage ("do you sell pumps?") is not treated as a sizing request.
    const load = parseLoad(trimmed);
    const isSizingStep = stage === 'wattage' || stage === 'appliances';
    if (
      load &&
      (isSizingStep ||
        load.kind === 'total' ||
        load.items.length > 1 ||
        !load.items[0].isTypicalWattage)
    ) {
      setStage('summary');
      if (load.totalWatts > MAX_CHAT_WATTS) {
        pushAssistant(
          `That comes to ${(load.totalWatts / 1000).toLocaleString('en-US')} kW, which is more than I can estimate here. Our engineers can size it with you on WhatsApp at ${PRIMARY_PHONE}.`,
          ['Open WhatsApp', 'Size again', 'Start over']
        );
        return;
      }
      pushAssistant(buildRecommendation(load, intent), [
        'Open full calculator',
        'Browse matching gear',
        'Chat on WhatsApp',
        'Start over',
      ]);
      return;
    }

    if (stage === 'greeting' || stage === 'intent') {
      setIntent(lower);
      setStage('wattage');
      if (
        lower.includes('product') ||
        lower.includes('panel') ||
        lower.includes('inverter') ||
        lower.includes('battery')
      ) {
        pushAssistant(
          'Great — what product are you interested in? You can also browse the catalog, or tell me your load (watts or appliances) so I can recommend the right size.',
          ['Browse catalog', 'I know my wattage', 'List my appliances']
        );
      } else {
        pushAssistant(
          "Got it. List the appliances you want to power, or give their total in watts or kW.",
          ['I know my watts', 'Help me list appliances', 'Not sure yet']
        );
      }
      return;
    }

    if (stage === 'wattage' || stage === 'appliances') {
      if (lower.includes('catalog') || lower.includes('browse')) {
        pushAssistant(
          'Opening the equipment catalog is the best next step. You can also come back here anytime for a quick size estimate.',
          ['Open catalog', 'Size my system instead']
        );
        return;
      }
      if (
        lower.includes('appliance') ||
        lower.includes('list') ||
        lower.includes('help me') ||
        lower.includes('size my system')
      ) {
        setStage('appliances');
        pushAssistant(
          `List your main loads with approximate watts. ${APPLIANCE_HINTS}. Or give a total in watts/kW.`
        );
        return;
      }
      if (lower.includes('engineer')) {
        setStage('summary');
        pushAssistant(
          `You can reach our team on WhatsApp at ${PRIMARY_PHONE}. Share your load estimate and location for a faster quote.`,
          ['Open WhatsApp', 'Size again', 'Browse catalog']
        );
        return;
      }
      if (lower.includes('i know my watt')) {
        pushAssistant('Type the total, for example "1500W" or "2.5 kW".');
        return;
      }
      if (lower.includes('not sure') || lower.includes("don't know")) {
        pushAssistant(
          'No problem. A typical small home needs 800–1500W; a larger home or small shop 2–5kW. Pick a range or type a number.',
          ['~1 kW home', '~2–3 kW', '~5 kW+', 'Talk to an engineer']
        );
        return;
      }

      pushAssistant(
        "I couldn't pick a clear wattage from that. Try something like \"1500W\", \"2.5 kW\", or list appliances (e.g. fridge 150W, lights 200W).",
        ['1500W', '2 kW', 'List appliances']
      );
      return;
    }

    if (stage === 'summary' || stage === 'free') {
      if (lower.includes('start over') || lower.includes('reset')) {
        setStage('greeting');
        setIntent('');
        setMessages(INITIAL_MESSAGES);
        return;
      }
      if (lower.includes('calculator') || lower.includes('full')) {
        pushAssistant(
          'The full load calculator lets you pick appliances one by one and get precise inverter, battery and array sizes.',
          ['Go to calculator', 'Browse catalog', 'WhatsApp engineer']
        );
        return;
      }
      if (lower.includes('whatsapp') || lower.includes('engineer') || lower.includes('talk')) {
        pushAssistant(
          `You can reach our team on WhatsApp at ${PRIMARY_PHONE}. Share your load estimate and location for a faster quote.`,
          ['Open WhatsApp', 'Browse catalog']
        );
        return;
      }
      if (lower.includes('catalog') || lower.includes('gear') || lower.includes('product')) {
        pushAssistant(
          'Browse panels, inverters and batteries in the catalog. Filter by category or search by wattage.',
          ['Open catalog', 'Size again', 'WhatsApp']
        );
        return;
      }

      if (lower.includes('size')) {
        setStage('appliances');
        pushAssistant(
          `List your main loads with approximate watts. ${APPLIANCE_HINTS}. Or give a total in watts/kW.`
        );
        return;
      }

      pushAssistant(
        "I can help with system sizing (give me watts or appliances), point you to the catalog, or connect you with an engineer. What would you like?",
        ['Size my system', 'Browse catalog', 'WhatsApp engineer', 'Start over']
      );
      setStage('free');
    }
  };

  const onOption = (opt: string) => {
    const lower = opt.toLowerCase();
    if (lower.includes('open catalog') || lower === 'browse catalog' || lower.includes('browse matching')) {
      window.location.href = '/catalog';
      return;
    }
    if (lower.includes('go to calculator') || lower.includes('open full calculator')) {
      window.location.href = '/calculator';
      return;
    }
    if (lower.includes('whatsapp') || lower.includes('open whatsapp')) {
      window.open(WHATSAPP_LINK, '_blank', 'noopener,noreferrer');
      return;
    }
    handleUserText(opt);
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleUserText(input);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label={isOpen ? 'Close AI assistant' : 'Open AI assistant'}
        className={`fixed bottom-5 right-5 z-[60] flex items-center justify-center w-14 h-14 rounded-full shadow-lg ring-2 ring-white/80 transition-all duration-300 print:hidden ${
          isOpen
            ? 'bg-slate-800 dark:bg-slate-700 text-white scale-95'
            : 'bg-sara-red hover:bg-sara-redLight text-white shadow-[0_0_24px_rgba(111,15,16,0.45)] hover:scale-105'
        }`}
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
        {!isOpen && (
          <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-400" />
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed bottom-24 right-5 z-[60] w-[min(100vw-1.5rem,380px)] h-[min(70vh,520px)] flex flex-col rounded-xl border border-sara-red/30 bg-white dark:bg-kith-subBg shadow-2xl overflow-hidden print:hidden animate-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center gap-3 px-4 py-3 bg-sara-red text-white shrink-0">
            <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm leading-tight">Sara AI Assistant</div>
              <div className="text-xs text-white/80 flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-300" />
                Solar sizing & product help
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-md hover:bg-white/10 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            ref={listRef}
            className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-slate-50 dark:bg-kith-bg"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
              >
                <div
                  className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                    m.role === 'assistant'
                      ? 'bg-sara-red/15 text-sara-red dark:text-red-400'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m.role === 'assistant' ? (
                    <Bot className="w-3.5 h-3.5" />
                  ) : (
                    <User className="w-3.5 h-3.5" />
                  )}
                </div>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'assistant'
                      ? 'bg-white dark:bg-kith-card border border-slate-200 dark:border-kith-border text-slate-800 dark:text-kith-bone rounded-tl-sm'
                      : 'bg-sara-red text-white rounded-tr-sm'
                  }`}
                >
                  <div className="whitespace-pre-wrap">
                    {m.content.split('**').map((part, i) =>
                      i % 2 === 1 ? (
                        <strong key={i}>{part}</strong>
                      ) : (
                        <span key={i}>{part}</span>
                      )
                    )}
                  </div>
                  {m.options && m.options.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.options.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => onOption(opt)}
                          className="text-left text-xs font-medium px-2.5 py-1.5 rounded-full border border-sara-red/40 text-sara-red dark:text-red-400 hover:bg-sara-red/10 transition-colors"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex gap-2">
                <div className="w-7 h-7 rounded-full bg-sara-red/15 text-sara-red dark:text-red-400 flex items-center justify-center">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="bg-white dark:bg-kith-card border border-slate-200 dark:border-kith-border rounded-2xl rounded-tl-sm px-4 py-3">
                  <Loader2 className="w-4 h-4 animate-spin text-sara-red" />
                </div>
              </div>
            )}
          </div>

          <div className="px-3 py-1.5 border-t border-slate-200 dark:border-kith-border bg-white dark:bg-kith-subBg flex gap-2 text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-kith-muted">
            <Link href="/calculator" className="hover:text-sara-red transition-colors flex items-center gap-0.5">
              Calculator <ArrowRight className="w-3 h-3" />
            </Link>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <Link href="/catalog" className="hover:text-sara-red transition-colors flex items-center gap-0.5">
              Catalog <ArrowRight className="w-3 h-3" />
            </Link>
            <span className="text-slate-300 dark:text-slate-600">|</span>
            <a
              href={WHATSAPP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-sara-red transition-colors flex items-center gap-0.5"
            >
              WhatsApp <ArrowRight className="w-3 h-3" />
            </a>
          </div>

          <form
            onSubmit={onSubmit}
            className="p-3 border-t border-slate-200 dark:border-kith-border bg-white dark:bg-kith-subBg flex gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type watts, appliances, or a question..."
              className="flex-1 min-w-0 px-3 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-kith-border bg-slate-50 dark:bg-kith-bg text-slate-900 dark:text-kith-bone placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sara-red/40"
            />
            <button
              type="submit"
              disabled={!input.trim() || isTyping}
              className="shrink-0 w-10 h-10 rounded-lg bg-sara-red hover:bg-sara-redLight disabled:opacity-50 text-white flex items-center justify-center transition-colors"
              aria-label="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};

export function openAIChat() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('open-ai-chat'));
  }
}
