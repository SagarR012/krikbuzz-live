import { useEffect, useState, useRef } from "react";

export default function FanChat({ matchId }) {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [connected, setConnected] = useState(false);

  const socketRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    const socket = new WebSocket(
      `ws://127.0.0.1:8000/ws/chat/${matchId}`
    );

    socketRef.current = socket;

    socket.onopen = () => setConnected(true);

    socket.onclose = () => setConnected(false);

    socket.onerror = () => setConnected(false);

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "history") {
        setMessages(data.messages);
      }

      if (data.type === "message") {
        setMessages((prev) => [...prev, data.data]);
      }
    };

    return () => socket.close();
  }, [matchId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();

    if (!message.trim() || !connected) return;

    socketRef.current.send(
      JSON.stringify({
        message: message.trim()
      })
    );

    setMessage("");
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">

      {/* CHAT HEADER */}
      <div className="flex justify-between items-center mb-5">
        <div>
          <h2 className="text-xl font-bold text-white">
            Live Fan Chat
          </h2>

          <p className="text-sm text-slate-400 mt-1">
            Discuss the match with other fans
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              connected
                ? "bg-emerald-500 animate-pulse"
                : "bg-red-500"
            }`}
          />

          <span
            className={`text-sm font-medium ${
              connected
                ? "text-emerald-400"
                : "text-red-400"
            }`}
          >
            {connected ? "Connected" : "Offline"}
          </span>
        </div>
      </div>

      {/* CHAT MESSAGES */}
      <div className="h-80 overflow-y-auto bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">

        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center">
            <p className="text-slate-300 font-medium">
              No messages yet
            </p>

            <p className="text-slate-500 text-sm mt-2">
              Start the conversation!
            </p>
          </div>
        )}

        {messages.map((chat, index) => (
          <div
            key={chat.id ?? index}
            className="bg-slate-800 border border-slate-700 rounded-xl p-3"
          >
            <div className="flex justify-between items-center gap-2 mb-2">

              <span className="font-bold text-emerald-400">
                {chat.username || "Fan"}
              </span>

              <span className="text-xs text-slate-400">
                {chat.time}
              </span>

            </div>

            <p className="text-slate-200 break-words text-sm">
              {chat.message}
            </p>
          </div>
        ))}

        <div ref={bottomRef} />
      </div>

      {/* MESSAGE INPUT */}
      <form
        onSubmit={sendMessage}
        className="flex gap-3 mt-4"
      >
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share your thoughts..."
          maxLength={500}
          className="flex-1 min-w-0 bg-slate-800 text-white placeholder-slate-500 border border-slate-700 rounded-xl px-4 py-3 outline-none focus:border-emerald-500"
        />

        <button
          type="submit"
          disabled={!connected || !message.trim()}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-6 py-3 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Send
        </button>
      </form>

      {/* CHAT FOOTER */}
      <div className="flex justify-between mt-3 text-xs text-slate-500">
        <span>Keep the conversation respectful.</span>
        <span>{message.length}/500</span>
      </div>

    </div>
  );
}