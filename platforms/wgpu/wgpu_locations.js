import * as THREE from 'three';

import {scene, InitSystems, showDebug } from './wgpu_main.mjs';

import {SetPlayerLocation, viewportPlaceholder, player, controlsPaused, PauseControls} from './wgpu_controls.js';

import { settings } from '../../../connect/settings.js'; 

import {SceneObject, sceneObjects} from './wgpu_actions.js';

import {Animations} from './wgpu_anims.js';

import { CreateAsteroidField, CreatePlanet, CreateSolarSystem } from './tsl/tsl_astro.js';

import {getWebcamVideo, ScenePicture, triggerAudioController} from './wgpu_media.js';

import { Beatable } from './wgpu_anims.js';

import { SetSceneLocations, userData, localData } from '../../../connect/connect.js';

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// import { GLTFLoader } from '/node_modules/three/addons/loaders/GLTFLoader.js';
// import { GLTFLoader } from 'three/addons';

import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

import { instancedModels, createDefaultSurface, SetSurface, InstanceOnSurface } from './wgpu_instance.js';

import { CreatePointLight, CreateSpotLight, spotTargets } from './wgpu_lights.js';

import { convertGltfToNodeMaterial, GetAvailableScenesData, InitLocationModelVideo, beatables } from './wgpu_media.js';

import { getTriggerBody, staticBodies, getModelKinematicBody, kinematicBodies, npcKinematicBodies, TogglePhysics } from './wgpu_physics.js';
import { agentModels, CreateNPCAgent, randomNavmeshPoint, InitPathfinding, pathfinding } from './wgpu_nav.js';
// import { instance, modelViewProjection, color, float, range, modelScale } from 'three/tsl';
import { UpdateModdedLocations, mods } from '../../connect/settings.js';
// import { eventEl, location_event } from '../../connect/events.js';
import { SaveLocalData } from '../../connect/indexedDb.js';

import { lookAtCameraObjects, ShowHTMLPopup } from './wgpu_ui.js';

import { splatObjex } from './wgpu_main.mjs';
import { PsychNoiseMaterial } from './wgpu_fx.js';
// import { sceneObjects } from '../../connect/dialogs.js';

// export let localData = {};

const eventEl = document.getElementById("eventEl");
eventEl.addEventListener('location-event', LocationEvent);

export const footerTextEl = document.getElementById("footer-text");

export let locations = {};

export let locationData; //this should be an array, read from data-attributes
export let modelsData;
export let objexData;
export let locationObjex = []; //includes location, objex, and model data

export let movingMeshes = [];
export let activeObjex = []; //raycastable

export let staticObjex = []; //physics
export let dynamicObjex = []; //""

export let groundObjex = [];

export let animationMixers = [];
export let animationData = {};

// export let sceneObjects = {};
export let picPlaces = [];

export let navmesh;

let navmeshScale = 100;

export let playerPosition;

export let kinematicAgentMeshes = []; //children of navagents, for physics collisions

export let allSceneObjex = []; //ground and active and static

export let videoMeshes = {};

let pointsOfInterest = [];
let poiIndex = 0;

// export let beatables = [];
export async function LoadModel(url) {
    const loader = new GLTFLoader();
    try {
        const gltf = await loader.loadAsync(url);
        // scene.add(gltf.scene);
        return gltf;
    } catch (error) {
        console.error('An error happened during model loading', error);
    }
}

export function SetGeneratedNavmesh(mesh) {

    navmesh = mesh;
    groundObjex.push(mesh);

    if (settings.sceneTags.includes("debug")) {
        navmesh.visible = true;
    } else {
        navmesh.visible = false;
    }
    InitPathfinding();
}


let localDataReady = false;


 class MeshMover{
    constructor(mesh){
        this.mesh = mesh;
        this.initPosition = new THREE.Vector3();

        this.mesh.getWorldPosition(this.initPosition);
        this.random1 = Math.random();
        this.random2 = Math.random();
        this.random3 = Math.random();
    }
    update(time) {

        // Creates a floating/bobbing effect
        this.mesh.position.y = this.initPosition.y + Math.cos(time * .001) * this.random1 / 2; 
        this.mesh.position.z = this.initPosition.z + Math.sin(time * .0001) * this.random2 * 10;
        // Creates a circular wandering effect
        this.mesh.position.x = this.initPosition.x + Math.sin(time * .0001) * this.random3 * 10;
    }
}

export function createDefaultNavmesh(locData) {
    // locationData[i].xscale, locationData[i].yscale, locationData[i].zscale
       console.log("tryna create default navmesh " + locData.xscale + " " + locData.yscale + " " +locData.zscale);
           const planeGeometry = new THREE.PlaneGeometry(locData.xscale, locData.zscale, 10, 10); // 50 x 50
           // navmeshGeometry = planeGeometry;
           planeGeometry.rotateX(-Math.PI / 2);
   
       //   planeGeometry.rotation.x = Math.PI / 2 * -1;
           const planeMaterial = new THREE.MeshStandardMaterial({ wireframe: true, color: 'hotpink' });
           navmesh = new THREE.Mesh(planeGeometry, planeMaterial);
           navmesh.position.set(locData.x, locData.y, locData.z)
       
           
           scene.add(navmesh);
           if (settings && settings.sceneTags.includes("debug")) {
                console.log("navmesh visible for debug!");
           } else {
                navmesh.visible = false;
           }
           
           // navmesh.position.set(0,0,0);
           // // navmeshObject.scale.set(1,1,1);
           // navmesh.rotation.x = Math.PI / 2;
           // navmesh.updateMatrixWorld();
           // navmesh = navmeshObject;
           groundObjex.push(navmesh);
}

