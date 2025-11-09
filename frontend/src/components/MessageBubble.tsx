interface Props {
  role: 'user' | 'assistant';
  content: string;
  typing?: boolean;
}

export default function MessageBubble({ role, content, typing }: Props) {
  const isUser = role === 'user';
  return (
    <div className={`bubble-row ${isUser ? 'right' : 'left'}`}>
      <div className={`bubble ${isUser ? 'user' : 'ai'}`}>
        {typing ? <span className="cursor" /> : content}
      </div>
    </div>
  );
}
