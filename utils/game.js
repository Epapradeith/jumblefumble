// /utils/game.js
export const scrambleTitle = (title) => {
  const letters = title.replace(/[^A-Za-z0-9]/g, "").split("");
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters.join("").toUpperCase();
};

export const pickNRandom = (arr, n = 3) => {
  const copy = [...arr];
  const res = [];
  while (res.length < n && copy.length) {
    const idx = Math.floor(Math.random() * copy.length);
    res.push(copy.splice(idx, 1)[0]);
  }
  return res;
};

export const normalize = (s) => s.replace(/[^A-Za-z0-9]/g, "").toLowerCase();

// Timer length in seconds
export const ROUND_LENGTH_SECONDS = 60;