export function LocationEvent (event) {
    // event.stopPropagation();
    // event.stopImmediatePropagation();
    console.log("location event! " + JSON.stringify(event.details));
    if (event.details.eventType == "new") {
        let newPosition = new THREE.Vector3();
        viewportPlaceholder.getWorldPosition(newPosition);
        let markertype = "placeholder";
        
        let modelID = "none";
        let mediaID = "none";
        if (event.details.filename && event.details.filetype) {
            markertype = event.details.filetype;
            if (event.details.type == "model") {
                modelID = event.details.filename;
            } else if (event.details.type == "picture") {
                mediaID = event.details.filename;
            }
        }

        if (event.details.position) {
            newPosition = event.details.position; //from the X keydown picker
        }
        
        console.log("tryna create new location type " + markertype);
            
        console.log("new position for placeholder " + JSON.stringify(newPosition));

        let locItem = {};
        locItem.x = newPosition.x.toString();
        locItem.eulerx = 0; //maybe get look vector?
        locItem.y = newPosition.y.toString();
        locItem.eulery = 0;
        locItem.z = newPosition.z.toString();
        locItem.eulerz = 0;
        locItem.type = "Worldspace";
        locItem.label = 'local ' + markertype;
        locItem.name =  'local ' + markertype;
        locItem.description = '';
        locItem.markerType = markertype;
        locItem.eventData = '';
        locItem.isNew = true;
        locItem.timestamp = Date.now();
        locItem.xscale = 1;
        locItem.yscale = 1;
        locItem.zscale = 1;
        locItem.locationTags = '';
        locItem.phID = locItem.timestamp;
        locItem.modelID = modelID;
        locItem.mediaID = mediaID;
        locItem.isLocal = true;
       
        localData.locations.push(locItem);
       
        console.log("new location item " + JSON.stringify(locItem));
        CreateDefaultLocationMarker(locItem);
        SaveLocalData();
        if (triggerAudioController) {
            // console.log("hit with locationTags " + lastRaycastHitObject.userData.locationData.locationTags);
            triggerAudioController.playTriggerAudioWithTags("spawn");
        }
    } else if (event.details.eventType == "snap") {
        console.log("tryna snap to "+ event.details.filename);
    } else if (event.details.eventType == "GoToNext") {
        console.log("tryna goto "+ event.details);
        if (pointsOfInterest.length && player) {
           
            if (poiIndex < pointsOfInterest.length) {
                console.log("tryna GoToNext location " + poiIndex + " of " + pointsOfInterest.length + " = " + JSON.stringify(pointsOfInterest[poiIndex]));
                // player.updateMatrix();
                // TogglePhysics(false);
                // player.position.set(pointsOfInterest[poiIndex].x, pointsOfInterest[poiIndex].y, pointsOfInterest[poiIndex].z);
                // player.updateMatrix();
                // Animations
                PauseControls (true);
                 poiIndex++;
                 const animData = {keytype: "Player Lerp", endpos: pointsOfInterest[poiIndex]}
                 Animations(animData);
                //  TogglePhysics(true);
                // footerTextEl.innerHTML = pointsOfInterest[poiIndex].name;
                
            } else {
                poiIndex = 0;
                console.log("tryna GoToNext location " + poiIndex + " of " + pointsOfInterest.length + " = " + JSON.stringify(pointsOfInterest[poiIndex]));
                // player.updateMatrix();
                // TogglePhysics(false);
                // player.position.set(pointsOfInterest[poiIndex].x, pointsOfInterest[poiIndex].y, pointsOfInterest[poiIndex].z);
                // player.updateMatrix();
                PauseControls (true);
                     const animData = {keytype: "Player Lerp", endpos: pointsOfInterest[poiIndex]}
                 Animations(animData);
                poiIndex++;
                // TogglePhysics(true);
                // footerTextEl.innerHTML = pointsOfInterest[poiIndex].name;
            }
            
        }
    }
}

