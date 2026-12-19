"use client";

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CLIP_ASPECT, CLIP_FLOOR } from "./clips";
import { figureFragment, figureVertex, floorFragment, floorVertex } from "./shaders";
import type { StageState } from "./stage-state";

const CAMERA_POSITION: [number, number, number] = [0, 1.2, 7];
const LOOK_AT = new THREE.Vector3(0, 1.62, 0);
const RIPPLE_COUNT = 5;

type SceneProps = {
  walkInRef: RefObject<HTMLVideoElement | null>;
  idleRef: RefObject<HTMLVideoElement | null>;
  stageRef: RefObject<StageState>;
  // True when the visitor has motion turned off, so he should just stand there.
  paused: boolean;
};

export default function Stage({ playing, ...sceneProps }: SceneProps & { playing: boolean }) {
  return (
    <Canvas
      flat
      dpr={[1, 2]}
      frameloop={playing ? "always" : "demand"}
      camera={{ fov: 35, position: CAMERA_POSITION }}
      onCreated={({ camera }) => camera.lookAt(LOOK_AT)}
    >
      <Scene {...sceneProps} />
    </Canvas>
  );
}

// Size and place the figure for the current screen.
// Inputs:
//   width, height: Visible area at the figure's depth, in scene units.
// Output:
//   The clip plane's height, width, and center on the x axis.
function getFigureLayout(width: number, height: number) {
  const isPortrait = width < height;
  const clipHeight = height * (isPortrait ? 0.42 : 0.88);
  const clipWidth = clipHeight * CLIP_ASPECT;
  const preferredX = width * (isPortrait ? 0.14 : 0.25);
  // The clip must reach the screen edge, or the figure would appear in mid-air.
  const x = Math.max(preferredX, width / 2 - clipWidth / 2);
  return { clipHeight, clipWidth, x };
}

function Scene({ walkInRef, idleRef, stageRef, paused }: SceneProps) {
  const camera = useThree((state) => state.camera);
  const viewport = useThree((state) => state.viewport);
  const invalidate = useThree((state) => state.invalidate);
  const { width, height } = viewport.getCurrentViewport(camera, LOOK_AT);
  const { clipHeight, clipWidth, x } = getFigureLayout(width, height);

  const floorRef = useRef<THREE.ShaderMaterial>(null);
  const figureRef = useRef<THREE.ShaderMaterial>(null);
  const texturesRef = useRef<Record<"walkIn" | "idle", THREE.VideoTexture> | null>(null);
  const seenFootstep = useRef(0);

  const floorGeometry = useMemo(() => createFloorGeometry(), []);
  const floorUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPointScale: { value: 1 },
      // Each ripple is (x position, start time). A start far in the past is invisible.
      uRipples: { value: Array.from({ length: RIPPLE_COUNT }, () => new THREE.Vector2(0, -100)) },
    }),
    [],
  );
  const figureUniforms = useMemo(
    () => ({ uClip: { value: null as THREE.Texture | null }, uOpacity: { value: 0 } }),
    [],
  );

  useEffect(() => {
    if (!walkInRef.current || !idleRef.current) return;
    const textures = {
      walkIn: new THREE.VideoTexture(walkInRef.current),
      idle: new THREE.VideoTexture(idleRef.current),
    };
    texturesRef.current = textures;
    return () => {
      textures.walkIn.dispose();
      textures.idle.dispose();
    };
  }, [walkInRef, idleRef]);

  // With motion off no clip ever plays, so draw the first idle frame as a still.
  useEffect(() => {
    const idle = idleRef.current;
    if (!paused || !idle) return;

    const showStill = () => {
      if (idle.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
      if (texturesRef.current) texturesRef.current.idle.needsUpdate = true;
      stageRef.current.activeClip ??= "idle";
      invalidate();
    };
    idle.addEventListener("loadeddata", showStill);
    showStill();
    return () => idle.removeEventListener("loadeddata", showStill);
  }, [paused, idleRef, stageRef, invalidate]);

  useFrame(({ gl, size }, delta) => {
    const floor = floorRef.current;
    const figure = figureRef.current;
    if (!floor || !figure) return;
    const stage = stageRef.current;

    // Cap the step so the floor does not jump after the tab was in the background.
    floor.uniforms.uTime.value += Math.min(delta, 0.1);
    floor.uniforms.uPointScale.value = (gl.getPixelRatio() * size.height) / 900;

    if (stage.footstep.count !== seenFootstep.current) {
      seenFootstep.current = stage.footstep.count;
      const ripple = floor.uniforms.uRipples.value[stage.footstep.count % RIPPLE_COUNT];
      ripple.set(x + (stage.footstep.x - 0.5) * clipWidth, floor.uniforms.uTime.value);
    }

    const texture = stage.activeClip ? texturesRef.current?.[stage.activeClip] : null;
    figure.uniforms.uClip.value = texture ?? null;
    figure.uniforms.uOpacity.value = texture ? stage.figureOpacity : 0;
  });

  return (
    <>
      <points geometry={floorGeometry} frustumCulled={false}>
        <shaderMaterial
          ref={floorRef}
          vertexShader={floorVertex}
          fragmentShader={floorFragment}
          uniforms={floorUniforms}
          transparent
          depthWrite={false}
        />
      </points>
      <mesh
        position={[x, clipHeight * (0.5 - CLIP_FLOOR), 0]}
        scale={[clipWidth, clipHeight, 1]}
        renderOrder={1}
      >
        <planeGeometry />
        <shaderMaterial
          ref={figureRef}
          vertexShader={figureVertex}
          fragmentShader={figureFragment}
          uniforms={figureUniforms}
          transparent
          premultipliedAlpha
          depthWrite={false}
          depthTest={false}
        />
      </mesh>
    </>
  );
}

// Lay out the floor as an even grid of points, from in front of the figure back
// to the horizon.
function createFloorGeometry() {
  const columns = 180;
  const rows = 70;
  const positions = new Float32Array(columns * rows * 3);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index = (row * columns + column) * 3;
      positions[index] = (column / (columns - 1) - 0.5) * 24;
      positions[index + 2] = 2.4 - row * 0.2;
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return geometry;
}
