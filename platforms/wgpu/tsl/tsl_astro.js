
import * as THREE from 'three/webgpu';
import { 
  acos, abs, cameraPosition, clamp, dot, dFdx, dFdy, Fn, positionLocal, positionView, 
  normalLocal, tangentLocal, bitangentLocal, time, range, select, mx_noise_float,
  mx_fractal_noise_float, mod, pow, vec3, vec4, float, rotate, cos, sin, uv,
  normalize, color, mix, cross, transformNormalToView, uniform, distance,
  positionWorldDirection, smoothstep, normalView, positionViewDirection, varying
} from 'three/tsl';

import { scene } from '../wgpu_main.mjs'

import { settings } from '../../../connect/settings.js';
import { activeObjex } from '../wgpu_locations.js';

import { planet, gasGiant } from "tsl-textures";

import gsap from '/main/js/gsap/index.js';

let spinDirection = "clockwise";

const isEnabled = uniform(1);

const getRandomFloat = (min, max) => Math.random() * (max - min) + min;

function getRandomIntInclusive(min, max) {
  const minCeiled = Math.ceil(min);
  const maxFloored = Math.floor(max);
  return Math.floor(Math.random() * (maxFloored - minCeiled + 1) + minCeiled);
}

let lastOrbit = 5;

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
    const instanceOffset = range(vec3(-180, -125, -180), vec3(180, 125, 180));
    const instanceScale = range(0.01, 0.5);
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
      return mix(darkRock, lightDust, n.mul(0.1).add(0.75));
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


  let planetIndex, planetRadius, atmosRadius, orbitRadius;

  // if (options.planetIndex) {
  //     planetIndex = options.planetIndex;
  // }