export async function InitLocations() {
    eventEl.addEventListener('data-event', LocalDataEvent);

    let modelsDataEl = document.getElementById('modelsData'); //"simple" entities, static or basic interaction
    if (modelsDataEl) {
        const theModelsData = modelsDataEl.getAttribute('data-models');
        modelsData = JSON.parse(atob(theModelsData));
        // console.log("modelsData " + JSON.stringify(modelsData));
    }

    let objexDataEl = document.getElementById('objexData'); //"complex" entities, with possible actions/behavior e.g. characters
    if (objexDataEl) {
        const theObjexData = objexDataEl.getAttribute('data-objex');
        objexData = JSON.parse(atob(theObjexData));
        console.log("objexData array length" + objexData.length);
    }

    let locationDataEl = document.getElementById('locationData'); //locations have ids, types, can have models and objects assigned
    if (locationDataEl) {
        const theLocationData = locationDataEl.getAttribute('data-locations');

        locationData = JSON.parse(atob(theLocationData));
        SetSceneLocations(locationData);

        // if (settings.sceneTags.includes("allow mods")) {
        //     localData.locations = locationData;
        // }
        
        // console.log("locationData " + JSON.stringify(locationData));
        
        (async () => {
            try { 
                for (let i = 0; i < locationData.length; i++) {

                    locations[locationData[i].timestamp] = locationData[i]; //cook an object instead of array for faster lookups by timestamp
                    
                    if (locationData[i].markerType != "none" && locationData[i].modelID && !locationData[i].modelID.includes("primitive") && locationData[i].modelID != "none") {
                        let model;
                        
                            for (let m = 0; m < modelsData.length; m++) { //spin through imported models to match
                                if (locationData[i].modelID == modelsData[m]._id) {
                                    locationData[i].isHidden = false;
                                    
                                    console.log("gotsa location model! " +modelsData[m].modelURL);
                                    if (modelsData[m].item_type == "splat") {
                                        // console.log("GOTSA SPLAT - UNSUPPORTED IN THIS ROUTE! " + modelsData[m].name);
                                       
                                        console.log("GOTSA SPLAT! " + modelsData[m].name);
                                        let splat = {};
                                        splat.url = modelsData[m].modelURL;
                                        splat.locationData = locationData[i];
                                        splatObjex.push(splat);
                                        
                                                                            
                                    } else {
                                                                    
                                        if (locationData[i].eventData && locationData[i].eventData.includes("instance") ) { // use instancing to make a bunch and scatter
                                            // console.log("tryna instance model " + locationData[i].name);
                                            let instancedModel = {};
                                            const originalModel = await LoadModel(modelsData[m].modelURL);

                                            // const countsplit = locationData[i].eventData.split("~");
                                            // const count = countsplit[1];
                                            instancedModel.model = originalModel.scene;
                                            instancedModel.locationData = locationData[i];
                                            instancedModel.modelData = modelsData[m];
                                            // instancedModel.position.set(0,-100,0);
                                            // instancedModel.scale = locationData[i].yscale ? locationData[i].yscale : 1;
                                            // instancedModel.count = count;
                                            if (locationData[i].objectID) { // add object data if present  
                                                for (let o = 0; o < objexData.length; o++) { //spin through imported models to match
                                                    if (locationData[i].objectID == objexData[o]._id) {
                                                        locationData[i].objectData = objexData[o];
                                                    }
                                                }
                                            }
                                            instancedModels.push(instancedModel);

                                            console.log("instancedModels length " + instancedModels.length);
                                            originalModel.scene.visible = false;
                                            scene.remove(originalModel.scene);  //don't need the reference model

                                            
                                                                                
                                        } else { // regular meshes
                                            let isActive = false;             

                                            if (locationData[i].locationTags && locationData[i].locationTags.includes("active")) {
                                                isActive = true;
                                            } 
                                            
                                            if (locationData[i].markerType == "gate") {
                                                GetAvailableScenesData();
                                                isActive = true;
                                            }
                                            const modelData = await LoadLocationModel(modelsData[m].modelURL, locationData[i], isActive);
                                            model = modelData.model;
                                            console.log("model loaded " + modelsData[m]._id + " tryna set pos at " + locationData[i].x + " " + locationData[i].y + " " + locationData[i].z);
                                            model.userData = {};
                                            model.userData.locationData = locationData[i];
                                            const animations = modelData.animations;
                                            if (locationData[i].locationTags && locationData[i].locationTags.includes("hide") ) {
                                            
                                                locationData[i].isHidden = true;
                                                model.visible = false;
                                                // console.log("tryna hide model " + child.name);
                                            }															

                                            if (locationData[i].markerType == "brownian motion") {
                                                const meshMover = new MeshMover(model); 
                                                movingMeshes.push(meshMover);
                                            }

                                            if (locationData[i].locationTags && locationData[i].locationTags.includes("lookat") ) {
                                                lookAtCameraObjects.push(model);
                                            }
                                            model.name = locationData[i].timestamp;
                                            
                                            scene.add(model);
                                            if (locationData[i].markerType == "video") {
                                                model.name = "videoLocationModel_" + locationData[i].timestamp;
                                                // console.log("tryna set player " + model.name);
                                                activeObjex.push(model);
                                                InitLocationModelVideo(model, locationData[i]);
                                            }
                                            if (locationData[i].markerType == "character") {
                                                activeObjex.push(model);
                                                 
                                                const geometry = new THREE.CapsuleGeometry( .25, .5, 4, 8, 1 );
                                                const material = new THREE.MeshBasicMaterial( { color: 0x00ff00, wireframe: true } );
                                                const physicsColliderMesh = new THREE.Mesh( geometry, material );
                                                model.add(physicsColliderMesh);
                                               
                                                // const xscale = locationData[i].xscale ? parseFloat(locationData[i].xscale) : 1;
                                                // const yscale = locationData[i].yscale ? parseFloat(locationData[i].yscale) : 1;
                                                // const zscale = locationData[i].zscale ? parseFloat(locationData[i].zscale) : 1;
                                                const random = clamp(Math.random() * 2, .75, 1.25);
                                                console.log("gotsa character model, not object " + locationData[i].name );
                                              
                                                model.position.set(locationData[i].x, locationData[i].y, locationData[i].z);
                                                // model.scale.set(xscale * random, yscale * random, zscale * random);
                                                physicsColliderMesh.layers.enable(0);
                                                if (showDebug) {
                                                    physicsColliderMesh.visible = true;
                                                } else {
                                                    physicsColliderMesh.visible = false;
                                                }
                                                physicsColliderMesh.userData.locationData = locationData[i];
                                                
                                                model.userData.isNavAgent = true;
                                                // parent.name = "navagent";
                                               

                                                await CreateNPCAgent(false, model, animations, 0, locationData[i], null, null,1, false);
                                                // kinematicAgentMeshes.push(physicsColliderMesh); //load later after settledown
                                                
                                            }                       

                                        }

                                        break; //only match one model per location!?
                                    }
                                }
                            }
                        // }
                        // } else 

                    
                    } else {
                        CreateDefaultLocationMarker(locationData[i]); //use primitive or default models
                        
                        if (locationData[i].markerType == "navmesh") {
                            createDefaultNavmesh(locationData[i]);
                        }
                        if (locationData[i].markerType == "surface") {
                            createDefaultSurface(locationData[i]);
                        }
                        if (locationData[i].markerType == "player") {
                            console.log("playerposition " + JSON.stringify(locationData[i]));
                            playerPosition = locationData[i];
                            SetPlayerLocation(locationData[i]);
                        }
                        if (locationData[i].markerType == "collider") {
                            // createDefaultCollider(locationData[i]);
                            let staticObject = {};
                            const geo = new THREE.PlaneGeometry(locationData[i].xscale, locationData[i].zscale, 10, 10);
                            const material = new THREE.MeshStandardMaterial( { color: 'blue', wireframe: true } );
                            const mesh = new THREE.Mesh(geo,material);
                             scene.add(mesh);
                            staticObject.mesh = mesh;
                            mesh.rotation.x = -Math.PI / 2;
                            mesh.position.set(locationData[i].x, locationData[i].z, locationData[i].z);
                            staticObject.locationData = locationData[i];
                            // staticObject.isHidden = locationData.locationTags && locationData.locationTags.includes("hide");
                            staticObject.isHidden = true;
                            console.log("gotsa static collider object ishidden " + staticObject.isHidden);
                            //
                            // mesh.visible = false;
                            staticObjex.push(staticObject);
                        }

                        
                    }
                    // if ((locationData[i].markerType == "object" || locationData[i].markerType == "character") && locationData[i].objectID) { // objects can have (rigged) models, and actions, which can summon other objects with models and actions.  should be object type only?
                    if (locationData[i].objectID) { //e.e
                        for (let o = 0; o < objexData.length; o++) { //spin through imported models to match
                            if (locationData[i].objectID == objexData[o]._id) {
                                // locationData[i].isHidden = false;
                                
                                console.log("gotsa location objectID! " + objexData[o]._id +" looking for " + objexData[o].modelID);

                                if (objexData[o].modelID) {
                                    for (let m = 0; m < modelsData.length; m++) { //spin through imported models to match - model deps/urls should have been added to the response serverside
                                        // console.log(modelsData[m]._id + " vs " + objexData[o].modelID );
                                        if (modelsData[m]._id == objexData[o].modelID) {
                                            console.log("gotsa location object modelID " + modelsData[m].modelURL);
                                            const locData = {};
                                            locData.locationData = locationData[i];
                                            locData.modelData = modelsData[m];
                                            locData.objectData = objexData[o]; //add the object data to the thing
                                            // const model = await LoadLocationModel(modelsData[m].modelURL, locData, true);

                                            locationObjex.push(locData);
                                            
                                           
                                        }
                                    }
                                }

                            } else {
                                //  const locData = {};
                                // locData.locationData = locationData[i];
                                // locData.objectData = objexData[o]; 
                                // locData.modelData = {};
                                // console.log("objectData is "+ JSON.stringify(objexData[o]));
                                // locData.modelData.modelID = locData.objectData.modelID;
                                // locData.modelData.modelURL = locData.objectData.modelURL;

                                // locationObjex.push(locData);
                            }
                        }
                    }
                    // console.log("locationData " + i + " of "  + locationData.length);
                }
                // console.log("looking for Surface with models " + instancedModels.length);
                
            } catch (e) {
                console.error("ERROR LOADING GLTF! " + e);
            } finally {
                console.log("locationObjex loaded! " + locations);
                if (navmesh) {
                    await InitPathfinding(); //creates agents and scatters them on navmesh, then adds kinematic rigidbodies
                    // AssignModelsToAgents();
                }
                

                await InitSystems();
                // LoadLocalMods();
               
                
                allSceneObjex = [...groundObjex, ...activeObjex];
                
            }
        })();
        
    }

} //end InitLocaitons

function getObjectsByPartialName(parent, partialName) {
  const results = [];
  
  parent.traverse((child) => {
        if (typeof child.name === 'string' && child.name.includes('your_partial_name')) {
        results.push(child);
    }
    // if (child.name && child.name.includes(partialName)) {
      
    // }
  });
  
  return results;
}

function LocalDataEvent (event) { //hrm, here or elsewhere?
    if (event.details.type == "idbloaded" ) {
        console.log("localData is ready");
        localDataReady = true;
        LoadLocalMods();
    } 
    if (event.details.type == "clearLocalData" ) {
        //html 
        const htmlstring = "<h4>Cloud mods will override on your local mods!</h4>" +
                    
                    "<button id=\x22popup_cancelButton\x22 class=\x22hicCancelButton\x22>Cancel</button> <button id=\x22popup_yesButton\x22 data-type=\x22clearLocalSceneData\x22 class=\x22yesButton\x22>OK</button>";
                    // ShowHTMLPopup(null, avatarHtmlString, null, null, null);
                    ShowHTMLPopup(event, htmlstring, null, null, null);
    }
}

