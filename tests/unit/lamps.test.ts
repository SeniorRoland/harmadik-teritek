import { BoxGeometry, Group, Mesh, MeshStandardMaterial, type Object3D, Texture, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { DOORS, LIGHTS, SWITCH, SWITCHES } from '../../src/config';
import { parseSave } from '../../src/core/Save';
import { Interactor } from '../../src/interact/Interactor';
import { SoundDirector, type SoundOutput } from '../../src/audio/SoundDirector';
import { PlayerController } from '../../src/player/PlayerController';
import { initialStory } from '../../src/story/StoryMachine';
import { roomAt } from '../../src/world/rooms';
import { World } from '../../src/world/World';

const lampRooms = [LIGHTS.lamp, ...LIGHTS.static].map((l) => l.room);

describe('villanykapcsolók', () => {
  it('minden lámpás helyiségben pontosan egy van, a lámpával egy helyiségben, a falon', () => {
    expect(SWITCHES.map((s) => s.room).sort()).toEqual([...lampRooms].sort());
    const world = new World();
    for (const s of SWITCHES) {
      const yaw = (s.yaw * Math.PI) / 180, dx = Math.sin(yaw), dz = Math.cos(yaw);
      expect(roomAt(s.x + dx * 0.2, s.z + dz * 0.2), s.room).toBe(s.room);
      const wall = world.solid.raycast(new Vector3(s.x + dx * 0.5, SWITCH.height, s.z + dz * 0.5), new Vector3(-dx, 0, -dz), 2);
      expect(wall, s.room).toBeCloseTo(0.5, 2);
    }
  });
  it.each(SWITCHES)('$room: szemből célozva elérhető, és nem takarja ajtótok', (s) => {
    const world = new World(), yaw = (s.yaw * Math.PI) / 180;
    const from = { x: s.x + Math.sin(yaw), y: SWITCH.height, z: s.z + Math.cos(yaw) };
    expect(new Interactor(world).pick(from, yaw, 0, [])?.lamp).toBe(s.room);
    for (const d of DOORS) if (Math.hypot(d.x - s.x, d.z - s.z) < 1.5) {
      const along = d.wall === 'x' ? Math.abs(d.x - s.x) : Math.abs(d.z - s.z);
      expect(along).toBeGreaterThan(d.width / 2 + 0.1 + SWITCH.size[0] / 2);
    }
  });
  it('kezdetben csak az étkezőben és a folyosón ég a lámpa', () => {
    expect(new World().litLamps().sort()).toEqual(['hall', 'living']);
  });
  it('a kapcsoló a saját lámpáját váltja, a fénye és az izzója is követi', () => {
    const world = new World();
    world.lampsDirty = false;
    world.toggleLamp('living');
    expect(world.litLamps()).toEqual(['hall']);
    expect(world.lamps.light.intensity).toBe(0);
    expect(world.lampsDirty).toBe(true);
    world.toggleLamp('living');
    world.toggleLamp('kitchen');
    expect(world.lamps.light.intensity).toBe(LIGHTS.lamp.intensity);
    expect(world.litLamps().sort()).toEqual(['hall', 'kitchen', 'living']);
  });
  it('a billenő állása mutatja, hogy ég-e a lámpa', () => {
    const world = new World(), wood = new MeshStandardMaterial();
    const part = (name: string, y: number, z: number) => {
      const m = new Mesh(new BoxGeometry(0.02, 0.02, 0.02).translate(z, y, 0), wood);
      m.name = name;
      return m;
    };
    const base = new Mesh(new BoxGeometry(0.01, 0.146, 0.106), wood);
    base.name = 'Plane_PlasticBase_0';
    world.switches.attach(new Group().add(base, part('Plane001_Switch_0', -0.01, 0.02)));
    const lever = (room: string): Object3D => world.object.getObjectByName(`switch:${room}`)!.getObjectByName('lever')!;
    const kitchen = lever('kitchen').scale.y;
    expect(lever('hall').scale.y).toBe(-kitchen);
    world.toggleLamp('kitchen');
    expect(lever('kitchen').scale.y).toBe(-kitchen);
  });
  it('1994-ben akkor is ég az étkező lámpája, ha most le van kapcsolva', () => {
    const world = new World();
    world.toggleLamp('living');
    world.setPast(true);
    expect(world.lamps.light.intensity).toBe(LIGHTS.lamp.intensity);
    expect(world.shownLamps()).toContain('living');
    world.setPast(false);
    expect(world.lamps.light.intensity).toBe(0);
    expect(world.litLamps()).not.toContain('living');
  });
  it('a sötét helyiség más tükröződést kap, mint a kivilágított', () => {
    const world = new World(), on = new Texture(), off = new Texture();
    world.probes = new Map([['kitchen', { on, off }]]);
    world.applyProbes();
    const env = () => {
      let map: Texture | null = null;
      world.props.object.traverse((o) => { if (o.name === 'prop:stove') map = ((o as Mesh).material as MeshStandardMaterial).envMap; });
      return map;
    };
    expect(env()).toBe(off);
    world.toggleLamp('kitchen');
    world.applyProbes();
    expect(env()).toBe(on);
  });
  it('a koppanásra elhalványul minden égő lámpa, utána visszatér', () => {
    const world = new World();
    world.lamps.setLevel(0.5);
    expect(world.lamps.light.intensity).toBeCloseTo(LIGHTS.lamp.intensity / 2);
    world.lamps.setLevel(1);
    expect(world.lamps.light.intensity).toBe(LIGHTS.lamp.intensity);
  });
  it('kattan, a kapcsoló helyén', () => {
    const played: unknown[] = [];
    const out: SoundOutput = { play: (id, o) => played.push([id, o?.at]), setGroup() {}, setLoop() {}, flutterRadio() {} };
    const world = new World();
    new SoundDirector(world, new PlayerController(world.colliders), out).lightSwitch('hall');
    const s = SWITCHES.find((x) => x.room === 'hall')!;
    expect(played).toEqual([['light_switch', { x: s.x, y: SWITCH.height, z: s.z }]]);
  });
});

describe('a lámpák mentése', () => {
  const save = { version: 1, chapter: 1, story: initialStory(), openDoors: [], savedAt: '2026-12-25T10:00:00Z', player: { x: 6, y: 0, z: 6, yaw: 0, pitch: 0 } };
  it('visszatölthető, és a régi, lámpa nélküli mentés is érvényes', () => {
    expect(parseSave(JSON.stringify({ ...save, lamps: ['kitchen'] }))?.lamps).toEqual(['kitchen']);
    expect(parseSave(JSON.stringify(save))).not.toBeNull();
    expect(parseSave(JSON.stringify({ ...save, lamps: [3] }))).toBeNull();
  });
  it('a világ a mentett lámpákat kapcsolja fel, az ismeretlent kihagyja', () => {
    const world = new World();
    world.restoreLamps(['kitchen', 'nincs-ilyen']);
    expect(world.litLamps()).toEqual(['kitchen']);
  });
});