;
  // let planetRadius = .1;
  // let atmosRadius = .105;
  // let orbitRadius = 10; //unused if single
  if (options.planetIndex) {
    planetIndex = options.planetIndex;
    // const randomOrbit = Math.random();
    // orbitRadius = ((planetIndex + 10) * (.25 + randomOrbit)) + lastOrbit;

    const randomOrbitAU = getRandomFloat(.1, 5);
    orbitRadius = (planetIndex) + Math.random() + randomOrbitAU + lastOrbit;
    lastOrbit = orbitRadius;

    // const randomPlanetRadius = Math.random();
    const randomPlanetRadius = getRandomFloat(.1, orbitRadius * .05);
    // planetRadius = (randomPlanetRadius * (orbitRadius * .01)) + (orbitRadius * .01);
    planetRadius = randomPlanetRadius;
    // atmosRadius = (randomPlanetRadius * (orbitRadius * .01)) + (orbitRadius * .01) + .02;
    // atmosRadius = planetRadius * 1.05;
    console.log("planetIndex " + planetIndex + " radius " + planetRadius + " atmos " + atmosRadius);


  } else {

  }
  const planetGeo = new THREE.SphereGeometry(1,128,64);
  
  const atmosGeo = new THREE.SphereGeometry(1,128,64);

  const planetMat = new THREE.MeshStandardNodeMaterial();

  // const atmosMat = new THREE.MeshStandardNodeMaterial();
  console.log("tryna createplanet " + options.planetIndex);

  const atmosMat = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide, // Use THREE.BackSide on a slightly scaled-up mesh for an outer halo
  });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
  planetMesh.castShadow = true;
  planetMesh.receiveShadow = true;
  // atmosMesh.castShadow = true;
  // atmosMesh.receiveShadow = true
  // planetMesh.add(atmosMesh);

  // planetMesh.scale.set(planetRadius,planetRadius,planetRadius);
  // atmosMesh.scale.set(atmosRadius, atmosRadius, atmosRadius);
      
  // if (!options.locationTags && !options.locationTags.includes("random")) {
    if (options && options.planetType && options.planetType == "GasGiant") {
        planetMat.colorNode = gasGiant ( {
        scale: .5,
        turbulence: 0.3,
        blur: 0.6,
        colorA: new THREE.Color(Math.random() * 16775408),
        colorB: new THREE.Color(Math.random() * 15788208),
        colorC: new THREE.Color(Math.random() * 11509968),
        seed: 0
      } );
    } else if (options && options.planetType && options.planetType == "Earthlike") {
        planetMat.colorNode = planet ( {
          scale: 2,
          iterations: 5,
          levelSea: 0.3,
          levelMountain: 0.7,
          balanceWater: 0.3,
          balanceSand: 0.2,
          balanceSnow: 0.8,
          colorDeep: new THREE.Color(4948895),
          colorShallow: new THREE.Color(12642550),
          colorBeach: new THREE.Color(16776680),
          colorGrass: new THREE.Color(8772274),
          colorForest: new THREE.Color(30720),
          colorSnow: new THREE.Color(16318463),
          seed: 0
        } );
    } else {
      const random = Math.random();
      if (random > .7) {
          planetMat.colorNode = gasGiant ( {
          scale: .5,
          turbulence: 0.3,
          blur: 0.6,
          colorA: new THREE.Color(Math.random() * 16775408),
          colorB: new THREE.Color(Math.random() * 15788208),
          colorC: new THREE.Color(Math.random() * 11509968),
          seed: 0
        } );
      } else if (random < .2) {
       planetMat.colorNode = planet ( {
          scale: 2,
          iterations: 5,
          levelSea: 0.3,
          levelMountain: 0.7,
          balanceWater: 0.3,
          balanceSand: 0.2,
          balanceSnow: 0.8,
          colorDeep: new THREE.Color(4948895),
          colorShallow: new THREE.Color(12642550),
          colorBeach: new THREE.Color(16776680),
          colorGrass: new THREE.Color(8772274),
          colorForest: new THREE.Color(30720),
          colorSnow: new THREE.Color(16318463),
          seed: 0
        } );

      } else {
        planetMat.colorNode = planet ( { //random
          scale: getRandomFloat(.1,3),
          iterations: 5,
          levelSea: getRandomFloat(.1,.4),
          levelMountain: getRandomFloat(.3, .9),
          balanceWater: getRandomFloat(.1, .95),
          balanceSand: getRandomFloat(0.1,0.5),
          balanceSnow: getRandomFloat(0.2,0.9),
          colorDeep: new THREE.Color( Math.random() * 0xfff000),
          colorShallow: new THREE.Color( Math.random() * 0xffffff),
          colorBeach: new THREE.Color( Math.random() * 0xffffff),
          colorGrass: new THREE.Color( Math.random() * 0xffffff),
          colorForest: new THREE.Color( Math.random() * 0xffffff),
          colorSnow: new THREE.Color( Math.random() * 0xffffff),
          seed: 0
        } );
      }
    }

  // atmos fx 1. Dot product is 1 when facing camera, 0 at silhouette edges
  const viewDot = normalView.dot(positionViewDirection).clamp();

  // 2. Invert and sharpen falloff with .pow()
  const fresnelFactor = viewDot.oneMinus().pow(2.0);

  // 3. Output color with Fresnel alpha
  atmosMat.colorNode = vec4(color(0x6366f1), fresnelFactor.mul(1.5));
  

  const spinAngles = vec3(0, time.mul(0.1), 0);

  const displace = Fn(([pos]) => {
    const radialDir = normalize(pos);
    // const elevation = mx_noise_float(pos.mul(2.5).add(time)).mul(0.2);
    const elevation = 1;
    return pos.add(radialDir.mul(elevation));
  });

const vNormal = varying(vec3(), 'vNormal');

planetMat.positionNode = Fn(() => { //need to spin this way instead of simple rotate to smooth the normals for reflection, pixelated otherwise fsr
  const epsilon = float(0.001);
  const n = normalize(normalLocal);

  // Seamless tangent/bitangent basis on a sphere
  const refAxis = select(abs(n.y).greaterThan(0.999), vec3(1, 0, 0), vec3(0, 1, 0));
  const tangent = normalize(cross(refAxis, n));
  const bitangent = cross(n, tangent);

  // Sample displaced surface before rotation
  const p0 = displace(positionLocal);
  const pTangent = displace(positionLocal.add(tangent.mul(epsilon)));
  const pBitangent = displace(positionLocal.add(bitangent.mul(epsilon)));

  const localNormal = normalize(cross(pTangent.sub(p0), pBitangent.sub(p0)));

  // Rotate BOTH the final normal and final position by the exact same Euler angles
  vNormal.assign(rotate(localNormal, spinAngles));

  return rotate(p0, spinAngles);
})();

