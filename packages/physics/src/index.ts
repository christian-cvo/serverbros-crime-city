// Shared Physics Engine - Used by both client (prediction) and server (authoritative)

import {
  Vec2,
  AABB,
  vec2,
  clone,
  add,
  sub,
  scale,
  length,
  normalize,
  dot,
} from "@serverbros/shared";
import { GAME_CONSTANTS } from "@serverbros/shared";

// ============================================
// Physics Configuration
// ============================================

export const PHYSICS_CONFIG = {
  // Simulation
  FIXED_TIMESTEP: GAME_CONSTANTS.FIXED_TIMESTEP,
  MAX_SUB_STEPS: 5,

  // Collision
  COLLISION_ITERATIONS: 4,
  PENETRATION_SLOP: 0.05,
  PENETRATION_PERCENT: 0.4,
  RESTITUTION_THRESHOLD: 1.0,

  // Broad Phase
  SPATIAL_HASH_CELL_SIZE: 256,

  // Vehicle Physics
  VEHICLE_DRAG_COEFFICIENT: 0.3,
  VEHICLE_ROLLING_RESISTANCE: 0.015,
  VEHICLE_MAX_STEER_ANGLE: Math.PI / 4, // 45 degrees
  VEHICLE_HANDBRAKE_MULTIPLIER: 3.0,

  // Character Physics
  CHARACTER_RADIUS: 16,
  CHARACTER_MASS: 80,
  CHARACTER_MOVE_FORCE: 1200,
  CHARACTER_MAX_SPEED_WALK: GAME_CONSTANTS.PLAYER_WALK_SPEED,
  CHARACTER_MAX_SPEED_RUN: GAME_CONSTANTS.PLAYER_RUN_SPEED,
  CHARACTER_MAX_SPEED_SPRINT: GAME_CONSTANTS.PLAYER_SPRINT_SPEED,
  CHARACTER_DAMPING: 8.0,
  CHARACTER_AIR_CONTROL: 0.3,
} as const;

// ============================================
// Core Physics Types
// ============================================

export interface PhysicsBody {
  id: string;
  type: "dynamic" | "kinematic" | "static";
  position: Vec2;
  velocity: Vec2;
  rotation: number;
  angularVelocity: number;
  mass: number;
  invMass: number;
  inertia: number;
  invInertia: number;
  restitution: number;
  friction: number;
  linearDamping: number;
  angularDamping: number;
  isSensor: boolean;
  collisionGroup: number;
  collisionMask: number;
  userData: unknown;
}

export interface CollisionContact {
  bodyA: PhysicsBody;
  bodyB: PhysicsBody;
  normal: Vec2;
  penetration: number;
  point: Vec2;
}

export interface RaycastResult {
  hit: boolean;
  point: Vec2;
  normal: Vec2;
  distance: number;
  body: PhysicsBody | null;
}

export interface VehiclePhysicsConfig {
  mass: number;
  maxSpeed: number;
  acceleration: number;
  braking: number;
  handling: number; // 0-1, higher = more grip
  wheelbase: number;
  trackWidth: number;
  centerOfMass: Vec2; // relative to vehicle center
  dragCoefficient: number;
  rollingResistance: number;
  maxSteerAngle: number;
  handbrakeForceMultiplier: number;
  engineForceCurve: number[]; // RPM -> force multiplier
  gearRatios: number[];
  finalDriveRatio: number;
}

export interface VehiclePhysicsState {
  config: VehiclePhysicsConfig;
  position: Vec2;
  velocity: Vec2;
  rotation: number;
  angularVelocity: number;
  steerAngle: number;
  throttle: number; // -1 to 1
  brake: number; // 0 to 1
  handbrake: boolean;
  gear: number;
  rpm: number;
  speed: number;
  wheelSpeeds: number[]; // 4 wheels
  wheelSlip: number[]; // 0-1
  isGrounded: boolean;
  lastContactNormal: Vec2;
}

// ============================================
// Collision Groups (bitmasks)
// ============================================

export const COLLISION_GROUPS = {
  NONE: 0,
  PLAYER: 1 << 0,
  VEHICLE: 1 << 1,
  NPC: 1 << 2,
  BUILDING: 1 << 3,
  WORLD: 1 << 4,
  PICKUP: 1 << 5,
  PROJECTILE: 1 << 6,
  TRIGGER: 1 << 7,
  ALL: 0xffffffff,
} as const;

