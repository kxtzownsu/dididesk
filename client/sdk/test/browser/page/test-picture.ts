export const PICTURE = { width: 640, height: 360 };

export const CURSOR = { width: 20, height: 24, hotspotX: 10, hotspotY: 12 };

export function createTestCursor(width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("the browser has no 2d canvas");
  context.fillStyle = "rgb(20, 40, 230)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png").slice("data:image/png;base64,".length);
}

export function createTestPicture(): MediaStreamTrack {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, PICTURE);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("the browser has no 2d canvas");
  let frame = 0;
  setInterval(() => {
    frame += 1;
    context.fillStyle = "rgb(220, 30, 30)";
    context.fillRect(0, 0, PICTURE.width, PICTURE.height);
    context.fillStyle = "white";
    context.fillRect((frame * 8) % PICTURE.width, 0, 16, 40);
  }, 33);
  const [track] = canvas.captureStream(30).getVideoTracks();
  if (!track) throw new Error("the canvas has no video track");
  return track;
}
