export const floorVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPointScale;
  uniform vec2 uRipples[5];
  varying float vRipple;
  varying float vFade;

  void main() {
    vec3 point = position;

    // Low hills behind the figure. The floor stays flat where the feet land.
    float distanceBack = smoothstep(1.0, 9.0, -point.z);
    float hills = sin(point.x * 0.55 + uTime * 0.12) * cos(point.z * 0.5 - uTime * 0.1);
    point.y += distanceBack * (0.45 + 0.55 * hills);

    // Each footstep sends out a ring that widens and dies away.
    vRipple = 0.0;
    for (int i = 0; i < 5; i++) {
      float age = uTime - uRipples[i].y;
      float fromStep = distance(point.xz, vec2(uRipples[i].x, 0.0));
      float offset = (fromStep - age * 1.7) * 3.2;
      vRipple += exp(-offset * offset) * exp(-age * 1.1) * step(0.0, age);
    }
    point.y += vRipple * 0.12;

    vFade = (1.0 - smoothstep(4.0, 11.5, -point.z)) * (1.0 - smoothstep(8.0, 12.0, abs(point.x)));

    vec4 viewPoint = modelViewMatrix * vec4(point, 1.0);
    gl_Position = projectionMatrix * viewPoint;
    gl_PointSize = uPointScale * (24.0 + 26.0 * min(vRipple, 1.0)) / -viewPoint.z;
  }
`;

export const floorFragment = /* glsl */ `
  varying float vRipple;
  varying float vFade;

  void main() {
    float dotShape = 1.0 - smoothstep(0.38, 0.5, length(gl_PointCoord - 0.5));
    vec3 ink = vec3(0.11, 0.19, 0.17);
    vec3 accent = vec3(0.77, 0.25, 0.10);
    float ripple = clamp(vRipple * 1.6, 0.0, 1.0);
    float alpha = dotShape * vFade * mix(0.42, 1.0, ripple);
    gl_FragColor = vec4(mix(ink, accent, ripple), alpha);
  }
`;

export const figureVertex = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The clip stores color in its top half and transparency in its bottom half.
export const figureFragment = /* glsl */ `
  uniform sampler2D uClip;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // Stay a little inside each half so they do not bleed into each other.
    float y = clamp(vUv.y, 0.003, 0.997) * 0.5;
    vec3 color = texture2D(uClip, vec2(vUv.x, y + 0.5)).rgb;
    float alpha = smoothstep(0.03, 0.97, texture2D(uClip, vec2(vUv.x, y)).r);
    gl_FragColor = vec4(min(color, vec3(alpha)), alpha) * uOpacity;
  }
`;
