import { AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, type Camera, Color, Float32BufferAttribute, Group, MathUtils, Mesh, Points, ShaderMaterial, type SpotLight, Vector3, Vector4 } from 'three';
import { ATTIC as A, HOUSE, LIGHTS } from '../config';
import { NOISE_GLSL } from './noise';

const f = (v: number) => v.toFixed(5), moonward = new Vector3(LIGHTS.moon.x, LIGHTS.moon.y, LIGHTS.moon.z).normalize(), { window: W, hatch: H } = A;
const corner = (x: number, y: number, z: number) => `vec3(${f(x)}, ${f(y)}, ${f(z)})`;
/** Ami a derengést eltakarja: a két falazott tömb sarkai. */
const SOLID = [{ ...A.chimney, height: A.ridge }, A.smoker].map((b) => [corner(b.x0, 0, b.z0), corner(b.x1, b.height, b.z1)] as const);

/** Ami a porból világít: a telefon fénykúpja, az ablakon beeső holdfény és a feljáró derengése. A magasságok a padlás padlójától értendők. */
const LIT_GLSL = /* glsl */ `
uniform vec3 phoneAt, phoneTo, phoneColor;
uniform vec2 phoneCone;
uniform float hallGlow;
vec3 litDust(vec3 p, float soft) {
  vec3 d = p - phoneAt;
  float q = dot(d, d);
  vec3 light = phoneColor * smoothstep(phoneCone.x, phoneCone.y, dot(d, phoneTo) / sqrt(max(q, 1e-5))) / (q + soft);
  vec3 m = vec3(${f(moonward.x)}, ${f(moonward.y)}, ${f(moonward.z)});
  vec2 pane = p.yz + m.yz * (${f(HOUSE.width)} - p.x) / m.x - vec2(${f(W.y)}, ${f(W.z)});
  vec2 open = smoothstep(vec2(${f(W.height / 2)}, ${f(W.width / 2)}), vec2(${f(W.height / 2 - 0.05)}, ${f(W.width / 2 - 0.05)}), abs(pane)) * smoothstep(0.0, 0.03, abs(pane));
  light += vec3(0.42, 0.55, 0.8) * ${f(A.haze.moon)} * open.x * open.y;
  vec3 h = p - vec3(${f((H.x0 + H.x1) / 2)}, -0.3, ${f((H.z0 + H.z1) / 2)});
  light += vec3(1.0, 0.66, 0.36) * hallGlow * smoothstep(0.45, 0.95, h.y / length(h)) / (0.5 + dot(h, h));
  return light;
}`;

/** A padlás poros levegője: lebegő szemcsék a néző körül, és finom pára, amelyben látszik a fény útja. */
export class AtticAir {
  readonly object = new Group();
  private readonly shared = { phoneAt: { value: new Vector3() }, phoneTo: { value: new Vector3(0, 0, -1) }, phoneColor: { value: new Color(0) }, phoneCone: { value: { x: 0, y: 1 } }, hallGlow: { value: 0 }, lampGlow: { value: new Vector4() }, time: { value: 0 }, height: { value: 1 }, eye: { value: new Vector3() } };

