import { LAYOUT } from "./world";
import type { Vector3 } from "three";

/** North up. The arrow tracks camera forward so it agrees with the move stick. */
export class Radar {
  private ctx = document.querySelector<HTMLCanvasElement>("#radar")!.getContext("2d")!;
  private caption = document.querySelector("#destination")!;
  private nextFrame = 0;
  targets: [Vector3, string][] = [];

  update(position: Vector3, cameraYaw: number, indoors: boolean) {
    const now = performance.now();
    if (now < this.nextFrame) return;
    this.nextFrame = now + 80;
    const c = this.ctx, scale = indoors ? 14 : 4;
    const { safehouse: room, northCurb, southCurb, northFacade, southFacade } = LAYOUT;
    c.setTransform(1, 0, 0, 1, 128, 128);
    c.fillStyle = "#161b20";
    c.fillRect(-128, -128, 256, 256);
    c.save();
    c.scale(scale, scale);
    c.translate(-position.x, -position.z);
    c.fillStyle = "#677071";
    c.fillRect(-100, northFacade, 200, southFacade - northFacade);
    c.fillStyle = "#33393d";
    c.fillRect(-100, northCurb, 200, southCurb - northCurb);
    c.fillStyle = "#979a91";
    for (let x = -99; x < 100; x += 5) c.fillRect(x, (southCurb + northCurb) / 2, 2.4, 0.25);
    c.fillStyle = "#475451";
    c.strokeStyle = "#afb7b2";
    c.lineWidth = 2 / scale;
    c.beginPath();
    c.moveTo(room.doorMinX, room.maxZ);
    c.lineTo(room.minX, room.maxZ); c.lineTo(room.minX, room.minZ);
    c.lineTo(room.maxX, room.minZ); c.lineTo(room.maxX, room.maxZ);
    c.lineTo(room.doorMaxX, room.maxZ);
    c.fill(); c.stroke();
    c.restore();
    let nearest = Infinity, label = indoors ? "Safehouse" : "The Block";
    for (const [point, name] of this.targets) {
      const dx = point.x - position.x, dz = point.z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < nearest) {
        nearest = distance;
        label = name + (distance > 2 ? " · " + Math.round(distance) + " m" : "");
      }
    }
    for (const [point] of this.targets) {
      const dx = point.x - position.x, dz = point.z - position.z;
      const distance = Math.hypot(dx, dz);
      const radius = Math.min(distance * scale, 110);
      const a = Math.atan2(dz, dx);
      c.save(); c.translate(radius * Math.cos(a), radius * Math.sin(a)); c.rotate(Math.PI / 4);
      c.fillStyle = distance === nearest ? "#ffc553" : "#f4e9c7";
      c.strokeStyle = "#19160f"; c.lineWidth = 3;
      c.fillRect(-7,-7,14,14); c.strokeRect(-7,-7,14,14);
      c.restore();
    }
    if (this.caption.textContent !== label) this.caption.textContent = label;
    c.rotate(-cameraYaw);
    c.beginPath(); c.moveTo(0,-16); c.lineTo(12,12); c.lineTo(0,7); c.lineTo(-12,12); c.closePath();
    c.fillStyle = "#55ffc0"; c.strokeStyle = "#091516"; c.lineWidth = 3; c.stroke(); c.fill();
  }
}
