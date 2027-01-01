

import * as THREE from 'three';


import { settings } from '../../../connect/settings.js';

import { UpdatePlayerPosRot, avatars, LocationRowClick } from '../../../connect/connect.js';

import { closestNavmeshPoint, navAgentInstances } from './wgpu_nav.js';

import { availableScenesData, ReturnTaggedPictures, sceneTextController, triggerAudioController } from './wgpu_media.js';

import { ActionSwitch, SetPlayerRigidbody, InstancedActionClick, sceneObjects } from './wgpu_actions.js';

import { activeObjex, allSceneObjex, groundObjex, navmesh, LocationEvent, playerPosition } from './wgpu_locations.js';

import { scene, cameraMode, renderer, selectedObjects, sceneIsReady, timer } from './wgpu_main.mjs';

import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

import { FlyControls } from 'three/addons/controls/FlyControls.js';

import { MapControls } from 'three/addons/controls/MapControls.js';

import { TransformControls } from 'three/addons/controls/TransformControls.js';

import { uiMode, SetUIMode, InitReticle, textContainers, ThreeDeeText, HTMLText, ShowInstanceGroupPicture, ShowGroupAudio, hicMesh, SwapMaterials, UnSwapMaterials, ShowHTMLPopup, HideHTMLPopup, startPop, ReturnAudioInstance } from './wgpu_ui.js';

import {PlayPauseMedia, showDialogPanel} from '../../../connect/dialogs.js';

import {Animations} from './wgpu_anims.js';

// let  = new TransformControls(camera, renderer.domElement);
// control.attach(objectToTransform);

import * as nipplejs from '../../../main/js/nipple.mjs';
import { ReturnTagForInstance } from './wgpu_instance.js';
import { GoToNext, localData, playerRotation } from '../../connect/connect.js';
import { mySocketID } from '../../connect/socket.js';
import { SaveLocalData } from '../../connect/indexedDb.js';
import { SynthHit, synthKeys, synthTransports } from './wgpu_synths.js';
import { CreateNewLocation, keydown, SceneManglerModal } from '../../connect/dialogs.js';

// import { getPlayerBody } from './three_physics.js';

export let camera, controls, player, transformControl, transformObject;
export let allowMods = false;
export let controlsReady = false;
export let controlsPaused = false;
export let followDistance = 8;
export let cameraAtZero = true;
export let mouseDowntime = 0;
let mouseDownStarttime = 0;

let mousecaster, centercaster, playcaster, downcaster, goal, arrowHelper, lastRaycastHit, lastHitObjectName;
export let lastRaycastHitObject;
export let lastRaycastHitPosition = new THREE.Vector3();
export let lastRaycastHitDistance = 1;
export let lastPickedPosition;
export let pickedPosition;

export let dir = new THREE.Vector3;
export let playerDirection = new THREE.Vector3();
export var playerVector = new THREE.Vector3;
export var goalVector = new THREE.Vector3;
// var followDistance = 20;
export let fVelocity = 0.0;
export let speed = 0.0;
export let cameraWorldPosition = new THREE.Vector3();

	// export let playerPosition;

let selectColor = new THREE.Color(0xff3333);
let stopColor = new THREE.Color(0x26de57);
let goColor = new THREE.Color(0xff0000);

let moveX, moveZ, joystick; //joystick
let useJoystick = false;
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false;

let playerSpeed = 5;
let playerHeight = 1.6;
let playerRigidbodySet = false;
let prevTime = performance.now();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

let raycastHitAgent;
let isDragging = false;
let previousMousePosition = {
    x: 0,
    y: 0
};
let pointerGizmo;
let reticle;
let mouseIsDown = false;
const mouse = new THREE.Vector2();
let keyIsDown = "";

let targetLocation = new THREE.Vector3();
let validTarget = false;

let controlObject;
let lastPlayerPosition = new THREE.Vector3();

let cameraPosition = new THREE.Vector3();
let cameraRotation = new THREE.Vector3();
let cameraQuaternion = new THREE.Quaternion();

export let worldHitPosition = new THREE.Vector3();

const popup = document.getElementById("popup"); //should mode these to _ui
export const hic_content = document.getElementById("hic_content"); //alt to popup


export const viewportPlaceholder = new THREE.Object3D();

export function PauseControls (isPaused) {
    controlsPaused = isPaused;
} 
export function SetPlayerLocation (locationData) {
    // if (controls && controls.object) {
    //      console.log("tryna set first person player lcoationDarta " + JSON.stringify(locationData));
    //     controls.object.position.set(locationData.x, locationData.y, locationData.z);
    // } else {
        if (player) {
            console.log("tryna set mouselook person playerlocation " + JSON.stringify(locationData));
            player.position.set(parseFloat(locationData.x), parseFloat(locationData.y), parseFloat(locationData.z));
            player.updateMatrixWorld();

        } else {
            if (controlObject) {
                console.log("tryna set first person playerlocation " + JSON.stringify(locationData));
                // controlObject.position.set(locationData.x, locationData.y, locationData.z);
                controls.object.position.set(parseFloat(locationData.x), parseFloat(locationData.y), parseFloat(locationData.z));
                controls.update();
            } else {
                camera.position.set(parseFloat(locationData.x), parseFloat(locationData.y), parseFloat(locationData.z));
            }
        }
        if (cameraMode == "First Person" || cameraMode == "Third Person" || cameraMode == "Mouse Look") {
            if (!playerRigidbodySet) {
                SetPlayerRigidbody();
                playerRigidbodySet = true;
            }
        }
        InitTransformControls();

    // }
}
const isMobile = window.matchMedia("(any-hover: none)").matches || navigator.maxTouchPoints > 0;

if (isMobile) {
    console.log("User is on a mobile device or tablet.");
    requestMotionPermission();
    // document.getElementById('start-btn').addEventListener('click', requestMotionPermission);
}
function SetInputMode () {

    const joystickContainer = document.getElementById("joystickEl");
    joystickContainer.style.visibility = "visible";
    joystick = nipplejs.create({
        zone: document.getElementById('joystickEl'),
        mode: 'dynamic',
        position: { left: '50%', bottom: '50px' },
        color: 'red'
    });

    moveX = 0;
    moveZ = 0;

    joystick.on('move', (evt) => {
        // nippleJS y-axis is inverted relative to Three.js world space
        moveX = evt.data.vector.x;
        moveZ = -evt.data.vector.y; 
        // console.log(moveX + " " + moveZ);
    });

    joystick.on('end', () => {
        moveX = 0;
        moveZ = 0;
    });
      
}

function TransformControlsChange(event) { //hrm, dunno
    let objWorldPosition = new THREE.Vector3();
     let obj = event.target.object;
        // console.log(event.value);
        if (obj.parent && !obj.parent.isScene) {
            console.log("gotsa parent " + obj.parent.name);
            // obj = obj.parent;
        } 
            //  const position = obj.position;
        obj.getWorldPosition(objWorldPosition);
        console.log(`Transform Control Current Position -> X: ${objWorldPosition.x}, Y: ${objWorldPosition.y}, Z: ${objWorldPosition.z}`);
}

function InitTransformControls () {
    let objWorldPosition = new THREE.Vector3();
    let objWorldQuaternion = new THREE.Quaternion();
    let objWorldRotationEuler = new THREE.Euler();
    let objWorldScale = new THREE.Vector3();
    transformControl = new TransformControls(camera, renderer.domElement);
    scene.add(transformControl.getHelper());

    transformControl.addEventListener('objectChange', (event) => { //they say don't update in the event listener, but...
        // console.log(obj.userData.locationData.name + ' New position: ' + JSON.stringify(obj.position) + " vs " + JSON.stringify(objWorldPosition) );

        let obj = event.target.object;
        // console.log(event.value);
        if (obj.parent && !obj.parent.isScene) {
            console.log("gotsa parent " + obj.parent.name);
            // obj = obj.parent;
        } 
        //  const position = obj.position;
        obj.getWorldPosition(objWorldPosition);
        obj.getWorldQuaternion(objWorldQuaternion); 
        obj.getWorldScale(objWorldScale);
        objWorldRotationEuler.setFromQuaternion(objWorldQuaternion);
        console.log("rotation euler " + JSON.stringify(objWorldRotationEuler));
       
    });

    transformControl.addEventListener('dragging-changed', (event) => {
        console.log("dragevent: " + event.value + " obj " + transformControl.object.name);
        // console.log(JSON.stringify(localData));
        if (!event.value) { //drag is done

            //  const position = event.target.object.position;
            //  const rotation = event.target.object.rotation;
            // console.log(`Current Position -> X: ${rotation.x}, Y: ${rotation.y}, Z: ${rotation.z}`);
            let obj = transformControl.object;
            if (obj.parent && !obj.parent.isScene) {
                obj = obj.parent;
            } 
            // obj.getWorldPosition(objWorldPosition);
            obj.getWorldQuaternion(objWorldQuaternion); 
            obj.getWorldScale(objWorldScale);
            // objWorldRotationEuler.setFromQuaternion(objWorldQuaternion);



            if (!objWorldPosition) {
                objWorldPosition = obj.position;
            }
            // obj.getWorldPosition(objWorldPosition);
            console.log(obj.userData.locationData.name + ' old position: ' + JSON.stringify(obj.position) + " vs " + JSON.stringify(objWorldPosition) + " rotation " + JSON.stringify(objWorldRotationEuler) );
            obj.userData.locationData.x = objWorldPosition.x;
            obj.userData.locationData.y = objWorldPosition.y;
            obj.userData.locationData.z = objWorldPosition.z;

            obj.userData.locationData.xrot = objWorldRotationEuler.x;
            obj.userData.locationData.yrot = objWorldRotationEuler.y;
            obj.userData.locationData.zrot = objWorldRotationEuler.z;

            obj.userData.locationData.xrot = obj.rotation.x;
            obj.userData.locationData.yrot = obj.rotation.y;
            obj.userData.locationData.zrot = obj.rotation.z;


            obj.userData.locationData.xscale = objWorldScale.x;
            obj.userData.locationData.yscale = objWorldScale.y;
            obj.userData.locationData.zscale = objWorldScale.z;

            
            for (let i = 0; i < localData.locations.length; i++) {
                console.log(localData.locations[i].timestamp + "vs" + obj.userData.locationData.timestamp);
                if (localData.locations[i].timestamp == obj.userData.locationData.timestamp) {
                    console.log("GOTSA MATCH ON THE TRANSFORM OBJECT! " + JSON.stringify(obj.userData.locationData) +" to rotation "+ JSON.stringify(objWorldRotationEuler));
                    localData.locations[i].x = objWorldPosition.x;
                    localData.locations[i].y = objWorldPosition.y;
                    localData.locations[i].z = objWorldPosition.z;

                    localData.locations[i].eulerx = objWorldRotationEuler.x;
                    localData.locations[i].eulery = objWorldRotationEuler.y;
                    localData.locations[i].eulerz = objWorldRotationEuler.z;


                    // localData.locations[i].eulerx = obj.rotation.x;
                    // localData.locations[i].eulery = obj.rotation.y;
                    // localData.locations[i].eulerz = obj.rotation.z;

                    localData.locations[i].xscale = objWorldScale.x;
                    localData.locations[i].yscale = objWorldScale.y;
                    localData.locations[i].zscale = objWorldScale.z;
                    localData.locations[i].hasLocalData = true;
                    SaveLocalData();  //indexeddb.js
                }
            }
        }

    });

    // 4. Listen to 'change' to re-render the scene
    // transformControl.addEventListener('change', (event) => {
    //     // renderer.render(scene, camera);
    //         console.log("transformControl change " + transformControl.object.name);
    // });
}

