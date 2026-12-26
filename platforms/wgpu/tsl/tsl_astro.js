
import * as THREE from 'three/webgpu';
import { 
  Fn, positionLocal, positionWorld, normalLocal, time, range, 
  mx_fractal_noise_float, mod, vec3, float, rotate, cos, sin, 
  normalize, color, mix, cross, transformNormalToView, uniform, positionWorldDirection, smoothstep
} from 'three/tsl';

import { scene } from '../wgpu_main.mjs'

import { settings } from '../../../connect/settings.js';
import { activeObjex } from '../wgpu_locations.js';

import { planet } from "tsl-textures";


const isEnabled = uniform(1);

const getRandomFloat = (min, max) => Math.random() * (max - min) + min;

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


export function CreatePlanet (options) {

  const geo = new THREE.SphereGeometry(8,32);
  const mat = new THREE.MeshStandardNodeMaterial();
  const planetMesh = new THREE.Mesh(geo, mat);

  // if (!options.locationTags && !options.locationTags.includes("random")) {

    mat.colorNode = planet ( {
      scale: getRandomFloat(1.5,3),
      iterations: 5,
      levelSea: getRandomFloat(.1,.4),
      levelMountain: getRandomFloat(.3, .9),
      balanceWater: getRandomFloat(.15, .5),
      balanceSand: getRandomFloat(0.1,0.5),
      balanceSnow: getRandomFloat(0.2,0.9),
      // colorDeep: color(range(new THREE.Color(0x000000), new THREE.Color(0xffffff))),
      // colorShallow: color(range(new THREE.Color(0x000000), new THREE.Color(0xffffff))),
      // colorBeach: color(range(new THREE.Color(0x000000), new THREE.Color(0xffffff))),
      // colorGrass: color(range(new THREE.Color(0x000000), new THREE.Color(0xffffff))),
      // colorForest: color(range(new THREE.Color(0x000000), new THREE.Color(0xffffff))),
      // colorSnow: color(range(new THREE.Color(0x000000), new THREE.Color(0xffffff))),

    colorDeep: new THREE.Color( Math.random() * 0xfff000),
    colorShallow: new THREE.Color( Math.random() * 0xffffff),
    colorBeach: new THREE.Color( Math.random() * 0xffffff),
    colorGrass: new THREE.Color( Math.random() * 0xffffff),
    colorForest: new THREE.Color( Math.random() * 0xffffff),
    colorSnow: new THREE.Color( Math.random() * 0xffffff),
      seed: 0
    } );

    // Math.random() * 0xffffff

  // }
  // mat.colorNode = planet ( {
  //   scale: 2,
  //   iterations: 5,
  //   levelSea: 0.3,
  //   levelMountain: 0.7,
  //   balanceWater: 0.3,
  //   balanceSand: 0.2,
  //   balanceSnow: 0.8,
  //   colorDeep: new THREE.Color(4948895),
  //   colorShallow: new THREE.Color(12642550),
  //   colorBeach: new THREE.Color(16776680),
  //   colorGrass: new THREE.Color(8772274),
  //   colorForest: new THREE.Color(30720),
  //   colorSnow: new THREE.Color(16318463),
	//   seed: 0
  // } );

  scene.add(planetMesh);

  CreateNebula(); 
}

export function CreateNebula() {
const nebulaMaterial = new THREE.MeshBasicNodeMaterial({
  side: THREE.BackSide,
  depthWrite: false
});

const nebulaShader = Fn(() => {
  const dir = positionWorldDirection;
  
  // Large-scale gas clouds with subtle time drift
  const baseNoise = mx_fractal_noise_float(dir.mul(4.0).add(time.mul(0.02)), 4, 2.0, 0.5);
  
  // Fine filament details using domain warping
  const warp = mx_fractal_noise_float(dir.mul(2.0).add(baseNoise), 3, 2.0, 0.5);
  const density = smoothstep(0.1, 0.85, baseNoise.mul(0.6).add(warp.mul(0.4)));

  // Blend deep space, outer dust, and bright core colors
  const spaceColor = color( Math.random() * 0x03050a * .1);
  const outerDust = color( Math.random() * 0xffff00);
  const innerCore = color( Math.random() * 0xffffff);

  //   const spaceColor = color(0x03050a);
  // const outerDust = color(0x1b3b6f);
  // const innerCore = color(0xd946ef);

  const nebulaColor = mix(outerDust, innerCore, smoothstep(0.2, 0.9, warp));
  return mix(spaceColor, nebulaColor, density);
});

nebulaMaterial.colorNode = nebulaShader();

scene.environmentNode = nebulaMaterial.colorNode;
const skydome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 32), nebulaMaterial);

scene.add(skydome);
}