export const COLLISION_MASKS = {
  PLAYER:
    COLLISION_GROUPS.VEHICLE |
    COLLISION_GROUPS.NPC |
    COLLISION_GROUPS.BUILDING |
    COLLISION_GROUPS.WORLD |
    COLLISION_GROUPS.PICKUP,
  VEHICLE:
    COLLISION_GROUPS.PLAYER |
    COLLISION_GROUPS.VEHICLE |
    COLLISION_GROUPS.NPC |
    COLLISION_GROUPS.BUILDING |
    COLLISION_GROUPS.WORLD,
  NPC:
    COLLISION_GROUPS.PLAYER |
    COLLISION_GROUPS.VEHICLE |
    COLLISION_GROUPS.NPC |
    COLLISION_GROUPS.BUILDING |
    COLLISION_GROUPS.WORLD,
  PROJECTILE:
    COLLISION_GROUPS.PLAYER |
    COLLISION_GROUPS.VEHICLE |
    COLLISION_GROUPS.NPC |
    COLLISION_GROUPS.BUILDING |
    COLLISION_GROUPS.WORLD,
  PICKUP: COLLISION_GROUPS.PLAYER,
  TRIGGER:
    COLLISION_GROUPS.PLAYER | COLLISION_GROUPS.VEHICLE | COLLISION_GROUPS.NPC,
} as const;

// ============================================
// Body Factory
// ============================================

export function createBody(
  id: string,
  type: PhysicsBody["type"],
  position: Vec2,
  mass: number,
  inertia: number,
  options: Partial<PhysicsBody> = {},
): PhysicsBody {
  const invMass = type === "static" ? 0 : 1 / mass;
  const invInertia = type === "static" ? 0 : 1 / inertia;

  return {
    id,
    type,
    position: clone(position),
    velocity: vec2(0, 0),
    rotation: 0,
    angularVelocity: 0,
    mass,
    invMass,
    inertia,
    invInertia,
    restitution: 0.2,
    friction: 0.6,
    linearDamping: 0.1,
    angularDamping: 0.1,
    isSensor: false,
    collisionGroup: COLLISION_GROUPS.NONE,
    collisionMask: COLLISION_GROUPS.ALL,
    userData: null,
    ...options,
  };
}

export function createCircleBody(
  id: string,
  type: PhysicsBody["type"],
  position: Vec2,
  radius: number,
  density: number,
  options: Partial<PhysicsBody> = {},
): PhysicsBody {
  const area = Math.PI * radius * radius;
  const mass = area * density;
  const inertia = 0.5 * mass * radius * radius;
  return createBody(id, type, position, mass, inertia, options);
}

export function createBoxBody(
  id: string,
  type: PhysicsBody["type"],
  position: Vec2,
  halfWidth: number,
  halfHeight: number,
  density: number,
  options: Partial<PhysicsBody> = {},
): PhysicsBody {
  const area = halfWidth * 2 * halfHeight * 2;
  const mass = area * density;
  const inertia = (mass / 12) * ((halfWidth * 2) ** 2 + (halfHeight * 2) ** 2);
  return createBody(id, type, position, mass, inertia, options);
}

export function createVehicleBody(
  id: string,
  position: Vec2,
  config: VehiclePhysicsConfig,
): PhysicsBody {
  const body = createBoxBody(
    id,
    "dynamic",
    position,
    config.trackWidth * 0.5,
    config.wheelbase * 0.5,
    config.mass / (config.trackWidth * config.wheelbase),
  );
  body.collisionGroup = COLLISION_GROUPS.VEHICLE;
  body.collisionMask = COLLISION_MASKS.VEHICLE;
  body.userData = { vehicleConfig: config };
  return body;
}

// ============================================
// Vehicle Physics Simulation
// ============================================

const tempVec = vec2(0, 0);
const tempVec2 = vec2(0, 0);