export function LoadLocalMods(event) {
    if (localDataReady && mods && mods.locations && mods.locations.length) {
        console.log("looking for location localMods + " + mods.locations.length);
        for (let i = 0; i < mods.locations.length; i++) {
            console.log("Looking for localmod for object3D named " + mods.locations[i].timestamp + " markertype " + mods.locations[i].markerType);
            let foundObject = scene.getObjectByName(mods.locations[i].timestamp);
            if (!foundObject) {
                const foundObjex = getObjectsByPartialName(scene, mods.locations[i].timestamp);
                console.log("localMod found " + foundObjex.length + " objex with timestamp " + mods.locations[i].timestamp  + " markerType " + mods.locations[i].markerType);
                foundObject = foundObjex[0];
            }

            if (foundObject) {
                // Object was found, you can modify it here
                // foundObject.material.color.set(0xff0000);
                console.log("markerType " + mods.locations[i].markerType + " localmod found, tryna set position " + mods.locations[i].x + " " +  mods.locations[i].y + " " +  mods.locations[i].z )
                foundObject.position.set(mods.locations[i].x, mods.locations[i].y, mods.locations[i].z );
                foundObject.rotation.set(mods.locations[i].eulerx, mods.locations[i].eulery, mods.locations[i].eulerz );
                foundObject.scale.set(mods.locations[i].xscale, mods.locations[i].yscale, mods.locations[i].zscale );
            } else {
                console.log("localmod Object not found, must be new localdata markerType " + mods.locations[i].markerType);
                CreateDefaultLocationMarker(mods.locations[i]); //prims only
            }
        }
    } else {
        console.log("no localmods or not ready");
    }
}
// export async function LoadLocationObject (objectData) {
//      return modelData = await LoadModel(objectData.modelData.modelURL);
            
// }

const clamp = (num, min, max) => Math.min(Math.max(num, min), max);

export async function LoadLocationObjex() { // wait to load these, might need navagent etc
    if (locationObjex.length) {
        for (let i = 0; i < locationObjex.length; i++) {


            if (!locationObjex[i].locationData) {
                continue;
            }

            if (locationObjex[i].locationData.markerType == "none") {
                continue;
            }
 //+ JSON.stringify(locationObjex[i]));

            // const modelData = await LoadLocationModel(locationObjex[i].modelData.modelURL, locationObjex[i].locationData);
            const modelData = await LoadModel(locationObjex[i].modelData.modelURL);
            
            const model = modelData.scene;
            model.userData.locationData = locationObjex[i].locationData;
            model.userData.objectData = locationObjex[i].objectData;
            model.castShadow = true;
            model.receiveShadow = true;
            const animations = modelData.animations;
            let count = 1;
            let sceneObjectID = locationObjex[i].locationData.timestamp + "_" + Date.now();
            model.userData.sceneObjectID = sceneObjectID;

            console.log("gotsa location object " + locationObjex[i].locationData.name + " sceneObjectID" + sceneObjectID);

            if (locationObjex[i].locationData.eventData && locationObjex[i].locationData.eventData.includes("scatter")) { //scatter, not instancing, but cloning multiples
                if (locationObjex[i].locationData.eventData.includes("~")) {
                    count = parseFloat(locationObjex[i].locationData.eventData.split("~")[1]);
                }
            }
            // console.log("count is " + count);

            if (locationObjex[i].locationData.markerType == "character") {
                await navmesh != null;
                await pathfinding != null;

                  const geometry = new THREE.CapsuleGeometry( .25, .5, 4, 8, 1 );
                const material = new THREE.MeshBasicMaterial( { color: 0x00ff00, wireframe: true } );
                animationData[locationData[i].timestamp] = animations;

                for (let z = 0; z < count; z++) {
                    console.log("tryna clone a character mesh " + z);
                   
                    let clonedModel;
                    if (animations && animations.length) {
                        clonedModel = SkeletonUtils.clone(model); // normal clone/copy doesn't work
                    } else {
                        clonedModel = model.clone();
                    }
                    sceneObjectID = locationObjex[i].locationData.timestamp + "_" + z.toString() + "_" + Date.now();
                    locationObjex[i].objectData.sceneObjectID = sceneObjectID;
                    clonedModel.name = sceneObjectID;
                    
                    // const pos = randomNavmeshPoint();
                    clonedModel.castShadow = true;
                    clonedModel.receiveShadow = true;
                    
                    clonedModel.userData.locationData = locationObjex[i].locationData;
                    clonedModel.userData.objectData = locationObjex[i].objectData;
                    clonedModel.userData.sceneObjectID = sceneObjectID;

                    clonedModel.traverse(function (child) { 
                        if (child.isMesh) {
                            child.userData.name = sceneObjectID;
                            child.userData.locationData = locationObjex[i].locationData;
                            child.userData.objectData = locationObjex[i].objectData;

                            child.userData.sceneObjectID = sceneObjectID;
                               child.castShadow = true;
                            child.receiveShadow = true;
                        }
                    });

                  
                    const physicsColliderMesh = new THREE.Mesh( geometry, material );
                    clonedModel.add(physicsColliderMesh);
                    // const parent = new THREE.Mesh( geometry, material );
                    // scene.add(parent);
                    // parent.userData.locationData = locationObjex[i].locationData;
                    // parent.userData.objectData = locationObjex[i].objectData;
                    // parent.add(clonedModel);
                    const xscale = locationObjex[i].locationData.xscale ? parseFloat(locationObjex[i].locationData.xscale) : 1;
                    const yscale = locationObjex[i].locationData.yscale ? parseFloat(locationObjex[i].locationData.yscale) : 1;
                    const zscale = locationObjex[i].locationData.zscale ? parseFloat(locationObjex[i].locationData.zscale) : 1;
                    const random = clamp(Math.random() * 2, .75, 1.25);
                    console.log("tryna scale sceneObjectID " + sceneObjectID + "  " + xscale + " " + yscale + " " + zscale);



                    const randomPoint = randomNavmeshPoint();
                        // if (randomPoint) {
                    const randomX = randomPoint.x;
                    const randomY = randomPoint.y;
                    const randomZ = randomPoint.z;
                    clonedModel.position.set(randomX, randomY, randomZ);

                    
                    clonedModel.scale.set(xscale * random, yscale * random, zscale * random);
                    scene.add(clonedModel);
                    activeObjex.push(clonedModel);
                    // activeObjex.push(parent);

                    physicsColliderMesh.layers.enable(0);
                    if (!showDebug) {
                        physicsColliderMesh.visible = false;
                    }
                    physicsColliderMesh.userData.locationData = locationObjex[i].locationData;
                    physicsColliderMesh.userData.objectData = locationObjex[i].objectData;
                    physicsColliderMesh.userData.sceneObjectID = sceneObjectID;
                    locationObjex[i].objectData.isNavAgent = true;
                    // parent.name = "navagent";
                    // await CreateNPCAgent(parent, clonedModel, animations, z.toString(), locationObjex[i].locationData);
                    const sceneObject = new SceneObject(clonedModel, locationObjex[i].objectData, locationObjex[i].locationData, false, null, true);
                    // const sceneObjectInstance = {sceneObjectID : sceneObject};
                    // sceneObjects.push(sceneObjectInstance);
                    sceneObjects[sceneObjectID] = sceneObject;
                    locationObjex[i].objectData.sceneObjectID  = sceneObjectID;
                        // const sceneObjectInstance = {sceneObjectID : sceneObject};
                        // sceneObjects.push(sceneObject);
                    // sceneObjectInstance.

                    await CreateNPCAgent(false, clonedModel, animations, z.toString(), locationObjex[i].locationData, locationObjex[i].objectData, sceneObjectID);
                    kinematicAgentMeshes.push(physicsColliderMesh); //load later after settledown

                    // const body = await getModelKinematicBody(physicsColliderMesh, locationObjex[i].locationData, locationObjex[i].objectData); //pass the index too
                    // kinematicBodies.push(body);
                }
            
            } else {
                if (count != 1) {
                    await pathfinding;
                    for (let zm = 0; zm < count; zm++) {
                        console.log("tryna place an object " + zm + " " + locationObjex[i].locationData.name + " " + locationObjex[i].modelData.modelURL);
                        //     }
                        // } else {
                        const clonedObject = model.clone();
                        const sceneObjectID = locationObjex[i].locationData.timestamp + "_" + zm.toString() + "_" + Math.floor(Date.now()/1000);
                        locationObjex[i].objectData.sceneObjectID = sceneObjectID;

                        let randomX, randomY, randomZ;

                        //initial clone positions
                        const randomPoint = randomNavmeshPoint();
                        if (randomPoint) {
                            randomX = randomPoint.x;
                            randomY = randomPoint.y;
                            randomZ = randomPoint.z;
                        } else { //navmesh is absent or not ready
                            randomX = (Math.random() - 0.5) * 100;
                            randomZ = (Math.random() - 0.5) * 100;
                            randomY = .5;
                        }
                       
                        clonedObject.scale.set(1,1,1);
                        clonedObject.position.set(randomX,randomY,randomZ);
                        clonedObject.name = locationObjex[i].locationData.timestamp;
                        scene.add(clonedObject);
                        clonedObject.visible = true;
                         clonedObject.castShadow = true;
                        clonedObject.receiveShadow = true;
                        activeObjex.push(clonedObject);
                        clonedObject.userData.sceneObjectID = sceneObjectID;
                        clonedObject.userData.locationData = locationObjex[i].locationData;
                        clonedObject.traverse(function (child) { 
                        if (child.isMesh) {
                            child.userData.locationData = locationObjex[i].locationData;
                            child.userData.objectData = locationObjex[i].objectData;
                              child.userData.objectData.sceneObjectID = sceneObjectID.toString();
                            child.userData.sceneObjectID = sceneObjectID.toString();
                            child.castShadow = true;
                            child.receiveShadow = true;
                            // activeObjex.push(child);
                            // child.envMapIntensity = 2;
                            }
                        });
                        console.log("tryna place an object " + zm + " sceneObjectID " + sceneObjectID);
                        const sceneObject = new SceneObject(clonedObject, locationObjex[i].objectData, locationObjex[i].locationData, false, null, true);
                        sceneObjects[sceneObjectID.toString()] = sceneObject;
                        
                        // const sceneObjectInstance = {sceneObjectID : sceneObject};
                        // sceneObjects.push(sceneObject);
                    }
                } else {
                    // const clonedObject = model.clone();
                    console.log(locationObjex[i].locationData.xscale + " scale loading single object " + locationObjex[i].objectData.name +  " " + locationObjex[i].locationData.x + " " + locationObjex[i].locationData.y + " " +locationObjex[i].locationData.z);
                    const sceneObjectID = locationObjex[i].locationData.timestamp;
                    locationObjex[i].objectData.sceneObjectID = sceneObjectID;
                    let modelscale = 1;
                    if (locationObjex[i].locationData.yscale) {
                        modelscale = locationObjex[i].locationData.yscale;
                    }
                    model.scale.set(modelscale,modelscale,modelscale);
                    model.position.set(locationObjex[i].locationData.x,locationObjex[i].locationData.y,locationObjex[i].locationData.z);
                   
                    model.castShadow = true;
                    model.receiveShadow = true;
                    model.visible = true;
                    model.userData.sceneObjectID = sceneObjectID;
                    model.userData.locationData = locationObjex[i].locationData;
                    model.name = locationObjex[i].locationData.timestamp;
                    activeObjex.push(model);
                    model.traverse(function (child) { 
                    if (child.isMesh) {
                        child.userData.locationData = locationObjex[i].locationData;
                        child.userData.objectData = locationObjex[i].objectData;
                        child.userData.objectData.sceneObjectID = sceneObjectID;
                        child.userData.sceneObjectID = sceneObjectID;
                        //  activeObjex.push(child);
                        // child.name = locationObjex[i].locationData.timestamp;
                        }
                    });
                    const sceneObject = new SceneObject(model, locationObjex[i].objectData, locationObjex[i].locationData, false, null, false);
                    sceneObjects[sceneObjectID.toString()] = sceneObject;
                    scene.add(model);

                    if (locationObjex[i].objectData.objtype == "Vehicle") {
                        if (locationObjex[i].locationData.locationTags && locationObjex[i].locationData.locationTags.includes("equipped")) {
                            console.log("equipping a vehicle!~");
                            viewportPlaceholder.add(model);

                            model.rotation.y = Math.PI;
                            model.position.z = -2;
                            model.position.y = locationObjex[i].objectData.yPosFudge;
                            if (locationObjex[i].objectData.colliderScale) {
                                model.scale.set(locationObjex[i].objectData.colliderScale, locationObjex[i].objectData.colliderScale, locationObjex[i].objectData.colliderScale);
                            }
                            
                        }
                     }
                    // sceneObjectsArray.push(locationObjex[i].data)
                        // const sceneObjectInstance = {sceneObjectID : sceneObject};
                        // sceneObjects.push(sceneObject);
                }
            }
        }
    }
}

