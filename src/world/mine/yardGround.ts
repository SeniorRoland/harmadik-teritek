import { CHAPTER4, GROUND, MINE as M } from '../../config';
import { Grid } from '../characters/navigate';
import { cartBox, mineSolids, plowBoxes } from './plan';
import { pieceSolids } from './pieces';

const { chase: C } = CHAPTER4;
/** Az udvar járható része Gábornak. Az épületekbe nem megy be, a lépcsőfokok nem akadályok. */
export const yardGround = (): Grid => new Grid(M.yard, [...[...mineSolids(), ...pieceSolids(), ...plowBoxes(), cartBox(M.rails.bumper + CHAPTER4.crashed)].filter((b) => b.y0 < GROUND.level + 1.7 && b.y1 > GROUND.level + 0.2), M.plant, M.container, M.pumps, M.compressor], C.grid, C.route[0].at);