// transformNormalToView automatically rotates the local normal by the mesh's rotation
planetMat.normalNode = transformNormalToView(normalize(vNormal)); //so the lighting is correct

atmosMat.normalMode = transformNormalToView(normalize(vNormal));


if (options && options.planetIndex && options.planetParent) {
    

    // planetMesh.position.set(0,0,orbitRadius);
    const points = [];
    const numPoints = 100;
    const speed = getRandomIntInclusive (50,1000);

    // 2. Generate points around the circle (XZ plane)
    for (let i = 0; i < numPoints; i++) {
      const angle = (i / numPoints) * Math.PI * 2;
      points.push(
        new THREE.Vector3(
          Math.cos(angle) * orbitRadius,
          0,
          Math.sin(angle) * orbitRadius
        )
      );
    }

    // 3. Create a closed Catmull-Rom curve
    const curve = new THREE.CatmullRomCurve3(points, true); // true = closed loop

    const randomPoint = curve.getPointAt(Math.random());
    planetMesh.position.set(randomPoint.x, randomPoint.y, randomPoint.z);
    atmosMesh.position.set(randomPoint.x, randomPoint.y, randomPoint.z);
    // // planetMesh.add(atmosMesh);
    // atmosMesh.geometry = planetMesh.geometry.clone(planetMesh);
    // atmosMesh.material = atmosMat;
    options.planetParent.add(planetMesh, atmosMesh);
    planetMesh.scale.set(planetRadius, planetRadius, planetRadius)
    atmosMesh.scale.set(planetRadius * 2.03, planetRadius * 2.03, planetRadius * 2.03);
    gsap.to(options.planetParent.rotation, {
      y: "-=" + (Math.PI * 2),
      duration: speed,
      repeat: -1,
      ease: "none" // Linear ease prevents speed-up/slow-down between loops
    });

    activeObjex.push(planetMesh);
    // pointsOfInterest.push(locationData);

    const planetname = "planet " + Date.now();
    planetMesh.name = planetname;
    planetMesh.userData = {};
    planetMesh.userData.name = planetname;
    planetMesh.userData.locationData = {};
    planetMesh.userData.locationData.markerType = "planet";
    const curvePoints = curve.getPoints(100);
    const geometry = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const material = new THREE.LineBasicMaterial({ color: 0x00ff00 });
    const circleLine = new THREE.Line(geometry, material);

    scene.add(circleLine);

            // let nextbuttonEl = document.getElementById('next_Button');
            // let prevbuttonEl = document.getElementById('previous_Button');
            // nextbuttonEl.style.visibility = "visible";
            // prevbuttonEl.style.visibility = "visible";
             
  } else {
    // CreateStarfield();
    // CreateNebula(); 
  }

}