export async function LoadAndDropSingleObject (oData, locationData) { //eg stuff that has been dropped by users into the sceneInventory

    try {
    const sceneObjectID = oData._id + "_so_" +  Math.floor(Date.now()/1000);
    // objectData.sceneObjectID = sceneObjectID;

    console.log("tryna LoadAndDropSingleObject " + oData.name);
    let matchedObject = oData;
     

    // for (let i = 0; i < locationObjex.length; i++) {
    //     if (oData.objectID == locationObjex[i]._id) {
    //         matchedObject = locationObjex[i];
    //     }
    // }

    if (matchedObject) {
        // console.log("matched inventory to location object " + JSON.stringify(matchedObject));
        matchedObject.sceneObjectID = sceneObjectID;
        // matchedObject.userData.sceneObjectID = sceneObjectID;
        const modelData = await LoadModel(matchedObject.modelURL);        
        const model = modelData.scene;
        model.userData.locationData = locationData;
        model.userData.objectData = matchedObject;
        const animations = modelData.animations;
        // model.scale.set(objectData.locationData.xscale,objectData.locationData.yscale,objectData.locationData.zscale);
        // model.position.set(objectData.locationData.x,objectData.locationData.y,objectData.locationData.z);
        
        model.visible = true;
        activeObjex.push(model);
        model.traverse(function (child) { 
        if (child.isMesh) {
            child.userData.locationData = locationData;
            child.userData.objectData = matchedObject;
            child.userData.sceneObjectID = sceneObjectID;
            }
        });

        // const worldPosition = new THREE.Vector3();
        // viewportPlaceholder.getWorldPosition(worldPosition);
        model.position.set(locationData.x, locationData.y, locationData.z);
        const sceneObject = new SceneObject(model, matchedObject, locationData, false, null, false);
        sceneObjects[sceneObjectID] = sceneObject;
        scene.add(model);
    }
    } catch (e) {
        console.log("error tryna LoadAndDropSingleObject " + e);    
    }
}

