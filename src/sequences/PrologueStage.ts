import { CanvasTexture, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, type Object3D, type PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3, type Vector3Like } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GROUND, PLAYER, PROLOGUE as P } from '../config';
import { TEXTS } from '../story/chapter1/texts.hu';
import { Car } from '../world/Car';
import { drawSms } from '../world/carScreens';
import { PrologueSite, siteHeight } from '../world/PrologueSite';
import type { World } from '../world/World';
import { Prologue, type PrologueInput, type PrologueOutput } from './Prologue';

const FORWARD = MathUtils.degToRad(PLAYER.start.yawDeg), LOOK = MathUtils.degToRad(P.lookYawDeg);
/** Az utastér doboza, amelyben nem esik a hó. */
const CABIN = new Matrix4().compose(new Vector3(-0.42, 0.9, 0), new Quaternion(), new Vector3(1.4, 0.6, 0.78));

const wasSeen = (): boolean => { try { return localStorage.getItem(P.seenKey) !== null; } catch { return false; } };
const markSeen = (): void => { try { localStorage.setItem(P.seenKey, '1'); } catch { /* A mentés nélkül is játszható. */ } };

/** A prológus látványa: helyszín, autó, elakadásjelző, telefon. A menetét a `Prologue` dönti el. */
export class PrologueStage {
  readonly object = new Group();
  private readonly flow: Prologue;
  private readonly site: PrologueSite;
  private readonly carModel: Car;
  private readonly phone = new Group();
  private readonly screen: { context: CanvasRenderingContext2D; texture: CanvasTexture } | undefined;
  private readonly input: PrologueInput = { x: 0, z: 0, yaw: 0, throttle: 0, talking: false };
  private readonly inverse = new Matrix4();
  private readonly turn = new Quaternion();
  private bars = -1;
  private readonly seen = wasSeen();

  constructor(private readonly world: World, camera: PerspectiveCamera, out: PrologueOutput) {
    this.site = new PrologueSite(world.surfaces);
    this.carModel = new Car(world.surfaces);
    const { triangle } = this.carModel;
    triangle.visible = false;
    this.object.add(this.site.object, this.carModel.object, triangle);
    this.flow = new Prologue({
      say: (id) => out.say(id),
      effect: (id) => {
        if (id === 'takeTriangle') { this.carModel.hatch = 1; triangle.visible = true; }
        if (id === 'putTriangle') this.place(triangle);
        if (id === 'arrive') markSeen();
        out.effect(id);
      },
    });

    const add = (o: Object3D, order: number) => { o.renderOrder = order; this.phone.add(o); };
    add(new Mesh(new RoundedBoxGeometry(0.084, 0.172, 0.009, 3, 0.004).translate(0, 0, -0.006), new MeshBasicMaterial({ color: 0x050506, depthTest: false, transparent: true, fog: false })), 20);
    this.phone.visible = false;
    this.phone.name = 'phone';
    camera.add(this.phone);
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 1680;
    const context = canvas.getContext('2d');
    if (!context) return;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    this.screen = { context, texture };
    add(new Mesh(new PlaneGeometry(0.078, 0.1638), new MeshBasicMaterial({ map: texture, depthTest: false, transparent: true, fog: false })), 21);
  }

  get phase() { return this.flow.phase; }
  get active(): boolean { return this.flow.active; }
  /** Az erdei út látszik, még nem váltott a kép az utcára. */
  get onSite(): boolean { return this.site.object.visible; }
  get seated(): boolean { return this.flow.seated && this.flow.active; }
  get frozen(): boolean { return this.flow.active && this.flow.frozen; }
  /** Az autó elakadt: a gázzal próbálkozhat. */
  get stuck(): boolean { return this.flow.active && this.flow.phase === 'stuck'; }
  get reading(): boolean { return this.flow.phase === 'sms'; }
  get car() { return this.flow.car; }
  get title(): boolean { return this.flow.title; }
  get darkness(): number { return this.flow.darkness; }
  get prompt(): string | undefined { return this.flow.prompt ?? (this.seen && this.flow.canSkip ? 'action.skip' : undefined); }

  start(): void {
    this.carModel.hatch = 0;
    this.carModel.triangle.visible = false;
    this.site.object.visible = this.carModel.object.visible = true;
    this.flow.start();
    this.carModel.update(0, this.flow.car, true, false);
    this.shelter();
  }