export class Planet{
  constructor (options) {

  this.planetData = options;
  let planetIndex, planetRadius, atmosRadius, orbitRadius;

  // if (options.planetIndex) {
  //     planetIndex = options.planetIndex;
  // }
;
  // let planetRadius = .1;
  // let atmosRadius = .105;
  // let orbitRadius = 10; //unused if single
  if (options.planetIndex) {
    planetIndex = options.planetIndex;
    // const randomOrbit = Math.random();
    // orbitRadius = ((planetIndex + 10) * (.25 + randomOrbit)) + lastOrbit;

    const randomOrbitAU = getRandomFloat(.1, 5);
    orbitRadius = (planetIndex) + Math.random() + randomOrbitAU + lastOrbit;
    lastOrbit = orbitRadius;

    // const randomPlanetRadius = Math.random();
    const randomPlanetRadius = getRandomFloat(.1, orbitRadius * .05);
    // planetRadius = (randomPlanetRadius * (orbitRadius * .01)) + (orbitRadius * .01);
    planetRadius = randomPlanetRadius;
    // atmosRadius = (randomPlanetRadius * (orbitRadius * .01)) + (orbitRadius * .01) + .02;
    // atmosRadius = planetRadius * 1.05;
    console.log("planetIndex " + planetIndex + " radius " + planetRadius + " atmos " + atmosRadius);


  } else {

  }
  this.planetData.orbitRadius = orbitRadius;
  this.planetData.planetRadius = planetRadius;

  const planetGeo = new THREE.SphereGeometry(1,128,64);
  
  const atmosGeo = new THREE.SphereGeometry(1,128,64);

  const planetMat = new THREE.MeshStandardNodeMaterial();

  // const atmosMat = new THREE.MeshStandardNodeMaterial();
  console.log("tryna createplanet " + options.planetIndex);

  const atmosMat = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide, // Use THREE.BackSide on a slightly scaled-up mesh for an outer halo
  });
  const planetMesh = new THREE.Mesh(planetGeo, planetMat);
  const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
  planetMesh.castShadow = true;
  planetMesh.receiveShadow = true;
  // atmosMesh.castShadow = true;
  // atmosMesh.receiveShadow = true
  // planetMesh.add(atmosMesh);

  // planetMesh.scale.set(planetRadius,planetRadius,planetRadius);
  // atmosMesh.scale.set(atmosRadius, atmosRadius, atmosRadius);
      
  // if (!options.locationTags && !options.locationTags.includes("random")) {
    if (options && options.planetType && options.planetType == "GasGiant") {
        planetMat.colorNode = gasGiant ( {
        scale: .5,
        turbulence: 0.3,
        blur: 0.6,
        colorA: new THREE.Color(Math.random() * 16775408),
        colorB: new THREE.Color(Math.random() * 15788208),
        colorC: new THREE.Color(Math.random() * 11509968),
        seed: 0
      } );
      this.planetData.colorNode = planetMat.colorNode;

    } else if (options && options.planetType && options.planetType == "Earthlike") {
        planetMat.colorNode = planet ( {
          scale: 2,
          iterations: 5,
          levelSea: 0.3,
          levelMountain: 0.7,
          balanceWater: 0.3,
          balanceSand: 0.2,
          balanceSnow: 0.8,
          colorDeep: new THREE.Color(4948895),
          colorShallow: new THREE.Color(12642550),
          colorBeach: new THREE.Color(16776680),
          colorGrass: new THREE.Color(8772274),
          colorForest: new THREE.Color(30720),
          colorSnow: new THREE.Color(16318463),
          seed: 0
        } );
        this.planetData.colorNode = planetMat.colorNode;
      
    } else {
      const random = Math.random();
      if (random > .7) {
          planetMat.colorNode = gasGiant ( {
          scale: .5,
          turbulence: 0.3,
          blur: 0.6,
          colorA: new THREE.Color(Math.random() * 16775408),
          colorB: new THREE.Color(Math.random() * 15788208),
          colorC: new THREE.Color(Math.random() * 11509968),
          seed: 0
        } );
        this.planetData.colorNode = planetMat.colorNode;
      
      } else if (random < .2) {
       planetMat.colorNode = planet ( {
          scale: 2,
          iterations: 5,
          levelSea: 0.3,
          levelMountain: 0.7,
          balanceWater: 0.3,
          balanceSand: 0.2,
          balanceSnow: 0.8,
          colorDeep: new THREE.Color(4948895),
          colorShallow: new THREE.Color(12642550),
          colorBeach: new THREE.Color(16776680),
          colorGrass: new THREE.Color(8772274),
          colorForest: new THREE.Color(30720),
          colorSnow: new THREE.Color(16318463),
          seed: 0
        } );
        this.planetData.colorNode = planetMat.colorNode;
      
      } else {
        planetMat.colorNode = planet ( { //random
          scale: getRandomFloat(.1,3),
          iterations: 5,
          levelSea: getRandomFloat(.1,.4),
          levelMountain: getRandomFloat(.3, .9),
          balanceWater: getRandomFloat(.1, .95),
          balanceSand: getRandomFloat(0.1,0.5),
          balanceSnow: getRandomFloat(0.2,0.9),
          colorDeep: new THREE.Color( Math.random() * 0xfff000),
          colorShallow: new THREE.Color( Math.random() * 0xffffff),
          colorBeach: new THREE.Color( Math.random() * 0xffffff),
          colorGrass: new THREE.Color( Math.random() * 0xffffff),
          colorForest: new THREE.Color( Math.random() * 0xffffff),
          colorSnow: new THREE.Color( Math.random() * 0xffffff),
          seed: 0
        } );
        this.planetData.colorNode = planetMat.colorNode;
      
      }
    }

  // atmos fx 1. Dot product is 1 when facing camera, 0 at silhouette edges
  const viewDot = normalView.dot(positionViewDirection).clamp();

  // 2. Invert and sharpen falloff with .pow()
  const fresnelFactor = viewDot.oneMinus().pow(2.0);

  // 3. Output color with Fresnel alpha
  atmosMat.colorNode = vec4(color(0x6366f1), fresnelFactor.mul(1.5));
  

  const spinAngles = vec3(0, time.mul(0.1), 0);

  const displace = Fn(([pos]) => {
    const radialDir = normalize(pos);
    // const elevation = mx_noise_float(pos.mul(2.5).add(time)).mul(0.2);
    const elevation = 1;
    return pos.add(radialDir.mul(elevation));
  });