export function simulateVehicle(
  state: VehiclePhysicsState,
  dt: number,
): VehiclePhysicsState {
  const config = state.config;
  const newState = { ...state };

  // Calculate forward/right vectors
  const forward = vec2(Math.cos(state.rotation), Math.sin(state.rotation));
  const right = vec2(-forward.y, forward.x);

  // Current speed in forward direction
  const forwardSpeed = dot(state.velocity, forward);
  const lateralSpeed = dot(state.velocity, right);
  newState.speed = Math.abs(forwardSpeed);

  // Engine force
  let engineForce = 0;
  if (state.throttle !== 0) {
    const maxEngineForce = config.acceleration * config.mass;
    engineForce = state.throttle * maxEngineForce;
  }

  // Braking force
  let brakeForce = 0;
  if (state.brake > 0) {
    brakeForce = state.brake * config.braking * config.mass;
  }

  // Drag force (quadratic)
  const speed = length(state.velocity);
  const dragForce = config.dragCoefficient * speed * speed;

  // Rolling resistance
  const rollingForce = config.rollingResistance * config.mass * 9.81;

  // Steering - calculate lateral force from slip angle
  const targetSteerAngle = state.steerAngle * config.maxSteerAngle;
  const steerDiff = targetSteerAngle - state.steerAngle;
  newState.steerAngle += steerDiff * 5 * dt; // Steering response rate
  newState.steerAngle = Math.max(
    -config.maxSteerAngle,
    Math.min(config.maxSteerAngle, newState.steerAngle),
  );

  // Lateral friction (cornering force)
  let lateralForce = 0;
  if (Math.abs(forwardSpeed) > 1 && Math.abs(newState.steerAngle) > 0.01) {
    const slipAngle =
      Math.atan2(lateralSpeed, Math.abs(forwardSpeed)) - newState.steerAngle;
    const corneringStiffness = config.handling * config.mass * 50;
    lateralForce = -slipAngle * corneringStiffness;
    lateralForce = Math.max(
      -config.mass * 10,
      Math.min(config.mass * 10, lateralForce),
    );
  }

  // Forward forces
  const forwardForce =
    engineForce -
    brakeForce * Math.sign(forwardSpeed) -
    dragForce -
    rollingForce;
  const forwardAccel = forwardForce / config.mass;

  // Lateral forces
  let lateralForceTotal = lateralForce;
  if (state.handbrake) {
    // Handbrake reduces lateral grip on rear
    lateralForceTotal *= 0.3;
  }
  const lateralAccel = lateralForceTotal / config.mass;

  // Apply acceleration in world space
  const accelWorld = add(
    vec2(0, 0),
    scale(tempVec, forward, forwardAccel),
    scale(tempVec2, right, lateralAccel),
  );

  newState.velocity = add(
    newState.velocity,
    newState.velocity,
    scale(tempVec, accelWorld, dt),
  );

  // Clamp max speed
  const newSpeed = length(newState.velocity);
  if (newSpeed > config.maxSpeed) {
    scale(
      newState.velocity,
      normalize(tempVec, newState.velocity),
      config.maxSpeed,
    );
  }

  // Angular velocity from steering
  if (Math.abs(forwardSpeed) > 0.1) {
    const turnRadius =
      config.wheelbase / Math.sin(Math.abs(newState.steerAngle) + 0.001);
    const targetAngularVel =
      (forwardSpeed / turnRadius) * Math.sign(newState.steerAngle);
    newState.angularVelocity = targetAngularVel * config.handling;
  } else {
    newState.angularVelocity *= 0.95; // Dampen when stationary
  }

  // Update rotation
  newState.rotation += newState.angularVelocity * dt;

  // Update position
  newState.position = add(
    newState.position,
    newState.position,
    scale(tempVec, newState.velocity, dt),
  );

  // Update wheel speeds (simplified)
  const wheelCircumference = 0.6 * Math.PI; // ~0.6m radius
  newState.wheelSpeeds[0] = forwardSpeed / wheelCircumference;
  newState.wheelSpeeds[1] = forwardSpeed / wheelCircumference;
  newState.wheelSpeeds[2] = forwardSpeed / wheelCircumference;
  newState.wheelSpeeds[3] = forwardSpeed / wheelCircumference;

  // Wheel slip estimation
  newState.wheelSlip[0] =
    Math.abs(lateralSpeed) / Math.max(1, Math.abs(forwardSpeed));
  newState.wheelSlip[1] =
    Math.abs(lateralSpeed) / Math.max(1, Math.abs(forwardSpeed));
  newState.wheelSlip[2] =
    Math.abs(lateralSpeed) / Math.max(1, Math.abs(forwardSpeed));
  newState.wheelSlip[3] =
    Math.abs(lateralSpeed) / Math.max(1, Math.abs(forwardSpeed));

  // RPM calculation (simplified)
  newState.rpm = (newState.speed / config.maxSpeed) * 8000 + 800;

  return newState;
}

