    import * as THREE from 'three';

    import {scene, timer} from './wgpu_main.mjs';

    import { navmesh, kinematicAgentMeshes } from './wgpu_locations.js';

    import { player, camera } from './wgpu_controls.js';
    
    import { Pathfinding, PathfindingHelper } from 'three-pathfinding';

    import { uniform, sin, mul, add, time } from 'three/tsl';

    import { getKinematicBody, world, getKinematicAgentBodies, agentCount } from './wgpu_physics.js';


    import { settings } from '../../../connect/settings.js';
	import { HTMLText, ThreeDeeText } from './wgpu_ui.js';
    const ZONE = 'myNavmeshZone'; 
    const groupID = 0;
    export let pathfinding, helper;

    export let agents = [];
    export let navAgentInstances = {};
    export let agentParents = [];
    // let agentCount = 20;
    export let agentsAreReady = false;

    export let playerNavAgent;

    // let targetQuaternion;

    import { returnMaterial } from './tsl/tsl_materials.js'
    import { instancedAgentMeshes } from './wgpu_instance.js';
import { sceneExtent } from './wgpu_environment.js';



    let agentInitLocations = [];
    let arrowHelper;
    let assignedIndex = 0;

    export let agentModels = [];


    let lastTime = 0;
    const throttleInterval = 1000 / 30; // 30 FPS
    // import { uniform, sin } from 'three/tsl';
    // let agentIndex = 0;


    export { NavAgent as NavAgent };


    export async function CreateTestAgent (agentIndex, pos) {

        await new Promise(r => setTimeout(r, 0));
        const agentParent = new THREE.Object3D(); //empty
        agentParent.name = "agentParent_" + agentIndex;
        agentParent.position.set(pos.x, pos.y, pos.z);
        // agentParent.add(mesh);
        // mesh.position.set(0,1,0); //offset on parent navagent
        scene.add(agentParent);
            
        const options = {
            object: agentParent,
            nodeRadius: 0.1,
            speed: 2,
            readyToNav: true,
            // app: this,
            name: 'agent_' + agentIndex,
            npc: true
        };

        const agent = new NavAgent( options );
        agents.push(agent);
        ThreeDeeText(agentIndex.toString(), 1, agentParent, null, null, true);
        agentParents.push(agentParent);
        

        // let resp = {}
        // agentMeshes.push(mesh);
        console.log("creating navagent " + agentIndex);
    }

    export async function CreatePlayerAgent (object, pos) { //hrm, not yet...
    

        await new Promise(r => setTimeout(r, 0));
        const agentParent = new THREE.Object3D(); //empty
        agentParent.name = "player_parent";
        agentParent.position.set(object.position.x, object.position.y + 1, object.position.z);
        // agentParent.add(mesh);
        // mesh.position.set(0,1,0); //offset on parent navagent
        
        scene.add(agentParent);
        agentParent.add(object);
            
        const options = {
            object: agentParent,
            nodeRadius: 0.1,
            speed: 4,
            readyToNav: true,
            // app: this,
            name: "player",
            npc: false
        };

        playerNavAgent = new NavAgent( options );
        // agents.push(agent);

        

        // let resp = {}
        // agentMeshes.push(mesh);
        console.log("creating player navagent ");
        // return playerNavAgent;
    }


    export async function CreateNPCAgent (isInstanced, model, animations, index, locationData, objectData, sceneObjectID, scale, readyToNav) { //hrm, not yet...

        console.log("tryna CreateNPCAgent isInstanced " + isInstanced + " locData name " + locationData.name +" with animations "+ animations +" model " + model);
        if (!model) {

            if (!pathfinding) {
                console.log("no pathfinding, waiting to create NPCs...");
                // await new Promise(r => setTimeout(r, 3000));
                await pathfinding;
                // return;
            } else {
                await new Promise(r => setTimeout(r, 0));
            }
            if (!scale) {
                scale = 1;
            } 

            const colliderScale = scale * .5;
            const geo = new THREE.CapsuleGeometry(.5,1,4,4,4);
            const mat = new THREE.MeshBasicMaterial({wireframe: true, color: 'red'});
            model = new THREE.Mesh(geo, mat);
            model.scale.set(colliderScale, colliderScale, colliderScale);
            const pos = randomNavmeshPoint();
            model.position.set(pos.x,pos.y,pos.z);
            scene.add(model);
            if (settings && settings.sceneTags && !settings.sceneTags.includes("debug")) {
                model.visible = false;
            }
        }


        if (readyToNav != false) {
            readyToNav = true;
        }
     
        
        const name = locationData.name;
        
        const pos = randomNavmeshPoint();
        
        // const pos = randomNavmeshPoint();
        // if (!pos) {
        //     pos = {x: }
        // }
        // model.position.set(pos.x, pos.y, pos.z);
    
        model.userData.locationData = locationData;
        model.userData.objectData = objectData;
        if (isInstanced) {
            // model
            console.log("adding kinematicAgentMesh..." + model) ;
            // kinematicAgentMeshes.push(model);
        }
        let agentSpeed = 1;
        // console.log("NPC objectData " + JSON.stringify(objectData))
        if (objectData && objectData.speedFactor) {
            agentSpeed = objectData.speedFactor;
            console.log("agentSpeed is " + agentSpeed );
        }
    
        let snapToGround = false;
        if (locationData && locationData.locationTags && locationData.locationTags.includes("snap") || settings && settings.sceneTags && settings.sceneTags.includes("snap")) {
            snapToGround = true;
        }
        const options = {
            object: model,
            isInstanced: isInstanced,
            instanceIndex: index,
            scale: scale, //instances may ranomize scale
            sceneObjectID: sceneObjectID,
            nodeRadius: 0.1,
            speed: agentSpeed,
            readyToNav: readyToNav,
            // app: this,
            name: name,
            npc: true,
            animations: animations,
            snapToGround: snapToGround,
            yOffset: locationData.y,
            startPos: pos
        };

        const npc = new NavAgent( options );
        agents.push(npc);
        // ThreeDeeText(name, 1, model, null, null, false, null);
        // HTMLText(name, 1, model, null, null, false, null);
                const agentID = locationData.timestamp + "_" + index;
        // console.log("creating npc navagent name " + model.userData.name + " vs agentID " + agentID + " vs sceneObjectID " + sceneObjectID + " scale " + scale);


        navAgentInstances[sceneObjectID] = npc;

    }
   
    // export function AssignModelsToAgents() { //nope

    //     console.log("assignedIndex vs agentParents.length vs agentModels.lenght " + assignedIndex + " "+ agentParents.length + " " + agentModels.length);
    //     if (agentModels.length) {
    //         for (let a = 0; a < agentModels.length; a++ ) {
    //             if (assignedIndex < agentModels.length && assignedIndex < agentParents.length) {
    //                 // AssignModelToAgent(agentModels[assignedIndex]);
    //                 agentModels[a].position.set(0,0,0);
                   
    //                  agentParents[assignedIndex].traverse((child) => {
    //                     if (child.isMesh) {
    //                         child.material.transparent = true;
    //                        child.material.opacity = 0;
    //                     }
    //                     });
    //                  agentParents[assignedIndex].add(agentModels[a]);
    //                 assignedIndex++;
                    
    //             }
    //         }
    //     }

     
    // }        

    export async function InitTestAgents () { //testing only..
        // 
        if (settings && settings.sceneTags && settings.sceneTags.includes("test")) {
        for (let i = 0; i < agentCount; i++) {
            let pos;
            let goodPosition = false;
            
            for (let p = 0; p < 10; p++) {
                if (goodPosition) {
                    break;
                }
                pos = randomNavmeshPoint();
                for (let d = 0; d < agentInitLocations.length; d++) {
                    if (pos.distanceTo(agentInitLocations[d]) > 2) {
                        goodPosition = true;
                        break;
                    }
                }
            }
            


            const agentIndex = i;
            await CreateTestAgent(agentIndex, pos); //cook the navagent first
            
            console.log("creating kinematic body for agent " + agentIndex);
        }
            // kinematicBodies.push(rbody);
        }

      
    }

    export async function InitPathfinding () {
        // if (settings && settings.sceneTags && settings
        // .sceneTags.includes("navmesh") && navmesh) {
        if (settings && settings.sceneTags && settings.sceneTags.includes("navcat")) {

            
        } else {

            await navmesh;
            console.log("tryna InitPathfinding");
            if (navmesh) {
                try {

                    
                    pathfinding = await new Pathfinding();
                    await world;
                    helper = new PathfindingHelper();
                    scene.add(helper);
                    helper.reset()
                    // const pathfinding = new Pathfinding();
                    
                    // Define a zone name
                    pathfinding.setZoneData(ZONE, Pathfinding.createZone(navmesh.geometry));

                    console.log("gotsa navmesh " + navmesh);


                } catch (e) {
                    console.log("error pathfinding init " + e);
                } finally{
                    agentsAreReady = true;
                    console.log( "navmesh done, initAgents()");
                //    WaitAndInitAgents();
                    if (settings && settings.sceneTags && settings.sceneTags.includes("test agents")) {
                        await InitTestAgents();
                    }
                    // await new Promise(r => setTimeout(r, 4000)); //slow the fxk down
                    // AssignModelsToAgents();

                    // await LoadLocationObjex(); //e.g. navagent characters
                }

                // await initRapier();
            } else {
                // await initRapier();
            }
        }

    }

    export function closestNavmeshPoint (testPosition) {
        // console.log("testing " + (JSON.stringify(testPosition)) + " " + navmesh + " " + pathfinding);
        if (navmesh && pathfinding) {
            const goodSpot = pathfinding.getClosestNode(testPosition, ZONE, groupID, false);
            // console.log("tryna get testPosition " + JSON.stringify(testPosition) +  " vs goodSpot " + JSON.stringify(goodSpot.centroid));
            if (goodSpot) {
                return goodSpot.centroid; 
            } else {
                return null;
            }
            
        } else {
            if (navmesh && !pathfinding) { 
                // InitPathfinding();
                console.log("pathfinding not found!");
            }
            return null;

        }
    }

    export function randomNavmeshPoint () {
        if (pathfinding) {
            const randomNode = pathfinding.getRandomNode(ZONE, groupID, new THREE.Vector3(0,0,0), 500);

            console.log("random navmesh position " + JSON.stringify(randomNode) + " sceneExtent " + sceneExtent );
            // randomNode 
            return randomNode;
        } else {
            console.log("random navmesh position fail, no pathfinding!");
            return null;
        }
    } 
    const lerp = (start, end, amt) => (1 - amt) * start + amt * end;

    //////////////////////////// main navagent class, also controls anim state (hrm)
    class NavAgent{
        constructor(options){
            const fps = options.fps || 30; //default fps
            
            this.assetsPath = options.assetsPath;
            this.name = options.name || 'Player';
            
            this.isInstanced = options.isInstanced;
            this.animations = {};	
            
            this.worldPosition = new THREE.Vector3();

            // scene.add(options.object);
            this.sceneObjectID = options.sceneObjectID;
            
            this.object = options.object; //parent to simple geo
            let theAgent = options.object;
            // this.model = options.model; //actual mesh
            // this.object.position.y = options.yOffset;
            this.pathLines = new THREE.Object3D();
            this.pathColor = new THREE.Color(0xFFFFFF);
            this.nodeRadius = (options.nodeRadius) ? options.nodeRadius : 0.2;

            this.readyToNav = options.readyToNav;
            this.walkAnims = [];
            this.idleAnims = [];
            this.danceAnims = [];
            this.talkAnims = [];
            this.hasAnims = false;
            
            // scene.add(this.pathLines);
            this.frameCount = 0;
            this.npc = options.npc;
            this.isPaused = false;
            this.targetPosition = null;
            this.targetQuaternion = null;
            this.originQuaternion = null;
            this.cameraWorldPosition = new THREE.Vector3();
            this.upVector = new THREE.Vector3(0, 1, 0);
            this.scale = options.scale ? options.scale : 1;
            this.useSnapping = options.snapToGround;

            if (this.npc) this.dead = false;
            
            this.speed = options.speed;
            // this.app = options.app;
            this.isSelected = false;
            if (pathfinding){
                this.pathfinder = pathfinding;
                this.ZONE = ZONE;
                this.navMeshGroup = this.pathfinder.getGroup(this.ZONE, this.object.position);	
            }
            if (helper) {
                this.helper = helper;
            }
            const clip = options.clip;
            const self = this;
            
            const pt = this.object.position.clone();
            pt.z += 10;
            this.object.lookAt(pt);

            this.firstPlay = true;
            
            this.playerNavMode = false;

            this.startPos = options.startPos;

            // const clock = new THREE.Clock();
            this.duration = .1; // animation duration in seconds
            this.elapsedTime = 0;
            this.isSplerping = false;

            if (options.anims){ 
                //Use this option to crop a single animation into multiple clips
                this.mixer = new THREE.AnimationMixer(options.object);
                options.anims.forEach(function(anim){

                    self.animations[anim.name] = THREE.AnimationUtils.subclip(clip, anim.name, anim.start, anim.end);
                });
            }
            
            if (options.animations && options.animations.length){
                this.hasAnims = true;
                //Use this option to set multiple animations directly
                this.mixer = new THREE.AnimationMixer(options.object);
                options.animations.forEach( (animation)=>{
                    // console.log("navagent animation  " + animation.name.toLowerCase());
                    self.animations[animation.name.toLowerCase()] = animation;
                    // console.log("animation name " + animation.name);
                    if (animation.name.toLowerCase().includes("walk")) {
                        this.walkAnims.push(animation.name.toLowerCase());
                    } else if (animation.name.toLowerCase().includes("idle")) {
                        this.idleAnims.push(animation.name.toLowerCase());
                    }  else if (animation.name.toLowerCase().includes("dance")) {
                        this.danceAnims.push(animation.name.toLowerCase());
                    }  else if (animation.name.toLowerCase().includes("talk")) {
                        this.talkAnims.push(animation.name.toLowerCase());
                    }
                });
                
                if (!this.walkAnims.length) {
                    this.walkAnims.push(options.animations[0].name.toLowerCase());
                }

                if (this.curAction != "idle") {
                    if (this.idleAnims.length) {
                        const randomIndex = Math.floor(Math.random() * this.idleAnims.length);
                        // console.log(this.name + " tryna get idle animation " + this.idleAnims[randomIndex]);
                        this.action = this.idleAnims[randomIndex];
                    } else {
                        // this.idleAnims.push(options.animations[0].name.toLowerCase());
                        this.action = options.animations[0].name.toLowerCase();
                    }
                }
            }
            this.object.userData.NavAgentInstance = this; // add this kinda class object instance to the userdata, to enable fetching instance from e.g. raycast
            this.downcaster = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, - 1, 0), 0, 50);

            

            
             if (this.isInstanced) {
                this.startPos = randomNavmeshPoint();
                let instancedPosition = new THREE.Vector3();
                            let instancedQuaternion = new THREE.Quaternion();
                            let instancedMatrix = new THREE.Matrix4();
                const timestamp = this.sceneObjectID.split("_")[0];
                const instanceIndex = this.sceneObjectID.split("_")[1];
                const instancedMesh = instancedAgentMeshes[timestamp];
                if (instancedMesh) {
                    // if (this.startPos) {
                        instancedPosition.set(this.startPos.x, this.startPos.y, this.startPos.z);
                    // } else {
                    //     instancedPosition.set(this.object.position.x, this.object.position.y, this.object.position.z);
                    // }
                    instancedQuaternion.set(this.object.quaternion.x, this.object.quaternion.y, this.object.quaternion.z, this.object.quaternion.w);
                    instancedMatrix.compose(instancedPosition, instancedQuaternion, new THREE.Vector3(this.scale, this.scale, this.scale));
                    // console.log("instancedMatrix position " + instancedPosition + " scale " + this.scale );
                    instancedAgentMeshes[timestamp].setMatrixAt(instanceIndex, instancedMatrix);
                    instancedAgentMeshes[timestamp].instanceMatrix.needsUpdate = true;
                    
                }
            }
            this.snapToGround();
        }

        raycastedPosition() {
            //    let raycaster = new THREE.Raycaster();
            if (!this.downcaster) {
                return;
            }
            const player = this.object;
                player.getWorldPosition(this.worldPosition);
                let testPosition = new THREE.Vector3(this.worldPosition.x, this.worldPosition.y + 20, this.worldPosition.z);
                
                // let direction = new THREE.Vector3(0, -1, 0);//down                          
                // console.log("tryna raycast from " + JSON.stringify(testPosition));
                // this.downcaster.set(this.worldPosition);
                this.downcaster.ray.origin.copy(testPosition);
                // const origin = new THREE.Vector3(0, 0, 0);
                // const direction = new THREE.Vector3(0, 0, -1);
                // arrowHelper = new THREE.ArrowHelper(direction, testPosition, 10, 0xff0000);
                // scene.add(arrowHelper);
                let results = this.downcaster.intersectObject(navmesh, false);

                if(results.length > 0) {
                    //                 console.log("gotsa navmesh intersect: " + results.length + " " +results[0].object.name + " " +  results[0].point  );
                    // console.log("tryna snap to " + JSON.stringify(results[0].point)); 
                    return (results[0].point);

                    // this.helper.set
                    // this.object.position.set(results[0].point);
                    // // this.znormal = Math.abs(results[0].face.normal.z);
                    // // if (this.znormal < .1) {
                    //     // console.log(" gotsa good navmesh intersect face normal: " + this.znormal );
                    //     testPosition.y = results[0].point.y.toFixed(2); //snap y of waypoint to navmesh y
                    //     testPosition.x = results[0].point.x.toFixed(2);
                    //     testPosition.z = results[0].point.z.toFixed(2);
                    //     let waypointEl = document.createElement("a-box");
                    //     waypointEl.setAttribute('scale', '.1 .1 .1');
                    //     waypointEl.setAttribute('position', testPosition);
                    //     this.el.sceneEl.appendChild(waypointEl);
                        
                    //     this.goodWaypoints.push(waypointEl);
                    //     goodWaypointCount++;

                    //     // let position = this.waypoints[i].getAttribute('position');
                        
                    // if (settings & settings.debugMode) {
                    //     var testLineMaterial = new THREE.LineBasicMaterial({ color: 0xFF0000 });
                    //     var points = [];
                    //     points.push(new THREE.Vector3(testPosition.x, testPosition.y + 10, testPosition.z));
                    //     points.push(new THREE.Vector3(testPosition.x, testPosition.y - 10, testPosition.z));
                    //     var geometry = new THREE.BufferGeometry().setFromPoints(points);
                    //     var line = new THREE.Line(geometry, testLineMaterial);

                    //     this.el.sceneEl.object3D.add(line);
                    // }
                    // // }
                    // data.waypoints[i].
                } else {
                    return null
                }
        }
        
        newPath(pt) {

        // const player = this.object;

        
        // if (this.name == "player") {
            console.log("tryna get path to " + JSON.stringify(pt));
        // }
        
        if (this.pathfinder===undefined) {
            console.log("no pathfinder!");
            // this.calculatedPath = [ pt.clone() ];
            // this.setTargetDirection();
            if (pathfinding){
                this.pathfinder = pathfinding;
                this.ZONE = ZONE;
                // this.navMeshGroup = this.pathfinder.getGroup(this.ZONE, player.position);	
            }
            return;
        }
            // if (!this.readyToNav) {
            //     return;
            // }
            // if (Math.random() > .7) {
            //     return;
            // }
                    
            // Calculate a path to the target and store it
            // const startPos = closestNavmeshPoint(player.position); 
            // const endPos = closestNavmeshPoint(pt);
           
            
            this.navMeshGroup = this.pathfinder.getGroup(this.ZONE, this.object.position);	
            // .getClosestNodeGroup()?

            this.calculatedPath = this.pathfinder.findPath(this.object.position, pt, this.ZONE, this.navMeshGroup);
            
            // this.calculatedPath = this.pathfinder.findPath(startPos, endPos, this.ZONE, this.navMeshGroup);
            
            // console.log("calculated path is "+ this.calculatedPath);
            if (this.calculatedPath && this.calculatedPath.length) {

                // this.isPaused = false;
                // console.log("this many walkanims " + this.walkAnims.length);
                if (this.walkAnims.length) {
                    const randomIndex = Math.floor(Math.random() * this.walkAnims.length);
                    console.log(this.name + " tryna get walk animation " + this.walkAnims[randomIndex]);

                    this.action = this.walkAnims[randomIndex];
                }
                this.setTargetDirection();
                // if (this.name == "player") {
                //     console.log("tryna walk with new path");
                // }
                
                // if (debug.showPath && !this.npc){
                	// this.showPathLines();
                // }
            } else {

                const closestNode = this.pathfinder.getClosestNode(this.object.position, ZONE, this.navMeshGroup);
                const snappedStart = closestNode.centroid; 

                console.log("startpos " + JSON.stringify(snappedStart));

                this.object.position.set(snappedStart.x, snappedStart.y, snappedStart.z);
                if (this.name == "player") {    
                    console.log("cain't find path to " + JSON.stringify(pt));
                }
                // this.action = 'idle';
                const randomIndex = Math.floor(Math.random() * this.idleAnims.length);
                if (this.idleAnims.length) {
                    this.action = this.idleAnims[randomIndex];
                // this.isPaused = true;
                }

                this.calculatedPath = this.pathfinder.findPath(this.object.position, pt, ZONE, this.navMeshGroup);

                // //if we get stuck in bad navmesh spot
                // const closestNode = this.pathfinder.getClosestNode(player.position, this.ZONE, this.navMeshGroup, true);

                // if (closestNode) {
                //     // The closest point on the navmesh surface
                //     this.calculatedPath = null;
                //     const closestPoint = new THREE.Vector3(closestNode.centroid.x, closestNode.centroid.y, closestNode.centroid.z);
                //     const distance = player.position.distanceTo(closestPoint);
                //     // console.log(JSON.stringify(player.position) + " vs pllayer postion to " + JSON.stringify(closestPoint));
                //     console.log("distance to closest point "+ distance);
                //     player.position.set(closestPoint);
                //      this.calculatedPath = this.pathfinder.findPath(player.position, pt, this.ZONE, this.navMeshGroup);
                //     // You can now use closestPoint for other operations,
                //     // such as the start or end point for findPath()
                // } else {
                //     // console.log("LOST PLAYER!");
                //     // this.destroy();
                //     // this.resetAgent();
                //     // this.readyToNav = !this.readyToNav;
                //     // this.snapToNavmesh();


                // }           

                //  if (this.calculatedPath && this.calculatedPath.length) {
                //     // this.action = 'walk';
                //     // const randomIndex = Math.floor(Math.random() * this.walkAnims.length);
                //     // this.action = this.walkAnims[randomIndex];
                    
                //     this.setTargetDirection();
                //     console.log("retargeting agent...");
                //     this.readyToNav = true;
                //  }
                // if (this.pathLines) scene.remove(this.pathLines);

            }
            // const raypos = this.raycastedPosition(); //try to snap to navmesh
            // if (raypos && raypos.y) {
            //     // if ((raypos.y - player.position.y) > .3) {
            //     console.log("tryna snap to raypos.y " + raypos.y);
            //     player.position.y = raypos.y;
            //     // }
            // }
        }
        agentPause () {
           
            // this.calculatedPath = null;
            // // this.targetPosition = null;
            // this.object.updateWorldMatrix(true, false);
            // this.object.getWorldQuaternion(this.originQuaternion);
            this.readyToNav = !this.readyToNav;
            // this.isSlerping = !this.isSlerping;
            if (!this.readyToNav) {
                console.log("tryna pause agent");
                    // this.action = 'idle';
                if (this.hasAnims) {
                const randomIndex = Math.floor(Math.random() * this.idleAnims.length);
                this.action = this.idleAnims[randomIndex];
                console.log("setting idle action");
                }
                    // this.isSlerping = true;
            } else {
                
                if (this.hasAnims) {
                        // this.action = 'walk';
                    console.log("agent unpaused, tryna walk");
                    if (this.walkAnims.length) {
                        const randomIndex = Math.floor(Math.random() * this.walkAnims.length);
                        this.action = this.walkAnims[randomIndex];
                    } else {
                        this.action = this.animations[0].name.toLowerCase();
                    }
                } else {
                    // this.action = this.animations[0].name.toLowerCase();
                }
            }
            // console.log("agentPause isPaused " + this.isPaused);
            // let interval;
            // if (this.isSelected) {
            //     console.log("agent isSelected");
            //     return;
            // }

            // this.readyToNav = !this.readyToNav;
            // if (!this.isPaused) {
            //     // this.readyToNav = false;  
            //     // const randTime = Math.random() * 3000;
            //     const randomIndex = Math.floor(Math.random() * this.idleAnims.length);
            //     this.action = this.idleAnims[randomIndex];
            //     this.isPaused = true;
           
            //     // interval = setInterval(() => {
            //     //     if (Math.random() > .5) {
            //     //         clearInterval(interval);
            //     //          this.readyToNav = true;
            //     //     this.randomPath();
            //     //     console.log("tryna unpause");
            //     //     }
            //     // }, 1000);
            //     // const unpause = () => {
            //     //     console.log("tryna unpause");
                    
            //     // }
            //     // setTimeout(() => {
            //     //     // this.readyToNav = true;
            //     //     this.randomPath();

            //     // }, randTime);
            // } else {
                 
            //      if (Math.random() > .75) {
            //         // clearInterval(interval);
            //         // this.isPaused = false;
            //         // this.readyToNav = true;
            //         this.randomPath();
            //      }
            // }
        }
        // agentUnpause() 

        agentRaycastHit () {
            // console.log("agentHit pathfinder " + this.pathfinder);
            if (this.pathfinder) {
                const raypos = this.raycastedPosition(); //expensive, so throttle...
                if (raypos && raypos.y) {
                    this.object.position.y = raypos.y;
                }
                //             const player = this.object;
                // const closestNode = this.pathfinder.getClosestNode(player.position, this.ZONE, this.navMeshGroup, true);

                // if (closestNode) {
                  
                    // this.agentPause();

                    //  const raypos = this.raycastedPosition(); //try to snap to navmesh
                    // if (raypos && raypos.y) {
                    //     // if ((raypos.y - player.position.y) > .3) {
                    //     console.log("tryna snap to raypos.y " + raypos.y);
                    //     player.position.y = raypos.y;
                    //     // }
                    // }
                   
                // } else {

                //     console.log("don't interrupt now, cain't find a spot to stop");
                //     const raypos = this.raycastedPosition(); //try to snap to navmesh
                //     if (raypos && raypos.y) {
                //         // if ((raypos.y - player.position.y) > .3) {
                //         console.log("tryna snap to raypos.y " + raypos.y);
                //         player.position.y = raypos.y;
                //         // }
                //     }

                // }
            } else {
                console.log("reset pathfinder");
                if (pathfinding){
                    this.pathfinder = pathfinding;
                    this.ZONE = ZONE;
                    this.navMeshGroup = this.pathfinder.getGroup(this.ZONE, this.object.position);	
                } else {
                    console.log("no patfhiding");
                }
            }
        }
        agentClick () {
            // if (this.pathfinder) {
            //     const closestNode = this.pathfinder.getClosestNode(this.object.position, this.ZONE, this.navMeshGroup, true);

            //     if (closestNode) {
            let npc = this.object;
            console.log("clicked an agent hasAnims " + this.hasAnims + " isInstanced " + this.isInstanced);
            // this.isSelected = !this.isSelected;
            //         this.readyToNav = this.isSelected;    
            this.agentPause();

            if (this.isInstanced) {
                // const tempMatrix = new THREE.Matrix4();
                // const dummy = new THREE.Object3D(); 
                // const rotationMatrix = new THREE.Matrix4();
                // const upVector = new THREE.Vector3(0, 1, 0);

                // rotationMatrix.lookAt(this.object.position, camera.position, upVector);

                // 3. Extract the quaternion from that matrix

                // const timestamp = this.sceneObjectID.split("_")[0];
                // const instanceIndex = this.sceneObjectID.split("_")[1];
                // const instancedMesh = instancedAgentMeshes[timestamp];
                // if (instancedMesh) {
                // console.log("tryna move agent with instanceIndex " + instanceIndex);
                    
                    // instancedPosition.set(agent.position.x, agent.position.y, agent.position.z);
                    // instancedQuaternion.set(targetQuaternion.x, targetQuaternion.y, targetQuaternion.z, targetQuaternion.w);
                    // instancedMatrix.compose(this.object.position, targetQuaternion, new THREE.Vector3(this.scale, this.scale, this.scale));
                    // instancedAgentMeshes[timestamp].setFromRotationMatrix(instanceIndex, rotationMatrix);
                // }
                // 2. Get the current 4x4 matrix of the specific instance
                    
                    // this.targetQuaternion
                    
                            // instancedMesh.getMatrixAt(instanceIndex, tempMatrix);

                            // // 3. Break the matrix down into position, quaternion (rotation), and scale
                            // tempMatrix.decompose(dummy.position, dummy.quaternion, dummy.scale);

                            // rotationMatrix.lookAt(dummy.position, camera.position, upVector);

                            // this.targetQuaternion.setFromRotationMatrix(rotationMatrix);

                            // // 4. Update the rotation on your dummy helper object
                            // dummy.quaternion.copy(targetQuaternion); // Spin it slightly on the Y axis
                            
                            // // 5. Rebuild the local matrix for the dummy object
                            // dummy.updateMatrix();

                            // // 6. Pass the new matrix back to the InstancedMesh
                            // instancedMesh.setMatrixAt(instanceIndex, dummy.matrix);

                            // // 7. Tell Three.js to upload the new matrix data to the GPU
                            // instancedMesh.instanceMatrix.needsUpdate = true;

                   // 2. Create a rotation matrix looking at the target
  
                // }
            } else {
                
                    // this.isSplerping = true;
                    // this.rotationMatrix = new THREE.Matrix4();

                    // camera.parent.updateMatrixWorld(true);
                    // camera.parent.getWorldPosition(this.cameraWorldPosition);
                    // this.rotationMatrix.lookAt(this.object.position, this.cameraWorldPosition, this.upVector);

                    // // 3. Extract the quaternion from that matrix
                    // this.targetQuaternion = new THREE.Quaternion();
                    // // const inverseQuaternion = quaternion.clone().invert();
                    // this.targetQuaternion.setFromRotationMatrix(this.rotationMatrix).invert();       
                    // this.isSplerping = true;
                    // this.elapsedTime = 0;
                    camera.updateMatrixWorld(true);
                    camera.getWorldPosition(this.cameraWorldPosition);
                    this.object.lookAt(this.cameraWorldPosition);
                    this.object.rotation.x = 0;
                    this.object.rotation.z = 0;
            }
          

        }

        resetAgent_() {
            const player = this.object;
            this.readyToNav = false;
            this.calculatedPath = null;
          
            const targetPosition = this.raycastedPosition();
            console.log("raycasted position is " + JSON.stringify(targetPosition));
// helper.reset();     
                helper.setPlayerPosition( player.position.copy( targetPosition ) )
				const groupID = this.pathfinder.getGroup(ZONE, player.position, true);
				const closestNode = this.pathfinder.getClosestNode( player.position, ZONE, groupID, true );

				

				if ( closestNode ) {
                    helper.setNodePosition( closestNode.centroid );
                    // helper.setPlayerPosition( player.position.copy( targetPosition ) )
                    this.readyToNav = true;
                }
                //   helper.reset();
                

            // this.snapToNavmesh()
            //  const closestNode = this.pathfinder.getClosestNode(player.position, this.ZONE, this.navMeshGroup, true);
            //  if (closestNode) {
            //         // The closest point on the navmesh surface
            //         const closestPoint = new THREE.Vector3(closestNode.centroid.x, closestNode.centroid.y, closestNode.centroid.z);
            //         console.log("resetting agent " +  JSON.stringify(player.position) + " vs pllayer postion to " + JSON.stringify(closestPoint));
            //         player.position.set(closestPoint);
            //         this.calculatedPath = this.pathfinder.findPath(player.position, pt, this.ZONE, this.navMeshGroup);
            //         this.readyToNav = true;
            //         // You can now use closestPoint for other operations,
            //         // such as the start or end point for findPath()
            //     } else {
                    console.log("tryna RESET PLAYER!");
            //         // this.destroy();
            //     } 
        }
        randomPath() {
            
            if (this.pathfinder) {
                this.isPaused = false;
                this.newPath(randomNavmeshPoint());
            }
            
        }
        
        setTargetDirection() {
            const player = this.object;
            const pt = this.calculatedPath[0].clone();
            pt.y = player.position.y;
            const quaternion = player.quaternion.clone();
            player.lookAt(pt);
            this.quaternion = player.quaternion.clone();
            player.quaternion.copy(quaternion);
        }
        
        showPathLines() {
            if (this.pathLines) scene.remove(this.pathLines);

            const material = new THREE.LineBasicMaterial({
                color: this.pathColor,
                linewidth: 2
            });

            const player = this.object;
            const self = this;
            
            const geometry = new THREE.BufferGeometry();
            geometry.vertices.push(player.position);

            // Draw debug lines
            this.calculatedPath.forEach( function(vertex){
                geometry.vertices.push(vertex.clone().add(new THREE.Vector3(0, self.app.debug.offset, 0)));
            });

            this.pathLines = new THREE.Line( geometry, material );
            scene.add( this.pathLines );

            // Draw debug spheres except the last one. Also, add the player position.
            const debugPath = [player.position].concat(this.calculatedPath);
            const geo = new THREE.SphereBufferGeometry( this.nodeRadius );
            const mat = new THREE.MeshBasicMaterial( {color: this.pathColor} );
            const offset = this.app.debug.offset | 0;
            
            debugPath.forEach(function( vertex ){
                const node = new THREE.Mesh( geo, mat );
                node.position.copy(vertex);
                node.position.y += offset;
                self.pathLines.add( node );
            });
        }
        
        set action(name){ //hrm...
            //Make a copy of the clip if this is a remote player
            // console.log("new action " + name);
            if (this.hasAnims) {
                if (name && this.actionName == name.toString().toLowerCase()) {
                    return;
                }
                const clip = this.animations[name];
                
                delete this.curAction;
                
                if (clip!==undefined && clip != "undefined") {
                    const action = this.mixer.clipAction( clip );
                    action.loop = clip.loop;
                    // if (this.firstPlay) {
                    // this.firstPlay = false;
                    const duration = action.getClip().duration; // Duration in seconds
                    const randomTime = Math.random() * duration; 
                    action.time = randomTime;
                    // } else {
                    //     action.time = 0;
                    // }
                    // console.log(this.name + " tryna play animation " + name );
                    
                    

                    this.mixer.stopAllAction();
                    this.actionName = name.toLowerCase();
                    this.actionTime = Date.now();
                    action.fadeIn(0.5);	
                    action.play();
                    this.curAction = action;
                } else {
                    // console.log("no clip named " + name);
                    this.actionName = "";
                    this.mixer.stopAllAction();
                    // this.curAction = "";
                }
            }
            const raypos = this.raycastedPosition(); //expensive, so throttle...
            if (raypos && raypos.y) {
                console.log("distance to ground " + raypos.y);
                this.object.position.y = raypos.y;
            }
        }
        
        snapToGround (uselerp) {
            if (this.readyToNav && this.pathfinder && Math.random() > .5) {
                let raypos;
                raypos = this.raycastedPosition(); //expensive, so throttle...
                if (raypos && raypos.y) {
                    // this.object.position.y = raypos.y;
                    //  console.log("tryna snap "+ this.name + " lerp " + uselerp);
                    
                    if (uselerp) {
                        this.object.position.y = lerp(this.object.position.y, raypos.y, 0.3); 
                    } else {
                        this.object.position.y = raypos.y;
                        // const closestNode = this.pathfinder.getClosestNode(this.object.position, ZONE, this.navMeshGroup);
                        // const snappedStart = closestNode.centroid; 

                        // this.object.position.set(this.object.position.x, snappedStart.y, snappedStart.z);
                    }
                }
            }

               
        }
        slerpToTargetRotation () { //hrm...
            if (this.isSplerping && this.targetQuaternion) {
                if (this.isInstanced) {
                    // this.object.quaternion.slerp(this.targetQuaternion, 0.05);
                } else {
                    
                this.delta = timer.getDelta();
                    this.elapsedTime += this.delta;

                    // Calculate progress factor 't' between 0 and 1
                    let t = this.elapsedTime / this.duration;
                    
                    // Apply slerp from start to target on the cube's quaternion
                    console.log("tryna slerp");
                    if (t > 1) { 
                        t = 1; 
                        this.isSlerping = false; 
                        // this.targetQuaternion = null;
                    }; // clamp to 1
                   
                    this.object.quaternion.slerpQuaternions(this.originQuaternion, this.targetQuaternion, t);

                    // this.object.quaternion.slerp(this.targetQuaternion, 0.05);
                }
            }
        }
        
        update(dt, currentTime){ //move it!
            const speed = this.speed;
            const agent = this.object; //um, not necessarily...


            // console.log(currentTime + " " + lastTime + " " + throttleInterval);
            if (this.hasAnims) {
                // console.log(dt);
                if (this.mixer) this.mixer.update(dt);
            }
            // if (this.isSlerping) {
            //     this.slerpToTargetRotation();
            // }
            
            if (this.readyToNav) {
                if (this.calculatedPath && this.calculatedPath.length) {

                    if (this.npc) {
                        
                        // if (currentTime - lastTime > throttleInterval) { 
                            
                        //     lastTime = currentTime;
                        //     raypos = this.raycastedPosition(); //expensive, so throttle...
                        //     if (raypos && raypos.y) {
                        //     //    console.log("throttled update " + raypos.y);
                        //         player.position.y = raypos.y;
                        //         // }
                        //     }
                        // }
                        // this.snapToGround
                    }
                    this.targetPosition = this.calculatedPath[0];


                    // if (currentTime - lastTime > throttleInterval) { 
                        // console.log("throttled update!");
                        // lastTime = currentTime;
                        // raypos = this.raycastedPosition(); //expensive, so throttle...
                        // if (raypos && raypos.y) {
                        //     // if ((raypos.y - player.position.y) > .3) {
                        //     // console.log("tryna snap to raypos.y " + raypos.y);
                        //     targetPosition.y = raypos.y;
                        //     // }
                        // }
                    // }

                    const vel = this.targetPosition.clone().sub(agent.position);
                    let pathLegComplete = (vel.lengthSq()<0.1);
  
                    if (!pathLegComplete) {

                        //Get the distance to the target before moving
                        const prevDistanceSq = agent.position.distanceToSquared(this.targetPosition);
                       
                    
                        vel.normalize();
     
                        // if (this.isSlerping) {
                        //     if (this.targetQuaternion) {
                        //         agent.quaternion.slerp(this.targetQuaternion, 3);
                            
                        //     }
                        // } else {
                            if (this.quaternion) {
                                agent.quaternion.slerp(this.quaternion, .1);
                            }
                        // }

                        agent.position.add(vel.multiplyScalar(dt * speed));
                                                    
                        //Get distance after moving, if greater then we've overshot and this leg is complete
                        const newDistanceSq = agent.position.distanceToSquared(this.targetPosition);

                        // console.log("distance to target new/old " + newDistanceSq + " vs " + prevDistanceSq + " vel " + JSON.stringify(vel) + " speed " + speed + " dt " + dt);
                        
                        pathLegComplete = (newDistanceSq > prevDistanceSq);
                        // console.log(newDistanceSq + " vs " + prevDistanceSq);
                        if (!pathLegComplete && this.useSnapping) {
                            
                            this.snapToGround(true);
                        }

                        if (this.isInstanced) {
                            let instancedPosition = new THREE.Vector3();
                            let instancedQuaternion = new THREE.Quaternion();
                            let instancedMatrix = new THREE.Matrix4();
                            const timestamp = this.sceneObjectID.split("_")[0];
                            const instanceIndex = this.sceneObjectID.split("_")[1];
                            const instancedMesh = instancedAgentMeshes[timestamp];
                            if (instancedMesh) {
                            // console.log("tryna move agent with instanceIndex " + instanceIndex);
                                
                                instancedPosition.set(agent.position.x, agent.position.y, agent.position.z);
                                instancedQuaternion.set(agent.quaternion.x, agent.quaternion.y, agent.quaternion.z, agent.quaternion.w);
                                instancedMatrix.compose(instancedPosition, instancedQuaternion, new THREE.Vector3(this.scale, this.scale, this.scale));
                                // console.log("instancedMatrix position " + instancedPosition + " scale " + this.scale );
                                instancedAgentMeshes[timestamp].setMatrixAt(instanceIndex, instancedMatrix);
                                instancedAgentMeshes[timestamp].instanceMatrix.needsUpdate = true;
                                
                            }
                        }
                        // if (this.targetQuaternion) {
                       
                        // }

                    } else if (pathLegComplete){
                        // console.log("pathLegComplete!");
                        // Remove node from the path we calculated
                        // console.log("pathLegComplete paths " + this.calculatedPath.length);
                        //  raypos = this.raycastedPosition(); //expensive, so throttle...
                        //     if (raypos && raypos.y) {
                               
                        //         player.position.y = raypos.y;
                                
                        //     }
                        this.calculatedPath.shift();
                        if (this.calculatedPath.length==0){
                            
                            this.snapToGround(false);
                            this.newPath(randomNavmeshPoint());
                            //  raypos = this.raycastedPosition(); //expensive, so throttle...
                            //     if (raypos && raypos.y) {
                                   
                            //         player.position.y = raypos.y;
                                   
                            //     }
                                // this.snapToGround(false);
                        }else{
                            
                            this.setTargetDirection(); 
                            this.snapToGround(false);

                           
                        }
                    } 
                    
                    //this.action = 'idle';
                    //  const randomIndex = Math.floor(Math.random() * this.idleAnims.length);
                    // this.action = this.idleAnims[randomIndex];
                } else {
                    // if (this.npc && !agentClick) 
                    // this.newPath(randomNavmeshPoint());
                    this.snapToGround(false);
                    this.newPath(randomNavmeshPoint());
                    // raypos = this.raycastedPosition(); //expensive, so throttle...
                    // if (raypos && raypos.y) {
                      
                    //     player.position.y = raypos.y;
                        
                    // }
                }
            } else {
                // if (!this.isInstanced) {
                    camera.updateMatrixWorld(true);
                    camera.getWorldPosition(this.cameraWorldPosition);
                    agent.lookAt(this.cameraWorldPosition);
                    agent.lookAt(player.position);
                    agent.rotation.x = 0;
                    agent.rotation.z = 0;
                    this.targetPosition = null;
                    this.calculatedPath = [];
                // }
               //? 
            //    console.log("paused...");
            }
        }
    }