  constructor() {
    const { count, box, size, level, drift } = A.motes, { steps, reach, density } = A.haze, uniforms = this.shared;
    const points = new BufferGeometry();
    points.setAttribute('position', new Float32BufferAttribute(Float32Array.from({ length: count * 3 }, () => Math.random() * box), 3));
    points.setAttribute('seed', new Float32BufferAttribute(Float32Array.from({ length: count }, () => Math.random()), 1));
    const motes = new Points(points, new ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float time, height;
        uniform vec3 eye;
        varying vec3 vLight;
        ${LIT_GLSL}
        void main() {
          float t = time * ${f(drift)};
          vec3 p = position + vec3(sin(t * (0.7 + seed) + seed * 40.0), sin(t * (0.5 + 0.6 * seed) + seed * 90.0) * 0.7 - t * 0.12, cos(t * (0.6 + 0.8 * seed) + seed * 70.0)) * 0.3 + vec3(t * 0.25, 0.0, 0.0);
          vec3 world = eye + mod(p - eye, ${f(box)}) - ${f(box / 2)};
          vec4 view = viewMatrix * vec4(world.x, world.y + ${f(A.rise)}, world.z, 1.0);
          float far = length(view.xyz), roof = ${f(A.ridge)} * (1.0 - abs(world.z - ${f(HOUSE.depth / 2)}) / ${f(A.half)});
          float show = step(0.02, world.y) * step(world.y, roof) * step(0.0, world.x) * step(world.x, ${f(HOUSE.width)}) * smoothstep(0.3, 0.7, far) * (1.0 - smoothstep(${f(box * 0.36)}, ${f(box / 2)}, far));
          // A forgó szemcse meg-megcsillan.
          vLight = litDust(world, 0.7) * ${f(level)} * show * (0.35 + 1.3 * pow(0.5 + 0.5 * sin(time * (0.6 + 2.0 * seed) + seed * 300.0), 3.0));
          gl_Position = show > 0.0 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
          float wide = ${f(size)} * (0.5 + 1.5 * seed * seed) * height * projectionMatrix[1][1] / max(0.05, -view.z);
          gl_PointSize = max(1.5, wide);
          vLight *= min(1.0, wide * wide / 2.25);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vLight;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(vLight * (1.0 - smoothstep(0.2, 1.0, d)), 1.0);
        }`,
      transparent: true, depthWrite: false, blending: AdditiveBlending,
    }));
    motes.name = 'attic:motes';
    // A fény útja a levegőben: a néző sugarán végiglépked a tető és a padló közt.
    const haze = new Mesh(new BoxGeometry(HOUSE.width, A.ridge, A.half * 2).translate(HOUSE.width / 2, A.ridge / 2, HOUSE.depth / 2), new ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec3 vAt;\nvoid main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = position; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        varying vec3 vAt;
        uniform float time, hallGlow;
        uniform vec4 lampGlow;
        uniform vec3 phoneAt, phoneTo, phoneColor;
        uniform vec2 phoneCone;
        ${NOISE_GLSL}
        float blocked(vec3 from, vec3 pace, vec3 low, vec3 high) {
          vec3 a = (low - from) * pace, b = (high - from) * pace, near = min(a, b), away = max(a, b);
          float enter = max(near.x, max(near.y, near.z));
          return enter > 0.0 && enter < min(away.x, min(away.y, away.z)) ? enter : 1e3;
        }
        void main() {
          vec3 eye = cameraPosition - vec3(0.0, ${f(A.rise)}, 0.0), ray = vAt - eye;
          float far = length(ray);
          vec3 dir = ray / far;
          for (int s = -1; s <= 1; s += 2) {
            vec2 n = vec2(${f(A.ridge / A.half)} * float(s), 1.0);
            float gap = ${f(A.ridge)} - (eye.y + n.x * (eye.z - ${f(HOUSE.depth / 2)})), into = dir.y + n.x * dir.z;
            if (into > 1e-4) far = min(far, max(0.0, gap / into));
          }
          // A kémény és a füstölő takar: mögöttük nem dereng semmi.
          vec3 pace3 = 1.0 / mix(dir, vec3(1e-5), vec3(lessThan(abs(dir), vec3(1e-5))));
${SOLID.map(([low, high]) => `          far = min(far, blocked(eye, pace3, ${low}, ${high}));`).join('\n')}
          far = min(far, ${f(reach)});
          float jitter = hash(gl_FragCoord.xy * 0.37 + fract(time) * 61.0);
          // A telefon: a minták a lámpához közel sűrűbbek, ezért kevés is elég.
          vec3 to = phoneAt - eye;
          float b = dot(to, dir), d = sqrt(max(0.0, dot(to, to) - b * b) + 0.8), from = atan(-b / d), upto = atan((far - b) / d), beam = 0.0;
          if (phoneColor.b > 0.0) for (int i = 0; i < ${steps}; i++) {
            float t = b + d * tan(mix(from, upto, (float(i) + jitter) / ${f(steps)}));
            vec3 p = eye + dir * t, away = p - phoneAt;
            beam += smoothstep(phoneCone.x, phoneCone.y, dot(away, phoneTo) / max(length(away), 1e-3)) * (0.3 + 1.2 * vnoise(p.xz * 2.1 + vec2(time * 0.06, p.y * 2.3)));
          }
          vec3 sum = phoneColor * beam * (upto - from) / (d * ${f(steps)});
          // A feljáró derengése: a sugár legközelebbi pontján vett irány dönt.
          to = vec3(${f((H.x0 + H.x1) / 2)}, -0.3, ${f((H.z0 + H.z1) / 2)}) - eye;
          b = dot(to, dir);
          d = sqrt(max(0.0, dot(to, to) - b * b) + 0.5);
          vec3 near = dir * clamp(b, 0.0, far) - to;
          sum += vec3(1.0, 0.66, 0.36) * hallGlow * smoothstep(0.45, 0.95, near.y / length(near)) * (atan((far - b) / d) - atan(-b / d)) / d;
          // Az álarcos lámpája a deszkák alatt: a rések fölött derengő por, vele együtt vándorol.
          if (lampGlow.w > 0.0) {
            to = lampGlow.xyz - eye;
            b = dot(to, dir);
            d = sqrt(max(0.0, dot(to, to) - b * b) + 0.35);
            near = eye + dir * clamp(b, 0.0, far);
            sum += vec3(0.95, 0.96, 1.0) * lampGlow.w * (0.4 + 0.6 * smoothstep(0.35, 0.65, vnoise(vec2(near.x * 1.3, near.z * 6.0)))) * (atan((far - b) / d) - atan(-b / d)) / d;
          }
          // A holdfény hasábja: az ablak vetülete a sugár mentén egyenletesen halad, így a benne töltött út kiszámolható.
          vec2 slope = vec2(${f(moonward.y / moonward.x)}, ${f(moonward.z / moonward.x)}), start = eye.yz + slope * (${f(HOUSE.width)} - eye.x) - vec2(${f(W.y)}, ${f(W.z)}), pace = dir.yz - slope * dir.x;
          pace = mix(pace, vec2(1e-4), vec2(lessThan(abs(pace), vec2(1e-4))));
          vec2 one = (-vec2(${f(W.height / 2)}, ${f(W.width / 2)}) - start) / pace, two = (vec2(${f(W.height / 2)}, ${f(W.width / 2)}) - start) / pace, first = min(one, two), last = max(one, two);
          float enter = max(0.0, max(first.x, first.y)), leave = min(far, min(last.x, last.y));
          vec3 middle = eye + dir * 0.5 * (enter + leave);
          sum += vec3(0.42, 0.55, 0.8) * ${f(A.haze.moon)} * max(0.0, leave - enter) * (0.3 + 1.2 * vnoise(middle.xy * 2.3 + vec2(time * 0.05, middle.z)));
          gl_FragColor = vec4(sum * ${f(density)}, 1.0);
        }`,
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, side: BackSide,
    }));
    haze.name = 'attic:haze';
    haze.renderOrder = 5;
    this.object.name = 'attic:air';
    this.object.add(motes, haze);
    // A környezeti árnyékolás külön menetben újrarajzolná az átlátszó tárgyakat: a fényhez hozzáadott por ezt nem kéri.
    for (const o of this.object.children) { o.frustumCulled = false; o.userData['treatAsOpaque'] = true; }
  }

  /** Az előszoba fénye a feljárón át. */
  setHall(level: number): void { this.shared.hallGlow.value = level; }

  /** Az álarcos lámpája lentről. */
  setLamp(x: number, z: number, level: number): void { this.shared.lampGlow.value.set(x, -0.15, z, level); }

  /** `height`: a kép magassága képpontban. */
  update(dt: number, camera: Camera, phone: SpotLight, height: number): void {
    const { phoneAt, phoneTo, phoneColor, phoneCone, time, eye } = this.shared;
    time.value += dt;
    this.shared.height.value = height / 2;
    eye.value.copy(camera.position).y -= A.rise;
    phoneAt.value.copy(phone.position).y -= A.rise;
    phoneTo.value.copy(phone.target.position).sub(phone.position).normalize();
    phoneColor.value.copy(phone.color).multiplyScalar(phone.intensity);
    phoneCone.value.x = Math.cos(phone.angle);
    phoneCone.value.y = Math.cos(phone.angle * (1 - MathUtils.clamp(phone.penumbra, 0, 1)));
  }
}
