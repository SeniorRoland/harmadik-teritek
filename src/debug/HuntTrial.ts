import { HUNT_TRIAL as T } from '../config';
import type { Game } from '../core/Game';

/**
 * M13, az álarcos próbája: `?proba=alarcos`. Történet nélkül: az alak feljön a pincéből, végigjárja a házat, lemegy, majd újra jön.
 * A telefon lámpája a `Q`, a szekrénybe `E`-vel lehet elbújni.
 */
export class HuntTrial {
  private wait: number = T.before;
  private visits = 0;

  constructor(private readonly game: Game) {}

  begin(): void {
    const { game } = this;
    game.skipTo('explore');
    game.player.teleport(T.player.x, T.player.z);
    game.yaw = Math.PI;
    game.pitch = 0;
    game.world.restoreLamps(T.lamps);
    game.openFrom(game.hunt.load());
  }

  update(dt: number): void {
    const { hunt, world } = this.game;
    if (hunt.busy || (this.wait -= dt) > 0) return;
    this.wait = T.between;
    if (this.visits++ > 0) world.restoreLamps(T.lamps);
    world.props.chair.set(false);
    hunt.begin(T.seed ?? Math.floor(Math.random() * 1e9) + 1);
  }

  spoke(): void { /* az alak nem beszél */ }
}
