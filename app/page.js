"use client";
import React, { useEffect, useState } from "react";
import socket from "@/utils/socketClient"; // use the singleton
import GamePanel from "@/components/GamePanel";
import ChatPanel from "@/components/ChatPanel";
import { generateFunnyName, generateRoomName } from "../utils/names";

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState("");
  const [joined, setJoined] = useState(false);
  const [username, setUsername] = useState("");
  const [typingUser, setTypingUser] = useState("");

  useEffect(() => {
    if (!socket) return;

    socket.on("connect", () => setConnected(true));
    socket.on("userTyping", (user) => {
      setTypingUser(user);
      setTimeout(() => setTypingUser(""), 2000);
    });

    return () => {
      socket.off("connect");
      socket.off("userTyping");
    };
  }, []);

  const joinRoom = (providedRoom) => {
    const finalRoom = providedRoom || room.trim() || generateRoomName();
    const finalName = username.trim() || generateFunnyName();
    setRoom(finalRoom);
    setUsername(finalName);
    setJoined(true);

    // Tell server to join
    socket.emit("joinRoom", { room: finalRoom, username: finalName });
  };

  const handleJoinViaLink = (link) => {
    try {
      const url = new URL(link);
      const params = new URLSearchParams(url.search);
      const roomFromLink = params.get("room");
      if (roomFromLink) joinRoom(roomFromLink);
      else alert("Invalid link (missing ?room=...)");
    } catch {
      alert("Invalid link");
    }
  };

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-gray-900 via-indigo-900 to-purple-900 text-white">
      {!joined ? (
        <div className="max-w-md mx-auto bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 p-8 rounded-2xl shadow-2xl border border-purple-500/30 backdrop-blur-sm">
          <h1 className="text-3xl font-bold mb-6 bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent text-center">
            🎬 Join or Create Room
          </h1>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-purple-200 mb-2">Your Name</label>
              <input
                placeholder="Enter your name (optional)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full p-3 rounded-xl bg-white/10 backdrop-blur-sm text-white placeholder-purple-300/60 outline-none border border-purple-500/30 focus:border-purple-400 focus:bg-white/15 transition-all"
              />
              <button 
                onClick={() => setUsername(generateFunnyName())} 
                className="mt-2 px-4 py-2 bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700 rounded-xl font-semibold shadow-lg transition-all transform hover:scale-105 active:scale-95 w-full"
              >
                ✨ Generate Random Name
              </button>
            </div>

            <div>
              <label className="block text-sm font-semibold text-purple-200 mb-2">Room Name</label>
              <input
                placeholder="Enter room name (optional)"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="w-full p-3 rounded-xl bg-white/10 backdrop-blur-sm text-white placeholder-purple-300/60 outline-none border border-purple-500/30 focus:border-purple-400 focus:bg-white/15 transition-all"
              />
            </div>

            <button 
              onClick={() => joinRoom()} 
              className="w-full px-6 py-3 bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 rounded-xl font-bold text-lg shadow-lg transition-all transform hover:scale-105 active:scale-95"
            >
              🚀 Join Room
            </button>
          </div>

          <div className="mt-6 pt-6 border-t border-purple-500/30">
            <p className="text-sm font-semibold text-purple-200 mb-3">📎 Join via Invite Link</p>
            <JoinViaLinkForm onJoin={handleJoinViaLink} />
          </div>
        </div>
      ) : (
        <div>
          <div className="mb-6 p-5 bg-gradient-to-r from-indigo-900/80 via-purple-900/80 to-pink-900/80 backdrop-blur-md rounded-2xl border border-purple-500/30 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold">
                  Room: <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">{room}</span>
                </h2>
                <p className="text-sm text-purple-200 mt-1">
                  You are: <span className="font-semibold text-amber-300">{username}</span>
                  {typingUser && <span className="ml-2 text-green-300 animate-pulse">• {typingUser} is typing...</span>}
                </p>
              </div>
              <div>
                <button 
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}?room=${room}`);
                  }} 
                  className="px-5 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 rounded-xl font-semibold shadow-lg transition-all transform hover:scale-105 active:scale-95"
                >
                  📋 Copy Invite Link
                </button>
              </div>
            </div>
          </div>

          <div className="flex gap-6">
            <div className="flex-1">
              <GamePanel socket={socket} username={username} room={room} />
            </div>
            <div className="w-96">
              <ChatPanel socket={socket} username={username} room={room} />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function JoinViaLinkForm({ onJoin }) {
  const [link, setLink] = useState("");
  return (
    <div className="space-y-3">
      <input 
        value={link} 
        onChange={(e) => setLink(e.target.value)} 
        placeholder="Paste invite link here..." 
        className="w-full p-3 rounded-xl bg-white/10 backdrop-blur-sm text-white placeholder-purple-300/60 outline-none border border-purple-500/30 focus:border-purple-400 focus:bg-white/15 transition-all" 
      />
      <div className="flex gap-3">
        <button 
          onClick={() => onJoin(link)} 
          className="flex-1 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 rounded-xl font-semibold shadow-lg transition-all transform hover:scale-105 active:scale-95"
        >
          ✅ Join via Link
        </button>
        <button 
          onClick={() => {
            try {
              const url = new URL(link);
              const params = new URLSearchParams(url.search);
              const r = params.get("room");
              if (r) {
                navigator.clipboard.writeText(`${window.location.origin}?room=${r}`);
                alert("Room link copied to clipboard!");
              }
            } catch {
              alert("Invalid link");
            }
          }} 
          className="px-4 py-2 bg-gradient-to-r from-gray-600 to-gray-700 hover:from-gray-700 hover:to-gray-800 rounded-xl font-semibold shadow-lg transition-all transform hover:scale-105 active:scale-95"
        >
          📎 Copy
        </button>
      </div>
    </div>
  );
}
