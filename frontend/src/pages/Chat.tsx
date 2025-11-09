import { useState, useEffect, useRef, useMemo } from 'react';
import MessageBubble from '../components/MessageBubble';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

// --- tiny TTS helpers for the speaker button ---
function canSpeak() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}
function speak(text: string) {
  if (!canSpeak() || !text?.trim()) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = 1;
  u.pitch = 1;
  // stop any ongoing utterance so button restarts cleanly
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
}

// Clean up stuttering artifacts from streamed chunks
function cleanChunk(input: string) {
  let s = input;

  // Collapse doubled letters with optional apostrophe: I'm'm → I'm, don’t’t → don’t
  s = s.replace(/([A-Za-z])(?:'|\u2019)?\1(?![A-Za-z])/g, '$1');

  // Collapse duplicated words: "of of", "and and" (case-insensitive)
  s = s.replace(/\b([A-Za-z]+'?[A-Za-z]+)\b(\s+\1\b)+/gi, '$1');

  // Collapse repeated punctuation: ",,", "::", "**", "!!"
  s = s.replace(/([,.:;!?*])\1+/g, '$1');

  // Normalize spaces
  s = s.replace(/\s{2,}/g, ' ');

  return s;
}

// Read current signed-in user from localStorage (set by Landing/Google login)
function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem('jarvis-user') || 'null');
  } catch {
    return null;
  }
}

export default function Chat() {
  const chatEnd = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const stoppedRef = useRef(false);

  const user = getCurrentUser();
  const userId: string = user?.uid || 'guest';
  const storageKey = useMemo(() => `jarvis-chat:${userId}`, [userId]);

  // Migrate legacy single-key storage to guest (runs once)
  useEffect(() => {
    const legacy = localStorage.getItem('jarvis-chat');
    if (legacy && !localStorage.getItem('jarvis-chat:guest')) {
      localStorage.setItem('jarvis-chat:guest', legacy);
      localStorage.removeItem('jarvis-chat');
    }
  }, []);

  // Load messages for this user
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) return JSON.parse(saved);
    return [
      {
        role: 'assistant',
        content:
          userId === 'guest'
            ? "Hi! I’m Jarvis. You’re in guest mode.\n• Ask anything about your uploaded PDFs/DOCX/PPTX\n• Summarize & extract key points\n• Chat normally when there’s no matching context\n\nGo to the Upload page to add documents."
            : `Welcome back, ${user?.displayName || 'user'}! Ask me anything about your documents.`,
      },
    ];
  });

  // If the user changes (sign in/out), load the proper history
  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      setMessages(JSON.parse(saved));
    } else {
      setMessages([
        {
          role: 'assistant',
          content:
            userId === 'guest'
              ? "Hi! I’m Jarvis. You’re in guest mode.\nUpload documents on the Upload page or sign in to sync chats."
              : `Welcome, ${user?.displayName || 'user'}! Your chats are now tied to this account.`,
        },
      ]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const [question, setQuestion] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [status, setStatus] = useState('');

  const API = import.meta.env.VITE_API_URL || 'http://localhost:8080';

  // Auto-scroll to bottom
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Persist chat for this user
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(messages));
  }, [messages, storageKey]);

  const askStream = async (q: string, onChunk: (text: string) => void) => {
    controllerRef.current = new AbortController();
    stoppedRef.current = false;
    const { signal } = controllerRef.current;

    const resp = await fetch(`${API}/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: q }),
      signal,
    });

    if (!resp.ok || !resp.body) throw new Error(`Stream failed: ${resp.status} ${resp.statusText}`);

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let gotAny = false;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (stoppedRef.current) break;
      const chunk = decoder.decode(value, { stream: true });
      if (chunk) {
        gotAny = true;
        onChunk(cleanChunk(chunk));
      }
    }

    return gotAny;
  };

  const stopGenerating = () => {
    stoppedRef.current = true;
    if (controllerRef.current) controllerRef.current.abort();
    setIsThinking(false);
    setStatus('Stopped ❌');
    if (canSpeak()) window.speechSynthesis.cancel(); // also stop any voice
  };

  const clearChat = () => {
    if (canSpeak()) window.speechSynthesis.cancel();
    localStorage.removeItem(storageKey); // only clear this user's chat
    setMessages([
      {
        role: 'assistant',
        content:
          userId === 'guest'
            ? "Chat cleared 🧹 (guest)\n\nHi again! I’m Jarvis. Upload a document or start a new chat."
            : "Chat cleared 🧹 for this account. Ask me anything about your documents.",
      },
    ]);
    setStatus('Chat cleared 🧹');
  };

  const ask = async () => {
    if (!question.trim() || isThinking) return;
    const q = question.trim();
    setQuestion('');
    setIsThinking(true);
    setStatus('Thinking…');

    setMessages((m) => [...m, { role: 'user', content: q }]);

    try {
      const gotStream = await askStream(q, (piece) => {
        setMessages((m) => {
          const arr = [...m];
          if (arr.length > 0 && arr[arr.length - 1].role === 'assistant') {
            arr[arr.length - 1] = {
              role: 'assistant',
              content: arr[arr.length - 1].content + piece,
            };
          } else {
            arr.push({ role: 'assistant', content: piece });
          }
          return arr;
        });
      });

      if (stoppedRef.current) return;

      if (!gotStream) {
        const r = await fetch(`${API}/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: q }),
        });

        if (!r.ok) {
          const txt = await r.text();
          setMessages((m) => [...m, { role: 'assistant', content: txt || '(no answer)' }]);
          setStatus(`Fallback failed: HTTP ${r.status} ${r.statusText}`);
        } else {
          const j = await r.json();
          const text = (j?.answer as string) || '(no answer)';
          setMessages((m) => [...m, { role: 'assistant', content: text }]);
          setStatus('Done (fallback) ✅');
        }
      } else {
        setStatus('Done ✅');
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || stoppedRef.current) {
        setStatus('Stopped ❌');
      } else {
        console.error('stream error:', err);
        setMessages((m) => [...m, { role: 'assistant', content: '(Error: failed to get answer)' }]);
        setStatus(err?.message || 'Stream failed');
      }
    } finally {
      setIsThinking(false);
    }
  };

  return (
    <div className="chat-wrapper">
      <div className="chat-window">
        {messages.map((msg, i) => (
          <MessageBubble
            key={i}
            role={msg.role}
            content={msg.content}
            onSpeak={msg.role === 'assistant' ? speak : undefined}  // 🔊 pass speaker handler
          />
        ))}
        {isThinking && <MessageBubble role="assistant" content="…" typing />}
        <div ref={chatEnd} />
      </div>

      {/* --- Chat Input & Buttons --- */}
      <form
        className="chat-input"
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
      >
        <textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Send a message..."
        />

        {/* Send / Stop */}
        {!isThinking && <button type="submit">Send</button>}
        {isThinking && (
          <button
            type="button"
            onClick={stopGenerating}
            style={{ background: '#ef4444', color: 'white' }}
          >
            Stop
          </button>
        )}

        {/* 🧹 Clear Chat Button */}
        <button
          type="button"
          onClick={clearChat}
          style={{
            marginLeft: '10px',
            background: '#475569',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            padding: '0 12px',
          }}
        >
          Clear Chat
        </button>
      </form>

      <div className="status">{status}</div>
    </div>
  );
}
