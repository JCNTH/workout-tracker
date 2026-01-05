'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api-client';
import { Bot, Send, Loader2, Sparkles, X, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface ChatResponse {
  message: string;
  model: string;
  success: boolean;
  error?: string;
}

interface AICoachPanelProps {
  isOpen?: boolean;
  onClose?: () => void;
  className?: string;
}

const QUICK_PROMPTS = [
  "How should I progressively overload my bench press?",
  "What's a good warmup for squats?",
  "Am I overtraining if I train 6 days a week?",
  "How much protein should I eat for muscle gain?",
  "When should I take a deload week?",
];

export function AICoachPanel({ isOpen = true, onClose, className }: AICoachPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isExpanded, setIsExpanded] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Check AI availability on mount
  useEffect(() => {
    checkAvailability();
  }, []);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Focus input when expanded
  useEffect(() => {
    if (isExpanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isExpanded]);

  const checkAvailability = async () => {
    try {
      const response = await api.get<{ ai_coach_available: boolean }>('/api/coach/coach-status');
      setIsAvailable(response.ai_coach_available);
    } catch {
      setIsAvailable(false);
    }
  };

  const sendMessage = async (messageText?: string) => {
    const text = messageText || input.trim();
    if (!text || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await api.post<ChatResponse>('/api/coach/chat', {
        message: text,
      });

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.success ? response.message : response.error || 'Failed to get response',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: error instanceof Error ? error.message : 'Failed to send message',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!isOpen) return null;

  return (
    <Card className={cn("flex flex-col overflow-hidden", className)}>
      {/* Header */}
      <CardHeader 
        className="flex flex-row items-center justify-between p-3 border-b cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
            <Bot className="size-4 text-primary" />
          </div>
          <div>
            <CardTitle className="text-sm font-medium">AI Coach</CardTitle>
            <p className="text-xs text-muted-foreground">
              {isAvailable === null ? 'Checking...' : isAvailable ? 'Powered by Claude' : 'Configure API key'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" className="size-7" onClick={(e) => { e.stopPropagation(); setIsExpanded(!isExpanded); }}>
            {isExpanded ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
          </Button>
          {onClose && (
            <Button variant="ghost" size="icon" className="size-7" onClick={(e) => { e.stopPropagation(); onClose(); }}>
              <X className="size-4" />
            </Button>
          )}
        </div>
      </CardHeader>

      {isExpanded && (
        <>
          <CardContent className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[200px] max-h-[400px]">
            {/* Welcome message */}
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="flex items-start gap-2">
                  <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
                    <Sparkles className="size-3.5 text-primary" />
                  </div>
                  <div className="flex-1 text-sm text-muted-foreground">
                    <p className="font-medium text-foreground mb-1">Welcome! I&apos;m your AI fitness coach.</p>
                    <p>Ask me about progressive overload, workout programming, nutrition, recovery, or any fitness questions.</p>
                  </div>
                </div>

                {/* Quick prompts */}
                <div className="space-y-1.5">
                  <p className="text-xs text-muted-foreground px-1">Try asking:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.slice(0, 3).map((prompt, i) => (
                      <button
                        key={i}
                        onClick={() => sendMessage(prompt)}
                        disabled={isLoading || isAvailable === false}
                        className="text-xs px-2 py-1 rounded-md bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
                      >
                        {prompt.length > 35 ? prompt.slice(0, 35) + '...' : prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-2",
                  message.role === 'user' ? 'flex-row-reverse' : ''
                )}
              >
                <div className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full",
                  message.role === 'assistant' ? 'bg-primary/10' : 'bg-muted'
                )}>
                  {message.role === 'assistant' ? (
                    <Bot className="size-3.5 text-primary" />
                  ) : (
                    <span className="text-xs font-medium">Y</span>
                  )}
                </div>
                <div className={cn(
                  "flex-1 text-sm rounded-lg px-3 py-2 max-w-[85%]",
                  message.role === 'assistant' 
                    ? 'bg-muted/50' 
                    : 'bg-primary text-primary-foreground ml-auto'
                )}>
                  <div className="whitespace-pre-wrap">{message.content}</div>
                </div>
              </div>
            ))}

            {/* Loading indicator */}
            {isLoading && (
              <div className="flex gap-2">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10">
                  <Bot className="size-3.5 text-primary" />
                </div>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Loader2 className="size-3 animate-spin" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </CardContent>

          {/* Input */}
          <div className="p-3 border-t">
            <div className="flex gap-2">
              <Input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isAvailable === false ? "API key required..." : "Ask your AI coach..."}
                disabled={isLoading || isAvailable === false}
                className="h-9"
              />
              <Button
                size="sm"
                onClick={() => sendMessage()}
                disabled={!input.trim() || isLoading || isAvailable === false}
                className="h-9 px-3"
              >
                {isLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Send className="size-4" />
                )}
              </Button>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}

