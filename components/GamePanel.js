"use client";
import React, { useEffect, useState, useRef } from "react";
import confetti from "canvas-confetti";
import socket from "../utils/socketClient"; 

export default function GamePanel({ username, room }) {
  const [players, setPlayers] = useState([]);
  const [scores, setScores] = useState({});
  const [master, setMaster] = useState(null);
  const [options, setOptions] = useState([]);
  const [scrambled, setScrambled] = useState("");
  const [hintText, setHintText] = useState("");
  const [hintCount, setHintCount] = useState(0);
  const [timer, setTimer] = useState(0);
  const [roundMsg, setRoundMsg] = useState("");
  const [overlay, setOverlay] = useState(null);
  const [leaderboardVisible, setLeaderboardVisible] = useState(true);

  const timerRef = useRef(null);

  // --- Socket listeners ---
  useEffect(() => {
    if (!socket) return;

    socket.emit("joinRoom", { room, username });

    const onRoomPlayers = (data) => {
      setPlayers(data.players || []);
      setScores(data.scores || {});
      setMaster(data.master || null);
    };

    const onMovieOptions = (opts) => setOptions(opts);

    const onGameStarted = (data) => {
      setScrambled(data.scrambled);
      setHintText("");
      setHintCount(0);
      setTimer(data.time || 45);
      setRoundMsg(`Movie master: ${data.master}`);
      startTimer(data.time || 45);
    };

    const onHint = ({ hintCount, hintText }) => {
      setHintCount(hintCount);
      setHintText(hintText);
    };

    const onGuessResult = (data) => {
      if (data.correct) {
        setOverlay({
          type: "celebrate",
          username: data.username,
          points: data.points,
          movie: data.movie,
          emoji: data.emoji,
          gif: data.gifCelebrate,
        });
        setScores((prev) => ({ ...prev, [data.username]: (prev[data.username] || 0) + data.points }));
        confetti({ particleCount: 180, spread: 80, origin: { y: 0.6 } });
        setTimeout(() => setOverlay(null), 5000);
      } else {
        setOverlay({ type: "fail", username: data.username, gif: data.gifLaugh });
        setTimeout(() => setOverlay(null), 3800);
      }
    };

    const onLeaderboard = ({ scores: s, players: p }) => {
      if (s) setScores(s);
      if (p) setPlayers(p);
      setLeaderboardVisible(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setLeaderboardVisible(false), 8000);
    };

    const onRoundEnded = ({ reason, winner, nextMaster }) => {
      if (reason === "guessed") {
        setRoundMsg(`${winner} guessed it right! Next master: ${nextMaster}`);
      } else if (reason === "timeUp") {
        setRoundMsg(`Time's up! Next master: ${nextMaster}`);
      } else {
        setRoundMsg("Round ended");
      }
      setScrambled("");
      setHintText("");
      setHintCount(0);
      socket.emit("requestLeaderboard", { room });
    };

    const onLaughAt = ({ target, by }) => {
      setOverlay({ type: "laughAt", target, by });
      setTimeout(() => setOverlay(null), 3000);
    };

    // Register events
    socket.on("roomPlayers", onRoomPlayers);
    socket.on("movieOptions", onMovieOptions);
    socket.on("gameStarted", onGameStarted);
    socket.on("hintUsed", onHint);
    socket.on("guessResult", onGuessResult);
    socket.on("leaderboard", onLeaderboard);
    socket.on("roundEnded", onRoundEnded);
    socket.on("laughAt", onLaughAt);

    return () => {
      socket.off("roomPlayers", onRoomPlayers);
      socket.off("movieOptions", onMovieOptions);
      socket.off("gameStarted", onGameStarted);
      socket.off("hintUsed", onHint);
      socket.off("guessResult", onGuessResult);
      socket.off("leaderboard", onLeaderboard);
      socket.off("roundEnded", onRoundEnded);
      socket.off("laughAt", onLaughAt);
    };
  }, [username, room]);

  // Timer tick (client-only)
  useEffect(() => {
    let t;
    if (timer > 0) {
      t = setInterval(() => setTimer((prev) => Math.max(0, prev - 1)), 1000);
    }
    return () => clearInterval(t);
  }, [timer]);

  const startTimer = (seconds) => setTimer(seconds || 45);

  const isMaster = master === username;

  const requestOptions = (category) => {
    if (!isMaster) return;
    socket.emit("requestMovies", { room, category });
  };

  const selectMovie = (movie) => {
    if (!isMaster) return;
    socket.emit("selectMovie", { room, movieTitle: movie.title });
    setOptions([]);
  };

  const useHint = () => {
    if (!isMaster) return;
    socket.emit("useHint", { room, username });
  };

  const submitGuess = (guess) => {
    socket.emit("guess", { room, username, guess });
  };

  return (
    <div className="game-panel relative">
      {/* Top fixed leaderboard bar */}
      <div className="leaderboard-top bg-gradient-to-r from-purple-900/90 via-pink-900/90 to-indigo-900/90 backdrop-blur-md text-white py-4 w-full text-center shadow-2xl mb-4 rounded-2xl border border-purple-500/30">
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between pointer-events-auto">
          <div>
            <h3 className="text-xl font-bold bg-gradient-to-r from-yellow-300 to-amber-400 bg-clip-text text-transparent">🏆 Live Leaderboard</h3>
            <p className="text-xs text-purple-200">Realtime scores & events</p>
          </div>

          <div className="flex gap-6 items-center">
            {Object.entries(scores).length === 0 ? (
              <div className="text-sm text-purple-300">No scores yet</div>
            ) : (
              Object.entries(scores)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([name, pts]) => {
                  const p = players.find((x) => x.username === name);
                  return (
                    <div
                      key={name}
                      className="flex flex-col items-center animate-fadeIn"
                    >
                      <div className="text-3xl drop-shadow-lg animate-bounce">
                        {p?.emoji || "🎭"}
                      </div>
                      <div className="text-sm font-medium">{name}</div>
                      <div className="text-sm font-bold bg-gradient-to-r from-green-300 to-emerald-400 bg-clip-text text-transparent">{pts}</div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      </div>

      {/* Overlays for celebrate / fail / laughAt */}
      {overlay && (
        <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
          {overlay.type === "celebrate" && (
            <div className="bg-gradient-to-br from-purple-900/95 via-pink-900/95 to-indigo-900/95 backdrop-blur-lg p-6 rounded-2xl text-center animate-bounce z-50 border-2 border-yellow-400 shadow-2xl">
              <img src={overlay.gif || "/gifs/celebrate.gif"} alt="celebrate" className="w-32 h-32 mx-auto rounded-lg" />
              <div className="mt-3 text-2xl font-bold bg-gradient-to-r from-yellow-300 to-amber-400 bg-clip-text text-transparent">{overlay.username} guessed it right! +{overlay.points}</div>
              <div className="text-sm text-purple-200 mt-1">Movie: {overlay.movie}</div>
            </div>
          )}
          {overlay.type === "fail" && (
            <div className="bg-gradient-to-br from-red-900/95 to-pink-900/95 backdrop-blur-lg p-6 rounded-2xl text-center animate-pulse border-2 border-red-400 shadow-2xl">
              <img src={overlay.gif || "/gifs/laugh.gif"} alt="fail" className="w-32 h-32 mx-auto rounded-lg" />
              <div className="mt-3 text-xl font-bold text-red-200">{overlay.username} guessed wrong!</div>
            </div>
          )}
          {overlay.type === "laughAt" && (
            <div className="bg-gradient-to-br from-purple-900/90 to-pink-900/90 backdrop-blur-lg p-4 rounded-2xl border border-purple-400 shadow-xl">
              <div className="text-white text-lg">Everyone is laughing at <b className="text-yellow-300">{overlay.target}</b> 😂</div>
            </div>
          )}
        </div>
      )}

      {/* rest of panel content */}
      <div className="mt-28 p-4">
        {/* retro board & movie selection */}
        <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-900 shadow-2xl border border-purple-500/30">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">🎬 Jumble Fumble</h2>
              <p className="text-sm text-purple-200 mt-1">Master: <b className="text-amber-300">{master || "—"}</b></p>
            </div>

            <div className="flex gap-3">
              <button 
                onClick={() => requestOptions("hollywood")} 
                className={`px-4 py-2 rounded-xl font-semibold transition-all transform ${isMaster ? "bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 hover:scale-105 active:scale-95 shadow-lg" : "opacity-50 cursor-not-allowed bg-gray-700"}`}
              >
                Hollywood
              </button>
              <button 
                onClick={() => requestOptions("bollywood")} 
                className={`px-4 py-2 rounded-xl font-semibold transition-all transform ${isMaster ? "bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 hover:scale-105 active:scale-95 shadow-lg" : "opacity-50 cursor-not-allowed bg-gray-700"}`}
              >
                Bollywood
              </button>
              <button 
                onClick={() => requestOptions("tollywood")} 
                className={`px-4 py-2 rounded-xl font-semibold transition-all transform ${isMaster ? "bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 hover:scale-105 active:scale-95 shadow-lg" : "opacity-50 cursor-not-allowed bg-gray-700"}`}
              >
                Tollywood
              </button>
            </div>
          </div>

          {!scrambled ? (
            <div className="mt-6">
              {options.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {options.map((m,i) => (
                    <div key={i} className="bg-black/30 backdrop-blur-sm p-4 rounded-xl border border-purple-500/20 hover:border-purple-400/50 transition-all hover:bg-black/40">
                      <div className="font-bold text-lg text-white">{m.title}</div>
                      <div className="text-sm text-purple-300 mt-1">{m.hint1}</div>
                      <div className="mt-3">
                        <button 
                          disabled={!isMaster} 
                          onClick={() => selectMovie(m)} 
                          className={`px-4 py-2 rounded-lg font-semibold w-full transition-all transform ${isMaster ? "bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 hover:scale-105 active:scale-95" : "bg-gray-600 cursor-not-allowed"}`}
                        >
                          Select
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-8 text-center text-purple-300 text-lg">
                  {isMaster ? "Select a category to see movie options." : "Waiting for the master to select a category."}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6">
              <div className="text-5xl font-bold tracking-wider text-center bg-gradient-to-r from-yellow-300 via-pink-300 to-purple-400 bg-clip-text text-transparent py-4">
                {scrambled}
              </div>
              {hintText && (
                <div className="text-yellow-300 mt-4 text-center text-lg font-semibold bg-black/30 backdrop-blur-sm p-3 rounded-xl border border-yellow-400/30">
                  💡 Hint: {hintText}
                </div>
              )}
              <div className="mt-5 flex gap-3 items-center">
                <input 
                  placeholder="Type your guess..." 
                  className="p-3 rounded-xl bg-white/10 backdrop-blur-sm text-white placeholder-purple-300/60 outline-none border border-purple-500/30 focus:border-purple-400 focus:bg-white/15 transition-all flex-1" 
                  id="guessInput"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      const g = document.getElementById('guessInput').value;
                      submitGuess(g);
                      document.getElementById('guessInput').value='';
                    }
                  }}
                />
                <button 
                  onClick={() => { 
                    const g = document.getElementById('guessInput').value; 
                    submitGuess(g); 
                    document.getElementById('guessInput').value=''; 
                  }} 
                  className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 px-5 py-3 rounded-xl font-semibold shadow-lg transition-all transform hover:scale-105 active:scale-95"
                >
                  Guess
                </button>
                {isMaster && (
                  <button 
                    onClick={() => useHint()} 
                    className="px-5 py-3 bg-gradient-to-r from-yellow-500 to-amber-600 hover:from-yellow-600 hover:to-amber-700 rounded-xl font-semibold shadow-lg transition-all transform hover:scale-105 active:scale-95"
                  >
                    💡 Hint
                  </button>
                )}
              </div>
              <div className="mt-4 text-center">
                <div className="inline-block bg-black/40 backdrop-blur-sm px-6 py-3 rounded-full border border-purple-500/30">
                  <span className="text-lg font-bold bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
                    ⏱️ {timer}s
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 text-center">
          <p className="text-sm text-purple-300 bg-black/20 backdrop-blur-sm inline-block px-4 py-2 rounded-lg border border-purple-500/20">
            {roundMsg}
          </p>
        </div>
      </div>
    </div>
  );
}