export function SetControls(cameraMode, cameraFOV) {

    SetInputMode();
    if (settings) {
        if (settings.playerHeight) {
            playerHeight = parseFloat(settings.playerHeight);
        }
        if (settings.playerSpeed) {
            playerSpeed = parseFloat(settings.playerSpeed);
        }
    }
    console.log("Setting Controls with cameraMode " + cameraMode);
    if (cameraMode == "Mouse Look") { //no pointer lock or controller at all!  drag to look is better imo

        var geometry = new THREE.CapsuleGeometry(1, 2, 4, 8, 1);
        var material = new THREE.MeshBasicMaterial({ 'visible': false });

        player = new THREE.Mesh(geometry, material);
        camera = new THREE.PerspectiveCamera(cameraFOV, window.innerWidth / window.innerHeight, .1, 10000);
        
        camera.position.set(0, 0, 0);
        scene.add(player);
        player.add(camera);


        downcaster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, - 1, 0), 0, 50);

        // centercaster = new THREE.Raycaster();
        mousecaster = new THREE.Raycaster();
        
        controlsReady = true;

        const pointerGeo = new THREE.CapsuleGeometry(.05, .2, 8, 8);
        const pointerMat = new THREE.MeshBasicMaterial({ color: 'blue', transparent: true, opacity: .5 });
        pointerGizmo = new THREE.Mesh(pointerGeo, pointerMat);
        pointerGizmo.up.set(0, 1, 0);
        scene.add(pointerGizmo);

       
        if (!settings.sceneTags.includes("no mods")) {
            allowMods = true;
            InitTransformControls();
        }
        


    } else if (cameraMode == "Fixed") {

        camera = new THREE.PerspectiveCamera(cameraFOV, window.innerWidth / window.innerHeight, 1, 10000);
        camera.position.z = 5;


        controlsReady = true;
    } else if (cameraMode == "Fly") {
        // const blocker = document.getElementById( 'blocker' );
        // const instructions = document.getElementById( 'instructions' );
        // if (blocker) {
        //     blocker.style.display = "none";
        //     instructions.style.display = "none";
        // }
        camera = new THREE.PerspectiveCamera(cameraFOV, window.innerWidth / window.innerHeight, 1, 10000);
        scene.add(camera);

        // camera.lookAt( 0, 1, 0 );
        const geo = new THREE.SphereGeometry(.01, 10);
        const mat = new THREE.MeshBasicMaterial({ color: "red", side: THREE.DoubleSide, opacity: 0.5, transparent: true });
        const mesh = new THREE.Mesh(geo, mat);
        // reticle.position.z = -.5;

        scene.add(mesh);
        // camera.add(mesh);
        mesh.position.z = -1;
        reticle = InitReticle();
        reticle.position.z = -.5;
        camera.attach(reticle);
        camera.attach(mesh);
        camera.position.set(0, 1, 0);
        controls = new FlyControls(camera, renderer.domElement);
        // controls.dragToLook = true;
        controls.movementSpeed = 2;
        // controls.rollSpeed = Math.PI / 24;
        controls.rollSpeed = 2;
        controls.autoForward = false;


        controls.movementSpeed = 10;
        controls.rollSpeed = Math.PI / 24; // Must be larger than default 0.005
        controls.autoForward = false;
        // controls.dragToLook = true;
        console.log("tryna set fly controls");
        // centercaster = new THREE.Raycaster();


        centercaster = new THREE.Raycaster();
        controlsReady = true;
    } else if (cameraMode == "Map") {
        const blocker = document.getElementById('blocker');
        const instructions = document.getElementById('instructions');
        if (blocker) {
            blocker.style.display = "none";
            instructions.style.display = "none";
        }
        camera = new THREE.PerspectiveCamera(cameraFOV, window.innerWidth / window.innerHeight, .01, 10000);
        camera.position.set(0, 100, 50);
        camera.lookAt(0, 1, 0);
        controls = new MapControls(camera, renderer.domElement);
        controls.dragToLook = true;
        controls.movementSpeed = 1;
        controls.rollSpeed = Math.PI / 24;
        controls.autoForward = false;
        console.log("tryna set map controls");
        controlsReady = true;
        const pointerGeo = new THREE.CapsuleGeometry(.2, 2, 4, 4);
        const pointerMat = new THREE.MeshBasicMaterial({ color: 'blue' });
        pointerGizmo = new THREE.Mesh(pointerGeo, pointerMat);
        pointerGizmo.up.set(0, 1, 0);
        scene.add(pointerGizmo);
        mousecaster = new THREE.Raycaster();
    } else if (cameraMode == "Orbit") {
        camera = new THREE.PerspectiveCamera(cameraFOV, window.innerWidth / window.innerHeight, 0.1, 10000);
        camera.position.set(0, 5, 15);
        camera.lookAt(0, 1, 0);
        controls = new OrbitControls(camera, renderer.domElement);
        controls.minDistance = 1;
        controls.maxDistance = 300;
        controls.maxPolarAngle = Math.PI * 0.5;

        // controls.autoRotate = true;
        // controls.autoRotateSpeed = 1;
        controls.target.set(0, .2, 0);
        controls.update();
        controlsReady = true;


        const blocker = document.getElementById('blocker');
        const instructions = document.getElementById('instructions');
        if (blocker) {
            blocker.style.display = "none";
            instructions.style.display = "none";
        }
        // camera = new THREE.PerspectiveCamera( 60, window.innerWidth / window.innerHeight, 0.1, 500 );
        // camera.position.set( 10, 50, 10 );
        // camera.lookAt( 0, 1, 0 );
        const pointerGeo = new THREE.CapsuleGeometry(.05, .1, 4, 4);
        const pointerMat = new THREE.MeshBasicMaterial({ color: 'blue' });
        pointerGizmo = new THREE.Mesh(pointerGeo, pointerMat);
        pointerGizmo.up.set(0, 1, 0);
        scene.add(pointerGizmo);
        mousecaster = new THREE.Raycaster();

    } else if (cameraMode == "Third Person") {

        const blocker = document.getElementById('blocker');
        const instructions = document.getElementById('instructions');
        if (blocker) {
            blocker.style.display = "none";
            instructions.style.display = "none";
        }
        camera = new THREE.PerspectiveCamera(cameraFOV, window.innerWidth / window.innerHeight, 0.1, 10000);
        // camera.position.set( 0, followDistance, -followDistance );
        camera.position.set(0, 10, -followDistance);
        // camera.lookAt( 0, 1, 0 );


        // controls.enabled = false;
        // controls.autoRotate = true;
        // controls.autoRotateSpeed = 1;


        mousecaster = new THREE.Raycaster();
        downcaster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, - 1, 0), 0, 100);
        playcaster = new THREE.Raycaster();
        var geometry = new THREE.CapsuleGeometry(1, 2, 4, 8, 1);
        var material = new THREE.MeshBasicMaterial({ "wireframe": true });

        player = new THREE.Mesh(geometry, material);
        player.userData.name = "player";
        activeObjex.push(player);

        goal = new THREE.Object3D;
        // follow = new THREE.Object3D;

        goal.position.z = -followDistance;
        goal.add(camera);

        controls = new OrbitControls(camera, renderer.domElement);
        controls.minDistance = .5;
        controls.maxDistance = 50;
        controls.maxPolarAngle = Math.PI * .4;
        controls.minPolarAngle = Math.PI * .25;
        // controls.enableZoom = false; 

        // camera.position.z = .1; // Position the camera slightly behind the pivot

        scene.add(player);

        fVelocity = 0.0;
        camera.lookAt(player.position);
        // controls.target.set(player.position);
        const dir = new THREE.Vector3(); // Direction (will be updated)
        const origin = new THREE.Vector3(); // Origin (will be updated)
        const length = 10; // Length of the arrow
        const hex = 0xff0000; // Color (e.g., red)

        arrowHelper = new THREE.ArrowHelper(dir, origin, length, hex);
        scene.add(arrowHelper);

        const pointerGeo = new THREE.CapsuleGeometry(.2, 2, 4, 4);
        const pointerMat = new THREE.MeshBasicMaterial({ color: 'blue' });
        pointerGizmo = new THREE.Mesh(pointerGeo, pointerMat);
        pointerGizmo.up.set(0, 1, 0);
        scene.add(pointerGizmo);

        controlsReady = true;
    } else if (cameraMode == "First Person") { //default first person
        // camera = new THREE.PerspectiveCamera( 60, window.innerWidth / window.innerHeight, 0.1, 500 );
        camera = new THREE.PerspectiveCamera(cameraFOV, window.innerWidth / window.innerHeight, 0.1, 10000);
        camera.position.set(0, 10, 0);

        controls = new PointerLockControls(camera, document.body); //use regular fp controls if has navmesh
        
        downcaster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, - 1, 0), 0, 100);

        centercaster = new THREE.Raycaster();
        // mousecaster = new THREE.Raycaster();

        reticle = InitReticle();
        reticle.position.z = -.5;
        camera.add(reticle);

        controls.pointerSpeed = .25;

        const blocker = document.getElementById('blocker');
        const instructions = document.getElementById('instructions');
        blocker.style.display = "block";
        instructions.style.display = "block";

        instructions.addEventListener('click', function () {

            controls.lock();

        });

        controls.addEventListener('lock', function () {

            instructions.style.display = 'none';
            blocker.style.display = 'none';
            PlayPauseMedia();

        });

        controls.addEventListener('unlock', function () {

            blocker.style.display = 'block';
            instructions.style.display = '';

        });

        controlObject = controls.object;

        scene.add(controlObject);
        
        // controls.update();
        controlsReady = true;

        const pointerGeo = new THREE.CapsuleGeometry(.2, 2, 4, 4);
        const pointerMat = new THREE.MeshBasicMaterial({ color: 'blue' });
        pointerGizmo = new THREE.Mesh(pointerGeo, pointerMat);
        pointerGizmo.up.set(0, 1, 0);
        scene.add(pointerGizmo);

        if (allowMods && !transformControl) {
            transformControl = new TransformControls(camera, renderer.domElement);
            scene.add(transformControl.getHelper());
        }

    } else {
        console.log("no valid camera Mode!");
    }


    camera.add(viewportPlaceholder);
    viewportPlaceholder.name == "viewportPlaceholder1";
    viewportPlaceholder.position.z = -1;
    viewportPlaceholder.position.y = -.5;
    viewportPlaceholder.position.x = 0;


}

