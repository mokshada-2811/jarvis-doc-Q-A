interface Props {
  role: 'user' | 'assistant';
  content: string;
  typing?: boolean;
  onSpeak?: (text: string) => void; // 🔊 NEW optional prop
}

export default function MessageBubble({ role, content, typing, onSpeak }: Props) {
  const isUser = role === 'user';

  return (
    <div className={`bubble-row ${isUser ? 'right' : 'left'}`}>
      <div className={`bubble ${isUser ? 'user' : 'ai'}`}>
        {/* 🔊 Speaker button — only for assistant messages */}
        {!isUser && onSpeak && content && (
          <button
            className="speak-btn"
            title="Read this message aloud"
            onClick={() => onSpeak(content)}
            aria-label="Read message"
          >
            🔊
          </button>
        )}

        {/* Message text or typing cursor */}
        {typing ? <span className="cursor" /> : content}
      </div>
    </div>
  );
}