  /** Betöltéskor egyszer mindent kirajzol, hogy vezetés közben semmi ne akkor kerüljön a videókártyára. */
  warm(render: () => void): void {
    const parts: Object3D[] = [this.site.object, this.carModel.object, this.carModel.triangle, this.phone], culled: Object3D[] = [];
    this.showPhoneScreen(1);
    for (const p of parts) {
      p.visible = true;
      p.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
    }
    // Előbb kívülről, aztán az ülésből: a karosszéria és az utastér sosem látszik egyszerre.
    for (const seated of [false, true]) { this.carModel.update(0, this.flow.car, seated, false); render(); }
    for (const o of culled) o.frustumCulled = true;
    this.leaveSite();
  }

  /** Menet közben félbeszakítva: a kép azonnal kivilágosodik. */
  stop(): void { this.flow.stop(); }

  leaveSite(): void {
    this.site.object.visible = this.carModel.object.visible = this.carModel.triangle.visible = this.phone.visible = false;
    Car.lightsOff();
    this.world.snowfall.setCabin(undefined);
  }

  /** `button`: a gomb átugorhat is, a kattintás nem. */
  act(button: boolean): void {
    if (this.flow.prompt === undefined && button && this.seen && this.flow.canSkip) this.flow.skip();
    else this.flow.act();
  }

  limitYaw(yaw: number): number { return MathUtils.clamp(yaw, FORWARD - LOOK, FORWARD + LOOK); }

  update(dt: number, at: Vector3Like, yaw: number, throttle: number, talking: boolean, steady: boolean): void {
    const { input, flow, carModel } = this;
    input.x = at.x; input.z = at.z; input.yaw = yaw; input.throttle = throttle; input.talking = talking;
    flow.update(dt, input);
    if (!this.onSite) return;
    carModel.update(dt, flow.car, flow.seated, steady);
    this.shelter();
    if (flow.phase === 'carry') this.carry(carModel.triangle, at, yaw);
    // A csomagtartót Dani lecsukja, amikor a jelzőt letette.
    if (flow.phase === 'placed') carModel.hatch = 0;
    this.showPhone();
  }

  animate(dt: number): void { this.site.update(dt); }

  /** Az ülésből néz: a kamera az autóval együtt dől és fordul. */
  placeCamera(camera: PerspectiveCamera): void {
    const { body } = this.carModel;
    camera.position.set(P.eye.x, P.eye.y, P.eye.z);
    body.localToWorld(camera.position);
    camera.quaternion.premultiply(body.getWorldQuaternion(this.turn));
  }

  private shelter(): void {
    this.world.snowfall.setCabin(this.flow.seated ? this.inverse.multiplyMatrices(this.carModel.body.matrixWorld, CABIN).invert() : undefined);
  }

  /** A kézben tartott jelző oldalt, derékmagasságban. */
  private carry(triangle: Group, at: Vector3Like, yaw: number): void {
    const side = 0.3, ahead = 0.62;
    triangle.position.set(at.x - Math.sin(yaw) * ahead + Math.cos(yaw) * side, at.y + 0.95, at.z - Math.cos(yaw) * ahead - Math.sin(yaw) * side);
    triangle.rotation.set(0, yaw + 0.5, 0);
  }

  private place(triangle: Group): void {
    const x = this.input.x - Math.sin(this.input.yaw) * P.triangle.ahead, z = MathUtils.clamp(this.input.z - Math.cos(this.input.yaw) * P.triangle.ahead, P.stop.z - P.road.half, P.stop.z + P.road.half);
    triangle.position.set(x, GROUND.level + siteHeight(x, z) - 0.005, z);
    triangle.rotation.set(0, -Math.PI / 2, 0);
  }

  private showPhone(): void {
    const { flow, phone } = this, up = flow.phone * flow.phone * (3 - 2 * flow.phone);
    phone.visible = up > 0;
    if (!phone.visible) return;
    phone.position.set(0, -0.012 - 0.26 * (1 - up), -0.155);
    phone.rotation.set(-0.5 * (1 - up), 0, 0.02);
    // Az üzenet egyetlen vonalnyi térerőn érkezett, elolvasás közben az is eltűnik.
    this.showPhoneScreen(flow.phase === 'sms' && flow.time < 3 ? 1 : 0);
  }

  private showPhoneScreen(bars: number): void {
    const { screen } = this;
    if (!screen || bars === this.bars) return;
    this.bars = bars;
    drawSms(screen.context, P.clock, TEXTS['prologue.sms']!, bars);
    screen.texture.needsUpdate = true;
  }
}
