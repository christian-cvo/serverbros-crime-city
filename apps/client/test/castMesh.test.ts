import { Box3, Color, Group, Mesh, Vector3 } from "three";
import { Arena, selectable } from "@serverbros/shared";
import { expect, it } from "vitest";
import { avatar } from "../src/game/block";
import { pose } from "../src/game/reload";
import { dress } from "../src/game/outfits";

function paint(part: Group, hex: number) {
  const mesh = part.children.find((o): o is Mesh => o instanceof Mesh)!;
  const { position, color } = mesh.geometry.attributes;
  const bounds = new Box3(),
    c = new Color();
  for (let i = 0; i < position.count; i++) {
    if (c.fromBufferAttribute(color, i).getHex() === hex)
      bounds.expandByPoint(new Vector3().fromBufferAttribute(position, i));
  }
  expect(bounds.isEmpty()).toBe(false);
  return bounds;
}

it("keeps Nova’s cyan headphones, high silver pony, asymmetric cheek ink and hoodie skull in the model", () => {
  const { head, eyes, torso } = dress(new Group(), "lpc_nova");
  const earcups = paint(head, 0x13edff);
  expect(earcups.min.z).toBeLessThan(-0.56);
  expect(earcups.max.z).toBeGreaterThan(0.56);
  const stripe = paint(head, 0xe2dfff);
  expect(stripe.min.x).toBeLessThan(-0.92);
  expect(stripe.max.y).toBeGreaterThan(0.7);
  expect(paint(eyes, 0x07ddee).min.x).toBeGreaterThan(0.4);
  const ink = paint(head, 0x2a1632);
  expect(ink.max.y).toBeLessThan(-0.09);
  expect(ink.max.z).toBeGreaterThan(-ink.min.z);
  expect(paint(torso, 0xfc318e).max.x).toBeLessThan(-0.2);
});

it.each(selectable.map((c) => c.id))(
  "%s keeps portrait proportions, plants its boots and fits the car without leaking the seated pose",
  (id) => {
    const player = new Arena().join("model", "Model"),
      rig = avatar(id);
    const frame = () =>
      pose(rig, player, {
        phase: 0,
        still: true,
        age: 1,
        aimSway: 0,
        turn: 0,
        dt: 1 / 30,
        gait: 0,
        time: 1,
      });
    frame();
    const size = (part: Group) =>
      new Box3().setFromObject(part, true).getSize(new Vector3());
    const width = size(rig.head).z;
    expect(width).toBeGreaterThan(1);
    expect(width).toBeGreaterThan(size(rig.torso).z * 1.25);
    expect(rig.legs[0].thigh.position.y).toBeLessThan(0.56);
    expect(new Box3().setFromObject(rig.hips, true).min.y).toBeCloseTo(0, 2);
    let triangles = 0;
    rig.g.traverseVisible((part) => {
      if (!(part instanceof Mesh)) return;
      const { position, normal } = part.geometry.attributes;
      expect(position.array.every(Number.isFinite)).toBe(true);
      expect(normal.array.every(Number.isFinite)).toBe(true);
      triangles += position.count / 3;
    });
    expect(triangles).toBeLessThan(21000);
    player.car = 0;
    player.driver = true;
    frame();
    expect(size(rig.head).z).toBeLessThan(0.96);
    if (id === "lpc_nova") expect(rig.hair?.[0]).toBe(1);
    player.car = -1;
    player.driver = false;
    frame();
    expect(size(rig.head).z).toBeCloseTo(width, 5);
    if (id === "lpc_nova") expect(rig.hair?.[0]).toBe(0);
  },
);
