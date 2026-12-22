import * as THREE from 'three';

/** World-space exhaust ribbons. Old samples decay in place instead of following the car. */
export function createNitroTrail(color: number, halfWidth: number, tailOffset: number) {
  const n = 28;
  const group = new THREE.Group();
  const samples: Array<{ p: THREE.Vector3; right: THREE.Vector3; t: number }> = [];
  const geom = new THREE.BufferGeometry();
  const positions = new Float32Array(n * 2 * 3);
  const alpha = new Float32Array(n * 2);
  const edge = new Float32Array(n * 2);
  const idx: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  for (let i = 0; i < n; i++) edge[i * 2 + 1] = 1;
  geom.setAttribute('across', new THREE.BufferAttribute(edge, 1));
  geom.setIndex(idx);
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geom.setAttribute('strength', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) } },
    vertexShader:
      'attribute float strength; attribute float across; varying float vAlpha; varying float vEdge; void main(){vAlpha=strength;vEdge=across;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:
      'uniform vec3 tint; varying float vAlpha; varying float vEdge; void main(){float glow=pow(max(0.0,sin(vEdge*3.14159265)),2.0);gl_FragColor=vec4(tint,vAlpha*glow);}',
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ribbon = new THREE.Mesh(geom, mat);
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  group.add(ribbon);
  let sampleTimer = 0;

  return {
    group,
    update(pos: THREE.Vector3, heading: number, dt: number, active: boolean) {
      for (const s of samples) s.t += dt;
      while (samples.length && samples[samples.length - 1].t > 0.36) samples.pop();
      sampleTimer += dt;
      if (active && sampleTimer >= 0.016) {
        sampleTimer = 0;
        const forward = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
        samples.unshift({
          p: pos.clone().addScaledVector(forward, tailOffset).add(new THREE.Vector3(0, 0.35, 0)),
          right: new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading)),
          t: 0,
        });
        if (samples.length > n) samples.pop();
      }
      ribbon.visible = samples.length > 1;
      geom.setDrawRange(0, Math.max(0, (samples.length - 1) * 6));
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const fade = Math.max(0, 1 - s.t / 0.36);
        const w = halfWidth * Math.pow(fade, 0.72);
        for (let j = 0; j < 2; j++) {
          const v = s.p.clone().addScaledVector(s.right, (j === 0 ? -1 : 1) * w);
          const k = i * 2 + j;
          positions.set(v.toArray(), k * 3);
          alpha[k] = fade * fade * 0.72;
        }
      }
      geom.attributes.position.needsUpdate = true;
      geom.attributes.strength.needsUpdate = true;
    },
    dispose() {
      geom.dispose();
      mat.dispose();
    },
  };
}
