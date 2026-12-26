import { Game } from './core/Game';

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (!canvas) throw new Error('Hiányzik a #view vászon.');

const game = new Game(canvas);
const trial = import.meta.env.DEV ? new URLSearchParams(location.search).get('proba') : null;
if (trial === 'marci') {
  const { CharacterTrial } = await import('./debug/CharacterTrial');
  game.trial = new CharacterTrial(game);
}
if (import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === '1') {
  const { installDebug } = await import('./debug/DebugApi');
  installDebug(game);
}
game.start();