export function createDefaultVehicleConfig(
  overrides: Partial<VehiclePhysicsConfig> = {},
): VehiclePhysicsConfig {
  return {
    mass: 1200,
    maxSpeed: 200,
    acceleration: 8,
    braking: 10,
    handling: 0.85,
    wheelbase: 2.6,
    trackWidth: 1.6,
    centerOfMass: vec2(0, 0),
    dragCoefficient: 0.32,
    rollingResistance: 0.015,
    maxSteerAngle: Math.PI / 3.5,
    handbrakeForceMultiplier: 3.0,
    engineForceCurve: [0, 0.3, 0.6, 0.85, 1.0, 0.95, 0.8, 0.6],
    gearRatios: [3.5, 2.1, 1.4, 1.0, 0.8],
    finalDriveRatio: 3.8,
    ...overrides,
  };
}

export function createVehicleState(
  config: VehiclePhysicsConfig,
  position: Vec2,
  rotation = 0,
): VehiclePhysicsState {
  return {
    config,
    position: clone(position),
    velocity: vec2(0, 0),
    rotation,
    angularVelocity: 0,
    steerAngle: 0,
    throttle: 0,
    brake: 0,
    handbrake: false,
    gear: 1,
    rpm: 800,
    speed: 0,
    wheelSpeeds: [0, 0, 0, 0],
    wheelSlip: [0, 0, 0, 0],
    isGrounded: true,
    lastContactNormal: vec2(0, 1),
  };
}

// ============================================
// Character Physics
// ============================================

export interface CharacterPhysicsState {
  position: Vec2;
  velocity: Vec2;
  onGround: boolean;
  moveInput: Vec2;
  isSprinting: boolean;
  maxSpeed: number;
}

export function simulateCharacter(
  state: CharacterPhysicsState,
  dt: number,
): CharacterPhysicsState {
  const config = PHYSICS_CONFIG;
  const newState = { ...state };

  // Determine target speed based on input
  const inputLength = length(state.moveInput);
  let targetSpeed = 0;
  if (inputLength > 0.1) {
    const normalizedInput = normalize(tempVec, state.moveInput);
    if (state.isSprinting) {
      targetSpeed = config.CHARACTER_MAX_SPEED_SPRINT;
    } else if (inputLength > 0.5) {
      targetSpeed = config.CHARACTER_MAX_SPEED_RUN;
    } else {
      targetSpeed = config.CHARACTER_MAX_SPEED_WALK;
    }
    scale(newState.moveInput, normalizedInput, 1); // Store normalized
  } else {
    newState.moveInput = vec2(0, 0);
  }

  // Apply movement force
  if (targetSpeed > 0) {
    const desiredVelocity = scale(tempVec, newState.moveInput, targetSpeed);
    const velocityDiff = sub(tempVec2, desiredVelocity, state.velocity);
    const force = scale(
      tempVec,
      velocityDiff,
      config.CHARACTER_MOVE_FORCE / config.CHARACTER_MASS,
    );
    newState.velocity = add(
      newState.velocity,
      newState.velocity,
      scale(tempVec, force, dt),
    );
  }

  // Apply damping
  const dampingFactor = Math.exp(-config.CHARACTER_DAMPING * dt);
  newState.velocity.x *= dampingFactor;
  newState.velocity.y *= dampingFactor;

  // Clamp speed
  const speed = length(newState.velocity);
  if (speed > targetSpeed && targetSpeed > 0) {
    scale(
      newState.velocity,
      normalize(tempVec, newState.velocity),
      targetSpeed,
    );
  }

  // Stop very small velocities
  if (speed < 0.5) {
    newState.velocity = vec2(0, 0);
  }

  // Update position
  newState.position = add(
    newState.position,
    newState.position,
    scale(tempVec, newState.velocity, dt),
  );

  return newState;
}

// ============================================
// Broad Phase - Spatial Hash
// ============================================

export interface SpatialHash {
  cellSize: number;
  cells: Map<string, Set<PhysicsBody>>;
}

export function createSpatialHash(
  cellSize = PHYSICS_CONFIG.SPATIAL_HASH_CELL_SIZE,
): SpatialHash {
  return {
    cellSize,
    cells: new Map(),
  };
}