async function LoadLocationModel (url, locationData, isActive) {

    let model;
    let animations;
    if (!url) { //i.e. it's a primitive, not gltf
        // console.log("no model url " + locationData.modelID);
        
        const xscale = locationData.xscale ? locationData.xscale * .1 : 1;
        const yscale = locationData.yscale ? locationData.yscale * .1 : 1;
        const zscale = locationData.zscale ? locationData.zscale * .1 : 1;

        let transparentMat = true;
        if (locationData.eventData && locationData.eventData.includes("instance")) {
            // transparentMat = false;
        } 
        if (locationData.modelID.includes("sphere")) {
            // console.log("gotsa sphere primitive");
            const geometry = new THREE.SphereGeometry(yscale,16,16);
            // const material = new THREE.NodeMaterial();
            const material = new THREE.MeshStandardNodeMaterial({
                metalness: 0.5,
                roughness: 0.25,
                transparent: true,
                opacity:.5
            });
            // material.colorNode = range(new THREE.Color(0x000000), new THREE.Color(0xffffff));
            // material.colorNode = color(0xffffff);
            // material.roughnessNode = float(0.2); 
            model = new THREE.Mesh(geometry, material);
        } else if (locationData.modelID.includes("cube")) {
            const geometry = new THREE.BoxGeometry(xscale, yscale, xscale, 16,16);
            const material = new THREE.NodeMaterial({color: 'red', transparent: transparentMat, opacity: .5});
            model = new THREE.Mesh(geometry, material);
        } else if (locationData.modelID.includes("capsule")) {
            const geometry = new THREE.CapsuleGeometry( 1, 1, 4, 8, 1 );
            const material = new THREE.MeshBasicMaterial( { color: 0x00ff00 } );
            model = new THREE.Mesh( geometry, material );
        } else if (locationData.modelID.includes("cylinder")) {
            const geometry = new THREE.CylinderGeometry( xscale, yscale, xscale, 20, 24 );
            const material = new THREE.MeshBasicMaterial( { color: 0xffff00, side: THREE.DoubleSide } );
            model = new THREE.Mesh( geometry, material );
        } else if (locationData.modelID.includes("plane")) {
            const geometry = new THREE.PlaneGeometry( xscale, yscale );
            const material = new THREE.MeshBasicMaterial( { color: 0xffff00, side: THREE.DoubleSide } );
            model = new THREE.Mesh( geometry, material );
        } else if (locationData.modelID.includes("torus")) {
        
        }

        if (model) {

            model.position.set(parseFloat(locationData.x),parseFloat(locationData.y),parseFloat(locationData.z));
            const xscale = locationData.xscale ? locationData.xscale : 1;
            const yscale = locationData.yscale ? locationData.yscale : 1;
            const zscale = locationData.zscale ? locationData.zscale : 1;

            const eulerx = locationData.eulerx ? locationData.eulerx : 0;
            const eulery = locationData.eulery ? locationData.eulery : 0;
            const eulerz = locationData.eulerz ? locationData.eulerz : 0;

            model.rotation.x = eulerx;
            model.rotation.y = eulery;
            model.rotation.z = eulerz;

            model.scale.set(xscale,yscale,zscale);

            if (locationData.locationTags && locationData.locationTags.includes("hide")) {
                model.visible = false;
            }
            
            if (locationData.timestamp != undefined) {
                model.name = locationData.timestamp;
                model.userData.timestamp = locationData.timestamp;
            } else {
                model.name = "model_" + Date.now();
                model.userData.name = "model_" + Date.now();
                model.userData.timestamp = Date.now();
            }
            if (locationData.locationTags && (locationData.locationTags.includes("beat") || locationData.locationTags.includes("beatme"))) {
                console.log("gotsa beatable!");
                const options = {};
                options.type = "uscale";
                options.mesh = model;
                const beatableModel = new Beatable(options);
                beatables.push(beatableModel);
            }
        // model.layers.set(1);
            model.userData.locationData = locationData;
            if (locationData.eventData.includes("instance")) {
                let instancedModel = {};

                instancedModel.model = model;
                instancedModel.locationData = locationData;
                instancedModel.modelData = null;
                instancedModel.scale = yscale;
                instancedModel.castShadow = true;
                instancedModel.receiveShadow = true;

                instancedModels.push(instancedModel);
                console.log("instancedModels length " + instancedModels.length);
            }
            
        }
    } else { 
        console.log("tryna fetch model " + url)
        const gltf = await LoadModel(url);
        model = gltf.scene;
        animations = gltf.animations;
        model.userData.locationData = locationData;
        if (locationData.eventData.includes("instance")) {
            let instancedModel = {};

            instancedModel.model = model;
            instancedModel.locationData = locationData;
            instancedModel.modelData = null;
            instancedModel.scale = yscale;
            instancedModel.castShadow = true;
            instancedModel.receiveShadow = true;

            instancedModels.push(instancedModel);
            console.log("instancedModels length " + instancedModels.length);
        }
        if (locationData.markerType == "mailbox") {
            isActive = true;
        }

    }

    if (model) {
   
        console.log("gotsa location model !" + JSON.stringify(locationData) + " " + isActive);
        model.position.set(parseFloat(locationData.x),parseFloat(locationData.y),parseFloat(locationData.z));
        const xscale = locationData.xscale ? locationData.xscale : 1;
        const yscale = locationData.yscale ? locationData.yscale : 1;
        const zscale = locationData.zscale ? locationData.zscale : 1;

        const eulerx = locationData.eulerx ? locationData.eulerx : 0;
        const eulery = locationData.eulery ? locationData.eulery : 0;
        const eulerz = locationData.eulerz ? locationData.eulerz : 0;

        model.rotation.x = eulerx;
        model.rotation.y = eulery;
        model.rotation.z = eulerz;

        model.scale.set(xscale,yscale,zscale);

            // model.scale.set(20,20,20);

            if (locationData.timestamp != undefined) {
                model.name = locationData.timestamp;
                model.userData.timestamp = locationData.timestamp;
            } else {
                model.name = "model_" + Date.now();
                model.userData.name = "model_" + Date.now();
                model.userData.timestamp = Date.now();
            }
        // model.layers.set(1);
        model.userData.locationData = locationData;


        
        model.castShadow = true;
        model.receiveShadow = true;
        // if (locationData.locationTags.includes("active")) {
            // activeObjex.push(model);
        // } 
        
        model.updateMatrixWorld(true);
        if (locationData.locationTags && (locationData.locationTags.includes("beat") || locationData.locationTags.includes("beatme"))) {
            console.log("gotsa beatable!");
            const options = {};
            options.type = "uscale";
            options.mesh = model;
            const beatableModel = new Beatable(options);
            beatables.push(beatableModel);
        }
        if (locationData.locationTags && locationData.locationTags.includes("billboard")) {
            lookAtCameraObjects.push(model);
        }

        if (locationData.markerType == "gate") {
            const triggerBody = getTriggerBody(model, locationData);
            staticBodies.push(triggerBody);
            // model.material.color = "orange";
            console.log("adding gate trigger to model " + locationData.name);
        }

        model.traverse(function (child) {
           
            const worldPos = new THREE.Vector3();
            let noEnv = false;
            if (child.name  && child.name != undefined && typeof child.name === 'string') {
                const name = child.name.toString();
                
                // console.log("child.name is " + name);
                if (name.includes("point_light")) {
                    
                    child.getWorldPosition(worldPos);
                    console.log("point light is " + name + " position " + JSON.stringify(worldPos));
                    let locationData = {};
                    
                    locationData.yscale = 1; //hrm
                    locationData.x = worldPos.x;
                    locationData.y = worldPos.y;
                    locationData.z = worldPos.z;
                    locationData.color = "yellow";
                    CreatePointLight(locationData, null);
                    
                } else if (name.includes("spot_light")) {
                    
                    child.getWorldPosition(worldPos);
                    console.log("spot light is " + name + " position " + JSON.stringify(worldPos));
                    let locationData = {};
                    
                    locationData.yscale = 1; //hrm
                    locationData.x = worldPos.x;
                    locationData.y = worldPos.y;
                    locationData.z = worldPos.z;
                    locationData.color = "yellow";
                    CreateSpotLight(locationData, null, child.children[0]);
                    
                } else if (name.includes("picture_place")) {
                      child.getWorldPosition(worldPos);
                    console.log('gotsa pic place with media id ' + locationData.mediaID + " groupID " + locationData.groupID);
                    const fInstance = locationData.groupID + "_" + Date.now();
                    const picPlace = {};
                    picPlace.groupID = locationData.groupID;
                    picPlace.mediaID = locationData.mediaID;
                    picPlace.position = worldPos;
                    picPlace.instanceID = fInstance;

                    const worldQuaternion = new THREE.Quaternion();

                    // 2. Force Three.js to calculate up-to-date world matrices 
                    // (Crucial if you are doing this outside of the main render loop)
                    child.updateWorldMatrix(true, false);

                    // 3. Extract the world rotation into your placeholder quaternion
                    child.getWorldQuaternion(worldQuaternion);

                    // 4. Assign the world rotation to your target object
                    // picPlace.quaternion.copy(worldQuaternion);
                    picPlace.rotationQuaternion = worldQuaternion;
                    picPlaces.push(picPlace);
                    // scenePictures[fInstance] = scenePic;
                    // locationData.mediaID
                    // spotTargets.push(child.copy());
                } else if (name.includes("hvid")) {

                    if (settings && settings.sceneTags.includes("webcam")) {
                        child.material = null;
                        noEnv = true;
                        // child.material = PsychNoiseMaterial();
                        // child.material.envMap = null;
                        // child.material.envNode = null;
                        // child.material.roughness = 1;
                        getWebcamVideo(child);
                    } else {
                        if (locationData.locationTags && locationData.locationTags.includes("noise")) {
                            child.material = PsychNoiseMaterial();
                        }
                        // child.material = PsychNoiseMaterial();
                        
                    }
                    
                }


            }

            if (child.isMesh){

                child.userData = {};
                child.userData.locationData = locationData; //
                

                // console.log("loaded mesh with tags " + locationData.locationTags);
                child.userData.locationData = locationData;
                if (locationData.locationTags && locationData.locationTags.includes("hide") ) {
            
                    // child.material = transmat;
                    child.material.transparent = true;
                    child.material.opacity = 0;
                    // locationData.isHidden = true;
                    // console.log("tryna hide model " + child.name);
                } else {
                                                                
                    if (child.material && !noEnv) {

                        child.castShadow = true;
                        child.receiveShadow = true;
                        // console.log("setting scene.environment envmap " + scene.environment );
                        // child.material.roughness = 0.5;
                        // child.material.envMap = scene.environment;
                        // child.material = convertGltfToNodeMaterial(child.material);
                        child.material.envMap = scene.environment;
                        // child.material 
                        // child.material.transparent = true;
                        
                        child.envMapIntensity = 1;
                        child.castShadow = true;	
                        child.receiveShadow = true;

                        
                    }


                    // activeObjex.push(navmesh);


                }
                // if ((isActive || locationData.locationTags.includes("active")) && locationData.markerType != "trigger") {
                if ((isActive || locationData.locationTags.includes("active"))) {
                    activeObjex.push(child);
                }

            
                if (locationData.markerType == "navmesh" ) {
                    // if (settings && settings.sceneTags && settings.sceneTags.includes("navmesh")) {
                        navmesh = child;
                        navmesh.userData.name = "navmesh";
                    
                        groundObjex.push(navmesh);
                    
                } else if (locationData.markerType == "surface" ) {
                    console.log("gotsa ssurface");
                    // if (settings && settings.sceneTags && settings.sceneTags.includes("instancing")) {
                    SetSurface(child);
                        // surface = child;
                        // child.material = transmat;
                        // InitSurface();
                    // }
                }
                if (locationData.eventData.includes("static")) {
                
                    let staticObject = {};
                    staticObject.mesh = child;
                    staticObject.locationData = locationData;
                    staticObject.isHidden = locationData.locationTags && locationData.locationTags.includes("hide");
                    console.log("gotsa static object ishidden " + staticObject.isHidden);
                    staticObjex.push(staticObject);
                } else if  (locationData.eventData.includes("dynamic")) {
                    dynamicObjex.push(model);

                } else {
                    // child.mesh.layers.set(1);
                    // child.mesh.userData = locationData[i];	
                }
                    
                if (child.name  && child.name != undefined && typeof child.name === 'string') {
                    const name = child.name.toString();
                            
                        
                        if (name.includes("navmesh")) { 
                                console.log("gotsa navmesh child of model " + model.name);
                            navmesh = child;
                            navmesh.visible = false;
                            groundObjex.push(navmesh);

                        }
                    }

                if (locationData.markerType == "placeholder" || locationData.markerType == "poi") {
                    const placeholderMat = new THREE.MeshBasicMaterial({color:"yellow", roughness:.2, metalness: .25});
                    child.material = placeholderMat;
                    // child.material.opacity = 1;
                }
                
            } else if (child.isBone && !child.parent.isBone) { //add raycast/collision meshes to root bone(s)
                // const geometry = new THREE.CapsuleGeometry(1, 1, 8, 8); // Base size
                console.log("gotsa bone! " + child);
                // const geometry = new THREE.CylinderGeometry(2, 2, 2, 8, 8); // Base size
                // const material = new THREE.MeshBasicMaterial({ color: 'red' });
                // const mesh = new THREE.Mesh(geometry, material);
                // mesh.material.side = THREE.DoubleSide;

                //     // Position and orient the mesh to span the bone
                // mesh.position.set(0, 0, 0); // Usually at the parent bone
                
                // // if (settings && settings.)
                
                // // Scale mesh based on bone's position vector length
                // const boneLength = child.position.length();
                // if (boneLength > 1) {
                //     mesh.scale.set(1, boneLength, 1);
                //     mesh.position.y = boneLength / 2; // Adjust based on pivot
                // }
                // // mesh.layers.set(1);
                // // Rotate if necessary to match bone direction
                // // mesh.rotation.x = Math.PI / 2;
                // mesh.userData = {};
                // mesh.userData.name = "bone_" + locationData.timestamp;
                // mesh.userData.locationData = locationData;
                // // mesh.userData.objectData = objectData;
                // activeObjex.push(mesh);
                // child.add(mesh);
                // mesh.visible = true;
            } 

        });
        // scene.add(model);
        return {"model" : model, "animations" : animations};
    } else {
        return null;
    }
}

