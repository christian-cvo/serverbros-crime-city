// Physics exports for server compatibility
export { 
  vec2, 
  AABB, 
  aabbFromCenterSize,
  clone,
  add,
  sub,
  scale,
  length,
  normalize,
  dot,
  distance,
  distanceSq,
  angle,
  rotate,
  clampLength
} from '../shared/src/index.js';

export { 
  GAME_CONSTANTS 
} from '../shared/src/constants.js';

export * from './index.js';