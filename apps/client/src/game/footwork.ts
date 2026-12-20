import { MathUtils, type Group } from "three";
import type { Actor } from "@serverbros/shared";
import type { dress } from "./outfits";
import { surfaceY } from "./pavement";

type Body = Pick<ReturnType<typeof dress>, "hips" | "legs"> & { g: Group };
const reach = 0.36; // half a stance, in street units for the short legs
const { clamp, lerp, smoothstep } = MathUtils;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const footprint = () => ({ x: 0, z: 0, yaw: 0 });

// A support boot is a footprint in the street, not a phase offset from the
// pelvis. Measure the path after prediction, collision and render smoothing.
export class Footwork {
  private x = NaN;
  private z = NaN;
  private readonly prints = [footprint(), footprint()];
  private support = 0;
  private covered = 0;
  private span = 0;
  private settling = 0;
  private lastFlight = 0;
  private direction = 0;

  reset() {
    this.x = NaN;
    this.span = this.settling = this.lastFlight = 0;
  }

  private advance(g: Group, pace: number, dt: number) {
    const { x, z } = g.position,
      facing = -g.rotation.y;
    const dx = x - this.x,
      dz = z - this.z,
      distance = Math.hypot(dx, dz);
    this.x = x;
    this.z = z;
    if (!Number.isFinite(distance) || distance > 2) {
      // Same snap threshold as the renderer. A slow observer may see more
      // than one landing between snapshots without a teleport.
      this.span = this.settling = 0;
      return 0;
    }
    if (distance > dt * 0.08) {
      // Rewind the same contact when A and D swap, instead of swinging
      // through the planted leg or leaping to the opposite target.
      const rewind =
        this.span > 0 &&
        dx * Math.cos(this.direction) + dz * Math.sin(this.direction) < 0;
      this.direction = rewind ? Math.atan2(-dz, -dx) : Math.atan2(dz, dx);
      if (!this.span) {
        // Lift the leading foot from rest. The first step starts under the
        // body, rather than snapping either boot half a stride forward.
        this.support = Math.sin(this.direction - facing) > 0 ? -1 : 1;
        this.span = clamp(
          reach +
            this.support *
              (0.104 * Math.cos(this.direction - facing) +
                0.19 * Math.sin(this.direction - facing)),
          0.24,
          0.44,
        );
        this.covered = this.lastFlight = 0;
      }
      this.settling = 0;
      this.covered += rewind ? -distance : distance;
      if (this.covered < 0) {
        this.direction = Math.atan2(dz, dx);
        this.covered = this.span - this.covered;
      }
    } else if (this.span && (pace < 0.05 || this.settling)) {
      // Set the last swinging boot down, then bring in the trailing boot.
      this.settling += dt / 0.095;
      if (this.settling >= 2) this.span = this.settling = 0;
    }

    // Carry overshoot through a landing even on a slow client. Only the new
    // support changes; the other boot retains its exact lift-off transform.
    let landings = 0;
    while (this.span && this.covered >= this.span) {
      landings++;
      this.covered -= this.span;
      // A sprint adds a short flight between plants, not longer shins or
      // frantic stamping. Finish the current stride even when Shift changes.
      this.lastFlight = Math.max(0, this.span - 2 * reach);
      this.span = 2 * reach + clamp((pace - 1) * 0.7, 0, 0.36);
      this.support = -this.support;
    }
    return landings;
  }