/////////////////// Pathfinding above, NavCat below...

/**
 * Filters geometry arrays to exclude roofs and vertical walls for Navcat.
 * @param {Float32Array|number[]} positions - Flat array of vertex positions [x1, y1, z1, x2, y2, z2, ...]
 * @param {Uint16Array|Uint32Array|number[]} indices - Flat array of triangle indices [i1, i2, i3, ...]
 * @param {number} maxFloorHeight - The maximum Y-coordinate representing walkable ground (anything above is a roof).
 * @param {number} minSlopeCos - Minimum cosine of the angle with the up-vector (e.g., 0.7 for ~45 degrees). Default allows flat floors.
 */
function getWalkableGeometry(positions, indices, maxFloorHeight, minSlopeCos = 0.7) {
    const walkableIndices = [];
    
    // Loop through geometry triangle by triangle
    for (let i = 0; i < indices.length; i += 3) {
        const idx0 = indices[i];
        const idx1 = indices[i + 1];
        const idx2 = indices[i + 2];

        // Extract vertex coordinates
        const ax = positions[idx0 * 3], ay = positions[idx0 * 3 + 1], az = positions[idx0 * 3 + 2];
        const bx = positions[idx1 * 3], by = positions[idx1 * 3 + 1], bz = positions[idx1 * 3 + 2];
        const cx = positions[idx2 * 3], cy = positions[idx2 * 3 + 1], cz = positions[idx2 * 3 + 2];

        // 1. Height Filter: If any vertex exceeds your maximum floor height, classify it as a roof
        if (ay > maxFloorHeight || by > maxFloorHeight || cy > maxFloorHeight) {
            continue; 
        }

        // 2. Slope / Normal Filter: Calculate the face normal to filter out walls or steep slopes
        // Vector AB
        const abx = bx - ax, aby = by - ay, abz = bz - az;
        // Vector AC
        const acx = cx - ax, acy = cy - ay, acz = cz - az;

        // Cross product (AB x AC) to find the face normal
        const nx = aby * acz - abz * acy;
        const ny = abz * acx - abx * acz;
        const nz = abx * acy - aby * acx;

        // Normalize the normal vector
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (len === 0) continue; // Skip degenerate triangles
        
        const nyNormal = ny / len; // This represents the cosine of the angle relative to the UP vector (0, 1, 0)

        // If the surface face normal doesn't point upwards sharply enough, it's a wall or steep slope
        if (nyNormal < minSlopeCos) {
            continue;
        }

        // Triangle passed both criteria; keep it
        walkableIndices.push(idx0, idx1, idx2);
    }

    // Return the original position array paired with the newly filtered walkable indices
    return {
        positions: positions, 
        indices: walkableIndices 
    };
}