function getCellKeys(hash: SpatialHash, aabb: AABB): string[] {
  const keys: string[] = [];
  const minX = Math.floor(aabb.min.x / hash.cellSize);
  const maxX = Math.floor(aabb.max.x / hash.cellSize);
  const minY = Math.floor(aabb.min.y / hash.cellSize);
  const maxY = Math.floor(aabb.max.y / hash.cellSize);

  for (let x = minX; x <= maxX; x++) {
    for (let y = minY; y <= maxY; y++) {
      keys.push(`${x},${y}`);
    }
  }
  return keys;
}

export function spatialHashInsert(
  hash: SpatialHash,
  body: PhysicsBody,
  aabb: AABB,
): void {
  const keys = getCellKeys(hash, aabb);
  for (const key of keys) {
    let cell = hash.cells.get(key);
    if (!cell) {
      cell = new Set();
      hash.cells.set(key, cell);
    }
    cell.add(body);
  }
}

export function spatialHashRemove(
  hash: SpatialHash,
  body: PhysicsBody,
  aabb: AABB,
): void {
  const keys = getCellKeys(hash, aabb);
  for (const key of keys) {
    const cell = hash.cells.get(key);
    if (cell) {
      cell.delete(body);
      if (cell.size === 0) {
        hash.cells.delete(key);
      }
    }
  }
}

export function spatialHashQuery(
  hash: SpatialHash,
  aabb: AABB,
): Set<PhysicsBody> {
  const keys = getCellKeys(hash, aabb);
  const results = new Set<PhysicsBody>();
  for (const key of keys) {
    const cell = hash.cells.get(key);
    if (cell) {
      for (const body of cell) {
        results.add(body);
      }
    }
  }
  return results;
}

export function spatialHashClear(hash: SpatialHash): void {
  hash.cells.clear();
}

// ============================================
// Narrow Phase - Collision Detection
// ============================================

export function aabbVsAABB(a: AABB, b: AABB): boolean {
  return (
    a.min.x <= b.max.x &&
    a.max.x >= b.min.x &&
    a.min.y <= b.max.y &&
    a.max.y >= b.min.y
  );
}

export function circleVsCircle(
  posA: Vec2,
  radiusA: number,
  posB: Vec2,
  radiusB: number,
): { hit: boolean; normal: Vec2; penetration: number } | null {
  const dx = posB.x - posA.x;
  const dy = posB.y - posA.y;
  const distSq = dx * dx + dy * dy;
  const radiusSum = radiusA + radiusB;
  if (distSq >= radiusSum * radiusSum) return null;
  const dist = Math.sqrt(distSq);
  if (dist === 0) {
    return { hit: true, normal: vec2(1, 0), penetration: radiusSum };
  }
  return {
    hit: true,
    normal: vec2(dx / dist, dy / dist),
    penetration: radiusSum - dist,
  };
}

export function circleVsAABB(
  circlePos: Vec2,
  radius: number,
  aabb: AABB,
): { hit: boolean; normal: Vec2; penetration: number } | null {
  // Find closest point on AABB to circle center
  const closestX = Math.max(aabb.min.x, Math.min(circlePos.x, aabb.max.x));
  const closestY = Math.max(aabb.min.y, Math.min(circlePos.y, aabb.max.y));
  const dx = circlePos.x - closestX;
  const dy = circlePos.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq >= radius * radius) return null;
  const dist = Math.sqrt(distSq);
  if (dist === 0) {
    // Circle center is inside AABB
    const distToLeft = circlePos.x - aabb.min.x;
    const distToRight = aabb.max.x - circlePos.x;
    const distToTop = circlePos.y - aabb.min.y;
    const distToBottom = aabb.max.y - circlePos.y;
    const minDist = Math.min(distToLeft, distToRight, distToTop, distToBottom);
    if (minDist === distToLeft)
      return {
        hit: true,
        normal: vec2(-1, 0),
        penetration: radius + distToLeft,
      };
    if (minDist === distToRight)
      return {
        hit: true,
        normal: vec2(1, 0),
        penetration: radius + distToRight,
      };
    if (minDist === distToTop)
      return {
        hit: true,
        normal: vec2(0, -1),
        penetration: radius + distToTop,
      };
    return {
      hit: true,
      normal: vec2(0, 1),
      penetration: radius + distToBottom,
    };
  }
  return {
    hit: true,
    normal: vec2(dx / dist, dy / dist),
    penetration: radius - dist,
  };
}

