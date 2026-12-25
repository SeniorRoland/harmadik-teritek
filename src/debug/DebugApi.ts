import type { Game } from '../core/Game';

export interface DebugApi {
  state(): {
    frames: number; paused: boolean; yaw: number; pitch: number; calls: number; triangles: number;
    x: number; z: number; eyeY: number;
    /** Ajtónként a nyitottság radiánban. */
    doors: Record<string, number>;
  };
  teleport(x: number, z: number, yaw: number): void;
  look(yaw: number, pitch: number): void;
}
declare global { interface Window { __game?: DebugApi } }

/** Csak fejlesztői módban, ?debug=1 mellett. A mérföldkövekkel bővül, lásd SPEC 13. */
export function installDebug(game: Game): void {
  const info = game.pipeline.renderer.info;
  info.autoReset = false;
  let calls = 0, triangles = 0, lastFrames = 0;

  const panel = document.createElement('pre');
  panel.className = 'debug';
  document.body.append(panel);

  const sample = () => {
    if (game.frames !== lastFrames) {
      const n = game.frames - lastFrames;
      calls = Math.round(info.render.calls / n);
      triangles = Math.round(info.render.triangles / n);
      info.reset();
      lastFrames = game.frames;
      panel.textContent = `fps ${n * 2}\nhívás ${calls}\nháromszög ${triangles}\nszünet ${game.paused ? 'igen' : 'nem'}`;
    }
  };
  setInterval(sample, 500);

  window.__game = {
    state: () => ({
      frames: game.frames, paused: game.paused, yaw: game.yaw, pitch: game.pitch, calls, triangles,
      x: game.player.position.x, z: game.player.position.z, eyeY: game.player.eyeY,
      doors: Object.fromEntries(game.world.doors.map((d) => [d.id, d.angle])),
    }),
    teleport(x, z, yaw) { game.player.teleport(x, z); game.yaw = yaw; game.pitch = 0; },
    look(yaw, pitch) { game.yaw = yaw; game.pitch = pitch; },
  };
}