async function CreateDefaultLocationMarker(locationData) { //use default model or primitive

    console.log("tryna load default or primitive " + locationData.modelID + " for " + locationData.markerType);
    let model;
    switch (locationData.markerType) {

        case "model":
            
        if (locationData.modelID &&locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
            model.castShadow = true;
        } 
        if (model) {
            // scene.add(model.model);
            // // model.material.color = "orange";
            // console.log("adding poi! " + model);
        }
        break;

        case "poi":

        let nextbuttonEl = document.getElementById('next_Button');
        let prevbuttonEl = document.getElementById('previous_Button');
        nextbuttonEl.style.visibility = "visible";
        prevbuttonEl.style.visibility = "visible";
         pointsOfInterest.push(locationData);
        if (locationData.modelID &&locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/poi1b.glb', locationData, true);
           
        }
        if (model) {
            scene.add(model.model);
           
            //  model.model.material.transparent = false;
            // model.material.color = "orange";
            console.log("adding poi! " + model);
        }
        break;
        
        case "placeholder":

        // pointsOfInterest.push(locationData);

        if (locationData.modelID &&locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/poi1b.glb', locationData, true);
            if (locationData.locationTags && locationData.locationTags.includes("asteroids")) {
                CreateAsteroidField(locationData);
            }
            if (locationData.locationTags && locationData.locationTags.includes("planet")) {
                const random = Math.random();
                if (locationData.locationTags.includes("Earthlike")) {
                    locationData.planetType = "Earthlike"
                } else if (locationData.locationTags.includes("GasGiant")) {
                    locationData.planetType = "GasGiant"
                } else {
                    if (random > .7) {
                        locationData.planetType = "GasGiant";
                    } else if (random < .5) {
                        locationData.planetType = "Earthlike";
                    } else {
                        // if (locationData)
                        //hrm, locationData.eventdata has object?
                    }
                }
                // locationData.planetType = 
                CreatePlanet(locationData);
            }
            if (locationData.locationTags && locationData.locationTags.includes("solar system")) {
                CreateSolarSystem(locationData);
            }
        }
        if (model) {
            //  model.model.material.transparent = false;
            scene.add(model.model);
            // model.material.color = "orange";
            console.log("adding placeholder! " + model);
        }

        break;

        case "trigger":

        if (locationData.modelID && locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/poi1b.glb', locationData, true);
        }
        if (model) {
            
            
            scene.add(model.model);
            const triggerBody = getTriggerBody(model.model, locationData);
            staticBodies.push(triggerBody);
            // model.material.color = "orange";
            console.log("adding trigger! " + model);
        }
        break;

        case "collider":

        if (locationData.modelID && locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            // model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/poi1b.glb', locationData, true);
        }
        if (model) {
            scene.add(model.model);
            // model.material.color = "orange";
            console.log("adding collider! " + model);
        }
        break;

        case "gate":

        if (locationData.modelID && locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            // locationData.modelID = "primitive_cube";
            model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/gate2.glb', locationData, true);
        }
        if (model) {
            scene.add(model.model);
            GetAvailableScenesData();
            // model.material.color = "orange";
            const triggerBody = getTriggerBody(model.model, locationData);
            staticBodies.push(triggerBody);
            // model.material.color = "orange";
            // console.log("adding trigger! " + model);
            console.log("adding a gate! " + model);
        }
        break;

        case "light":

        if (locationData.modelID && locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            if (locationData.locationTags && locationData.locationTags.includes("show gizmo")) {
                model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/poi1b.glb', locationData, true);
            }
            // locationData.modelID = "primitive_sphere";
            // model = await LoadLocationModel(null, locationData, true);
            // model.material.wireframe = true;
            // model.material.color = "yellow";
        }
        // if (model) {
            CreatePointLight(locationData);
            if (model) {
                scene.add(model.model);
            }
            
            // model.material.color = "orange";
            console.log("adding a light! ");
        // }
        break;

        case "mailbox":

        if (locationData.modelID && locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/mailbox2.glb', locationData, true);
            // locationData.modelID = "primitive_sphere";
            // model = await LoadLocationModel(null, locationData, true);
            // model.material.wireframe = true;
            // model.material.color = "yellow";
        }
         if (model) {
            scene.add(model.model);
          
            console.log("adding a mailbox mesh! " + model.name);
        }
        break;

        case "character":

        if (locationData.modelID && locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/poi1b.glb', locationData, true);
            // locationData.modelID = "primitive_sphere";
            // model = await LoadLocationModel(null, locationData, true);
            // model.material.wireframe = true;
            // model.material.color = "yellow";
        }
         if (model) {
            scene.add(model.model);
          
            console.log("adding a primitive character mesh! " + model.name);
        }
        break;

        case "video":

        if (locationData.modelID && locationData.modelID.includes("primitive")) {
            model = await LoadLocationModel(null, locationData, true);
        } else {
            model = await LoadLocationModel('https://servicemedia.s3.amazonaws.com/assets/models/poi1b.glb', locationData, true);
            // locationData.modelID = "primitive_sphere";
            // model = await LoadLocationModel(null, locationData, true);
            // model.material.wireframe = true;
            // model.material.color = "yellow";
        }
         if (model) {
            scene.add(model.model);
            if (locationData.eventData.includes("webcam")) {
                getWebcamVideo(model.model, locationData);
            }
            console.log("adding a video mesh! " + model.name);
        }
        break;
    }
}

