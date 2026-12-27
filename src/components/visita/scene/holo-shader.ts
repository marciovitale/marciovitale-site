/** Shader do holograma: projeção azul com linhas de varredura que revela a obra e chega às cores reais (uTrue). */
export const HOLO_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
export const HOLO_FS = `
uniform sampler2D map; uniform float hasMap; uniform float uTime; uniform float uReveal; uniform float uTrue;
varying vec2 vUv;
void main(){
  vec3 base = hasMap > 0.5 ? texture2D(map, vUv).rgb : vec3(0.85);
  float lum = dot(base, vec3(0.299,0.587,0.114));
  vec3 holo = vec3(0.30,0.78,1.0) * (0.35 + lum*1.25);
  float scan = 0.82 + 0.18*sin(vUv.y*420.0 - uTime*8.0);
  float flick = 0.92 + 0.08*sin(uTime*37.0)*sin(uTime*11.0);
  vec2 e = min(vUv, 1.0-vUv); float edge = 1.0 - smoothstep(0.0, 0.035, min(e.x,e.y));
  vec3 h = holo*scan*flick + vec3(0.45,0.85,1.0)*edge*0.9;
  vec3 col = mix(h, base, uTrue) + vec3(0.35,0.8,1.0)*edge*0.45*uTrue;
  float wipe = smoothstep(uReveal*1.15-0.15, uReveal*1.15, 1.0-vUv.y);
  float a = (1.0 - wipe) * mix(0.62 + edge*0.3, 1.0, uTrue);
  gl_FragColor = vec4(col, a * uReveal);
}`;
