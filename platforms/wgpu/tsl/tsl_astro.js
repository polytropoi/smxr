
import * as THREE from 'three/webgpu';
import { 
  Fn, positionLocal, positionWorld, normalLocal, time, range, 
  mx_fractal_noise_float, mod, vec3, float, rotate, cos, sin, normalize, color, mix, cross, transformNormalToView, uniform, If, Return
} from 'three/tsl';

import { scene } from '../wgpu_main.mjs'

import { settings } from '../../../connect/settings.js';
import { activeObjex } from '../wgpu_locations.js';


const isEnabled = uniform(1);

export function toggleEnabled(enabled) {
  isEnabled = enabled;
}
export function CreateAsteroidField(locationData) {
    const count = 2000;
    const geometry = new THREE.IcosahedronGeometry(1, 9);
    const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.65, metalness: 0.1 });


if (locationData.eventData.includes("type1")) { 
    // 2. Per-Instance Random Attributes (Evaluated on GPU)
    const randPos = range(vec3(-100, -50, -200), vec3(100, 50, -50));
    const randScale = range(0.1, 2.5);
    const randRotSpeed = range(vec3(-1, -1, -1), vec3(1, 1, 1));
    const randSeed = range(0, 100);

    // 3. Vertex Shader Node (Deformation + Rotation + Infinite Fly-Through)
    material.positionNode = Fn(() => {

      // If(isEnabled.equal(0), () => {
      //   Return(); 
      // });

      // Craggy procedural rock displacement
      const noiseInput = positionLocal.mul(.5).add(randSeed);
      const displacement = mx_fractal_noise_float(noiseInput, 3, 2.0, 0.5).mul(.3);
      let pos = positionLocal.add(normalLocal.mul(displacement));

      // Scale and tumble each asteroid
      pos = pos.mul(randScale);
      pos = rotate(pos, randRotSpeed.mul(time));

      // Infinite Z-axis drift with mod() wrapping
      const zOffset = mod(randPos.z.add(time.mul(2.0)), 200.0).sub(200.0);
      const worldOffset = vec3(randPos.x, randPos.y, zOffset);

      return pos.add(worldOffset);
    })();

    // 4. Procedural Surface Coloring
    material.colorNode = Fn(() => {

      // If(isEnabled.equal(0), () => {
      //   Return(); 
      // });
      const craterNoise = mx_fractal_noise_float(positionLocal.mul(3).add(randSeed), 4, 2.0, 0.5);
      const baseRock = vec3(0.25, 0.23, 0.21);
      const highlightRock = vec3(0.55, 0.52, 0.48);
      return baseRock.mix(highlightRock, craterNoise.add(.5));
    })();

    // material.envNode = scene.environmentNode;
   
    const asteroidField = new THREE.InstancedMesh(geometry, material, count);
    // Disable frustum culling since positions are displaced in the vertex shader
    asteroidField.frustumCulled = false; 
    scene.add(asteroidField);
    
    if (locationData.locationTags && locationData.locationTags.includes("active")) {
      activeObjex.push(asteroidField);
    }
  }

if (locationData.eventData.includes("type2")) { 

    // 2. Per-Instance GPU Randomization (Zero CPU matrix overhead)
    const instanceOffset = range(vec3(-80, -25, -80), vec3(80, 25, 80));
    const instanceScale = range(0.1, 2.5);
    const instanceSeed = range(0, 100);
    const orbitSpeed = range(0.01, 0.1);

    // 3. Shared Displacement Function (Used for both Position & Normals)
    const displaceAsteroid = Fn(([pos, seed]) => {
      // Large rocky silhouette + smaller crater details
      const baseNoise = mx_fractal_noise_float(pos.mul(1.2).add(seed), 3, 2.0, 0.5);
      const craterNoise = mx_fractal_noise_float(pos.mul(3.5).add(seed), 2, 2.0, 0.5);
      
      const displacement = baseNoise.mul(0.45).add(craterNoise.mul(0.12));
      return pos.add(normalize(pos).mul(displacement));
    });

    // 4. Vertex Position & Orbital Animation
    material.positionNode = Fn(() => {
      // Displace base vertex
      const displaced = displaceAsteroid(positionLocal, instanceSeed).mul(instanceScale);

      // Simple orbital rotation around Y-axis
      const angle = time.mul(orbitSpeed).add(instanceSeed);
      const cosA = cos(angle);
      const sinA = sin(angle);

      const rotatedOffset = vec3(
        instanceOffset.x.mul(cosA).sub(instanceOffset.z.mul(sinA)),
        instanceOffset.y,
        instanceOffset.x.mul(sinA).add(instanceOffset.z.mul(cosA))
      );

      return displaced.add(rotatedOffset);
    })();

    // 5. Recalculate Normals via Finite Differences
    material.normalNode = Fn(() => {
      const eps = float(0.1);
      const p = positionLocal;

      // Build two tangent vectors perpendicular to the base sphere normal
      const up = vec3(0, 1, 0);
      const tangent = normalize(cross(up, normalLocal));
      const bitangent = cross(normalLocal, tangent);

      // Sample displaced positions at slightly offset neighbors
      const pCenter = displaceAsteroid(p, instanceSeed);
      const pTangent = displaceAsteroid(p.add(tangent.mul(eps)), instanceSeed);
      const pBitangent = displaceAsteroid(p.add(bitangent.mul(eps)), instanceSeed);

      // Cross product of surface derivatives gives the new object-space normal
      const dT = pTangent.sub(pCenter);
      const dB = pBitangent.sub(pCenter);
      const computedNormal = normalize(cross(dT, dB));

      // MeshStandardNodeMaterial expects view-space normals in normalNode
      return transformNormalToView(computedNormal);
    })();

    // 6. Procedural Rock Color Variation
    material.colorNode = Fn(() => {
      const n = mx_fractal_noise_float(positionLocal.mul(2.5).add(instanceSeed), 3, 2.0, 0.5);
      const darkRock = color(0x2a2725);
      const lightDust = color(0x6e6862);
      return mix(darkRock, lightDust, n.mul(0.5).add(0.75));
    })();

    const asteroidField = new THREE.InstancedMesh(geometry, material, count);
    // Disable frustum culling since positions are displaced in the vertex shader
    asteroidField.frustumCulled = false; 
    scene.add(asteroidField);
    
    if (locationData.locationTags && locationData.locationTags.includes("active")) {
      activeObjex.push(asteroidField);
    }
  }

}