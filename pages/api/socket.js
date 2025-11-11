// pages/api/socket.js
import { Server } from "socket.io";
import { movies } from "../../utils/movies";
import {
  scrambleTitle,
  pickNRandom,
  normalize,
  ROUND_LENGTH_SECONDS,
} from "../../utils/game";

let io;
const roomState = {}; // room => { players: [{id, username, emoji, gif}], scores: {}, masterIndex, currentMovie, timer }

const EMOJI_POOL = ["🦊","🦁","🐼","🐧","🦄","🐵","🐸","🐙","🐯","🐶","🐱","🐨"];
const CELEBRATE_GIF = "/gifs/celebrate.gif";
const LAUGH_GIF = "/gifs/laugh.gif";

export default function handler(req, res) {
  if (!res.socket.server.io) {
    console.log("Creating socket.io server");
    io = new Server(res.socket.server, { path: "/api/socket_io" });

    io.on("connection", (socket) => {
      console.log("socket connected", socket.id);

      // --- JOIN ROOM ---
      socket.on("joinRoom", ({ room, username }) => {
        socket.join(room);
        if (!roomState[room]) {
          roomState[room] = {
            players: [],
            scores: {},
            masterIndex: 0,
            currentMovie: null,
            timer: null,
          };
        }

        const rs = roomState[room];
        let existing = rs.players.find((p) => p.id === socket.id);
        if (!existing) {
          const emoji = EMOJI_POOL[rs.players.length % EMOJI_POOL.length] || "🎭";
          const player = {
            id: socket.id,
            username,
            emoji,
            gifCelebrate: CELEBRATE_GIF,
            gifLaugh: LAUGH_GIF,
          };
          rs.players.push(player);
          if (rs.scores[username] === undefined) rs.scores[username] = 0;
        } else {
          // Re-join / rename
          existing.username = username;
          if (rs.scores[username] === undefined) rs.scores[username] = 0;
        }

        // Broadcast updated players/scores/master
        broadcastRoomPlayers(room);
        io.to(room).emit("message", {
          user: "System",
          text: `${username} joined.`,
        });
      });

      // --- MOVIE REQUEST (only by master) ---
      socket.on("requestMovies", ({ room, category }) => {
        const rs = roomState[room];
        if (!rs) return;
        const masterId = rs.players[rs.masterIndex]?.id;
        if (socket.id !== masterId) return;

        const list = movies[category] || [];
        const options = pickNRandom(list, 3);
        socket.emit("movieOptions", options);
      });

      // --- MOVIE SELECT ---
      socket.on("selectMovie", ({ room, movieTitle }) => {
        const rs = roomState[room];
        if (!rs) return;
        const master = rs.players[rs.masterIndex];
        if (!master) return;
        if (socket.id !== master.id) return;

        const scrambled = scrambleTitle(movieTitle);
        // initialize currentMovie with per-player hint tracking
        rs.currentMovie = {
          title: movieTitle,
          scrambled,
          hintCount: 0,          // number of global hints revealed (max 2)
          hintUsers: {},         // map username -> number of hints that user used
          master: master.username,
          category: null,
        };

        // start round timer
        if (rs.timer) clearTimeout(rs.timer);
        rs.timer = setTimeout(() => {
          const nextMaster = rotateMasterAndGetName(room);
          io.to(room).emit("roundEnded", {
            reason: "timeUp",
            nextMaster,
          });
          rs.currentMovie = null;
          rs.timer = null;
        }, ROUND_LENGTH_SECONDS * 1000);

        io.to(room).emit("gameStarted", {
          movie: movieTitle,
          scrambled,
          master: master.username,
          time: ROUND_LENGTH_SECONDS,
        });
      });

      // --- USE HINT (now per-player: pass username) ---
      // client must call socket.emit('useHint', { room, username })
      socket.on("useHint", ({ room, username }) => {
        const rs = roomState[room];
        if (!rs || !rs.currentMovie) return;

        // Prevent master from "using" hint as a guess advantage
        const masterName = rs.players[rs.masterIndex]?.username;
        if (username === masterName) {
          io.to(socket.id).emit("system", "Master cannot request personal hint.");
          return;
        }

        const cur = rs.currentMovie;
        // Only allow up to 2 global hints (hintCount tracks revealed hints)
        cur.hintCount = Math.min(2, (cur.hintCount || 0) + 1);

        // record that this username used a hint (count how many hints they used)
        cur.hintUsers[username] = (cur.hintUsers[username] || 0) + 1;

        // Find movie hints
        const all = Object.values(movies).flat();
        const movieObj = all.find((m) => normalize(m.title) === normalize(cur.title));
        if (!movieObj) return;

        const hintText = cur.hintCount === 1 ? movieObj.hint1 || "" : movieObj.hint2 || "";
        // Broadcast hint text to everyone (so master doesn't leak advantage); clients will record who used hint
        io.to(room).emit("hintUsed", { hintCount: cur.hintCount, hintText, by: username });
      });

      // --- GUESS HANDLER ---
      socket.on("guess", ({ room, username, guess }) => {
        const rs = roomState[room];
        if (!rs || !rs.currentMovie) return;

        const masterName = rs.players[rs.masterIndex]?.username;
        if (username === masterName) {
          io.to(socket.id).emit("system", "You are the Movie Master — you cannot guess this round.");
          return;
        }

        const isCorrect = normalize(guess) === normalize(rs.currentMovie.title);
        if (isCorrect) {
          // Scoring rules:
          // - If no hint used in round (hintCount === 0) => 20 points
          // - Else (hints used): if this guesser used a hint (hintUsers[username] > 0) => 15 points
          //                         else => 10 points
          const hintCount = rs.currentMovie.hintCount || 0;
          let points = 20;
          if (hintCount > 0) {
            points = (rs.currentMovie.hintUsers[username] && rs.currentMovie.hintUsers[username] > 0) ? 15 : 10;
          }

          rs.scores[username] = (rs.scores[username] || 0) + points;

          // stop timer
          if (rs.timer) {
            clearTimeout(rs.timer);
            rs.timer = null;
          }

          const player = rs.players.find((p) => p.username === username);
          const payload = {
            username,
            points,
            movie: rs.currentMovie.title,
            emoji: player?.emoji || "🎉",
            gifCelebrate: player?.gifCelebrate || CELEBRATE_GIF,
          };

          io.to(room).emit("guessResult", { ...payload, correct: true });

          // broadcast updated leaderboard
          io.to(room).emit("leaderboard", {
            scores: rs.scores,
            players: rs.players.map((p) => ({ username: p.username, emoji: p.emoji })),
          });

          // rotate master, broadcast roomPlayers inside rotateMasterAndGetName
          const nextMaster = rotateMasterAndGetName(room);
          rs.currentMovie = null;

          io.to(room).emit("roundEnded", {
            reason: "guessed",
            winner: username,
            nextMaster,
          });
        } else {
          const player = rs.players.find((p) => p.username === username);
          io.to(room).emit("guessResult", {
            username,
            guess,
            correct: false,
            emoji: player?.emoji || "😅",
            gifLaugh: player?.gifLaugh || LAUGH_GIF,
          });

          io.to(room).emit("laughAt", {
            target: username,
            by: rs.players.filter((p) => p.username !== username).map((p) => p.username),
          });
        }
      });

      // --- LEADERBOARD REQUEST ---
      socket.on("requestLeaderboard", ({ room }) => {
        const rs = roomState[room];
        if (!rs) return;
        io.to(room).emit("leaderboard", {
          scores: rs.scores,
          players: rs.players.map((p) => ({ username: p.username, emoji: p.emoji })),
        });
      });

      // --- CHAT ---
      socket.on("chatMessage", ({ room, user, text }) => {
        io.to(room).emit("message", { user, text });
      });

      // --- DISCONNECT ---
      socket.on("disconnect", () => {
        for (const r of Object.keys(roomState)) {
          const rs = roomState[r];
          const idx = rs.players.findIndex((p) => p.id === socket.id);
          if (idx !== -1) {
            const leaving = rs.players.splice(idx, 1)[0];
            delete rs.scores[leaving.username];
            // adjust masterIndex so it stays valid
            if (rs.masterIndex >= rs.players.length) rs.masterIndex = 0;
            broadcastRoomPlayers(r);
            io.to(r).emit("message", {
              user: "System",
              text: `${leaving.username} left.`,
            });
          }
        }
      });
    });

    res.socket.server.io = io;
  }
  res.end();
}

// ---- HELPERS ----

function broadcastRoomPlayers(room) {
  const rs = roomState[room];
  if (!rs) return;
  const masterName = rs.players[rs.masterIndex]?.username || null;
  io.to(room).emit("roomPlayers", {
    players: rs.players.map((p) => ({ username: p.username, emoji: p.emoji })),
    scores: rs.scores,
    master: masterName,
  });
}

function rotateMasterAndGetName(room) {
  const rs = roomState[room];
  if (!rs) return null;
  const len = rs.players.length;
  if (len === 0) return null;

  rs.masterIndex = (rs.masterIndex + 1) % len;
  const nextMaster = rs.players[rs.masterIndex]?.username || null;
  // broadcast updated players & master
  broadcastRoomPlayers(room);
  console.log("Rotated master for room", room, "->", nextMaster);
  return nextMaster;
}
