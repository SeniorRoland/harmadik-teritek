import { PerspectiveCamera, Scene, Vector3, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { FIRE, HOUSE, LIGHTS, REFLECTION, REFLECTION_TIMELINE as T, SUBTITLE, WINDOWS } from '../../src/config';
import { StoryRunner } from '../../src/core/StoryRunner';
import { Inspector } from '../../src/interact/Inspector';
import { createReflectionPose, reflectionPose } from '../../src/sequences/ReflectionSequence';
import type { SequenceEffect } from '../../src/sequences/Sequencer';
import { initialStory } from '../../src/story/StoryMachine';
import { TEXTS } from '../../src/story/chapter1/texts.hu';
import { MeshBasicMaterial } from 'three';
import { Fire } from '../../src/world/Fire';
import { WindowReflection } from '../../src/render/WindowReflection';

const at = (t: number) => reflectionPose(t, createReflectionPose());

function play(seconds: number) {
  const log: { t: number; what: string }[] = [];
  let t = 0;
  const story = new StoryRunner({
    say: (id) => log.push({ t, what: id }), save() {}, effect: (id: SequenceEffect) => log.push({ t, what: id }), setRadio() {}, hintSound() {},
  });
  story.start({ ...initialStory(), beat: 'aftermath', clues: ['photo'] });
  story.send({ type: 'zone:enter', zone: 'living' });
  story.send({ type: 'zone:enter', zone: 'livingWindow' });
  while (story.state.beat === 'aftermath') story.update(0.05);
  log.length = 0;
  story.start(story.state);
  for (; t < seconds; t += 0.05) story.update(0.05);
  return { story, log, when: (what: string) => log.find((l) => l.what === what)?.t };
}

describe('8.2 jelenet: időzítés', () => {
  it('a sorrend: tűz fellobban, mondat, két másodperc csend, egyetlen koppanás, fekete', () => {
    const { log, when, story } = play(T.end + 1);
    expect(log.map((l) => l.what)).toEqual(['reflectionStart', 'window.him', 'fireFlare', 'reflection.dani', 'lastKnock', 'cutToBlack']);
    const sentence = SUBTITLE.baseTime + TEXTS['reflection.dani']!.length * SUBTITLE.perCharacter;
    expect(when('lastKnock')! - when('reflection.dani')! - sentence).toBeCloseTo(2, 0);
    expect(story.state.beat).toBe('end');
  });
  it('a kamera egy másodperc alatt ér a helyére, ugrás nélkül', () => {
    expect(REFLECTION.blendTime).toBe(1);
    expect(at(0).camera).toBe(0);
    expect(at(0.5).camera).toBeCloseTo(0.5);
    expect(at(1).camera).toBe(1);
    expect(at(T.end).camera).toBe(1);
  });
  it('előbb a szoba tükröződik, a fellobbanáskor jön elő az arc, utána kerül mellé a fénykép', () => {
    expect(at(T.flare - 0.1).room).toBe(1);
    expect(at(T.flare).face).toBe(0);
    expect(at(T.photoBeside).face).toBe(1);
    expect(at(T.photoBeside).photoBeside).toBe(0);
    expect(at(T.line).photoBeside).toBe(1);
    expect(at(T.flare).flare).toBe(1);
    expect(T.him).toBeGreaterThanOrEqual(T.photoUp + T.photoUpTime);
    expect([at(0).figure, at(T.flare).figure, at(T.photoBeside).figure]).toEqual([1, 1, 0]);
    expect(at(T.flare + REFLECTION.flare.rise).flare).toBeCloseTo(REFLECTION.flare.peak);
  });
  it('a cím csak a vágás után látszik, és a vágás azonnali', () => {
    expect([at(T.black - 0.01).black, at(T.black).black]).toEqual([false, true]);
    expect([at(T.title - 0.01).title, at(T.title).title]).toEqual([false, true]);
    expect(T.title).toBeGreaterThan(T.black);
  });
  it('betöltéskor a befejezett fejezet nem játssza újra a jelenetet', () => {
    const story = new StoryRunner({ say() {}, save() {}, effect() {}, setRadio() {}, hintSound() {} });
    story.start({ ...initialStory(), beat: 'end' });
    expect(story.sequence).toBeUndefined();
  });
});

describe('8.2 jelenet: tükörkép', () => {
  const window = WINDOWS.find((w) => w.id === 'living')!;
  it('a kamera a szobában, egy ablaktábla közepe előtt áll, nem az osztóléc előtt', () => {
    expect(REFLECTION.camera.z).toBeLessThan(HOUSE.depth - HOUSE.outerWall / 2);
    expect(Math.abs(REFLECTION.camera.x - window.x)).toBeGreaterThan(0.3);
    expect(Math.abs(REFLECTION.camera.x - window.x)).toBeLessThan(window.width / 2 - 0.3);
  });
  it('a szoba képe az üveg túloldaláról készül, és az üveg előtti dolgok maradnak csak rajta', () => {
    const reflection = new WindowReflection();
    const shots: { z: number; near: number; look: number; hidden: boolean }[] = [];
    const fake = {
      setRenderTarget() {}, clear() {},
      render: (_s: Scene, c: PerspectiveCamera) => {
        c.updateMatrixWorld();
        shots.push({ z: c.position.z, near: c.near, look: c.getWorldDirection(new Vector3()).z, hidden: !reflection.glass.visible });
      },
    } as unknown as WebGLRenderer;
    reflection.capture(fake, new Scene());
    const [shot] = shots;
    const mirror = reflection.glass.position.z;
    expect(shot!.z - mirror).toBeCloseTo(mirror - REFLECTION.camera.z);
    expect(shot!.look).toBeCloseTo(-1);
    expect(shot!.near).toBeGreaterThan(shot!.z - mirror);
    expect(shot!.hidden).toBe(true);
  });
  it('csak a jelenet alatt látszik', () => {
    const reflection = new WindowReflection();
    expect(reflection.glass.visible).toBe(false);
    reflection.show(at(T.line), new PerspectiveCamera());
    expect(reflection.glass.visible).toBe(true);
    reflection.show(undefined);
    expect(reflection.glass.visible).toBe(false);
  });
  it('a koppanás után távolról egy alak áll közvetlenül az üveg mögött, közelről Dani pontos tükörképe', () => {
    const reflection = new WindowReflection(), camera = new PerspectiveCamera(), mirror = reflection.glass.position.z;
    camera.position.set(4.6, 1.6, 4);
    reflection.showFigure(1, camera);
    expect(reflection.glass.visible).toBe(true);
    expect(reflection.bust.position.z - mirror).toBeCloseTo(REFLECTION.figure.depth);
    expect(Math.abs(reflection.bust.position.x - window.x)).toBeLessThan(window.width / 2);
    camera.position.set(2.2, 1.6, 8.1);
    reflection.showFigure(1, camera);
    expect(reflection.bust.position.x).toBeCloseTo(2.2);
    expect(reflection.bust.position.z - mirror).toBeCloseTo(mirror - 8.1);
    reflection.showFigure(0, camera);
    expect(reflection.glass.visible).toBe(false);
  });
  it('Dani a tükörben ugyanolyan messze van az üvegtől, mint a kamera', () => {
    const reflection = new WindowReflection();
    const mirror = reflection.glass.position.z;
    expect(reflection.bust.position.z - mirror).toBeCloseTo(mirror - REFLECTION.camera.z);
    expect(reflection.bust.position.x).toBe(REFLECTION.camera.x);
  });
});

it('fellobbanáskor a tűz fénye erősebb', () => {
  const calm = new Fire(), high = new Fire();
  calm.update(0.1, false);
  high.update(0.1, false, 2);
  expect(high.light.intensity).toBeCloseTo(calm.light.intensity * 2);
  expect(calm.light.intensity).toBeGreaterThan(LIGHTS.fire.intensity * (1 - FIRE.flicker));
});

it('a jelenetben a kézben tartott fénykép a kamera előtt van, sötétítés nélkül, és el is tűnik', () => {
  const m = new MeshBasicMaterial();
  const inspector = new Inspector({ letter: m, hearing: m, paper: m, photoFront: m, photoBack: m, girlFront: m, girlBack: m, envelopeFront: m, envelopeBack: m, diaryFront: m, diaryBack: m, diaryPages: m, edge: m }), camera = new PerspectiveCamera();
  camera.position.set(1, 2, 3);
  inspector.hold(camera, 1, 1);
  const photo = inspector.photo;
  photo.updateWorldMatrix(true, false);
  const p = photo.getWorldPosition(new Vector3());
  expect(p.z).toBeCloseTo(3 - REFLECTION.photo.distance);
  expect(p.x).toBeCloseTo(1 + REFLECTION.photo.beside.x);
  expect(inspector.active).toBeUndefined();
  expect(photo.parent!.visible).toBe(true);
  inspector.release();
  expect(photo.parent!.visible).toBe(false);
});
