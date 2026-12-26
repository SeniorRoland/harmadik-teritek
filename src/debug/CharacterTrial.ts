import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { CHARACTER, CHARACTER_TRIAL as T, SPEAKERS } from '../config';
import { MODELS } from '../core/assetManifest';
import type { Game } from '../core/Game';
import { TEXTS2 } from '../story/chapter2/texts.hu';
import { Character } from '../world/characters/Character';
import { OUTSIDE, roomAt } from '../world/rooms';

type Phase = 'knock' | 'stare' | 'greet' | 'enter' | 'talk' | 'wait' | 'leave' | 'away';

/**
 * M8, szereplőpróba: `?proba=marci`. Marci bácsi az ajtóban áll, néz, beszél, besétál a nappaliba, majd visszamegy, és újrakezdi.
 * A kész fejezetben a jeleneteket a `story/chapter2` vezérli majd.
 */
export class CharacterTrial {
  private readonly ready: Promise<Character | undefined>;
  private who: Character | undefined;
  private phase: Phase = 'knock';
  private time = 0;
  private steps = 0;
  private shadowIn = 0;
  private shadowOf: 'fire' | 'lamp' = 'fire';

  constructor(private readonly game: Game) {
    const url = import.meta.env.BASE_URL + MODELS.marci.file;
    this.ready = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then(({ scene, animations }) => {
      const who = this.who = new Character(scene, animations);
      who.place(T.door.x, T.door.z, Math.PI);
      game.scene.add(who.object);
      return who;
    }).catch(() => { console.warn(`Hiányzó fájlok, a próbajelenet szereplő nélkül indul: ${MODELS.marci.file}`); return undefined; });
  }

  begin(): void {
    const { game } = this;
    game.skipTo('explore');
    game.player.teleport(T.player.x, T.player.z);
    game.yaw = Math.PI;
    game.pitch = 0;
    void this.ready.then((who) => { if (who) game.world.figures.push(who); });
  }

  /** Állás közben a fej, a kéz és a talp legnagyobb rándulása milliméterben: a mozgás egyenletességétől való eltérés két képkocka között. */
  shake(seconds: number): number { return this.who?.shake(seconds, this.game.player.position, this.game.world.probes, this.game.world.shownLamps()) ?? 0; }

  state() {
    const { who } = this;
    return who && { x: who.walk.x, y: who.object.position.y, z: who.walk.z, yaw: who.walk.yaw, speed: who.walk.speed, eyeY: who.eye.y, phase: this.phase, speaking: who.speaking };
  }

  /** A felirat megjelent: a szereplő szája és hangja is megszólal. */
  spoke(text: string, who: string): void {
    if (who !== 'marci' || !this.who) return;
    this.who.speak(text, SPEAKERS.marci.pace);
    this.game.audio.speak(text, SPEAKERS.marci, this.who.eye);
  }

  update(dt: number): void {
    const { game, who } = this;
    if (!who) return;
    this.time += dt;
    this.play(who);
    who.lamp.steady = game.settings.reduceFlicker;
    who.lookAt = this.phase === 'leave' ? undefined : game.camera.position;
    who.update(dt, game.player.position, game.world.probes, game.world.shownLamps());
    const steps = Math.floor(who.strides);
    if (steps !== this.steps) {
      this.steps = steps;
      game.audio.play(roomAt(who.walk.x, who.walk.z) === OUTSIDE ? 'npc_snow' : 'npc_wood', { at: who.object.position, rate: T.stepRate });
    }
    // A nappaliban valódi árnyékot vet. Nem minden képkockában készül újra, mert az a jelenet többszöri kirajzolása.
    if ((this.shadowIn -= dt) < 0 && roomAt(who.walk.x, who.walk.z) === 'living') {
      this.shadowIn = CHARACTER.shadowInterval[who.speaking || who.walk.speed > 0 || who.walk.turning > 0 ? 'moving' : 'still'];
      game.world.movedShadow = this.shadowOf = this.shadowOf === 'fire' ? 'lamp' : 'fire';
    }
  }

  private play(who: Character): void {
    const { game, time } = this, idle = !game.subtitles.busy;
    switch (this.phase) {
      case 'knock':
        if (time < T.before) return;
        this.door('front', true);
        who.lampRaise = 1;
        return this.next('stare');
      case 'stare':
        if (time < T.stare) return;
        this.say('man', 'marci.face');
        this.say('dani', 'marci.dani1');
        this.say('man', 'marci.name');
        this.say('marci', 'marci.tea');
        return this.next('greet');
      case 'greet':
        if (time < 1 || !idle) return;
        who.lampRaise = 0;
        this.door('hall-living', true);
        who.go(...T.inside);
        return this.next('enter');
      case 'enter':
        if (who.walk.path.length) return;
        this.door('front', false);
        this.say('dani', 'marci.dani2');
        this.say('marci', 'marci.search');
        return this.next('talk');
      case 'talk':
        if (time > 1 && idle) this.next('wait');
        return;
      case 'wait':
        if (time < T.rest) return;
        this.door('front', true);
        who.go(...[...T.inside].reverse().slice(1), T.door);
        return this.next('leave');
      case 'leave':
        if (who.walk.path.length) return;
        this.door('front', false);
        return this.next('away');
      case 'away':
        if (time > T.before) this.next('knock');
    }
  }

  private next(phase: Phase): void { this.phase = phase; this.time = 0; }

  private say(who: 'dani' | 'man' | 'marci', id: string): void {
    const text = TEXTS2[id]!;
    if (who === 'dani') this.game.subtitles.sayText(text);
    else this.game.subtitles.sayLine({ who: 'marci', name: TEXTS2[`speaker.${who}`]!, text });
  }

  private door(id: string, open: boolean): void {
    const door = this.game.world.doors.find((d) => d.id === id);
    if (door && door.isOpen !== open) door.toggle();
  }
}