const vNormal = varying(vec3(), 'vNormal');

planetMat.positionNode = Fn(() => { //need to spin this way instead of simple rotate to smooth the normals for reflection, pixelated otherwise fsr
  const epsilon = float(0.001);
  const n = normalize(normalLocal);

  // Seamless tangent/bitangent basis on a sphere
  const refAxis = select(abs(n.y).greaterThan(0.999), vec3(1, 0, 0), vec3(0, 1, 0));
  const tangent = normalize(cross(refAxis, n));
  const bitangent = cross(n, tangent);

  // Sample displaced surface before rotation
  const p0 = displace(positionLocal);
  const pTangent = displace(positionLocal.add(tangent.mul(epsilon)));
  const pBitangent = displace(positionLocal.add(bitangent.mul(epsilon)));

  const localNormal = normalize(cross(pTangent.sub(p0), pBitangent.sub(p0)));

  // Rotate BOTH the final normal and final position by the exact same Euler angles
  vNormal.assign(rotate(localNormal, spinAngles));

  return rotate(p0, spinAngles);
})();

// transformNormalToView automatically rotates the local normal by the mesh's rotation
planetMat.normalNode = transformNormalToView(normalize(vNormal)); //so the lighting is correct

atmosMat.normalMode = transformNormalToView(normalize(vNormal));


if (options && options.planetIndex && options.planetParent) {
    

    // planetMesh.position.set(0,0,orbitRadius);
    const points = [];
    const numPoints = 100;
    const speed = getRandomIntInclusive (50,1000);

    // 2. Generate points around the circle (XZ plane)
    for (let i = 0; i < numPoints; i++) {
      const angle = (i / numPoints) * Math.PI * 2;
      points.push(
        new THREE.Vector3(
          Math.cos(angle) * orbitRadius,
          0,
          Math.sin(angle) * orbitRadius
        )
      );
    }

    // 3. Create a closed Catmull-Rom curve
    const curve = new THREE.CatmullRomCurve3(points, true); // true = closed loop

    const randomPoint = curve.getPointAt(Math.random());
    planetMesh.position.set(randomPoint.x, randomPoint.y, randomPoint.z);
    atmosMesh.position.set(randomPoint.x, randomPoint.y, randomPoint.z);
    // // planetMesh.add(atmosMesh);
    // atmosMesh.geometry = planetMesh.geometry.clone(planetMesh);
    // atmosMesh.material = atmosMat;
    options.planetParent.add(planetMesh, atmosMesh);
    planetMesh.scale.set(planetRadius, planetRadius, planetRadius)
    atmosMesh.scale.set(planetRadius * 2.03, planetRadius * 2.03, planetRadius * 2.03);
   

    activeObjex.push(planetMesh);
    // pointsOfInterest.push(locationData);
    const timestamp = Date.now();
    const planetname = "planet " + timestamp;
    planetMesh.name = planetname;
    planetMesh.userData = {};
    planetMesh.userData.name = planetname;
    planetMesh.userData.locationData = {};
    planetMesh.userData.locationData.markerType = "planet";
    planetMesh.userData.locationData.name = planetname;

    const curvePoints = curve.getPoints(100);
    const geometry = new THREE.BufferGeometry().setFromPoints(curvePoints);
    const material = new THREE.LineBasicMaterial({ color: 0x00ff00 });
    const circleLine = new THREE.Line(geometry, material);

    scene.add(circleLine);

     gsap.to(options.planetParent.rotation, {
      y: "-=" + (Math.PI * 2),
      duration: speed,
      repeat: -1,
      ease: "none" // Linear ease prevents speed-up/slow-down between loops
    });
            // let nextbuttonEl = document.getElementById('next_Button');
            // let prevbuttonEl = document.getElementById('previous_Button');
            // nextbuttonEl.style.visibility = "visible";
            // prevbuttonEl.style.visibility = "visible";
             
  } else {
    // CreateStarfield();
    // CreateNebula(); 
  }
  }
}