export function obbVsOBB(
  posA: Vec2,
  halfExtentsA: Vec2,
  angleA: number,
  posB: Vec2,
  halfExtentsB: Vec2,
  angleB: number,
): { hit: boolean; normal: Vec2; penetration: number } | null {
  // Separating Axis Theorem for OBB vs OBB
  // Simplified implementation - for production use a proper SAT library

  const cosA = Math.cos(angleA);
  const sinA = Math.sin(angleA);
  const cosB = Math.cos(angleB);
  const sinB = Math.sin(angleB);

  const axes = [
    vec2(cosA, sinA),
    vec2(-sinA, cosA),
    vec2(cosB, sinB),
    vec2(-sinB, cosB),
  ];

  let minPenetration = Infinity;
  let minNormal = vec2(0, 0);

  for (const axis of axes) {
    // Project both OBBs onto axis
    const projectionA = projectOBB(posA, halfExtentsA, angleA, axis);
    const projectionB = projectOBB(posB, halfExtentsB, angleB, axis);

    const overlap =
      Math.min(projectionA.max, projectionB.max) -
      Math.max(projectionA.min, projectionB.min);
    if (overlap <= 0) return null; // Separating axis found

    if (overlap < minPenetration) {
      minPenetration = overlap;
      // Determine normal direction
      const centerA = dot(posA, axis);
      const centerB = dot(posB, axis);
      minNormal = centerA < centerB ? clone(axis) : scale(vec2(0, 0), axis, -1);
    }
  }

  return { hit: true, normal: minNormal, penetration: minPenetration };
}

function projectOBB(
  pos: Vec2,
  halfExtents: Vec2,
  angle: number,
  axis: Vec2,
): { min: number; max: number } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  const localAxes = [vec2(cos, sin), vec2(-sin, cos)];

  const projCenter = dot(pos, axis);
  const radius =
    Math.abs(dot(localAxes[0], axis)) * halfExtents.x +
    Math.abs(dot(localAxes[1], axis)) * halfExtents.y;

  return { min: projCenter - radius, max: projCenter + radius };
}

// ============================================
// Collision Resolution
// ============================================

export function resolveCollision(contact: CollisionContact): void {
  const { bodyA, bodyB, normal, penetration } = contact;

  // Calculate relative velocity
  const rv = sub(tempVec, bodyB.velocity, bodyA.velocity);

  // Relative velocity along normal
  const velAlongNormal = dot(rv, normal);

  // Do not resolve if velocities are separating
  if (velAlongNormal > 0) return;

  // Calculate restitution
  const restitution = Math.min(bodyA.restitution, bodyB.restitution);

  // Calculate impulse scalar
  let impulseScalar = -(1 + restitution) * velAlongNormal;
  impulseScalar /= bodyA.invMass + bodyB.invMass;

  // Apply impulse
  const impulse = scale(tempVec2, normal, impulseScalar);

  if (bodyA.type !== "static") {
    bodyA.velocity.x -= impulse.x * bodyA.invMass;
    bodyA.velocity.y -= impulse.y * bodyA.invMass;
  }

  if (bodyB.type !== "static") {
    bodyB.velocity.x += impulse.x * bodyB.invMass;
    bodyB.velocity.y += impulse.y * bodyB.invMass;
  }

  // Position correction (penetration resolution)
  const correction =
    ((penetration - PHYSICS_CONFIG.PENETRATION_SLOP) /
      (bodyA.invMass + bodyB.invMass)) *
    PHYSICS_CONFIG.PENETRATION_PERCENT;
  const correctionVec = scale(tempVec, normal, Math.max(0, correction));

  if (bodyA.type !== "static") {
    bodyA.position.x -= correctionVec.x * bodyA.invMass;
    bodyA.position.y -= correctionVec.y * bodyA.invMass;
  }

  if (bodyB.type !== "static") {
    bodyB.position.x += correctionVec.x * bodyB.invMass;
    bodyB.position.y += correctionVec.y * bodyB.invMass;
  }

  // Friction impulse
  const tangent = sub(tempVec, rv, scale(tempVec2, normal, velAlongNormal));
  const tangentLength = length(tangent);
  if (tangentLength > 0.001) {
    normalize(tangent, tangent);
    const friction = Math.sqrt(bodyA.friction * bodyB.friction);
    let frictionImpulse = -dot(rv, tangent);
    frictionImpulse /= bodyA.invMass + bodyB.invMass;
    frictionImpulse = Math.max(
      -friction * impulseScalar,
      Math.min(friction * impulseScalar, frictionImpulse),
    );

    const frictionVec = scale(tempVec2, tangent, frictionImpulse);

    if (bodyA.type !== "static") {
      bodyA.velocity.x -= frictionVec.x * bodyA.invMass;
      bodyA.velocity.y -= frictionVec.y * bodyA.invMass;
    }

    if (bodyB.type !== "static") {
      bodyB.velocity.x += frictionVec.x * bodyB.invMass;
      bodyB.velocity.y += frictionVec.y * bodyB.invMass;
    }
  }
}

