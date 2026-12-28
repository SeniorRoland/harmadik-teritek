import { type BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { ATTIC, LOCK as L, SMALL_PROPS } from '../config';
import { TEXTS3 } from '../story/chapter3/texts.hu';
import { lockBox as B } from './atticLayout';
import { shade } from './decor/Kit';
import { type LoftKind, LoftKit } from './decor/LoftKit';

const TURN = Math.PI * 2, STEP = TURN / 10;
/** A tárcsának ez a szöge néz a játékosra: a kamera kicsit felülről látja. */
const READ = 0.5;
const HAND = "'Segoe Script', 'Bradley Hand', cursive";

function sheet(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = width;
  canvas.height = height;
  draw(g);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** Kézírás egy lapra, soronként. */
export function handwriting(g: CanvasRenderingContext2D, lines: readonly string[], x: number, y: number, size: number, width: number): void {
  g.fillStyle = '#2b3350';
  g.font = `${size}px ${HAND}`;
  lines.forEach((line, i) => g.fillText(line, x, y + i * size * 1.5, width));
}

/** A leragasztott boríték eleje, rajta a címzés. A lap 1024 képpont széles. */
export function letterFace(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, 1024, 693);
  g.strokeStyle = 'rgb(120 100 70 / 0.5)'; g.lineWidth = 4; g.strokeRect(6, 6, 1012, 681);
  handwriting(g, TEXTS3['envelope.label']!.split('\n'), 290, 330, 92, 660);
}

/** Fekvő henger a tíz számjeggyel. A −Z felé néz; a számjegyek a −X felé olvashatók, mert a játékos dél felé nézi. */
function dialGeometry(): BufferGeometry {
  const { radius, width } = L.dial, g = new CylinderGeometry(radius, radius, width, 60).rotateZ(Math.PI / 2), flat = g.toNonIndexed(), q = flat.getAttribute('position'), m = flat.getAttribute('normal'), w = flat.getAttribute('uv');
  // Háromszögenként folytonos, hogy a varratnál se forduljon vissza a szalag.
  for (let i = 0; i < q.count; i += 3) {
    let first = 0;
    for (let k = i; k < i + 3; k++) {
      if (Math.abs(m.getX(k)) > 0.5) { w.setXY(k, 0.02, 0.005); continue; }
      let v = Math.atan2(q.getY(k), -q.getZ(k)) / TURN;
      if (k === i) first = v; else { while (v - first > 0.5) v -= 1; while (v - first < -0.5) v += 1; }
      w.setXY(k, 0.5 - q.getX(k) / width, v);
    }
  }
  g.dispose();
  return flat;
}

/** Antal ládikája: vasalt, durva deszkából, rúdlakattal az elején; a fedelén felirat, benne a napló és a boríték. A helye a ház alaprajza szerinti. */
export class LockBox {
  readonly object = new Group();
  readonly materials: MeshStandardMaterial[];
  private readonly lid = new Group();
  private readonly padlock = new Group();
  private readonly shackle = new Group();
  private readonly dials: Mesh[] = [];
  private readonly angles: number[] = [];
  private readonly plain = new MeshStandardMaterial({ color: 0xa89c88, roughness: 0.42, metalness: 0.25 });
  private readonly chosen = new MeshStandardMaterial({ color: 0xc8b898, roughness: 0.42, metalness: 0.25, emissive: 0xffc27a, emissiveIntensity: 0.9 });
  private readonly paper = new MeshStandardMaterial({ color: 0x9c9080, roughness: 0.9 });
  private readonly letter = new MeshStandardMaterial({ color: 0xb4a894, roughness: 0.85 });
  private readonly diary = new Group();
  private readonly envelope: Mesh;
  /** Ennyi másodperc telt el a nyitás óta. */
  private since = 0;

  constructor(use: (kind: LoftKind) => MeshStandardMaterial) {
    const { object, lid, padlock, shackle } = this, [w, h, d] = ATTIC.box.size, X = w / 2, t = 0.015, lidH = 0.045, y1 = h - lidH, { dial } = L;
    object.name = 'lockBox';
    object.position.set((B.x0 + B.x1) / 2, B.y0, B.z0);
    const brass = new MeshStandardMaterial({ color: 0x8f7440, roughness: 0.42, metalness: 0.45, vertexColors: true });
    this.materials = [brass, this.plain, this.chosen, this.paper, this.letter];
    const put = (parent: Group, kit: LoftKit, over?: MeshStandardMaterial) => {
      for (const [kind, g] of kit.merged()) {
        const mesh = new Mesh(g, over ?? use(kind));
        mesh.castShadow = mesh.receiveShadow = true;
        parent.add(mesh);
      }
    };
    const kit = (seed: number) => new LoftKit(seed).at({ x: 0, z: 0, yaw: 0 }), WOOD = 0xb08c6c, IRON = 0x8e8780;

    // Két-két szál deszka körben, közte rés; a sarkokon és a két pánt alatt vas.
    const body = kit(88);
    body.box('timber', -X, X, 0, t, 0, d, 0x8a705a);
    for (let i = 0; i < 2; i++) {
      const a = t + (i * (y1 - t)) / 2 + 0.0004, b = t + ((i + 1) * (y1 - t)) / 2 - 0.0004;
      for (const [z0, z1] of [[0, t], [d - t, d]] as const) body.box('timber', -X, X, a, b, z0, z1, shade(WOOD, 0.8 + body.rnd() * 0.35));
      for (const s of [-1, 1]) body.box('timber', s > 0 ? X - t : -X, s > 0 ? X : -X + t, a, b, t, d - t, shade(WOOD, 0.8 + body.rnd() * 0.35));
    }
    const STRAP = 0.158;
    for (const s of [-1, 1]) {
      body.box('iron', s * STRAP - 0.012, s * STRAP + 0.012, 0, y1 - 0.001, -0.003, 0.001, IRON);
      body.nails([s * STRAP, 0.02, -0.003], [s * STRAP, y1 - 0.02, -0.003], 4, 0.0038);
      for (const z of [0, d]) for (const y of [0.004, y1 - 0.038]) {
        body.box('iron', s > 0 ? X - 0.036 : -X - 0.0025, s > 0 ? X + 0.0025 : -X + 0.036, y, y + 0.034, z - 0.0025, z + 0.0025, IRON);
        body.box('iron', s > 0 ? X - 0.001 : -X - 0.0025, s > 0 ? X + 0.0025 : -X + 0.001, y, y + 0.034, z ? z - 0.036 : 0, z ? z : 0.036, IRON);
        body.nails([s * (X - 0.024), y + 0.017, z ? z + 0.0025 : -0.0025], [s * (X - 0.024), y + 0.017, z ? z + 0.0025 : -0.0025], 1, 0.0034);
      }
      // Kötélfül a két végén.
      body.add('linen', new TorusGeometry(0.03, 0.005, 6, 14, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(s * (X + 0.003), y1 * 0.72, d / 2), 0x9a8258);
    }
    // A zárfül: a szeme átnéz a fedél pántjának résén.
    const EYE = 0.128, OUT = dial.out;
    body.box('iron', -0.02, 0.02, EYE - 0.028, y1 - 0.002, -0.0025, 0.001, IRON);
    body.add('iron', new TorusGeometry(0.0125, 0.0028, 6, 16).scale(1, 1, 1.55).rotateY(Math.PI / 2).translate(0, EYE, -OUT + 0.009), 0xa8a098);
    put(object, body);

    // A fedél a hátsó élén fordul: három deszka, pántok, elöl a lehajló zárpánt.
    const top = kit(89), z0 = -d - 0.004;
    for (let i = 0; i < 3; i++) top.box('timber', -X - 0.004, X + 0.004, lidH - t, lidH, z0 + (i * (d + 0.008)) / 3 + 0.0008, z0 + ((i + 1) * (d + 0.008)) / 3 - 0.0008, shade(WOOD, 0.85 + top.rnd() * 0.35));
    for (const [a, b] of [[z0, z0 + t], [0.004 - t, 0.004]] as const) top.box('timber', -X - 0.004, X + 0.004, 0.001, lidH - t, a, b, shade(WOOD, 0.95));
    for (const s of [-1, 1]) {
      top.box('timber', s > 0 ? X + 0.004 - t : -X - 0.004, s > 0 ? X + 0.004 : -X - 0.004 + t, 0.001, lidH - t, z0 + t, 0.004 - t, shade(WOOD, 0.9));
      top.box('iron', s * STRAP - 0.012, s * STRAP + 0.012, lidH - 0.001, lidH + 0.0025, z0 - 0.002, 0.006, IRON);
      top.box('iron', s * STRAP - 0.012, s * STRAP + 0.012, 0.002, lidH + 0.0025, z0 - 0.003, z0, IRON);
      top.nails([s * STRAP, lidH + 0.0025, z0 + 0.025], [s * STRAP, lidH + 0.0025, -0.025], 5, 0.0038);
    }
    top.box('iron', -0.015, 0.015, lidH - 0.001, lidH + 0.0025, z0 - 0.004, z0 + 0.045, IRON);
    top.nails([0, lidH + 0.0025, z0 + 0.012], [0, lidH + 0.0025, z0 + 0.034], 2, 0.0036);
    top.box('iron', -0.015, 0.015, EYE - y1 + 0.017, lidH + 0.0025, z0 - 0.0065, z0 - 0.003, IRON);
    for (const s of [-1, 1]) top.box('iron', s > 0 ? 0.0065 : -0.015, s > 0 ? 0.015 : -0.0065, EYE - y1 - 0.02, EYE - y1 + 0.018, z0 - 0.0065, z0 - 0.003, IRON);
    top.box('iron', -0.015, 0.015, EYE - y1 - 0.028, EYE - y1 - 0.018, z0 - 0.0065, z0 - 0.003, IRON);
    lid.position.set(0, y1, d);
    put(lid, top);
    const label = new Mesh(new PlaneGeometry(0.27, 0.085), this.paper);
    label.rotation.set(-Math.PI / 2, 0, Math.PI, 'XYZ');
    label.position.set(0.004, lidH + 0.0012, -d * 0.42);
    label.receiveShadow = true;
    label.name = 'label';
    lid.add(label);

    // A lakat: hat gyűrű egy rúdon, két végén gomb, fölötte a kengyel, amely átbújik a zárfülön.
    const at = (i: number) => (2.5 - i) * dial.pitch + (i < 2 ? dial.pair : i < 4 ? 0 : -dial.pair), end = at(0) + dial.width / 2, r = dial.radius;
    padlock.position.set(0, dial.y, -dial.out);
    const bar = kit(90), disc = (x: number, wide: number, radius: number, tone: number) => bar.add('iron', new CylinderGeometry(radius, radius, wide, 32).rotateZ(Math.PI / 2).translate(x, 0, 0), tone);
    disc(0, end * 2, r * 0.995, 0x3a3632);
    for (const s of [-1, 1]) {
      disc(s * (end + 0.0065), 0.011, r * 1.12, 0xffffff); disc(s * (end + 0.0145), 0.005, r * 0.8, 0xd8d0c4);
      disc(s * dial.pitch + s * (dial.pair / 2 - 0.0001), 0.0032, r * 1.05, 0xe8e0d4);
      // Rovátka jelzi, melyik számjegy számít.
      bar.box('iron', s * (end + 0.0065) - 0.004, s * (end + 0.0065) + 0.004, Math.sin(READ) * r * 1.12 - 0.0009, Math.sin(READ) * r * 1.12 + 0.0009, -Math.cos(READ) * r * 1.12 - 0.001, -Math.cos(READ) * r * 1.12 + 0.002, 0x2a2622);
    }
    put(padlock, bar, brass);
    const leg = end + 0.0065, up = EYE - dial.y + 0.004, arch = kit(91);
    const curve = new CatmullRomCurve3([[-leg, 0.01], [-leg, up * 0.62], [-leg * 0.86, up * 0.93], [-leg * 0.55, up], [0, up], [leg * 0.55, up], [leg * 0.86, up * 0.93], [leg, up * 0.62], [leg, 0.01]].map(([x, y]) => new Vector3(x! + leg, y!, 0)), false, 'catmullrom', 0.4);
    arch.add('iron', new TubeGeometry(curve, 48, 0.0036, 10), 0xc8c2ba, [0.2, 0.05]);
    shackle.position.x = -leg;
    put(shackle, arch);
    padlock.add(shackle);
    const wheel = dialGeometry();
    for (let i = 0; i < L.start.length; i++) {
      const mesh = new Mesh(wheel, this.plain);
      mesh.position.x = at(i);
      mesh.name = `dial:${i}`;
      // Az árnyékot a rúd veti: a gyűrűk közti hajszálrés fogazott lenne.
      mesh.receiveShadow = true;
      this.dials.push(mesh);
      this.angles.push(this.angleOf(L.start[i]!));
      padlock.add(mesh);
    }
    object.add(lid, padlock);

    // A napló kockás füzet vászonkötésben, benne a szalag; mellette a boríték. Alattuk iratok töltik ki a ládikát.
    const { diary } = this, z = d / 2, W = 0.072, D = 0.1, book = kit(92), papers = kit(93);
    for (const [a, b] of [[0, 0.003], [0.02, 0.023]] as const) book.box('leather', -W, W, a, b, -D, D, 0x6a4a40);
    book.box('leather', W - 0.003, W, 0, 0.023, -D, D, 0x5a3e36);
    book.box('card', -W + 0.003, W - 0.003, 0.003, 0.02, -D + 0.003, D - 0.003, 0xe0d2ae);
    put(diary, book);
    diary.position.set(-0.1, 0.06, z);
    diary.rotation.y = 0.08;
    const [EW, EH] = SMALL_PROPS.envelope, envelope = this.envelope = new Mesh(new PlaneGeometry(EW, EH).rotateX(-Math.PI / 2).rotateY(Math.PI), this.letter);
    envelope.position.set(0.1, 0.072, z);
    envelope.rotation.y = -0.1;
    envelope.receiveShadow = true;
    papers.box('card', -0.19, -0.02, t, 0.058, t + 0.008, d - t - 0.004, 0xc4b48e);
    papers.box('card', 0.012, 0.19, t, 0.07, t + 0.006, d - t - 0.006, 0xd4c6a4);
    put(object, papers);
    object.add(diary, envelope);
  }

  /** A feliratok és a számjegyek képe. */
  drawLabels(): void {
    const [W, H] = [256, 220], strip = sheet(W, H * 10, (g) => {
      g.fillStyle = '#a68a52'; g.fillRect(0, 0, W, H * 10);
      // Kopás és patina.
      for (let i = 0; i < 900; i++) { g.fillStyle = i % 3 ? 'rgb(60 42 18 / 0.10)' : 'rgb(235 210 150 / 0.10)'; g.fillRect(Math.random() * W, Math.random() * H * 10, 2 + Math.random() * 46, 1 + Math.random() * 3); }
      g.font = '700 168px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let d = 0; d < 10; d++) {
        // A vászon felülről lefelé, a szalag alulról felfelé számol.
        const y = H * 10 - (d + 0.5) * H;
        g.fillStyle = 'rgb(240 220 170 / 0.55)'; g.fillText(String(d), W / 2 + 3, y + 12);
        g.fillStyle = '#1c130a'; g.fillText(String(d), W / 2, y + 8);
        g.fillStyle = 'rgb(30 20 8 / 0.7)'; g.fillRect(0, y - H / 2 - 3, W, 6);
      }
      g.fillStyle = 'rgb(35 22 8 / 0.55)'; g.fillRect(0, 0, 14, H * 10); g.fillRect(W - 14, 0, 14, H * 10);
    });
    // A szalag körbeér: az alsó félkör képpontjai a 0 alá esnek.
    strip.wrapT = RepeatWrapping;
    for (const m of [this.plain, this.chosen]) m.map = strip;
    this.chosen.emissiveMap = strip;
    this.paper.map = sheet(1024, 322, (g) => {
      g.fillStyle = '#d6c9a6'; g.fillRect(0, 0, 1024, 322);
      g.strokeStyle = '#8d7a55'; g.lineWidth = 5; g.strokeRect(12, 12, 1000, 298);
      handwriting(g, [TEXTS3['box.label']!], 70, 195, 80, 890);
      // Megsárgult, foltos papír.
      g.fillStyle = 'rgb(90 60 25 / 0.16)';
      for (const [x, y, r] of [[930, 60, 120], [120, 290, 90], [600, 310, 60]] as const) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    });
    this.letter.map = sheet(1024, 693, letterFace);
    for (const m of this.materials) m.needsUpdate = true;
  }

  private angleOf(digit: number): number { return READ - (digit + 0.5) * STEP; }

  /** `selected`: a kiemelt tárcsa, vagy −1. A fedél akkor nyílik, ha a zár nyitva. Igaz, amíg mozog valami. */
  update(dt: number, digits: readonly number[], selected: number, open: boolean): boolean {
    let moving = false;
    this.dials.forEach((mesh, i) => {
      // A rövidebb irányba gördül a számjegyhez.
      const gap = Math.atan2(Math.sin(this.angleOf(digits[i]!) - this.angles[i]!), Math.cos(this.angleOf(digits[i]!) - this.angles[i]!));
      if (Math.abs(gap) > 1e-4) { this.angles[i]! += gap * (1 - Math.exp(-L.spin * dt)); moving = true; }
      mesh.rotation.x = this.angles[i]!;
      mesh.material = i === selected ? this.chosen : this.plain;
    });
    const before = this.since;
    this.since = open ? Math.min(L.fall + L.lift, before + dt) : 0;
    if (this.since !== before) { this.pose(); moving = true; }
    return moving;
  }

  /** Kipattan a kengyel, a lakat a ládika elé esik, aztán nyílik a fedél. */
  private pose(): void {
    const { padlock, shackle, lid, since } = this, drop = Math.min(1, since / L.fall), rest = L.dial.radius * 1.12;
    shackle.rotation.z = MathUtils.degToRad(L.shackle) * MathUtils.smoothstep(drop, 0, 0.45);
    const down = Math.max(0, (drop - 0.3) / 0.7) ** 2;
    padlock.position.y = MathUtils.lerp(L.dial.y, rest, down);
    padlock.position.z = -L.dial.out - 0.004 * down;
    padlock.rotation.y = MathUtils.degToRad(L.askew) * down;
    lid.rotation.x = MathUtils.degToRad(L.lid.open) * MathUtils.smoothstep(since - L.fall, 0, L.lift);
  }

  /** Betöltés után, átmenet nélkül. */
  set(digits: readonly number[], open: boolean): void {
    digits.forEach((d, i) => { this.angles[i] = this.angleOf(d); });
    this.since = open ? L.fall + L.lift : 0;
    this.pose();
    this.update(0, digits, -1, open);
  }

  /** A napló Dani kezében van. */
  holdDiary(on: boolean): void { this.diary.visible = !on; }
  holdLetter(on: boolean): void { this.envelope.visible = !on; }
}