export function UpdateControls() {


    const time = performance.now();
    if (cameraMode == "Fixed") {
        // if (useHandLandmarks) {
        //     //?
        // }
    } else if (settings && controls && cameraMode == "Fly") {
        // controls.update(time);
        const delta = timer.getDelta();
        // controls.dragToLook = true;
        controls.update(delta);
        cameraWorldPosition.copy(camera.position);
        // console.log("tryna update fly controls...");
        centerRaycast();
    } else if (settings && controls && cameraMode == "Orbit") { //easy peasy
        if (controlsPaused) {
            // console.log(JSON.stringify(cameraWorldPosition));
            return;
        }
        controls.update();
        cameraWorldPosition.copy(camera.position);
    } else if (settings && player && cameraMode == "Third Person") { // kinda combines follow cam and orbit control
        speed = 0.0;

        // if (!playerReadyToNav) {          

        if (moveForward) {
            // camera.lookAt( player.position );
            // controls.target.set(player.position.x, player.position.z, player.position.z);
            speed = .2;
            // console.log("speed " + speed);		
        } else if (moveBackward) {
            // camera.lookAt( player.position );
            // controls.target.set(player.position.x, player.position.z, player.position.z);
            speed = -.2;
        }

        fVelocity += (speed - fVelocity) * .5;
        player.translateZ(fVelocity);
        camera.getWorldPosition(cameraWorldPosition); //bc it's a child in this mode
        camera.lookAt(player.position);

        // if (mouseIsDown && targetLocation && validTarget) {
        //     // player.lookAt(targetLocation);
        //     console.log("target location " + JSON.stringify(targetLocation));
        //     // return;
        // } else {
            if (moveLeft) {
                player.rotateY(0.025);
            } else if (moveRight) {
                player.rotateY(-0.025);
            }
        // }

        playerVector.lerp(player.position, .5);
        goalVector.copy(goal.position);

        dir.copy(playerVector).sub(goalVector).normalize();
        const dis = playerVector.distanceTo(goalVector) - followDistance;
        goal.position.addScaledVector(dir, dis);


        // console.log("goal position " + JSON.stringify(goal.position));
        //temp.setFromMatrixPosition(goal.matrixWorld);

        //camera.position.lerp(temp, 0.2);


        downcaster.ray.origin.copy(player.position);
        downcaster.ray.origin.y += 10;
        // console.log("tryna downcast from " + JSON.stringify(downcaster.ray.origin));
        const intersections = downcaster.intersectObjects(groundObjex, false); //groundObjex == navmesh
        if (!intersections.length) {
            //off the navmesh, get closest point and go back
            // velocity.x = 0;
            // velocity.y = 0;
            // velocity.z = 0;
            const goodSpot = closestNavmeshPoint(player.position);
            if (goodSpot) {
                player.position.set(goodSpot.x, goodSpot.y, goodSpot.z);
                console.log("back to goodSpot " + JSON.stringify(goodSpot));
            }
        } else {
            // velocity.y = 0;
            // intersections[0].point.x = 
            player.position.y = intersections[0].point.y + playerHeight; //needs offset var, player location y?


            // console.log("gotsa navmesh mousehit " + JSON.stringify(raycastHits[0].point));
            // const localNormal = intersections[0].face.normal;

            // const worldNormal = localNormal.clone().transformDirection(intersections[0].object.matrixWorld);

            // player.lookAt(worldNormal);
            // rotateObjectToNormal(player, worldNormal);
            // player.rotateZ(worldNormal.z);

            canJump = true; //not really
        }
        if (controls) { //toggle?
            controls.update();
        }

        // }
        const origin = player.position.clone();
        player.getWorldDirection(playerDirection);
        playcaster.set(origin, playerDirection);
        arrowHelper.setDirection(playcaster.ray.direction);
        arrowHelper.position.copy(playcaster.ray.origin);
        playerRaycast();

    } else if (cameraMode == "First Person") { //First personc cam w/ pointer lock and center cursor
        cameraWorldPosition.copy(camera.position);
        if (navmesh && controls && controls.isLocked === true) {

            downcaster.ray.origin.copy(controls.object.position);
            downcaster.ray.origin.y += 10;
            // console.log("tryna downcast from " + JSON.stringify(downcaster.ray.origin));
            const intersections = downcaster.intersectObjects(groundObjex, false); //groundObjex == navmesh

            const onObject = intersections.length > 0;
            if (onObject) {
                // console.log(JSON.stringify(controls.object.position) + " pos " + groundObjex.length + " groundObjex with intersections " + intersections.length + " distance to 0th " + intersections[0].distance + " point.y " + intersections[0].point.y + " camera y " + controls.object.position.y);
            }

            const delta = (time - prevTime) / 1000;

            velocity.x -= velocity.x * 12 * delta;
            velocity.z -= velocity.z * 12 * delta;

            velocity.y -= 9.8 * 100.0 * delta; // 100.0 = mass

            direction.z = Number(moveForward) - Number(moveBackward);
            direction.x = Number(moveRight) - Number(moveLeft);
            direction.normalize(); // this ensures consistent movements in all directions

            if (moveForward || moveBackward) {
                velocity.z -= direction.z * 20.0 * (playerSpeed) * delta;
                console.log("velocity on " + velocity.z);
            }
            if (moveLeft || moveRight) velocity.x -= direction.x * 20.0 * (playerSpeed) * delta;

            if (onObject === true) {

                velocity.y = Math.max(0, velocity.y);
                canJump = true;

            }

            // console.log("delta " + delta + " direction " + JSON.stringify(direction) + " velocity " + JSON.stringify(velocity));
            controls.moveRight(- velocity.x * delta);
            controls.moveForward(- velocity.z * delta);

            controls.object.position.y += (velocity.y * delta); // new behavior

            // if ( controls.object.position.y < - 10 ) {

            // } else {
            if (!intersections.length) {
                //off the navmesh, get closest point and go back
                velocity.x = 0;
                velocity.y = 0;
                velocity.z = 0;
                const goodSpot = closestNavmeshPoint(controls.object.position);
                if (goodSpot) {
                    controls.object.position.set(goodSpot.x, goodSpot.y, goodSpot.z);
                    console.log("back to goodSpot " + JSON.stringify(goodSpot));
                }
            } else {
                velocity.y = 0;
                // intersections[0].point.x = 
                controls.object.position.y = intersections[0].point.y + playerHeight;

                canJump = true;
            }
            centerRaycast();

        }
    } else if (cameraMode == "Mouse Look") { //First person with no cursor lock, with mouse caster
        cameraWorldPosition.copy(player.position);

        if (controlsPaused) {
            console.log(JSON.stringify(cameraWorldPosition));
            return;
        }
        if (navmesh && player) { // && keyIsDown != "") {

            downcaster.ray.origin.copy(player.position);
            downcaster.ray.origin.y += 10;


            if (lastPlayerPosition === null) {   
                // firstTry = true;
                lastPlayerPosition = new THREE.Vector3();
                player.getWorldPosition(lastPlayerPosition);
                // if (this.data.xzOrigin) this.lastPosition.y -= this.xzOrigin.object3D.position.y;
            }
    
            // console.log("tryna downcast from " + JSON.stringify(downcaster.ray.origin));
            const intersections = downcaster.intersectObjects(groundObjex, false); //groundObjex == navmesh

            const onObject = intersections.length > 0;
            if (onObject) {
                // console.log(JSON.stringify(intersections[0].position) + " pos " + groundObjex.length + " groundObjex with intersections " + intersections.length + " distance to 0th " + intersections[0].distance + " point.y " + intersections[0].point.y);
            }

            const delta = (time - prevTime) / 1000;
            
            velocity.x -= velocity.x * 12 * delta;
            velocity.z -= velocity.z * 12 * delta;

            velocity.y -= 9.8 * 100.0 * delta; // 100.0 = mass

            direction.z = Number(moveForward) - Number(moveBackward);
            direction.x = Number(moveRight) - Number(moveLeft);

            direction.normalize(); // this ensures consistent movements in all directions


            // player.getWorldDirection(direction);
            // direction.normalize();
            // if (useJoystick) {
                if (moveX != 0) {
                    // console.log("moveX " + moveX);
                    velocity.x -= moveX * .075 * (playerSpeed) * delta;
                }
               if (moveZ != 0) {
                    // console.log("moveZ " +moveZ)
                    velocity.z += moveZ * .075 * (playerSpeed) * delta;
                }
            // } else {
            
                if (moveForward || moveBackward) {
                    velocity.z -= direction.z * .2 * (playerSpeed) * delta;
                
                }
                if (moveLeft || moveRight) {
                    velocity.x -= direction.x * .2 * (playerSpeed) * delta;
                    // console.log("sideways " + velocity.x);
                }


            // }
            // player.position.lerp(direction, .01);
            // player.translateZ(velocity.z);
            // player.translateX(velocity.x);

            const forward = new THREE.Vector3();
            camera.getWorldDirection(forward);

            const up = new THREE.Vector3(0, 1, 0);
            const right = new THREE.Vector3();
            right.crossVectors(forward, up).normalize(); // Calculate right vector

            if (onObject === true) {

                velocity.y = Math.max(0, velocity.y);
                canJump = true;

            }
            //   console.log("velocity " + JSON.stringify(velocity));
            // player.rotation.copy(forward);
            // player.quaternion.copy(camera.quaternion);
            if (!intersections.length) {
                //off the navmesh, get closest point and go back
                velocity.x = 0;
                velocity.y = 0;
                velocity.z = 0;
                player.position.copy(lastPlayerPosition)
                // const goodSpot = closestNavmeshPoint(player.position);
                // if (goodSpot) {
                //     player.position.set(goodSpot.x, goodSpot.y, goodSpot.z);
                //     console.log("back to goodSpot " + JSON.stringify(goodSpot));
                // }
            } else {
                // velocity.y = 0;
                // intersections[0].point.x = 
                player.getWorldPosition(lastPlayerPosition);
                            // Move right (positive) or left (negative)
                player.position.addScaledVector(right, -velocity.x);

                // Move forward:
                player.position.y = intersections[0].point.y + playerHeight; //snap y to navmesh
                // if (moveX != 0) {
                //     player.position.x += moveX * playerSpeed * .01; 
                //     player.position.z += moveZ * playerSpeed * .01; 
                    
                // } else {
                    player.position.addScaledVector(forward, -velocity.z);  
                // }
                if (mySocketID != "" && (moveForward || moveBackward || moveLeft || moveRight   )) { //if we're connected
                  
                    camera.updateMatrixWorld();
                    camera.getWorldPosition(cameraPosition);
                    camera.getWorldDirection(cameraRotation);
                    camera.getWorldQuaternion(cameraQuaternion);
                    const worldEuler = new THREE.Euler().setFromQuaternion(cameraQuaternion);
                    // camera.position.copy(playerPosition);
                    // camera.rotation.copy(playerRotation);
                    cameraPosition.y = cameraPosition.y - 1;
                    UpdatePlayerPosRot(cameraPosition,worldEuler);
                }
                        
                

                canJump = true; //hrm...
            }
          

        }
    }
        prevTime = time;

}

function NavmeshConstraint () {

}

