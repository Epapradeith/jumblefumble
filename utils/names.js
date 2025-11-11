// utils/names.js

// Generate a funny random name like "Sleepy Dolphin" or "Curious Pancake"
export const generateFunnyName = () => {
  const adjectives = [
    "Sleepy", "Curious", "Hungry", "Grumpy", "Happy", "Dancing",
    "Sneaky", "Lazy", "Magical", "Coding", "Cheerful", "Jumpy",
    "Shy", "Witty", "Chatty", "Fearless", "Polite", "Epic", "Wild", "Goofy"
  ];

  const nouns = [
    "Cheetah", "Dolphin", "Penguin", "Unicorn", "Koala", "Octopus",
    "Tiger", "Burrito", "Kangaroo", "Parrot", "Fox", "Potato",
    "Dragon", "Taco", "Owl", "Wizard", "Avocado", "Panda", "Seal", "Sloth"
  ];

  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];

  return `${adjective} ${noun}`;
};

// Generate random room name like "mystic-forest-123"
export const generateRoomName = () => {
  const adjectives = [
    "cool", "mystic", "brave", "silent", "epic", "wild",
    "purple", "golden", "hidden", "cosmic", "fuzzy", "electric"
  ];
  const nouns = [
    "forest", "ocean", "castle", "desert", "village",
    "mountain", "galaxy", "dream", "canyon", "river"
  ];
  const num = Math.floor(Math.random() * 1000);
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}-${nouns[Math.floor(Math.random() * nouns.length)]}-${num}`;
};
