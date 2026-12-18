// Детерминированные раздачи исключительно для локального теста без изменений HTTP API.
const E = require('../server/dist/src/game/engine');
const { SPECIALS } = require('../server/dist/src/data/cards');
const create = E.createGame;
let deal = 0;
const layouts = [
  [3, 47, 57, 59],
  [35, 50, 94, 100],
  [36, 42, 62, 63],
  [49, 80, 57, 9],
];
E.createGame = (...args) => {
  const game = create(...args);
  const cards = layouts[deal++];
  for (let i = 0; i < game.players.length; i++) game.players[i].cards.special = SPECIALS[cards[i] - 1];
  return game;
};