//////////////////////////. PROCESS RAYCAST HIT /////////////////
async function RaycastHit(type, hit, event) {

    if (lastRaycastHitObject) {
        if (lastRaycastHitObject != hit.object) {
            selectedObjects.length = 0;
            for (let i = 0; i < textContainers.length; i++) {
                textContainers[i].visible = false;
            }
            // UnSwapMaterials();
            // lastRaycastHit = null;
            // const textContainer = lastRaycastHitObject.getObjectByName('textContainer');
            // if (textContainer) {
            //     textContainer.visible = false;
            // }
        } else {
            // if (lastRaycastHitObject) {
                return;
            // }

        }
    } else {
        lastRaycastHit = hit;
        lastRaycastHitObject = hit.object;
        // return;
    }

  
    
    lastRaycastHit = hit;
    lastRaycastHitObject = hit.object;
    lastHitObjectName = lastRaycastHitObject.userData.name ? lastRaycastHitObject.userData.name : lastRaycastHitObject.name;
    // lastRaycastHitPosition = hit.point;
    lastRaycastHitDistance = hit.distance;

    console.log(type + " raycast hit " + lastHitObjectName + " " + JSON.stringify(event));


    let tagData;

    if (lastHitObjectName && lastHitObjectName.toString().includes("avatar_")) {
        tagData = avatars[lastHitObjectName];
        console.log("avatar tags " + JSON.stringify(tagData));
        if (tagData) {
           ThreeDeeText(tagData.name,1,lastRaycastHitObject.parent, lastRaycastHitPosition, lastRaycastHitDistance, null, .5);
        }
    }
    // console.log(JSON.stringify(lastRaycastHitObject.userData));
    const locationData = lastRaycastHitObject.userData.locationData;
    if (!locationData) {
        return;
    }
    if (locationData.locationTags && triggerAudioController) {
        // console.log("hit with locationTags " + lastRaycastHitObject.userData.locationData.locationTags);
        triggerAudioController.playTriggerAudioWithTags(lastRaycastHitObject.userData.locationData.locationTags, hit.distance, hit.point);
    }

    let locationGroup;
    
    if (hit.instanceId !== undefined) { //if it's an element of an instancedMesh //NOTE - MUST CHECK FOR UNDEFINED, not just null, bc zeroth index equals FALSE! word to the wise...
            
                
        selectedObjects.length = 0;
        tagData = await ReturnTagForInstance(locationData.timestamp, hit.instanceId);
        console.log("INSTANCE HIT " + hit.instanceId + " tagged " + tagData);

        if (locationData.markerType == "synth keys") {
            if (synthKeys) {
                synthKeys[0].keySelect(hit.instanceId);
            }
        }
        if (!tagData) {
            console.log("no tagData on instance " + hit.instanceId);
            let groupData;
            if (lastRaycastHitObject.userData.locationData.groupID && settings.sceneGroups) {
                console.log(lastRaycastHitObject.userData.locationData.name + " gotsa groupID " + lastRaycastHitObject.userData.locationData.groupID);
               
                for (let i = 0; i < settings.sceneGroups.length; i++) {
                    if (settings.sceneGroups[i]._id == lastRaycastHitObject.userData.locationData.groupID) {
                        console.log("gotsa location groupID of type " +settings.sceneGroups[i].type);
                        locationGroup = settings.sceneGroups[i];
                    }
                }
                if (locationGroup) { //not a group of locations, but a group assigned to a location 
                    if (locationGroup.type == "picture") {
                        ShowInstanceGroupPicture(locationGroup._id, lastRaycastHit.point, lastRaycastHit.instanceId, lastRaycastHit.point, true, true );         
                        console.log("gotsa picture for instanceID" + hit.instanceId);

                    }
                    if (locationGroup.type == "audio") {
                        // ShowGroupAudio(locationGroup, null, lastRaycastHit.instanceId, lastRaycastHit.point, true, true );          
                         
                         const audioData = ReturnAudioInstance(locationGroup, hit.instanceId);
                        console.log("tryna get audio for instanceID" + hit.instanceId);    
                         if (audioData) {
                            console.log("gots audio for instanceID" + hit.instanceId + " " + audioData.title  );   
                            tagData = audioData.title;
                            if (lastRaycastHitObject.userData.locationData.locationTags && lastRaycastHitObject.userData.locationData.locationTags.includes("select")) {

                                ShowGroupAudio(locationGroup, null, lastRaycastHit.instanceId, lastRaycastHit.point, lastRaycastHitDistance, lastRaycastHitObject.userData.locationData, "select");                          
                                
                            }
                         }           
                    }
                }
            }
            let textData;
            if (lastRaycastHitObject.userData.locationData.mediaID) {
                if (sceneTextController) {
                    textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID);
                    console.log("text item " + JSON.stringify(textData));
                }
            }
        
            if (textData != null && textData != undefined && textData != "" && textData != "none") {
                if (Array.isArray(textData)) { //not kv pairs as nested objects, but an array of values
                    
                    // htmlString = "<h4>" + textData[0] +": "+ textData[2] +"</h4>" + textData[3] + "<br><br>" + textData[4] + "<br><br>" + textData[5];  
                    // ShowHTMLPopup(event, htmlString);
                    
                } else {

                    // htmlString = "<h2>" + lastRaycastHitObject.userData.locationData.name +" :</h2>"  + "<h4>'" + textData.text + "'</h4>";
                    // ShowHTMLPopup(event, htmlString);
                    
                }
            
            } 
        } else {
            console.log("tagData is "+ JSON.stringify(tagData));
        }


    }

    const objectData = lastRaycastHitObject.userData.objectData;
    // const name = lastRaycastHitObject.userData.name ? lastRaycastHitObject.userData.name : lastRaycastHitObject.name;
    let name = locationData.name;
    if (locationData && locationData.eventData && locationData.eventData.includes("children") || locationData.locationTags && locationData.locationTags.includes("select") ) {
        name = hit.object.name ? hit.object.name : lastRaycastHitObject.name;
    }
    let showCallout = false;
    
    if (type == "mouse" &&
        locationData && 
        locationData.markerType != "navmesh" &&
        name != "navmesh"
        ) {

        
        if (lastRaycastHitObject.userData.isEquipped) { //if equipped, don't show the callouts
            popup.style.display = "none";
            startPop.style.display = "none";
            console.log("that's equipped! " +objectData.sceneObjectID + " mediaID " + lastRaycastHitObject.userData.locationData.mediaID + " instanceID " + lastRaycastHitObject.userData.instanceID); //lastRaycastHitObject.userData.objectData.instanceID + " or " + lastRaycastHitObject.userData.instanceID);
            SynthHit(null, 1, 1);

            const sceneObj = sceneObjects[objectData.sceneObjectID];
           
            if (sceneObj) {
                 console.log("equipped " + sceneObj.objectData.name + " timestamp and instanceID " + sceneObj.locData.timestamp + " " + sceneObj.objectData.instanceID);
                // let tagData = await ReturnTagForInstance(sceneObj.locData.timestamp, sceneObj.objectData.instanceID);
                // if (tagData) {
                //     let tag = Object.keys(tagData);     
                //     console.log("equipped instance tag " + tag);
                // }
                if (sceneObj.objectData.instanceTags) { //it's an instance with metadata
                    console.log("equipped tag data!! " + JSON.stringify(sceneObj.objectData.instanceTags) );
                    // const instancedCalloutTag = Object.keys(sceneObj.objectData.instanceTags).toString();//the key should be unique, a name or ID, with nested key/vals as the value 
                    const instancedCalloutTag = "currently equipped : " + sceneObj.objectData.name + "<br>" + Object.keys(sceneObj.objectData.instanceTags).toString() + " - " + Object.values((Object.values(sceneObj.objectData.instanceTags)[0]));
                    
                    // if (locationData.locationTags && !locationData.locationTags.includes("no callout")) {
                        //  ThreeDeeText(instancedCalloutTag,1,lastRaycastHitObject.parent, lastRaycastHitPosition, .1, null, 1);
                        //  ThreeDeeText(instancedCalloutTag,.25,lastRaycastHitObject.parent, lastRaycastHitPosition, lastRaycastHitDistance, null, .5);
                        
                    // }
                        ShowHTMLPopup(event, instancedCalloutTag, lastRaycastHitPosition, lastRaycastHitObject, lastRaycastHitDistance);
                }

                // }
            
            } else {
                console.log("sceneobj not found on equipped obj!");
            }
            // if (lastRaycastHitObject.userData.locationData.mediaID) {
            //     if (sceneTextController) {
            //         const textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID);
            //         console.log("text item " + JSON.stringify(textData));
                    
            //         ThreeDeeText(textData,1,lastRaycastHitObject.parent, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                
            //     }
            // }
            // if (lastRaycastHitObject.userData.instanceID) {
            //     let tagData = await ReturnTagForInstance(lastRaycastHitObject.userData.locationData.timestamp, lastRaycastHitObject.userData.instanceID);
            //     let tag = Object.keys(tagData);     
            //     console.log("equipped instance tag " + tag + "from lastRaycastHitObject.userData.locationData.timestamp + lastRaycastHitObject.userData.instanceID " + lastRaycastHitObject.userData.locationData.timestamp + " " + lastRaycastHitObject.userData.instanceID);
            // }
       
        } else {

            if (locationData.locationTags && !locationData.locationTags.includes("no callout") && (locationData.markerType != "video")) {
                showCallout = true;
            }
            // showCallout = true;
            // lastRaycastHitPosition = hit.point;
            // console.log(type + " rayhit object type " + lastRaycastHitObject.userData.name + " " +  locationData.markerType + " desc  " + hit.object.name + " distance " + hit.distance + " scale " + locationData.yscale);

            console.log(name + " raycasthit object type " + locationData.markerType + " " + locationData.timestamp + " " + hit.object.name );//.markerType + " desc  " + hit.object.name + " distance " + hit.distance);
                    

            if (locationData.markerType == "trigger") { //hrm, triggers are for geo intersections //but might need modding!
                // return;
            }
        
            if (objectData) { 
                if (objectData.callouttext && objectData.callouttext.length) {
                    // console.log("callout text "  + objectData.callouttext);
                    const calloutsplit = objectData.callouttext.split("~");
                    const randomIndex = Math.floor(Math.random() * calloutsplit.length);
                    const textstring = calloutsplit[randomIndex];
                    // console.log("gotsa object with textstring " + textstring);

                    if (showCallout) {
                        ThreeDeeText(textstring,1,lastRaycastHitObject.parent, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                        // HTMLText(textstring,1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                    }

                    SynthHit(hit.position, 1, 1);
                } else {
                    if (showCallout) {
                        ThreeDeeText(objectData.name,1,lastRaycastHitObject.parent, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                        // HTMLText(textstring,1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                    }
                }

            } else {

                // console.log("locationname " + name);
                
                if (name && name.includes("~")) {
                    name = name.split("~")[0];
                }
                if (name && name.includes("tag")) {
                    name = name.split("_")[1];
                }
                if (name && name != "" && showCallout) {
                    if (tagData) { //e.g. on instanceMesh
                        // console.log(Object.keys(tagData).toString());
                        
                        const pics = ReturnTaggedPictures(Object.keys(tagData).toString());
                        if (!pics || !pics.length) {
                            
                            ThreeDeeText(tagData,1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                        } else {
                            SynthHit(null, 10, 1);

                            ThreeDeeText(Object.keys(tagData).toString(),1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                        // }
                        
                        // if (pics) {
                            console.log("tagged " + Object.keys(tagData).toString() + " with pics " + pics.length);
                            const rIndex = Math.floor(Math.random() * pics.length);
                            // const tIndex = Math.floor(Math.random() * Object.values(tagData)[0][0]);
                            const header = Object.keys(tagData).toString() + " : " + Object.values((Object.values(tagData)[0]));
                            lastRaycastHitObject.tagData = tagData;
                            lastRaycastHitObject.header = header;
                                           
                            const htmlstring = "<div><img src=\x22"+pics[rIndex].url+
                            "\x22 class=\x22cover-img\x22 crossOrigin=\x22anonymous\x22><div class=\x22popup_content_pill\x22> <h1>"+header+"</h1></div></div>";
                          

                            let style = "picpop";
                            if (uiMode != "popup") {
                                // style = "hic_content";
                                // hic_content.classList.remove("hic_content");
                                hic_content.classList.add("hic_content_trans");
                            }
                            ShowHTMLPopup(event, htmlstring, lastRaycastHitPosition, lastRaycastHitDistance, style );
                            
                        }
                    } else {
                        if (hit.instanceId) {
                            name = name + " # " + hit.instanceId;
                        }
                        ThreeDeeText(name,1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale *10);
                        SynthHit(hit.position, 1, 1);
                    }
                }
                // // console.log("mediaID " + locationData.mediaID);
                // if (name && name.includes("~")) {
                //     name = name.split("~")[0];
                // }
                // if (name && name != "") {
                //     if (tagData) { //e.g. on instanceMesh
                //         // console.log(Object.keys(tagData).toString());
                //         if (locationGroup.type == "audio") {
                //             ThreeDeeText(tagData,1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                //         } else 
                //             if (locationGroup.type == "picture") {
                //             ThreeDeeText(Object.keys(tagData).toString(),1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                //             const pics = ReturnTaggedPictures(Object.keys(tagData).toString()); 
                //                 if (pics) {
                //                 console.log("tagged " + Object.keys(tagData).toString() + " with pics " + pics.length); 
                //                 const rIndex = Math.floor(Math.random() * pics.length);
                //                 // const tIndex = Math.floor(Math.random() * Object.values(tagData)[0][0]);
                //                 const header = Object.keys(tagData).toString() + " : " + Object.values((Object.values(tagData)[0]));
                //                 lastRaycastHitObject.tagData = tagData;
                //                 lastRaycastHitObject.header = header;
                //                 const htmlstring = "<div><img src=\x22"+pics[rIndex].url+
                //                 "\x22 class=\x22cover-img\x22 crossOrigin=\x22anonymous\x22><div class=\x22hic_content_pill\x22> <h1>"+header+"</h1></div></div>";
                //                 hic_content.classList.remove("hic_content");
                //                 hic_content.classList.add("hic_content_2");

                //                 ShowHTMLPopup(null, htmlstring, lastRaycastHitPosition, lastRaycastHitDistance);
                //             }
                //         } else {
                //             ThreeDeeText(name,1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale);
                //         }
                        
                //     }
                // }
              
            }
        
            if (pointerGizmo && (type == "mouse" || type == "center")) {
                const localNormal = hit.face.normal;
                const worldNormal = localNormal.clone().transformDirection(hit.object.matrixWorld);
                // console.log("hit worldnormal " + JSON.stringify(worldNormal));
                pointerGizmo.position.set(hit.point.x, hit.point.y, hit.point.z);
                pointerGizmo.visible = true;
                // pointerGizmo.lookAt(worldNormal);
                rotateObjectToNormal(pointerGizmo, worldNormal);
            } else {
                pointerGizmo.visible = false;
            }
            if (locationData.locationTags && locationData.locationTags.includes("select") && !hit.instanceId) {
                selectedObjects.length = 0;
                selectedObjects.push(hit.object);
                hit.object.traverse((child) => {
                // console.log(child.name);
                    if (child.isMesh) {
                       
                        if (child.name != "textmesh") {
                             console.log("child name " + child.name);
                             if (child.name.includes("tag")) {

                                name = child.name.split("_")[1];
                                console.log("select callout name " + name);
                                  ThreeDeeText(name,1,lastRaycastHitObject, lastRaycastHitPosition, lastRaycastHitDistance, null, locationData.yscale); 
                             }
                           
                        } 
                        
                    }
                });
                SynthHit(hit.position, 1, 1);
            } else {
                if (hit.instanceId) {
                    selectedObjects.length = 0;
                }
            }
        }
    }


    if (name == "navmesh" || locationData.markerType == "navmesh") {
        if (type == "mouse" && mouseIsDown) {
            targetLocation.copy(lastRaycastHitPosition); //to move stuff around
            validTarget = true;
        } else {
            validTarget = false;
        }
        selectedObjects.length = 0;
    } else if (name == "surface") {
        selectedObjects.length = 0;
    } else if (name == "player") {

        selectedObjects.length = 0;
    } else if (name && name.includes("agent")) { //just test agents
        console.log("gotsa agent rayhit " + locationData.name);
      
    } else if (locationData && locationData.markerType == "character" ) {
        // if (raycastHitAgent != hit.object) {
            console.log("gotsa character rayhit " + locationData.name);
            raycastHitAgent = hit.object;
            selectedObjects.push(hit.object);
        
    } else if (locationData && locationData.markerType == "gate" ) {
        
    } else {
      

    }

}

function getRoot(object) {
  let current = object;
  while (current.parent !== null) {
    current = current.parent;
  }
  return current;
}

function logHierarchy(object, depth = 0) {
    let indent = '  '.repeat(depth);
    console.log(`${indent}- ${object.name || object.type}`);

    // Recursively call this function for all children
    for (const child of object.children) {
        logHierarchy(child, depth + 1);
    }
}

export function mouseRaycast(e) {

        // console.log("showDialogPanel " + showDialogPanel);

    if (!sceneIsReady) {
        return;
    }
    if (showDialogPanel) {
        return;
    }
    if (!activeObjex.length) {
        return;
    } 
    // if (e.clientY < 100) {
    //     return;
    // }
    // scene.updateMatrixWorld(true);//?
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    // console.log("mouse pos " + JSON.stringify(mouse));
    mousecaster.setFromCamera(mouse, camera);
    if (mousecaster && allowMods && keyIsDown == "KeyX") {
        var locationPickerRaycastHits = mousecaster.intersectObjects(groundObjex, true);
        if (locationPickerRaycastHits.length) {
            const hit = locationPickerRaycastHits[0];
            if (hit.object) {
                pickedPosition = new THREE.Vector3();
                pickedPosition.x = hit.point.x.toFixed(2);
                pickedPosition.y = hit.point.y.toFixed(2);
                pickedPosition.z = hit.point.z.toFixed(2);
                pointerGizmo.position.set(pickedPosition.x, pickedPosition.y, pickedPosition.z);
                pointerGizmo.visible = true;
                console.log(hit.object.name + " locationPicker hit " + JSON.stringify(pickedPosition));
                if (hit.face) {
                    const localNormal = hit.face.normal;
                    const worldNormal = localNormal.clone().transformDirection(hit.object.matrixWorld);
                    // console.log("hit worldnormal " + JSON.stringify(worldNormal));
                
                    // pointerGizmo.lookAt(worldNormal);
                    rotateObjectToNormal(pointerGizmo, worldNormal);
                }
            }
        }
    } else {
        pickedPosition = null;
        var raycastHits = mousecaster.intersectObjects(activeObjex, true);
        let selectColor = new THREE.Color(0xff3333);
        let stopColor = new THREE.Color(0x26de57);
        let goColor = new THREE.Color(0xff0000);
        if (raycastHits.length > 0) {

            // console.log("raycast hit layer " + JSON.stringify(raycastHits[0].object.layers) + " distance " + raycastHits[0].distance +  
            // 				" id " + raycastHits[0].object.id + " name " + raycastHits[0].object.name +  " instanceId " + raycastHits[0].instanceId + " locationData " + JSON.stringify(raycastHits[0].object.userData));
            if (raycastHits[0].object.userData) {
                RaycastHit("mouse", raycastHits[0], e);
                lastRaycastHitPosition = raycastHits[0].point;
                
                // raycastHits[0].point.getWorldPosition(worldHitPosition);
                // worldHitPosition = raycastHits[0].point;
                    // console.log("mouse raycast hit " + JSON.stringify(lastRaycastHitPosition));
            } else {
                selectedObjects.length = 0;
                lastRaycastHit = null;
                lastRaycastHitObject = null;
                 lastHitObjectName = null;
                raycastHitAgent = null;
            
            }

        } else {
            selectedObjects.length = 0;
            UnSwapMaterials();
            for (let i = 0; i < textContainers.length; i++) {
                textContainers[i].visible = false;
            }
            if (lastRaycastHitObject) {
                lastRaycastHit = null;
                lastRaycastHitObject = null;
                raycastHitAgent = null;
                lastHitObjectName = null;
                
            }
            pointerGizmo.visible = false;
                    
        }
    }
}


export function playerRaycast() {

    if (playcaster) {
        var raycastHits = playcaster.intersectObjects(activeObjex, true);
        let selectColor = new THREE.Color(0xff3333);
        let stopColor = new THREE.Color(0x26de57);
        let goColor = new THREE.Color(0xff0000);
        if (raycastHits.length > 0) {
            if (raycastHits[0].object.userData) {
                RaycastHit("player", raycastHits[0]);
            } else {
                selectedObjects.length = 0;
            }

        } else {
            selectedObjects.length = 0;
            if (lastRaycastHitObject) {
                // lastRaycastHitObject = null;
            }
            if (raycastHitAgent) {
                // 	{
                if (raycastHitAgent.material && raycastHitAgent.material.colorNode) {
                    // console.log("tryna reset agent color after no hit");
                    // raycastHitAgent.material.materialColor = stopColor;
                    // raycastHitAgent.material.needsUpdate = true;
                } else if (raycastHitAgent.material) {
                    // console.log("tryna reset agent color after no hit");
                    // raycastHitAgent.material.color = stopColor;
                }
            }
            raycastHitAgent = null;
        }
    }
}

export function centerRaycast() {
    if (scene && camera && centercaster && controlsReady) {

        centercaster.setFromCamera(new THREE.Vector2(0, 0), camera);
        const raycastHits = centercaster.intersectObjects(activeObjex, true);
        let lastHitObject;
        let selectColor = new THREE.Color(0xff3333);
        let stopColor = new THREE.Color(0x26de57);
        let goColor = new THREE.Color(0xff0000);
        if (raycastHits.length > 0) {
            console.log("center raycast hit layer " + JSON.stringify(raycastHits[0].object.layers) + " distance " + raycastHits[0].distance +  
            				" id " + raycastHits[0].object.id + " name " + raycastHits[0].object.name +  " instanceId " + raycastHits[0].instanceId + " locationData " + JSON.stringify(raycastHits[0].object.userData));
            if (raycastHits[0].object.userData) {
                RaycastHit("center", raycastHits[0]);
            } else {
                selectedObjects.length = 0;
            }
        } else {
            selectedObjects.length = 0;
            if (raycastHitAgent) {
                // 	{
                if (raycastHitAgent.material && raycastHitAgent.material.colorNode) {
                    // console.log("tryna reset agent color after no hit");
                    // raycastHitAgent.material.materialColor = stopColor;
                    // raycastHitAgent.material.needsUpdate = true;
                } else if (raycastHitAgent.material) {
                    // console.log("tryna reset agent color after no hit");
                    // raycastHitAgent.material.color = stopColor;
                }
            }
            raycastHitAgent = null;
            // console.log("no raycast hits");
        }
    } else {
        console.log("centercaster not ready!");
    }
}

export function onHicClick (event) {
    console.log("hic click " + event.target.id);
}

export function onMouseDown(event) { // on threejs object
    // playerReadyToNav = true;
    console.log("mousedown event " + event.target.id + " " + lastHitObjectName + " cameraMode " + cameraMode);
    // event.stopPropagation();// duh!
    
    if (showDialogPanel) {
        console.log("showDialogPanel is true, returning...");
        return;
    } else {
        event.stopPropagation();// duh!
    }
   

    if (transformControl && transformControl.object) {
        return;
    }


    if (lastHitObjectName && lastHitObjectName.toString().includes("avatar_")) {
        const tagData = avatars[lastHitObjectName];
        console.log("avatar tags " + JSON.stringify(tagData));
        if (tagData) {
            lastHitObjectName = null;
            lastRaycastHitObject = null;
            lastRaycastHit = null;
            console.log("clicked on " + lastHitObjectName + event.clientX + " " + event.clientY);
        //    ThreeDeeText(tagData.name,1,lastRaycastHitObject.parent, lastRaycastHitPosition, lastRaycastHitDistance, null, .5);
            const avatarHtmlString = "<h4>Name: <span style=\x22color:"+tagData.color+"\x22>" + tagData.name + "</span></h4>" +
            "<textarea class=\x22chat_input\x22 id=\x22chat_input\x22 type=\x22textarea\x22 style=\x22font-size:10pt;rows:4;cols:200;\x22 placeholder=\x22Message...\x22></textarea><br><br>"+
            "<button id=\x22popup_cancelButton\x22 class=\x22hicCancelButton\x22>Cancel</button> <button id=\x22popup_yesButton\x22 data-tags=\x22"+
            tagData+ "\x22 data-type=\x22singleUserChat\x22 class=\x22yesButton\x22>Send Message</button>";
            // ShowHTMLPopup(null, avatarHtmlString, null, null, null);
            ShowHTMLPopup(event, avatarHtmlString, lastRaycastHitPosition, lastRaycastHitObject, lastRaycastHitDistance);
           
            return;
        }
        lastHitObjectName = null;
        lastRaycastHitObject = null;
        lastRaycastHit = null;
    }

    if (event.target.id == "chat_input") {
        return;
    }
        // console.log("mouse down on " + event.target.id);
    if (lastRaycastHitObject && lastRaycastHitObject.userData.locationData) {
        if (keyIsDown == "KeyT") {
            if (transformControl && transformControl.children && !transformControl.children.includes(lastRaycastHitObject)) {
                
                console.log("already gotsa transform control for " + lastRaycastHitObject.name);
                return;
              
            } else {
                  if (!lastRaycastHitObject.userData.isEquipped) {
                    if (lastRaycastHitObject.parent) {
                        transformControl.attach(lastRaycastHitObject.parent);
                    } else {
                        transformControl.attach(lastRaycastHitObject);
                    }

                    return;
                }
            }
        } else if (keyIsDown === "ShiftLeft") {
            if (lastRaycastHitObject.userData.locationData.timestamp) {
                LocationRowClick(lastRaycastHitObject.userData.locationData.timestamp);
            }
            
        } else {
            console.log("mouseDownOn " + lastRaycastHitObject.userData.locationData.markerType +" locID " +lastRaycastHitObject.userData.locationData.timestamp + " event.target.id " +  event.target.id + " sceneObjectID " + lastRaycastHitObject.userData.sceneObjectID + " name " + lastRaycastHitObject.name); //+ " vs parent " + lastRaycastHitObject.parent.userData.sceneObjectID);
            if (lastRaycastHitObject.userData.locationData.markerType == "mailbox") {
                SceneManglerModal("Messages");
            }
        }
        
    } else {
      
        console.log("no lastRaycastHitObject!");
        if (event.clientY > (window.innerHeight * .8)) {
              console.log("yClick " + event.clientY + " vs max " + (window.innerHeight * .8));
            if (settings && settings.sceneTags && settings.sceneTags.includes("next")) {
                GoToNext();
            }
        }
        popup.style.display = "none";
        startPop.style.display = "none";
        lastRaycastHitObject = null;
        lastHitObjectName = null;
        // sOID = null;
        // return;
    }
        // console.log("showDialogPanel " + showDialogPanel);

    let textData;
    let htmlString;

    //  if (event.clientY < 100) {
    //     console.log("too low, less than 100, returning");
    //     return;
    // }

    mouseDownStarttime = Date.now() / 1000;    
   
    if (event.target.id == "startButton") {
        ActionSwitch(event);
        popup.style.display = "none";
        startPop.style.display = "none";
        return;
    } 
    if (event.target.id == "popup_yesButton") {
        if (event.type == "singleUserChat") {
            // event.
        }
        ActionSwitch(event);
        popup.style.display = "none";
        startPop.style.display = "none";
        if (hicMesh) {
            hicMesh.visible = false;
        }
        return;
    } if (event.target.id == "popup_yesButton1") {
        ActionSwitch(event);
        popup.style.display = "none";
                startPop.style.display = "none";
        if (hicMesh) {
            hicMesh.visible = false;
        }
        return;
    } if (event.target.id == "popup_yesButton2") {
        ActionSwitch(event);
        popup.style.display = "none";
                startPop.style.display = "none";
        if (hicMesh) {
            hicMesh.visible = false;
        }
        return;
    } else if (event.target.id == "popup_cancelButton") {
        popup.style.display = "none";
            startPop.style.display = "none";
        if (hicMesh) {
            hicMesh.visible = false;
        }
        return;
    }
 
    mouseIsDown = true;

    if (lastRaycastHitObject && lastRaycastHitObject.userData && lastRaycastHitObject.userData.isEquipped) {
        console.log("clicked on equipped object! " + lastRaycastHitObject.userData.objectData.name + " idd " + lastRaycastHitObject.parent.userData.sceneObjectID );
        const sceneObjID = lastRaycastHitObject.userData.objectData.sceneObjectID;
        if (sceneObjID) {
            sceneObjects[sceneObjID].onDown();
        }
        // if (lastRaycastHitObject.userData.objectData.actions) {
            
        // }

        return;
    } else if (lastRaycastHitObject && lastRaycastHitObject.userData && lastRaycastHitObject.userData.locationData) {

            // let sceneObjID = lastRaycastHitObject.userData.sceneObjectID;
        console.log("clicked on active object! " + lastHitObjectName);

        // if (allowMods && keyIsDown == "KeyT") {
            
        //     if (lastRaycastHitObject.parent) {
        //         transformControl.attach(lastRaycastHitObject.parent);
        //     } else {
        //         transformControl.attach(lastRaycastHitObject);
        //     }
  
        //     return;
        // }
        if (lastRaycastHitObject.userData.locationData.markerType == "planet") {
                let worldSpacePos = new THREE.Vector3();
                lastRaycastHitObject.getWorldPosition(worldSpacePos);
                const planetPos = new THREE.Vector3(worldSpacePos.x, worldSpacePos.y + 5, worldSpacePos.z - 10);
                const animData = {keytype: "Player Lerp", endpos: planetPos, lookTarget: lastRaycastHitObject}
                Animations(animData);
                return;
            }
            let navAgentInstance = null;

            let sOID = lastRaycastHitObject.userData.sceneObjectID;
            if (lastRaycastHitObject.userData.sceneObjectID) {
                // navAgentInstance = navAgentInstances[lastRaycastHitObject.userData.name];
                navAgentInstance = navAgentInstances[sOID]; //uses same ref as sceneObjects
                if (navAgentInstance)
                console.log("found navagent in navAgentInstances by sceneObjectID " + sOID);
            } else if (lastRaycastHit.instanceId && lastRaycastHitObject.userData.locationData && lastRaycastHitObject.userData.locationData.markerType == "character") {

                let sOID = lastRaycastHitObject.userData.locationData.timestamp + "_" + lastRaycastHit.instanceId;
                 navAgentInstance = navAgentInstances[sOID]; //uses same ref as sceneObjects
                if (navAgentInstance)
                console.log("found instanced navagent in navAgentInstances by sceneObjectID " + sOID);
            
            }
            // console.log("navAgentInstance" + lastRaycastHitObject.userData.name);
            if (navAgentInstance) {
                navAgentInstance.agentClick();
 
                // let textData;
                if (sceneTextController && lastRaycastHitObject.userData.locationData && lastRaycastHitObject.userData.locationData.mediaID) {
                    textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID);
                    console.log("text item " + textData);
                }
                if (sceneObjects[sOID]) {
                    console.log("mouseDownOn sceneObjectID : " + sOID);
                    sceneObjects[sOID].onClick(event);
                }
                                // let textData;
                // if (lastRaycastHitObject.userData.locationData.mediaID) {
                //     textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID);
                //     console.log("text item " + textData);
                // }
                
            } else if (lastRaycastHitObject.userData.objectData) {

                
                if (sceneTextController && lastRaycastHitObject.userData.locationData.mediaID) {
                    textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID);
                    console.log("text item " + JSON.stringify(textData));
                }
                
                if (textData != null && textData != undefined && textData != "" && textData != "none") {
                        // popup.innerHTML 
                        htmlString = "<h1>" + lastRaycastHitObject.userData.objectData.name + " : </h1>"  + textData.text;
                        ShowHTMLPopup(event, htmlString, lastRaycastHitPosition, lastRaycastHitObject, lastRaycastHitDistance);
                   
                } else if (lastRaycastHitObject.userData.objectData.labeltext && 
                    lastRaycastHitObject.userData.objectData.labeltext.length) {
                       
                    if (lastRaycastHitObject.userData.objectData.labeltext.includes("~")) {
                        const labelSplit = lastRaycastHitObject.userData.objectData.labeltext.split("~");
                        const randomIndex = Math.floor(Math.random() * labelSplit.length);
                        htmlString = "<h1>" + lastRaycastHitObject.userData.objectData.name + "  </h1>"  + labelSplit[randomIndex];
                        ShowHTMLPopup(event, htmlString, lastRaycastHitPosition, lastRaycastHitObject, lastRaycastHitDistance);
                       
                    } else {

                        htmlString = "<h1>" + lastRaycastHitObject.userData.objectData.name + 
                        "  </h1>"  + lastRaycastHitObject.userData.objectData.labeltext;
                        ShowHTMLPopup(event, htmlString, lastRaycastHitPosition, lastRaycastHitObject, lastRaycastHitDistance);
                      
                    }
                } else if (lastRaycastHitObject.userData.objectData.callouttext && lastRaycastHitObject.userData.objectData.callouttext.length) {
                    if (lastRaycastHitObject.userData.objectData.callouttext.includes("~")) {
                        const calloutSplit = lastRaycastHitObject.userData.objectData.callouttext.split("~");
                        const randomIndex = Math.floor(Math.random() * calloutSplit.length);

                         htmlString = "<h1>" + lastRaycastHitObject.userData.objectData.name + " : </h1>"  + calloutSplit[randomIndex];
                        ShowHTMLPopup(event, htmlString, lastRaycastHitPosition, lastRaycastHitObject, lastRaycastHitDistance);
                                               
                    } else {

                        htmlString = "<h1>" + lastRaycastHitObject.userData.objectData.name + " : </h1>"  + lastRaycastHitObject.userData.objectData.callouttext;
                        ShowHTMLPopup(event, htmlString, lastRaycastHitPosition, lastRaycastHitObject, lastRaycastHitDistance);

                    }
                }
                //  let sceneObjectInstance = lastRaycastHitObject.userData.sceneObjectInstance; 
                //                     if (!sceneObjectInstance) {
                //                         if (lastRaycastHitObject.parent.parent && lastRaycastHitObject.parent.parent.userData) {
                //                             sceneObjectInstance = lastRaycastHitObject.parent.parent.userData.sceneObjectInstance;
                //                         }//hrm
                //                         if (!sceneObjectInstance) {
                //                             sceneObjectInstance = lastRaycastHitObject.parent.userData.sceneObjectInstance; //hrm
                //                         }
                //                         if (sceneObjectInstance) {
                //                             sceneObjectInstance.onClick(event);
                //                         } else {
                //                             console.log("caint find sceneObjectInstance!");
                //                         }
                
                //                     } else {
                //                         sceneObjectInstance.onClick();
                //                     }

                if (sOID && sceneObjects[sOID]) {
                    console.log("mouseDownOn " + event.target.id + " vs " + sOID);
                    sceneObjects[sOID].onClick(event);
                }
                
                
            } else if (lastRaycastHit.instanceId) {
                // // const popup = document.getElementById("popup");
                console.log(lastRaycastHit.instanceId + " " + JSON.stringify(lastRaycastHitObject.userData));
               
                if (lastRaycastHitObject.userData.locationData && lastRaycastHitObject.userData.locationData.objectData) { //instanced meshes with object references
                    lastRaycastHitObject.userData.locationData.objectData.sceneObjectID = lastRaycastHitObject.userData.locationData.timestamp;
                    
                    InstancedActionClick(lastRaycastHit.instanceId, lastRaycastHitObject.userData.locationData.objectData, lastRaycastHitObject.userData.locationData.timestamp);
                    
                } else {
                    let groupData;
                    if (lastRaycastHitObject.userData.locationData && lastRaycastHitObject.userData.locationData.groupID && settings.sceneGroups) {
                        console.log(lastRaycastHitObject.userData.locationData.name + " gotsa groupID " + lastRaycastHitObject.userData.locationData.groupID);
                        let locationGroup;
                        for (let i = 0; i < settings.sceneGroups.length; i++) {
                            if (settings.sceneGroups[i]._id == lastRaycastHitObject.userData.locationData.groupID) {
                                console.log("gotsa location groupID of type " +settings.sceneGroups[i].type);
                                locationGroup = settings.sceneGroups[i];
                            }
                        }
                        if (locationGroup) {
                            if (locationGroup.type == "picture") {
                                ShowInstanceGroupPicture(locationGroup._id, lastRaycastHit.point, lastRaycastHit.instanceId, lastRaycastHit.point, true, true );                          
                            }
                            if (locationGroup.type == "audio") {
                                ShowGroupAudio(locationGroup, null, lastRaycastHit.instanceId, lastRaycastHit.point, lastRaycastHit.distance, lastRaycastHitObject.userData.locationData, "click");                          
                            }
                        }
                    }
                    let textData;
                    if (lastRaycastHitObject.userData.locationData && lastRaycastHitObject.userData.locationData.mediaID) {
                        if (sceneTextController) {
                            textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID);
                            console.log("text item " + JSON.stringify(textData));
                        }
                    }
                
                    if (textData != null && textData != undefined && textData != "" && textData != "none") {
                        if (Array.isArray(textData)) { //not kv pairs as nested objects, but an array of values

                            
                            htmlString = "<h4>" + textData[0] +": "+ textData[2] +"</h4>" + textData[3] + "<br><br>" + textData[4] + "<br><br>" + textData[5];  
                            ShowHTMLPopup(event, htmlString);

                            
                        } else {

                            htmlString = "<h2>" + lastRaycastHitObject.userData.locationData.name +" :</h2>"  + "<h4>'" + textData.text + "'</h4>";
                            ShowHTMLPopup(event, htmlString);
                            
                        }
                    
                    } 
                }
            } else if (lastRaycastHitObject.userData.locationData) {

                if (lastRaycastHitObject.userData.locationData.markerType == "video") {
                                
                    console.log("clicked on video thing: " + lastRaycastHitObject.userData.name);
                    if (lastRaycastHitObject.userData.sceneVideoInstance) {
                        if (lastRaycastHitObject.userData.name.includes("play")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoPlayerTogglePlayPause();
                        } else if (lastRaycastHitObject.userData.name.includes("screen")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoPlayerTogglePlayPause();
                        } else if (lastRaycastHitObject.userData.name.includes("next")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoNext();
                        } else if (lastRaycastHitObject.userData.name.includes("previous")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoPrevious();
                        } else if (lastRaycastHitObject.userData.name.includes("rewind")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoRewind();
                        } else if (lastRaycastHitObject.userData.name.includes("fwd")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoForward();
                        } else if (lastRaycastHitObject.userData.name.includes("sliderhandle")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoSliderHandle(lastRaycastHit.point);
                        } else if (lastRaycastHitObject.userData.name.includes("sliderbackground")) {
                            lastRaycastHitObject.userData.sceneVideoInstance.videoSliderBackground();
                        }
                    }
                
                } else if (lastRaycastHitObject.userData.locationData.markerType == "Synth Transport UI") {
                    if (synthTransports.length) {
                        synthTransports[0].toggleTransportPlay();
                    }
                } else if (lastRaycastHitObject.userData.locationData.markerType == "gate") {
               
                    console.log("clicked on gate !");
                    if (lastRaycastHit.distance < 20) {
                        let style = "";
                            if (uiMode == "hic") {
                                style = "class=\x22hic_content_2\x22";
                            }
                        if (!lastRaycastHitObject.userData.locationData.eventData) {
                            const randomIndex = Math.floor(Math.random() * availableScenesData.availableScenes.length);
                            const randomScene = availableScenesData.availableScenes[randomIndex];
                            console.log("randomScene is " + JSON.stringify(randomScene));
                            
                            htmlString = "<div " +style+ "> <h3> Scene Gate :</h3>"  + randomScene.sceneTitle +
                            "<br><br><div><button id=\x22popup_cancelButton\x22 class=\x22hicCancelButton\x22>Cancel</button> <button id=\x22popup_yesButton\x22 data-tags=\x22"+
                            lastRaycastHitObject.userData.locationData.locationTags+
                            "\x22 data-type=\x22"+lastRaycastHitObject.userData.locationData.markerType+"\x22 data-data=\x22"+
                            randomScene.sceneKey+"\x22 class=\x22yesButton\x22>Enter</button>"+
                            "</div></div>";
                        } else {
                            htmlString = "<div " +style+ "><h3> Scene Gate :</h3>"  + lastRaycastHitObject.userData.locationData.description +
                            "<br><br><div><button id=\x22popup_cancelButton\x22 class=\x22hicCancelButton\x22>Cancel</button> <button id=\x22popup_yesButton\x22 data-tags=\x22"+
                            lastRaycastHitObject.userData.locationData.locationTags+
                            "\x22 data-type=\x22"+lastRaycastHitObject.userData.locationData.markerType+"\x22 data-data=\x22"+
                            lastRaycastHitObject.userData.locationData.eventData+"\x22 class=\x22yesButton\x22>Enter</button>"+
                            "</div></div>";
                        }
                        ShowHTMLPopup(event, htmlString, null, null, "hic_content");
                    } else {
                        console.log("raycast hit distance too far " + lastRaycastHit.distance);
                    }
                
                } else if (lastRaycastHitObject.userData.locationData.mediaID) {
                // const popup = document.getElementById("popup");
                    let textData;
                    if (lastRaycastHitObject.userData.locationData.mediaID && sceneTextController) {
                        if (lastRaycastHitObject.userData.locationData.eventData.includes("children")) {
                            textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID, lastHitObjectName);
                        } else { //eventData == "random"?
                            textData = sceneTextController.returnTextData(lastRaycastHitObject.userData.locationData.mediaID);
                        }
                        console.log("text item " + JSON.stringify(textData));
                    }
                    
                    if (textData != null && textData != undefined && textData != "" && textData != "none" && textData.text) {
                        htmlString = "<h1>" + lastRaycastHitObject.userData.locationData.name + " </h1>"  + textData.text;
                            ShowHTMLPopup(event, htmlString);
                        // popup.innerHTML = "<h1>" + lastRaycastHitObject.userData.locationData.name + " </h1>"  + textData.text;
                        // ShowPopup(event);
                        // UpdateHIC(popup.innerHTML);
                    } else if (textData && !textData.text) {

                            htmlString = "<h1>" + textData[0] + " </h1>"  + textData[1];
                            ShowHTMLPopup(event, htmlString);
                        //  popup.innerHTML = "<h1>" + textData[0] + " </h1>"  + textData[1];
                        // ShowPopup(event);
                        // UpdateHIC(popup.innerHTML);
                    }
                } else {
                    popup.style.display = "none";
                    startPop.style.display = "none";
                    lastRaycastHitObject = null;
                    lastHitObjectName = null;
                    // HideHTMLPopup();
                }
            }
        } else {
            // const popup = document.getElementById("popup");
            popup.style.display = "none";
            startPop.style.display = "none";
            lastRaycastHitObject = null;
            lastHitObjectName = null;
            
            // HideHTMLPopup();
        }
   

    if (cameraMode == "Fly") {
        // controls.dragToLook = true;
    }
    // if (lastHitObjectName && lastHitObjectName.includes("avatar_")) {
    //     const tagData = avatars[lastHitObjectName];
    //     console.log("avatar tags " + JSON.stringify(tagData));
    //     if (tagData) {
    //         console.log("clicked on " + lastHitObjectName + event.clientX + " " + event.clientY);
    //     //    ThreeDeeText(tagData.name,1,lastRaycastHitObject.parent, lastRaycastHitPosition, lastRaycastHitDistance, null, .5);
    //         const avatarHtmlString = "<h1>" + tagData.name + " socketID " + tagData.socketID + "</h1>";
    //         ShowHTMLPopup(null, avatarHtmlString, null, null, null);
    //     }
    // }
    // if ()

}

export function onMouseUp(e) {
    mouseDowntime = (Date.now() / 1000) - mouseDownStarttime; 
    
    mouseIsDown = false;
    // playerReadyToNav = false;
    if (cameraMode == "Fly") {
        // controls.dragToLook = true;
    }
    
    if (lastRaycastHitObject && lastRaycastHitObject.userData && lastRaycastHitObject.userData.objectData && lastRaycastHitObject.userData.isEquipped) {
        console.log("clicked on equipped object! " + lastRaycastHitObject.userData.objectData.name + " downtime " + mouseDowntime );
        // const sceneObjInstance = lastRaycastHitObject.parent.userData.sceneObjectInstance;
        // sceneObjInstance.onClick();
        const sceneObjID = lastRaycastHitObject.userData.objectData.sceneObjectID;
        if (sceneObjID) {
            sceneObjects[sceneObjID].onClick();
        }
        // if (lastRaycastHitObject.userData.objectData.actions) {
            
        // }
        // return;
    }

    // console.log(pickedPosition + " " + allowMods + " " + keyIsDown);

    if (pickedPosition && allowMods && keyIsDown == "KeyX") {
        console.log("mouseUp with picker!");
        const fakeevent = {};
        fakeevent.details = {};
        fakeevent.details.eventType = "new";
        fakeevent.details.position = pickedPosition;
        LocationEvent(fakeevent);  //cook a fake event to reuse method that calls via event from dialogs.js
    }

 

}


export function onMouseMove(event) {
    if (!showDialogPanel) {

    
    // console.log("mouse move " +scene + mouse + camera + mousecaster + isReady);
    if (scene && mouse && camera && mousecaster && controlsReady) {
        mouseRaycast(event);
    }
    // if (mouseIsDown && cameraMode == "Mouse Look" && scene && mouse && camera && (!joystick || ((moveX == 0) && (moveZ == 0))) ) {
    if (mouseIsDown && cameraMode == "Mouse Look" && scene && mouse && camera ) { //don't drag during joystick events?
        // Calculate mouse position relative to the center of the screen
        const movementX = event.movementX || event.mozMovementX || event.webkitMovementX || 0;
        const movementY = event.movementY || event.mozMovementY || event.webkitMovementY || 0;

        // Adjust camera rotation based on mouse movement deltas
        // Use an appropriate rotation order (e.g., 'YXZ') to avoid gimbal lock issues
        camera.rotation.order = 'YXZ';
        let rotspeed = 1;
        if (useJoystick) {
            rotspeed = 10;
        }
        camera.rotation.y -= movementX * 0.002 * rotspeed; // Adjust sensitivity
        camera.rotation.x -= movementY * 0.002 * rotspeed;

        // Constrain vertical look to prevent the camera from flipping over
         
        camera.rotation.x = Math.max( -Math.PI / 2, Math.min( Math.PI / 2, camera.rotation.x ) );

        if (mySocketID) { //if we're connected
            camera.updateMatrixWorld();
            camera.getWorldPosition(cameraPosition);
            camera.getWorldDirection(cameraRotation);
            camera.getWorldQuaternion(cameraQuaternion);
            const worldEuler = new THREE.Euler().setFromQuaternion(cameraQuaternion);
            // camera.position.copy(playerPosition);
            // camera.rotation.copy(playerRotation);
            cameraPosition.y = cameraPosition.y - 1;
            UpdatePlayerPosRot(cameraPosition,worldEuler);
        }
    }
    //  if (!mouseIsDown) return; //nope, orbit is better

    // 	const deltaX = event.clientX - previousMousePosition.x;
    // 	const deltaY = event.clientY - previousMousePosition.y;

    // 	// Adjust rotation speed with a sensitivity scale factor
    // 	const sensitivity = 0.003; 

    // 	// Apply rotation to the pivot
    // 	// Rotate around the Y-axis for horizontal movement (yaw)
    // 	goal.rotation.y += deltaX * sensitivity; 
    // 	// Rotate around the X-axis for vertical movement (pitch)
    // 	// You might want to limit the pitch rotation to prevent the camera from flipping upside down
    // 	goal.rotation.x += deltaY * sensitivity;

    // 	// Optional: clamp vertical rotation (e.g., between -PI/2 and PI/2)
    // 	goal.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, goal.rotation.x));


    // 	previousMousePosition = {
    // 		x: event.clientX,
    // 		y: event.clientY
    // 	};
}
}


export function onMouseWheel(e) {
    if (camera) {
        if (cameraMode == "Fixed") {

        } else if (!controls || (controls && !controls.enabled)) {
            // if (controls && (controls.getDistance() < 300)) {
            const v = followDistance + e.deltaY * 0.005;
            // if (v >= 0 && v <= 100) {
            followDistance = v;
            console.log('v is ' + v);
            if (v / 2 > 0) {
                // camera.lookAt(player);
                camera.position.y = v / 2;
                camera.position.z = v / 2;
                cameraAtZero = false;
            } else {
                camera.position.y = 0;
                camera.position.z = 0;
                cameraAtZero = true;
            }
            // }
            // return false;
        } else {
            if (cameraMode != "Orbit") {

                // const distanceFactor = controls.getDistance();
                // const polarAngle = controls.getPolarAngle();
                // const azimuthAngle = controls.getAzimuthalAngle();
                // if (distanceFactor < 20) {
                // 	controls.maxPolarAngle = Math.PI * .5;
                // } else if (distanceFactor < 30) {
                // 	controls.maxPolarAngle = Math.PI * .4;
                // } else if (distanceFactor < 50) {
                // 	controls.maxPolarAngle = Math.PI * .3;
                // }
                // console.log("distanceFactor " + distanceFactor + " polarAngle " + polarAngle +  " azimuth " + azimuthAngle);
                // controls.maxPolarAngle = Math.PI * distanceFactor;
            }
           
        }
    }
    // }
}

export const onKeyDown = function (event) {
    console.log("keydown " + event.code);
    keyIsDown = event.code;
    switch (event.code) {

        case 'ArrowUp':
        case 'KeyW':
            moveForward = true;
            break;

        case 'ArrowLeft':
        case 'KeyA':
            moveLeft = true;
            break;

        case 'ArrowDown':
        case 'KeyS':
            moveBackward = true;
            break;

        case 'ArrowRight':
        case 'KeyD':
            moveRight = true;
            break;

        case 'Space':
            if (canJump === true) velocity.y += 350;
            canJump = false;
            if (synthKeys && synthTransports && synthTransports.length) {
                synthTransports[0].toggleTransportPlay();
            }
            break;

        case 'KeyO':

            // toggleOrbitControl();
            break;
        case 'Escape':
            if (transformControl) {
                transformControl.detach();
            }
        break;
        case 'KeyG': // Translate
            if (transformControl) {
                transformControl.setMode('translate');
            }
            
        break;
        case 'KeyR': // Rotate
            if (transformControl) {
                transformControl.setMode('rotate');
            }
        break;
        case 'KeyZ': // Scale
            if (transformControl) {
                transformControl.setMode('scale');
            }
        break;   
        case 'KeyS': // Scale
            if (transformControl) {
                transformControl.setMode('scale');
            }
        break;   

    }
};

export const onKeyUp = function (event) {
    // console.log("keyup " + event.code);	
    keyIsDown = "";
    switch (event.code) {

        case 'ArrowUp':
        case 'KeyW':
            moveForward = false;
            break;

        case 'ArrowLeft':
        case 'KeyA':
            moveLeft = false;
            break;

        case 'ArrowDown':
        case 'KeyS':
            moveBackward = false;
            break;

        case 'ArrowRight':
        case 'KeyD':
            moveRight = false;
            break;

    }

};


function rotateObjectToNormal(object, targetNormal) {
    object.up.copy(targetNormal).normalize();
    const tempTarget = new THREE.Vector3();
    const newQuaternion = new THREE.Quaternion();
    const currentWorldUp = new THREE.Vector3();
    object.getWorldDirection(currentWorldUp); // actually gets the forward direction -Z

    const orientationMatrix = new THREE.Matrix4();


    object.up.copy(targetNormal);

    const direction = new THREE.Vector3(0, 0, -1); // Object's local forward direction (negative Z)

    object.up.copy(targetNormal);
    const upVector = new THREE.Vector3(0, 1, 0); // Default object 'up' direction in local space
    const quaternion = new THREE.Quaternion();
    quaternion.setFromUnitVectors(upVector, targetNormal.clone().normalize());

    // Apply the quaternion to the object
    object.setRotationFromQuaternion(quaternion);
}




class Joystick
{
	// stickID: ID of HTML element (representing joystick) that will be dragged
	// maxDistance: maximum amount joystick can move in any direction
	// deadzone: joystick must move at least this amount from origin to register value change
	constructor( stickID, maxDistance, deadzone )
	{
		this.id = stickID;
        console.log("tryna get joystick el callede " + this.id);
		let stick = document.getElementById(stickID);

		// location from which drag begins, used to calculate offsets
		this.dragStart = null;

		// track touch identifier in case multiple joysticks present
		this.touchId = null;
		
		this.active = false;
		this.value = { x: 0, y: 0 }; 

		let self = this;

		function handleDown(event)
		{
		    self.active = true;

			// all drag movements are instantaneous
			stick.style.transition = '0s';

			// touch event fired before mouse event; prevent redundant mouse event from firing
			event.preventDefault();

		    if (event.changedTouches)
		    	self.dragStart = { x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY };
		    else
		    	self.dragStart = { x: event.clientX, y: event.clientY };

			// if this is a touch event, keep track of which one
		    if (event.changedTouches)
		    	self.touchId = event.changedTouches[0].identifier;
		}
		
		function handleMove(event) 
		{
		    if ( !self.active ) return;

		    // if this is a touch event, make sure it is the right one
		    // also handle multiple simultaneous touchmove events
		    let touchmoveId = null;
		    if (event.changedTouches)
		    {
		    	for (let i = 0; i < event.changedTouches.length; i++)
		    	{
		    		if (self.touchId == event.changedTouches[i].identifier)
		    		{
		    			touchmoveId = i;
		    			event.clientX = event.changedTouches[i].clientX;
		    			event.clientY = event.changedTouches[i].clientY;
		    		}
		    	}

		    	if (touchmoveId == null) return;
		    }

		    const xDiff = event.clientX - self.dragStart.x;
		    const yDiff = event.clientY - self.dragStart.y;
		    const angle = Math.atan2(yDiff, xDiff);
			const distance = Math.min(maxDistance, Math.hypot(xDiff, yDiff));
			const xPosition = distance * Math.cos(angle);
			const yPosition = distance * Math.sin(angle);

			// move stick image to new position
		    stick.style.transform = `translate3d(${xPosition}px, ${yPosition}px, 0px)`;

			// deadzone adjustment
			const distance2 = (distance < deadzone) ? 0 : maxDistance / (maxDistance - deadzone) * (distance - deadzone);
		    const xPosition2 = distance2 * Math.cos(angle);
			const yPosition2 = distance2 * Math.sin(angle);
		    const xPercent = parseFloat((xPosition2 / maxDistance).toFixed(4));
		    const yPercent = parseFloat((yPosition2 / maxDistance).toFixed(4));
		    
		    self.value = { x: xPercent, y: yPercent };
		  }

		function handleUp(event) 
		{
		    if ( !self.active ) return;

		    // if this is a touch event, make sure it is the right one
		    if (event.changedTouches && self.touchId != event.changedTouches[0].identifier) return;
        event.preventDefault();
		    // transition the joystick position back to center
		    stick.style.transition = '.2s';
		    stick.style.transform = `translate3d(0px, 0px, 0px)`;

		    // reset everything
		    self.value = { x: 0, y: 0 };
		    self.touchId = null;
		    self.active = false;
		}

		stick.addEventListener('mousedown', handleDown);
		stick.addEventListener('touchstart', handleDown);
		document.addEventListener('mousemove', handleMove, {passive: false});
		document.addEventListener('touchmove', handleMove, {passive: false});
		document.addEventListener('mouseup', handleUp);
		document.addEventListener('touchend', handleUp);
	}
}

// 1. Request permission (Mandatory for iOS 13+)
async function requestMotionPermission() {
  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    try {
      const response = await DeviceMotionEvent.requestPermission();
      if (response === 'granted') {
        window.addEventListener('devicemotion', handleMotion);
      } else {
        alert('Permission to access accelerometer was denied.');
      }
    } catch (error) {
      console.error(error);
    }
  } else {
    // Non-iOS 13+ devices (Android usually grants this by default or uses the Permissions API)
    window.addEventListener('devicemotion', handleMotion);
  }
}

// 2. Handle the data stream
function handleMotion(event) {
  // Acceleration including gravity
  const accWithGravity = event.accelerationIncludingGravity;
  console.log(`X: ${accWithGravity.x}, Y: ${accWithGravity.y}, Z: ${accWithGravity.z}`);

  // Acceleration excluding gravity (if hardware supported)
  const accNoGravity = event.acceleration;
  if (accNoGravity) {
    console.log(`Pure Motion X: ${accNoGravity.x}`);
  }
}