export function CreateSolarSystem(options) {


  const rspin = Math.random();
  if (rspin > 0.5) {
    spinDirection = "counterclockwise";
  }
  const sunMaterial = new THREE.MeshBasicNodeMaterial();

  const sunColor = Fn(() => {
    // 1. Animated 3D coordinates for surface plasma
    const flowPos = positionLocal.mul(3.0).add(vec3(0.0, time.mul(0.15), time.mul(0.1)));

    // 2. Multi-octave fractal noise for solar granulation and flares
    const plasma = mx_fractal_noise_float(flowPos, 5, 2.0, 0.5, 1.0);
    const normalizedNoise = plasma.mul(0.5).add(0.5); // Map [-1, 1] -> [0, 1]

    // 3. Temperature color ramp (dark sunspots -> orange -> white-hot core)
    const darkSpot = vec3(0.35, 0.04, 0.0);
    const midOrange = vec3(1.0, 0.35, 0.02);
    const hotCore = vec3(1.0, 0.95, 0.75);

    const baseRamp = mix(darkSpot, midOrange, clamp(normalizedNoise.mul(1.6), 0.0, 1.0));
    const surfaceColor = mix(baseRamp, hotCore, pow(normalizedNoise, 3.0));

    // 4. Fresnel rim glow & limb darkening
    const viewDot = clamp(dot(normalView, positionViewDirection), 0.0, 1.0);
    const fresnel = pow(float(1.0).sub(viewDot), 3.0);
    const rimGlow = vec3(1.0, 0.5, 0.1).mul(fresnel).mul(2.5);

    // Multiply > 1.0 to drive HDR bloom post-processing
    return surfaceColor.mul(1.8).add(rimGlow);

    // CreateStarfield();
    // CreateNebula(); 
  });

  sunMaterial.colorNode = sunColor();

  const sunMesh = new THREE.Mesh(
    new THREE.SphereGeometry(5, 64, 64),
    sunMaterial
  );

  scene.add(sunMesh);

  const light = new THREE.PointLight( 0xff0000, 50, 500, 1 );    

  scene.add(light);
  CreateNebula();
  CreateStarfield();

  const numberOfPlanets = getRandomIntInclusive(2,15);

  for (let i = 1; i < numberOfPlanets; i++) {

    const planetParent = new THREE.Group();
    planetParent.name = "planet " + i; 
    scene.add(planetParent);
    const planetLocationData = {};

    planetLocationData.planetParent = planetParent;
    planetLocationData.planetIndex = i;

    // console.log("tryna createplanet " + planetLocationData.planetIndex);
    CreatePlanet(planetLocationData);

  }
}

export function CreateNebula() {

  const nebulaMaterial = new THREE.MeshStandardNodeMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    transparent: true,
    // premultipliedAlpha: true,
    // blending: THREE.AdditiveBlending
      // blending: THREE.SubtractiveBlending

  });

  const nebulaShader = Fn(() => {
    const dir = positionWorldDirection;
    
    // Large-scale gas clouds with subtle time drift
    const baseNoise = mx_fractal_noise_float(dir.mul(4.0).add(time.mul(0.02)), 4, 2.0, 0.5);
    
    // Fine filament details using domain warping
    const warp = mx_fractal_noise_float(dir.mul(2.0).add(baseNoise), 3, 2.0, 0.5);
    const density = smoothstep(0.1, 0.85, baseNoise.mul(0.6).add(warp.mul(0.4)));

    // Blend deep space, outer dust, and bright core colors
    // const spaceColor = color( Math.random() * 0x03050a * .05); //darker
    const spaceColor = color(0x03050a); //darker
    const outerDust = color( Math.random() * 0x1b3b6f);
    const innerCore = color( Math.random() * 0xd946ef);

    //   const spaceColor = color(0x03050a);
    // const outerDust = color(0x1b3b6f);
    // const innerCore = color(0xd946ef);

    const nebulaColor = mix(outerDust, innerCore, smoothstep(0.2, 0.9, warp));
    return mix(spaceColor, nebulaColor, density);
  });

  nebulaMaterial.colorNode = nebulaShader();

  // nebulaMaterial.opacityNode = .5; 
  scene.environmentNode = nebulaMaterial.colorNode;
  const skydome = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 32), nebulaMaterial);

  scene.add(skydome);
}