// ============================================
// Raycasting
// ============================================

export function raycast(
  bodies: PhysicsBody[],
  origin: Vec2,
  direction: Vec2,
  maxDistance: number,
  collisionMask = COLLISION_GROUPS.ALL,
): RaycastResult {
  const normalizedDir = normalize(tempVec, direction);
  let closestHit: RaycastResult = {
    hit: false,
    point: vec2(0, 0),
    normal: vec2(0, 0),
    distance: maxDistance,
    body: null,
  };

  for (const body of bodies) {
    if ((body.collisionGroup & collisionMask) === 0) continue;

    // Simple AABB raycast for broad phase
    // In production, use proper shape-based raycast
    const halfExtents = vec2(16, 16); // Default, should come from body
    const aabb: AABB = {
      min: {
        x: body.position.x - halfExtents.x,
        y: body.position.y - halfExtents.y,
      },
      max: {
        x: body.position.x + halfExtents.x,
        y: body.position.y + halfExtents.y,
      },
    };

    const hit = raycastAABB(origin, normalizedDir, aabb);
    if (hit && hit.distance < closestHit.distance) {
      closestHit = { hit: true, ...hit, body };
    }
  }

  return closestHit;
}

function raycastAABB(
  origin: Vec2,
  dir: Vec2,
  aabb: AABB,
): { point: Vec2; normal: Vec2; distance: number } | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  let normal = vec2(0, 0);

  for (let i = 0; i < 2; i++) {
    const invDir =
      dir[i === 0 ? "x" : "y"] !== 0 ? 1 / dir[i === 0 ? "x" : "y"] : Infinity;
    const originCoord = i === 0 ? origin.x : origin.y;
    const minCoord = i === 0 ? aabb.min.x : aabb.min.y;
    const maxCoord = i === 0 ? aabb.max.x : aabb.max.y;

    let t1 = (minCoord - originCoord) * invDir;
    let t2 = (maxCoord - originCoord) * invDir;

    if (t1 > t2) [t1, t2] = [t2, t1];

    if (t1 > tmin) {
      tmin = t1;
      normal = vec2(
        i === 0 ? (invDir > 0 ? -1 : 1) : 0,
        i === 1 ? (invDir > 0 ? -1 : 1) : 0,
      );
    }
    if (t2 < tmax) tmax = t2;

    if (tmin > tmax) return null;
    if (tmax < 0) return null;
  }

  if (tmin < 0) tmin = 0;

  return {
    point: vec2(origin.x + dir.x * tmin, origin.y + dir.y * tmin),
    normal,
    distance: tmin,
  };
}

// ============================================
// Physics World Step
// ============================================

export interface PhysicsWorld {
  bodies: Map<string, PhysicsBody>;
  spatialHash: SpatialHash;
  contacts: CollisionContact[];
  time: number;
}

export function createPhysicsWorld(): PhysicsWorld {
  return {
    bodies: new Map(),
    spatialHash: createSpatialHash(),
    contacts: [],
    time: 0,
  };
}

export function physicsWorldAddBody(
  world: PhysicsWorld,
  body: PhysicsBody,
  aabb: AABB,
): void {
  world.bodies.set(body.id, body);
  spatialHashInsert(world.spatialHash, body, aabb);
}

export function physicsWorldRemoveBody(
  world: PhysicsWorld,
  bodyId: string,
  aabb: AABB,
): void {
  const body = world.bodies.get(bodyId);
  if (body) {
    spatialHashRemove(world.spatialHash, body, aabb);
    world.bodies.delete(bodyId);
  }
}

