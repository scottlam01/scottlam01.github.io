/** Builds a WebGL program from the code of its two shaders. */
export function createProgram(
  gl: WebGL2RenderingContext,
  vertexShader: string,
  fragmentShader: string,
): WebGLProgram {
  const program = gl.createProgram();
  const sources = [
    { type: gl.VERTEX_SHADER, source: vertexShader },
    { type: gl.FRAGMENT_SHADER, source: fragmentShader },
  ];
  for (const { type, source } of sources) {
    const shader = gl.createShader(type);
    if (!shader) {
      throw new Error('Failed to create a shader.');
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    // The program keeps the shader for as long as it needs it
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Failed to link the shaders: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}
