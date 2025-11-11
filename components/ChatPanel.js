"use client";
import React, { useEffect, useRef, useState } from "react";
import socket from "../utils/socketClient";

const GIPHY_API_KEY = "YOUR_GIPHY_API_KEY"; // free Giphy API key

export default function ChatPanel({ username, room }) {
  const [messages, setMessages] = useState([]);
  const [players, setPlayers] = useState([]);
  const [text, setText] = useState("");
  const [gifResults, setGifResults] = useState([]);
  const messagesRef = useRef();

  // --- Chat and players listeners ---
  useEffect(() => {
    if (!socket) return;

    const onMessage = (m) => setMessages((prev) => [...prev, m]);
    socket.on("message", onMessage);

    const onRoomPlayers = (data) => {
      if (data.players) setPlayers(data.players);
    };
    socket.on("roomPlayers", onRoomPlayers);

    socket.emit("joinRoom", { room, username });

    return () => {
      socket.off("message", onMessage);
      socket.off("roomPlayers", onRoomPlayers);
    };
  }, [room, username]);

  useEffect(() => {
    messagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // send message or GIF
  const send = async () => {
    if (!text.trim()) return;

    if (text.startsWith("/gif ")) {
      const keyword = text.slice(5).trim();
      if (!keyword) return;
      const res = await fetch(
        `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(
          keyword
        )}&limit=5`
      );
      const data = await res.json();
      if (data.data.length > 0) {
        const gifUrl = data.data[0].images.fixed_height.url;
        socket.emit("chatMessage", { room, user: username, text: gifUrl, type: "gif" });
      }
    } else {
      socket.emit("chatMessage", { room, user: username, text, type: "text" });
    }

    setText("");
    setGifResults([]);
  };

  const getEmojiForUser = (user) => {
    const p = players.find((pl) => pl.username === user);
    return p?.emoji || "🎭";
  };

  const getAvatarForUser = (user) => {
    const p = players.find((pl) => pl.username === user);
    return p?.avatar || null;
  };

  return (
    <div className="chat-panel p-5 bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 rounded-2xl text-white shadow-2xl border border-purple-500/30 max-h-[500px]">
      <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent flex items-center gap-2">
        <span className="text-2xl">💬</span> Chat Room
      </h3>

      <div className="h-[380px] overflow-y-auto mt-3 space-y-3 bg-black/30 backdrop-blur-sm rounded-xl p-3 border border-purple-500/20">
        {messages.map((m, i) => (
          <div key={i} className="flex items-start gap-3 hover:bg-white/5 p-2 rounded-lg transition-colors">
            <div className="flex flex-col items-center text-3xl flex-shrink-0">
              {getEmojiForUser(m.user)}
              {getAvatarForUser(m.user) && (
                <img src={getAvatarForUser(m.user)} className="w-6 h-6 rounded-full mt-1" alt="avatar" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-amber-300 text-sm mb-1">{m.user}</div>
              {m.type === "gif" ? (
                <img src={m.text} alt="gif" className="max-h-48 rounded-lg" />
              ) : (
                <div className="text-sm text-gray-100 break-words leading-relaxed">{m.text}</div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesRef} />
      </div>

      <div className="mt-4 flex gap-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyPress={(e) => e.key === "Enter" && send()}
          className="flex-1 p-3 rounded-xl bg-white/10 backdrop-blur-sm text-white placeholder-purple-300/60 outline-none border border-purple-500/30 focus:border-purple-400 focus:bg-white/15 transition-all"
          placeholder="Type your message or /gif <keyword>..."
        />
        <button
          onClick={send}
          className="px-5 py-3 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 rounded-xl font-semibold shadow-lg hover:shadow-pink-500/50 transition-all transform hover:scale-105 active:scale-95"
        >
          Send
        </button>
      </div>
    </div>
  );
}
