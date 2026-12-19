// Convert a filmed clip into the format the hero section plays.
//
// Safari and Chrome do not support the same transparent video format. To use one
// file everywhere, the output is an ordinary H.264 video that is twice as tall:
// the top half holds the color and the bottom half holds the transparency.
//
// Usage:
//   node scripts/prepare-clip.mjs <input> <output.mp4>           transparent input
//   node scripts/prepare-clip.mjs <input> <output.mp4> --green   green screen input
import { spawnSync } from "node:child_process";

const [inputPath, outputPath, ...flags] = process.argv.slice(2);

if (!inputPath || !outputPath) {
  console.error("Usage: node scripts/prepare-clip.mjs <input> <output.mp4> [--green]");
  process.exit(1);
}

// Key out the green and remove the green tint it leaves on edges.
const removeGreen = flags.includes("--green")
  ? "chromakey=0x00FF00:0.16:0.06,despill=green,"
  : "";

const filter = [
  `[0:v]${removeGreen}scale=1280:-2,fps=30,format=gbrap,split[color][mask]`,
  // Premultiplied color keeps edges clean when the shader blends them.
  "[color]premultiply=inplace=1,format=yuv420p[top]",
  "[mask]alphaextract,format=yuv420p[bottom]",
  "[top][bottom]vstack[out]",
].join(";");

// FFmpeg's default VP9 decoder drops transparency, so WebM needs libvpx.
const decoder = inputPath.endsWith(".webm") ? ["-c:v", "libvpx-vp9"] : [];

const result = spawnSync(
  "ffmpeg",
  [
    "-y", "-v", "error",
    ...decoder, "-i", inputPath,
    "-filter_complex", filter, "-map", "[out]",
    "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "23",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    outputPath,
  ],
  { stdio: "inherit" },
);

if (result.error) {
  console.error("Could not run ffmpeg. Install it and make sure it is on your PATH.");
}
process.exit(result.status ?? 1);