  update(
    { g, hips, legs }: Body,
    p: Actor,
    still: boolean,
    brace: number,
    dt: number,
  ) {
    const { x, y, z } = g.position,
      facing = -g.rotation.y;
    const tuck = !still && (p.air > 0 || p.roll > 46);
    const grounded = !still && !tuck && p.car < 0;
    if (!grounded) this.reset();
    const landings = grounded ? this.advance(g, p.pace, dt) : 0;
    const width = 0.19 + brace * 0.035,
      stagger = 0.104 + brace * 0.055;
    if (!this.span) {
      hips.rotation.y = 0;
      const c = Math.cos(facing),
        s = Math.sin(facing);
      for (const [i, { foot, side }] of legs.entries()) {
        const anchor = this.prints[i];
        anchor.x = x + side * (c * stagger - s * width);
        anchor.z = z + side * (s * stagger + c * width);
        anchor.yaw = facing;
        foot.position.set(
          tuck ? -0.19 + side * 0.13 : side * stagger,
          tuck
            ? 0.349 + side * 0.072
            : 0.122 + surfaceY(anchor.x, anchor.z) - y,
          side * width,
        );
        foot.rotation.set(0, -side * 0.097, tuck ? -0.48 : 0, "YXZ");
      }
      return;
    }

    const dir = wrap(this.direction - facing);
    // Reverse steps use the other end of the travel axis. Keep the current
    // lead around 90 degrees so tiny mouse movements don't flip the hips.
    const reverse =
      Math.cos(dir) < -0.24 ||
      (Math.abs(Math.cos(dir)) <= 0.24 &&
        Math.sin(dir) * hips.rotation.y > 0.05);
    const turn = clamp(wrap(dir + (reverse ? Math.PI : 0)), -1.03, 1.03);
    const hip =
      (-hips.rotation.y + clamp(turn + hips.rotation.y, -16 * dt, 16 * dt)) *
      (1 - smoothstep(this.settling, 0, 2));
    hips.rotation.y = -hip;
    const yaw = facing + hip,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    const vx = Math.cos(this.direction),
      vz = Math.sin(this.direction);
    const lateral = Math.sin(dir - turn);
    const runC = Math.cos(facing + turn),
      runS = Math.sin(facing + turn);
    const airborne = Math.max(0, this.covered - 2 * reach);
    const liftOff = airborne > 0 ? airborne / (2 * this.span - 2 * reach) : 0;
    const follow =
      (this.covered + this.lastFlight) / (this.span + this.lastFlight);
    for (const [i, { foot, side }] of legs.entries()) {
      const anchor = this.prints[i];
      const standX = side * stagger,
        standZ = side * width;
      // Give sideways steps separate lanes rather than clipping the travel
      // along one axis. Predict the next landing relative to the moving hip.
      const support = side === this.support;
      const stepsAhead = support ? (airborne > 0 ? 2 : 0) : 1;
      const ahead = reach - this.covered;
      const laneX = -side * 0.1 * lateral * Math.sign(Math.cos(dir - turn));
      const laneZ = side * Math.max(width, reach * Math.abs(lateral) + 0.045);
      const baseX = x + runC * laneX - runS * laneZ;
      const baseZ = z + runS * laneX + runC * laneZ;
      if (landings > 1 || (landings === 1 && support)) {
        // If a frame skipped a whole step, the trailing boot also touched
        // down since we last drew it. Reconstruct that lift-off point.
        const contact = support ? ahead : ahead - (2 * reach + this.lastFlight);
        anchor.x = baseX + vx * contact;
        anchor.z = baseZ + vz * contact;
        anchor.yaw = facing + turn;
      }
      const target = ahead + stepsAhead * this.span;
      const swing = support ? liftOff : follow;
      const blend = smoothstep(swing, 0, 1);
      const settle = smoothstep(this.settling - (support ? 1 : 0), 0, 1);
      const worldX = lerp(anchor.x, baseX + vx * target, blend) - x;
      const worldZ = lerp(anchor.z, baseZ + vz * target, blend) - z;
      // Settle in body space, not in the rotating pelvis frame. On abrupt
      // pivots, pick the boot up if its print moves behind the other leg or
      // beyond reach. Never drag a planted sole along a per-axis clamp.
      const restX = Math.cos(hip) * standX + Math.sin(hip) * standZ;
      const restZ = Math.cos(hip) * standZ - Math.sin(hip) * standX;
      const ax = lerp(c * worldX + s * worldZ, restX, settle);
      const az = lerp(-s * worldX + c * worldZ, restZ, settle);
      const pivot = Math.max(
        smoothstep(-side * az, -0.014, 0.16),
        smoothstep(Math.hypot(ax, az), 0.49, 0.65),
      );
      const localX = lerp(ax, standX, pivot);
      const localZ = lerp(az, standZ, pivot);
      const lift = Math.sin(Math.PI * swing) * (1 - settle);
      const heel =
        lift * (0.133 + 0.071 * p.pace) +
        0.065 * (Math.sin(Math.PI * settle) + pivot);
      const toe =
        -0.45 *
        lift *
        Math.max(0, Math.cos(Math.PI * swing)) *
        Math.cos(dir - hip);
      const floor = surfaceY(
        x + c * localX - s * localZ,
        z + s * localX + c * localZ,
      );
      foot.position.set(localX, 0.122 + floor - y + heel, localZ);
      const heading = lerp(wrap(yaw - anchor.yaw), hip - turn, blend);
      foot.rotation.set(
        0,
        lerp(heading, hip, settle) * (1 - pivot) - side * 0.097,
        toe,
        "YXZ",
      );
    }
  }
}