export function CreateStarfield (options) {

  // 2. Define Sprite Material
  const starCount = 15000;
  const skyRadius = uniform(500.0);

  const material = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  // 3. Pack Random Attributes into 2 vec4 Buffers (Saves 4 Vertex Buffers!)
  // randA: [u, v, starSize, twinklePhase]
  const randA = range(
    vec4(0.0, 0.0, 0.8, 0.0), 
    vec4(1.0, 1.0, 2.5, 6.2831)
  );

  // randB: [brightness, colorMix, unused, unused]
  const randB = range(
    vec4(0.3, 0.0, 0.0, 0.0), 
    vec4(1.0, 1.0, 1.0, 1.0)
  );

  // Unpack channels
  const u = randA.x;
  const v = randA.y;
  material.scaleNode = randA.z;
  const twinklePhase = randA.w;

  const brightness = randB.x;
  const colorMix = randB.y;

  // 4. Uniform Spherical Distribution + Camera Lock
  material.positionNode = Fn(() => {
    const theta = u.mul(Math.PI * 2.0);
    const phi = acos(v.mul(2.0).sub(1.0));

    const dir = vec3(
      sin(phi).mul(cos(theta)),
      cos(phi),
      sin(phi).mul(sin(theta))
    );

    return cameraPosition.add(dir.mul(skyRadius));
  })();

  // 5. Procedural Glow, Color Variation & Twinkle
  material.colorNode = Fn(() => {
    const dist = distance(uv(), vec3(0.5, 0.5, 0.0));
    const glow = smoothstep(float(0.5), float(0.05), dist);
    
    const twinkle = sin(time.mul(2.5).add(twinklePhase)).mul(0.25).add(0.75);

    const warmStar = vec3(1.0, 0.9, 0.8);
    const coolStar = vec3(0.75, 0.88, 1.0);
    const starColor = warmStar.mix(coolStar, colorMix);

    return starColor.mul(glow).mul(brightness).mul(twinkle);
  })();

  // 6. Create Instanced Sprite Mesh
  // Tip: Delete unused 'normal' attribute from PlaneGeometry to save 1 more buffer
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  planeGeo.deleteAttribute('normal');

  const skyboxStars = new THREE.InstancedMesh(planeGeo, material, starCount);
  skyboxStars.frustumCulled = false;
  scene.add(skyboxStars);
}

export function CreateStarfieldMoving (options) {

  
  // 2. Define Star Geometry & TSL Material
  const starCount = 10000;
  const geometry = new THREE.PlaneGeometry(0.15, 0.15);
  const material = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  // 3. GPU Position & Z-Axis Loop (Warp Effect)
  const randomPos = range(vec3(-50, -50, -200), vec3(50, 50, 0));
  const speed = range(float(5.0), float(20.0));

  material.positionNode = Fn(() => {
    // Move forward along Z and wrap back to -200 using mod()
    const zOffset = mod(randomPos.z.add(time.mul(speed)), 200.0).sub(200.0);
    const instancePos = vec3(randomPos.x, randomPos.y, zOffset);
    
    return positionLocal.add(instancePos);
  })();

  // 4. Procedural Radial Glow & Twinkle
  const twinklePhase = range(float(0.0), float(6.28));
  const brightness = range(float(0.4), float(1.0));

  material.colorNode = Fn(() => {
    // Distance from center of plane UV (0.5, 0.5)
    const dist = distance(uv(), vec3(0.5, 0.5, 0.0));
    const glow = smoothstep(float(0.5), float(0.05), dist);
    
    // Individual star twinkle
    const twinkle = sin(time.mul(3.0).add(twinklePhase)).mul(0.3).add(0.7);
    
    return vec3(0.85, 0.92, 1.0).mul(glow).mul(brightness).mul(twinkle);
  })();

  // 5. Create InstancedMesh
  const starfield = new THREE.InstancedMesh(geometry, material, starCount);
  scene.add(starfield);

}



// import * as THREE from "three";
// import { gasGiant } from "tsl-textures";