export function physicsWorldStep(world: PhysicsWorld, dt: number): void {
  const steps = Math.min(
    Math.ceil(dt / PHYSICS_CONFIG.FIXED_TIMESTEP),
    PHYSICS_CONFIG.MAX_SUB_STEPS,
  );
  const stepDt = dt / steps;

  for (let i = 0; i < steps; i++) {
    physicsWorldStepFixed(world, stepDt);
  }
  world.time += dt;
}

function physicsWorldStepFixed(world: PhysicsWorld, dt: number): void {
  // Update broad phase
  spatialHashClear(world.spatialHash);
  const aabbs = new Map<string, AABB>();

  for (const body of world.bodies.values()) {
    if (body.type === "static") continue;

    // Integrate velocity
    body.velocity.x += 0; // No gravity in top-down
    body.velocity.y += 0;

    // Apply damping
    body.velocity.x *= Math.exp(-body.linearDamping * dt);
    body.velocity.y *= Math.exp(-body.linearDamping * dt);
    body.angularVelocity *= Math.exp(-body.angularDamping * dt);

    // Integrate position
    body.position.x += body.velocity.x * dt;
    body.position.y += body.velocity.y * dt;
    body.rotation += body.angularVelocity * dt;

    // Build AABB (simplified - use actual shape extents in production)
    const radius = 16; // Default
    const aabb: AABB = {
      min: { x: body.position.x - radius, y: body.position.y - radius },
      max: { x: body.position.x + radius, y: body.position.y + radius },
    };
    aabbs.set(body.id, aabb);
    spatialHashInsert(world.spatialHash, body, aabb);
  }

  // Narrow phase - find collisions
  world.contacts.length = 0;

  for (const bodyA of world.bodies.values()) {
    if (bodyA.type === "static") continue;

    const aabbA = aabbs.get(bodyA.id);
    if (!aabbA) continue;

    const potentialColliders = spatialHashQuery(world.spatialHash, aabbA);

    for (const bodyB of potentialColliders) {
      if (bodyA.id >= bodyB.id) continue; // Avoid duplicate pairs
      if ((bodyA.collisionMask & bodyB.collisionGroup) === 0) continue;
      if ((bodyB.collisionMask & bodyA.collisionGroup) === 0) continue;
      if (bodyA.isSensor || bodyB.isSensor) continue;

      const aabbB = aabbs.get(bodyB.id);
      if (!aabbB) continue;

      if (!aabbVsAABB(aabbA, aabbB)) continue;

      // Circle vs Circle collision (simplified)
      const radiusA = 16;
      const radiusB = 16;
      const collision = circleVsCircle(
        bodyA.position,
        radiusA,
        bodyB.position,
        radiusB,
      );
      if (collision) {
        world.contacts.push({
          bodyA,
          bodyB,
          normal: collision.normal,
          penetration: collision.penetration,
          point: vec2(
            bodyA.position.x + collision.normal.x * radiusA,
            bodyA.position.y + collision.normal.y * radiusA,
          ),
        });
      }
    }
  }

  // Resolve collisions
  for (let iter = 0; iter < PHYSICS_CONFIG.COLLISION_ITERATIONS; iter++) {
    for (const contact of world.contacts) {
      resolveCollision(contact);
    }
  }
}

// ============================================
// Interpolation Helpers (for client rendering)
// ============================================

export interface InterpolatedState {
  position: Vec2;
  rotation: number;
  velocity: Vec2;
}

export function interpolateState(
  previous: InterpolatedState,
  current: InterpolatedState,
  alpha: number,
): InterpolatedState {
  return {
    position: lerp(vec2(0, 0), previous.position, current.position, alpha),
    rotation:
      previous.rotation + (current.rotation - previous.rotation) * alpha,
    velocity: lerp(vec2(0, 0), previous.velocity, current.velocity, alpha),
  };
}

function lerp(out: Vec2, a: Vec2, b: Vec2, t: number): Vec2 {
  out.x = a.x + (b.x - a.x) * t;
  out.y = a.y + (b.y - a.y) * t;
  return out;
}

// Re-export shared math utilities
export type { Vec2, AABB } from "@serverbros/shared";

export {
  vec2,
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
  clampLength,
  aabbFromCenterSize,
  aabbIntersects,
  aabbContains,
  aabbExpand,
  aabbUnion,
  aabbCenter,
  aabbSize,
} from "@serverbros/shared";
