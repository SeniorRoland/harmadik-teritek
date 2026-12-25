import { Box3, Group, MathUtils, type Object3D, Quaternion, Vector3 } from 'three';
import { MODELS } from '../core/assetManifest';
import type { PropBox } from './propLayout';

const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const turn = (axis: Vector3, deg: number) => new Quaternion().setFromAxisAngle(axis, MathUtils.degToRad(deg));

/** A nyers modellt a megadott méretre hozza: az alja 0-n áll, a közepe az origóban, az eleje +Z felé néz. */
export function fitModel(model: Object3D, size: readonly [number, number, number], front: number): Group {
  const turned = new Group();
  turned.quaternion.copy(turn(Y, front));
  turned.add(model);
  const root = new Group().add(turned);
  const box = new Box3().setFromObject(root, true);
  const from = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
  const scaled = new Group();
  scaled.scale.set(size[0] / from.x, size[1] / from.y, size[2] / from.z);
  turned.position.set(-center.x, -box.min.y, -center.z);
  scaled.add(turned);
  return new Group().add(scaled);
}

/** A méretre hozott modellt a doboza helyére teszi. */
export function placeModel(model: Group, { model: id, box: b, yaw, lying }: PropBox): Group {
  model.quaternion.copy(turn(Y, yaw));
  if (lying) model.quaternion.premultiply(turn(Z, 90));
  // A tárgy közepe kerül a doboz közepére, így fekve is a helyén van.
  model.position.set(0, -MODELS[id].size[1] / 2, 0).applyQuaternion(model.quaternion)
    .add(new Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2));
  model.updateMatrixWorld(true);
  return model;
}
