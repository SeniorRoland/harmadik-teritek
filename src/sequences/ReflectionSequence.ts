import { REFLECTION, REFLECTION_TIMELINE as T } from '../config';

/** A 8.2 jelenet egy pillanata. A számok 0..1 közötti átmenetek, a `flare` a tűz fényének szorzója. */
export interface ReflectionPose {
  camera: number; room: number; face: number; /** A sötét alak, amelyből a fellobbanáskor Dani arca lesz. */ figure: number; flare: number;
  /** A fénykép felemelése alulról, majd az arc mellé. */
  photoUp: number; photoBeside: number;
  black: boolean; title: boolean;
}

export const createReflectionPose = (): ReflectionPose =>
  ({ camera: 0, room: 0, face: 0, figure: 1, flare: 1, photoUp: 0, photoBeside: 0, black: false, title: false });

const ramp = (t: number, from: number, time: number): number => {
  const x = Math.min(1, Math.max(0, (t - from) / time));
  return x * x * (3 - 2 * x);
};

/** Képkockánként fut, ezért a kapott objektumot írja át. */
export function reflectionPose(t: number, out: ReflectionPose): ReflectionPose {
  const { rise, fall, peak, rest } = REFLECTION.flare;
  out.camera = ramp(t, 0, REFLECTION.blendTime);
  out.photoUp = ramp(t, T.photoUp, T.photoUpTime);
  out.room = ramp(t, T.room, T.roomTime);
  out.flare = 1 + (peak - 1) * ramp(t, T.flare, rise) - (peak - rest) * ramp(t, T.flare + rise, fall);
  out.face = ramp(t, T.flare, T.faceTime);
  out.figure = 1 - out.face;
  out.photoBeside = ramp(t, T.photoBeside, T.photoBesideTime);
  out.black = t >= T.black;
  out.title = t >= T.title;
  return out;
}
