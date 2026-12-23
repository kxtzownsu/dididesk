export type PointerPacket =
  | { kind: "absolute"; sequence: number; x: number; y: number }
  | { kind: "relative"; sequence: number; totalX: number; totalY: number };

const ABSOLUTE = 1;
const RELATIVE = 2;

export function encodePointer(packet: PointerPacket): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(packet.kind === "absolute" ? 9 : 13);
  const view = new DataView(bytes.buffer);
  view.setUint32(1, packet.sequence, true);
  if (packet.kind === "absolute") {
    view.setUint8(0, ABSOLUTE);
    view.setUint16(5, packet.x, true);
    view.setUint16(7, packet.y, true);
  } else {
    view.setUint8(0, RELATIVE);
    view.setInt32(5, packet.totalX, true);
    view.setInt32(9, packet.totalY, true);
  }
  return bytes;
}

export function decodePointer(bytes: Uint8Array): PointerPacket | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length === 9 && view.getUint8(0) === ABSOLUTE) {
    return {
      kind: "absolute",
      sequence: view.getUint32(1, true),
      x: view.getUint16(5, true),
      y: view.getUint16(7, true),
    };
  }
  if (bytes.length === 13 && view.getUint8(0) === RELATIVE) {
    return {
      kind: "relative",
      sequence: view.getUint32(1, true),
      totalX: view.getInt32(5, true),
      totalY: view.getInt32(9, true),
    };
  }
  return null;
}

export function isNewer(sequence: number, last: number): boolean {
  const distance = (sequence - last) >>> 0;
  return distance !== 0 && distance < 0x8000_0000;
}