export function EnterSceneGate (eventData) {

    if (eventData != null && eventData != "") {
        console.log("tryna gate with eventData " + eventData);
        if (eventData.toString().toLowerCase().includes("tag")) { //if it's a tag look up matches
        if (eventData.toString().toLowerCase().includes("~")) {
            const tagSplit = eventData.toString().toLowerCase().split("~");
            (async () => { //hrm where to put this?
                try {
                console.log("tryna fetch scenes with tags " + tagSplit[1]);
                const response = await fetch('/scenedata', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                    tags: tagSplit[1]
                    })
                });
                const data = await response.json();
                if (data.short_id) {
                    // let url = "/webxr/" + data.short_id;
                    window.location.href = "/webxr/" + data.short_id;
                    // that.dialogEl.components.mod_dialog.showPanel("Go to " + data.sceneTitle +" ?", "href~"+ url, "gatePass", 5000 );
                } else {
                    console.log("no scenes found with tags " + eventData);
                }
                } catch(error) {
                    console.log(error);
                } 
            })();  
        }
        } else { //if not a tag assume it's a short_id
        console.log("no tags but going to " + eventData);
        window.location.href = "/three/" + eventData;
        // window.location.href = locData.eventData;
        }
        
    } else { //otherwise go to a random domain scene
        console.log("tryna go to random domain scene");
        let ascenesEl = document.getElementById("availableScenesControl");
        if (ascenesEl) {
        let asControl = ascenesEl.components.available_scenes_control; //available scenes in this domain
        if (asControl) {
            let scene = asControl.returnRandomScene();
            let url = "/three/" + scene.sceneKey;
            window.location.href = url; 
            
        }
        }
    }
}
