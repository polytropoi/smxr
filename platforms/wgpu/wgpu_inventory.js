
import * as THREE from 'three';

import { userInventory, ShowHideDialogPanel, GetUserInventoryAsync, uniqueItems } from '../../../connect/dialogs.js';

import { UpdateLocalPlayerState, UpdateLocalEquipment } from "../../../connect/indexedDb.js";

// import { eventEl } from '../../../connect/events.js';

import { ReturnObjectData, SceneObject, equippedRigidbody, lastEvent, sceneObjects} from './wgpu_actions.js';

import { viewportPlaceholder } from './wgpu_controls.js';

import { AvatarEvent } from './wgpu_avatars.js';

import { ShowHTMLPopup, HideHTMLPopup, popup } from './wgpu_ui.js';

// import { AddDynamicBody, RemoveRigidbody, SetEquippedRigidbody } from './wgpu_physics.js';

import { scene, sceneIsReady } from './wgpu_main.mjs';
// import { room } from './three_main.mjs';

import { activeObjex, LoadAndDropSingleObject, LoadModel, locationObjex } from './wgpu_locations.js';

import { userData, room, avatars } from '../../../connect/connect.js';

// import { ReturnTagForInstance } from './wgpu_instance.js';
// import {  } from '../../connect/dialogs.js';
// import { GetUserInventory } from '../../connect/dialogs.js';

export let equipOnLoadEvent; //save event till safe to load

export let sceneInventory = [];

let sceneInventoryObjex = [];
export let equippedInstanceTags; //


const eventEl = document.getElementById("eventEl");

export async function LoadSceneInventory () { //  not userInventory, but stuff that has been dropped into volatile sceneInventory

    // GetUserInventory();
    const sceneInventoryEl = document.getElementById("sceneInventory"); //popped serverside

    if (sceneInventoryEl) {
    
        const theData = sceneInventoryEl.getAttribute('data-inventory');
        sceneInventory = JSON.parse(atob(theData));
    
        console.log("scene inventory: " + JSON.stringify(sceneInventory));
        AddSceneInventoryObjects();
    }

    

    await GetUserInventoryAsync();
    // 
    console.log("three userInventory " + JSON.stringify(uniqueItems));
    // console.log("three userInventory " + JSON.stringify(items));
    if (uniqueItems && uniqueItems.length) { //hrm still null
    // if (items && items.length) { //hrm still null
        
        AddUserInventoryObjects(uniqueItems);
        // FetchUserInventoryObjex(items)
    }
    console.log("scene inventory objex count " + sceneInventoryObjex.length + " :"  + JSON.stringify(sceneInventoryObjex));
    LoadSceneInventoryObjex();
}

async function LoadSceneInventoryObjex () {
   for (const sio of sceneInventoryObjex) {
        await LoadAndDropSingleObject(sio.object, sio.location);
    }
}

eventEl.addEventListener('dequip-event', Dequip);
eventEl.addEventListener('equip-inventory-object-event', EquipInventoryCheck);
eventEl.addEventListener('drop-inventory-object-event', DropInventoryCheck);


// eventEl.addEventListener('remove-inventory-object-event', RemoveInventoryCheck);

// eventEl.addEventListener('avatar-event', AvatarEvent);

// async function AvatarEvent(event) {
//     console.log("gotsa avatarEvent " + JSON.stringify(event.details));
//     if (event.details.type == "create") {
//         // https://servicemedia.s3.amazonaws.com/assets/models/avatar1c.glb
//         const model = await LoadModel('https://servicemedia.s3.amazonaws.com/assets/models/avatar1c.glb');
//         const material = new THREE.MeshStandardMaterial( { color: event.details.color } ); //color is passed in socket handshake, and appended to username
//         const avatarModel = model.scene;
//         material.needsUpdate = true;
//         // index = 0;
//         avatarModel.traverse(node => {
//             if (node.name == "head" || node.name == "body") { //not the eyes!
//             node.material = material;
//             }
//         });
//         avatarModel.name = event.details.socketID;
//         scene.add(avatarModel);
//         console.log("created avatar with socketID " + event.details.socketID );
//     } else if (event.details.type == "move") {
//         //find by name
//         const targetAvatar = avatars[event.details.socketID];
//         if (targetAvatar) {
//             const avatarModel = scene.getObjectByName(event.details.socketID);
//             if (avatarModel) {
//             console.log("gotsa avatarmodel name " + targetAvatar.name + " color " + targetAvatar.color + " socketiD " + event.details.socketID);
//             avatarModel.position.set(event.details.posX,event.details.posY,event.details.posZ);
//             avatarModel.rotation.set(event.details.rotX,event.details.rotY,event.details.rotZ);
//             } else {
//                 console.log("caint find no avatarModel for " +event.details.socketID);
//             }
//         }
//     }

// }


function Dequip (event) {
    // if (event.details.dequip == "all") {

        viewportPlaceholder.clear();
        removeAndDisposeChildren(viewportPlaceholder);
        if (equippedRigidbody) {
            // RemoveRigidbody(equippedRigidbody);
        }
        
       
    // }
}

function removeAndDisposeChildren(object) {
    object.traverse((child) => {
        child.userData = {}; //?
        if (child.isMesh) {
            
            if (child.geometry) child.geometry.dispose();
            
            if (child.material) {
                if (Array.isArray(child.material)) {
                    child.material.forEach(mat => mat.dispose());
                } else {
                    child.material.dispose();
                }
            }
        }
        if (child.userData.objectData) {
            child.userData.objectData.isEquipped = false;
            
        }
    });
    
    // object.removeFromParent();
}



export function EquipInventoryCheck(event) { //equip button in modal, from dialogs.js - TODO flex if from scene or scene inventory -- no, this only for userinventory, via profile.equipment in iDB


    if (!sceneIsReady) {
        equipOnLoadEvent = event; //need to wait for all the objex to load before tryna equip
    } 
    const objectData = ReturnObjectData(event.details.objectID);
    const iTags =  event.details.instanceTags;

    console.log("equip event for objectID " + event.details.objectID + " with instanceTags " + JSON.stringify(iTags) + " instanceID " + event.details.instanceID);

    if (objectData) {

        if (iTags) {
            objectData.instanceTags = iTags;
            objectData.instanceID = event.details.instanceID;
        }
        if (objectData.actions != undefined && objectData.actions.length > 0) {
            for (let i = 0; i < objectData.actions.length; i++) {
                if (objectData.actions[i].actionType.toLowerCase().includes("equip")) { // fromSceneInventory, fromUserInventory?

                console.log("gots equip ACTION " + objectData.actions[i].actionName);
            //   action = objectData.actions[i];
                // console.log(JSON.stringify(action));
                if (objectData.fromUserInventory && userInventory) {
                    for (let i = 0; i < userInventory.inventoryItems.length; i++) {
                        if (userInventory.inventoryItems[i].objectID == event.details.objectID) {
                            // inventoryObj = userInventory[i];
                            EquipObject(objectData, {});
                            ShowHideDialogPanel();
                            break;
                            }
                        }
                            
                } else {
                    EquipObject(objectData, {});
                    if (!event.onLoad) {
                        // ShowHideDialogPanel();
                    }
                            break;
                }
                // else if (objectData.fromSceneInventory) {
                //                 for (let i = 0; i < sceneInventory.inventoryItems.length; i++) {
                //         if (sceneInventory.inventoryItems[i].objectID == event.details.objectID) {
                //             // inventoryObj = userInventory[i];
                //             EquipInventoryObject(objectData);
                //             // ShowHideDialogPanel();
                //             break;
                //             }
                //         }
                // } else {
                //     EquipInventoryObject(objectData);
                // }
                }
            } 
        }
    } else {
        console.log("cain't equip that! " + event.details.objectID);
        if (event.details.objectID) {
            FetchSceneInventoryObject(event.details.objectID, true, event.details.instanceTags, event);
        }
    }
}

export async function EquipObject (objectData, locData) { 

    console.log("tryna equip  " + objectData.name + " sceneObjectID " + objectData.sceneObjectID + " instanceID " + objectData.instanceID + " instanceTags " + JSON.stringify(objectData.instanceTags));//  + " : " + JSON.stringify(objectData));  
    
    // let objectData = ReturnObjectData(objectID);
    Dequip();
    
    await new Promise(r => setTimeout(r, 0));
    
    if (objectData) {        
        // objectData.isEquipped = true;
        if (objectData.instanceID) {
            // objectData.sceneObjectID = Date.now(); 
            // objectData.sceneObjectID = objectData.sceneObjectID + "_" + objectData.instanceID + "_" + Date.now();

        } else {

        }
        if (!objectData.sceneObjectID) {
            objectData.sceneObjectID = objectData._id + "_" + Date.now(); 
        }
        
        // console.log("tryna equip object " + objectData.modelURL);  

        // viewportPlaceholder.clear();
        // removeAndDisposeChildren(viewportPlaceholder);

        // dequip
        const equippedModelData = await LoadModel(objectData.modelURL);
        const equippedModel = equippedModelData.scene;
        // scene.add(equippedModel);

        viewportPlaceholder.add(equippedModel);



        // let tags = "";
        let tagData = objectData.instanceTags;
        // let tagData = await ReturnTagForInstance(locData.timestamp, objectData.instanceID);
       
        // if (tagData) {
        //     // tags = Object.keys(tagData);     
        //     console.log("equipped instanceTags " + JSON.stringify(tagData));
        //      objectData.instanceTags = tagData;
        // } else {
        if (!tagData) {

            console.log("no tags found for equipped obj");
        } else {
            console.log("tags found for equipped obj " + JSON.stringify(tagData));
        }

        if (objectData.objScale) {
            equippedModel.scale.setScalar(objectData.objScale);
        }
        equippedModel.traverse(function (child) {
            if (child.isMesh) {
                child.userData.name = objectData.name;
                child.userData.locationData = locData;
                child.userData.isEquipped = true;
                child.userData.objectData = objectData;
                // child.userData.instanceID = objectData.instanceID;
                // child.userData.instanceTags = tags;
                // child.bindMode = "detached";
            }
        });

        // equippedModel.userData.instanceID = objectData.instanceID;
        // const worldPosition = new THREE.Vector3();
        // equippedModel.getWorldPosition(worldPosition);
        const locationData = locData;
        locationData.isEquipped = true;
        // locationData.instanceID = objectData.instanceID; //don't really need this, just the tags, but...
        // objectData.instanceTags = tagData;
        
        activeObjex.push(equippedModel);
        const equippedSceneObject = new SceneObject(equippedModel, objectData, locationData, true, viewportPlaceholder, false);
        // if (objectData.instanceID) {
        console.log("new sceneObject " + objectData.sceneObjectID);
            sceneObjects[objectData.sceneObjectID] = equippedSceneObject;
        // } else {
            // sceneObjects[objectData.sceneObjectID.toString()] = equippedSceneObject;
        // }
        

    
        // const updoc = {"equipped": true, "objectID": objectData._id, "objectName": objectData.name, "tags": tags, "eventData": eventData}; //saved to profile.equipment.main
        const updoc = {"equipped": true, "objectID": objectData._id, "objectName": objectData.name, "instanceID": objectData.instanceID, "instanceTags": objectData.instanceTags  }; //saved to profile.equipment.main    
        UpdateLocalEquipment(updoc);

        return equippedSceneObject;
    } else {
        
        await FetchSceneInventoryObject(objectData._id, true, objectData.instanceTags, eventData);
    }
}

function RemoveFromSceneInventory (sceneObjectID) {

}

function DropInventoryCheck(event) { //equip button in modal, from dialogs.js


    const objectData = ReturnObjectData(event.details.objectID); //um, check inventory not locationObjex...
    console.log("check drop event for object " + JSON.stringify(objectData));

    if (objectData && objectData.actions != undefined && objectData.actions.length > 0) {
        for (let i = 0; i < objectData.actions.length; i++) {
        
        if (objectData.actions[i].actionType.toLowerCase().includes("drop")) {
            console.log("ACTION " + JSON.stringify(objectData.actions[i]));
        //   action = objectData.actions[i];
            // console.log(JSON.stringify(action));
            for (let i = 0; i < userInventory.inventoryItems.length; i++) {
                if (userInventory.inventoryItems[i].objectID == event.details.objectID) {
                    // inventoryObj = userInventory[i];
                    DropInventoryObject(objectData, objectData.actions[i], userInventory.inventoryItems[i]._id );
                    ShowHideDialogPanel();
                    break;
                }
            }
        break;
        } 
        }
    } else {
        console.log("cain't equip that!");
    }
}


async function DropInventoryObject (objectData, action, inventoryID) { 

        // console.log("tryna equip  " + objectID  + " equipped " + this.data.equipped + " tags " + tags + " eventData " + eventData);  
        
        // let objectData = ReturnObjectData(objectID)

        if (objectData) {        
            objectData.isEquipped = false;
            let data = {};
            data.inScene = room;
            // data.inScene
            // data.inventoryID = inventoryID;
            data.userData = userData;
            // data.object_item = this.data.objectData;
            // data.userData = userData;
            data.action = action;
            
            data.inventoryObj = objectData;
            data.inventoryObj.objectID = objectData._id;
            data.inventoryObj._id = inventoryID;
            const worldPosition = new THREE.Vector3();
            viewportPlaceholder.getWorldPosition(worldPosition);
            data.inventoryObj.location = worldPosition;
            // console.log("tryna drop object " + JSO>objectData);  
            var xhr = new XMLHttpRequest();
            xhr.open("POST", '/drop/', true);
            xhr.setRequestHeader('Content-Type', 'application/json');
            xhr.send(JSON.stringify(data));

            xhr.onload = function () {
                // do something to response
                console.log(JSON.stringify(this.responseText));
                if (this.responseText.toLowerCase().includes('updated')) {
                    
                    LoadAndDropSingleObject(objectData, worldPosition);
                
                } else if (this.responseText.toLowerCase().includes('no drop')) {

                    popup.innerHTML = "<br><br><h3>Sorry, you can't drop that here!</h3>";
                    // ShowPopup();
                    setTimeout(() => {
                        popup.style.display = "none";
                    }, 3000);
                //   this.dialogEl = document.getElementById('mod_dialog');
                //   if (this.dialogEl != null) {
                //     this.dialogEl.components.mod_dialog.confirmResponse("You can't drop that here.");
                //   }
                } else if (this.responseText.toLowerCase().includes('maxed')) {
                    popup.innerHTML = "<br><br><h3>Sorry, no more of these can be here!</h3>";
                    ShowPopup();
                    setTimeout(() => {
                        popup.style.display = "none";
                    }, 3000);
                //   this.dialogEl = document.getElementById('mod_dialog');
                //   if (this.dialogEl != null) {
                //     this.dialogEl.components.mod_dialog.confirmResponse("You can't drop any more of those here.");
                //   }
                } 
            };
        } 
    }

  
  async function FetchSceneInventoryObject(oID, equip, tags, eventData) { //add a single scene inventory object, e.g. child object spawn that isn't in initial collection, but don't init everything
    // let objexEl = document.getElementById('sceneObjects');   

    // if (objexEl && !objexEl.components.mod_objex.returnObjectExists(oID)) {
 
    // if (oIDs.length > 0) {
      // objexEl.components.mod_objex.dropObject(data.inventoryObj.objectID);
      let objdata = {};
      objdata.oIDs = [oID];
    //   var xhr = new XMLHttpRequest();
    //   xhr.open("POST", '/scene_inventory_objex/', true);
    //   xhr.setRequestHeader('Content-Type', 'application/json');
    //   xhr.send(JSON.stringify(data));
    //   xhr.onload = function () {
    //     // do something to response
        
    //     let response = JSON.parse(this.responseText);
    //     // console.log("gotsome objex: " + response.objex.length);
    //     if (response.objex.length > 0) {
    //         console.log("fetched scene inventory objex : " +response.objex.length);
    //         // objexEl.components.mod_objex.addFetchedObject(response.objex[0]); //add to scene object collection, so don't have to fetch again
    //         response.objex[0].instanceTags = tags;
    //         if (equip) {
    //         //   objexEl.components.mod_objex.equipInventoryObject(oID, tags, eventData)
    //             EquipObject(response.objex[0], {});
    //         } 
    //     }
       
    //   }


    try {
        const response = await fetch('/scene_inventory_objex/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(objdata)
        });

        // Fetch fulfills on HTTP errors (404, 500) so you must check .ok manually
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log("fetched a sceneinventoryobject "+ JSON.stringify(data));

        if (data.objex && data.objex.length) { //should really only be one, but...
            data.objex[0].instanceTags = tags;
            if (equip) {
                if (tags) {
                    data.objex[0].instanceTags = tags;
                }
                EquipObject(data.objex[0], {});
            } 
        }
    } catch (error) {
        console.error('Network or Parsing Error:', error);
    }

  }
  
  function AddUserInventoryObjects (items) {
    let oIDs = [];
    if (items) {
        for (let i = 0; i < items.length; i++) {
            // if (sceneInventory[i].objectID && ReturnObjectData(sceneInventory[i].objectID) == null) { //if we don't already have this object data, need to fetch it
            //     if (!oIDs.includes(sceneInventory[i` ].objectID)) { //prevent duplicates
            //     // if ()
            if (items[i].objectID) {
                console.log("userInventory object " + items[i])
                oIDs.push(items[i]);
                }
            } 
        }
        FetchUserInventoryObjex(oIDs); 
    }
    
  function AddSceneInventoryObjects () { //get full list of objects in scene inventory, id those not already part of scene
    let oIDs = [];
    // this.fromSceneInventory = true;
    // // this.fromSceneInventory = objex._id //top level of inventory object, items are array property //NO, this is now the sceneID, set in each inventory_item//NOOO, it's nothing
    // // if (objex.inventoryItems != undefined && objex.inventoryItems.length > 0) {
    //     this.sceneInventoryItems = inventory_items;
    // }
    console.log("gots sceneinventory items: " + JSON.stringify(sceneInventory));
    //wait, need to cache the locations where to place the fetched objs... :|
    if (sceneInventory) {
        for (let i = 0; i < sceneInventory.length; i++) {
       
        if (sceneInventory[i].objectID) { //just check that the thing has a valid oID
            console.log( sceneInventory[i].objectID)
            oIDs.push(sceneInventory[i].objectID);
        }

        }
    }
    // console.log("need to fetch sceneinventory: " + oIDs);
    FetchSceneInventoryObjex(oIDs); 
    
}

  function FetchUserInventoryObjex(oIDs) { //fetch user inventory objects, collected and persisted in userInventory
    // let objexEl = document.getElementById('sceneObjects');    
    if (oIDs.length > 0) {
      // objexEl.components.mod_objex.dropObject(data.inventoryObj.objectID);
      let data = {};
      data.oIDs = oIDs;
        console.log("tryna fetch userInventory oids " + oIDs);
        var xhr = new XMLHttpRequest();
        xhr.open("POST", '/user_inventory_objex/', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(JSON.stringify(data));
        xhr.onload = function () {
            // do something to response
            // console.log("fetched obj resp: " +this.responseText);
            let response = JSON.parse(this.responseText);
            // console.log("gotsome objex: " + JSON.stringify(response.objex));
            if (response.objex.length > 0) {
                for (let i = 0; i < response.objex.length; i++) {
                    // console.log("pushing userInventory object " + JSON.stringify(response.objex[i]));
                    let locObj = {};
                    locObj.objectData = structuredClone(response.objex[i]);
                    
                    locationObjex.push(locObj);
                }
            }

            }
        }
    }



  function FetchSceneInventoryObjex(oIDs) { //fetch scene inventory objects, i.e. stuff dropped by users, as part of volatile sceneInventory
    // let objexEl = document.getElementById('sceneObjects');    
    if (oIDs.length > 0) {
      // objexEl.components.mod_objex.dropObject(data.inventoryObj.objectID);
      let data = {};
      data.oIDs = oIDs;
        console.log("tryna fetch sceneInventory oids " + oIDs);
        var xhr = new XMLHttpRequest();
        xhr.open("POST", '/scene_inventory_objex/', true);
        xhr.setRequestHeader('Content-Type', 'application/json');
        xhr.send(JSON.stringify(data));
        xhr.onload = function () {
            // do something to response
            // console.log("fetched obj resp: " +this.responseText);
            let response = JSON.parse(this.responseText);
            console.log("gotsome sceneInventory objex: " + response.objex.length);
            if (response.objex.length > 0) {
    
                for (let s = 0; s < sceneInventory.length; s++) {
                    for (let i = 0; i < response.objex.length; i++) {
                        console.log(sceneInventory[s].objectID +" VS " + response.objex[i]._id);
                        if (sceneInventory[s].objectID == response.objex[i]._id) {

                            
                            // objexEl.components.mod_objex.addFetchedObject(response.objex[i]); //add to scene object collection, so don't have to fetch again
                            //use locs and instantiate!
                            // console.log(i + " vs " + response.objex.length - 1);
                            
                            // locationObjex.push(response.objex[i]);
                            response.objex[i].fromSceneInventory = true;
                            response.objex[i].sceneInventoryID = sceneInventory[s]._id;
                            console.log("scene inventory object " + response.objex[i].name + " inventoryID " + response.objex[i].sceneInventoryID);
                            const si = {}
                            si.object = response.objex[i];
                            si.location = sceneInventory[s].location;
                            sceneInventoryObjex.push(si);
                            // await LoadAndDropSingleObject(response.objex[i], sceneInventory[s].location);
                        
                        }
                    }
                    // sceneInventory.push(response.objex[i]);
                    // if (i == response.objex.length - 1) {
                    // //   objexEl.components.mod_objex.loadSceneInventoryObjects(); //ok load em up
                    // }
                }

                    //     } else {
                    //     //   objexEl.components.mod_objex.loadSceneInventoryObjects(); //ok load em up
                    //     }
                    // }
                // } else {
                // //   objexEl.components.mod_objex.loadSceneInventoryObjects(); //ok load em up
                // }

                // for (let s = 0; s < sceneInventory.length; s++) {
                //     LoadAndDropSingleObject(sceneInventory[s], sceneInventory[s].locationData);
                // }
}
        }
    }

  }
  



// export function Drop (data) {
//   var xhr = new XMLHttpRequest();
//   xhr.open("POST", '/drop/', true);
//   xhr.setRequestHeader('Content-Type', 'application/json');
//   xhr.send(JSON.stringify(data));
//   xhr.onload = function () {
//     // do something to response
//     console.log(this.responseText);
//     if (this.responseText.toLowerCase().includes('updated')) {
     
      
//     } else if (this.responseText.toLowerCase().includes('no drop')) {
//     //   this.dialogEl = document.getElementById('mod_dialog');
//     //   if (this.dialogEl != null) {
//     //     this.dialogEl.components.mod_dialog.confirmResponse("You can't drop that here.");
//     //   }
//     } else if (this.responseText.toLowerCase().includes('maxxed')) {
//     //   this.dialogEl = document.getElementById('mod_dialog');
//     //   if (this.dialogEl != null) {
//     //     this.dialogEl.components.mod_dialog.confirmResponse("You can't drop any more of those here.");
//     //   }
//     } 
//   };
// }
// export function Pickup (data, id) {
//   console.log("tryna act on " + id);
//   let objEl = document.getElementById(id);
//   if (objEl != null) {
//     var xhr = new XMLHttpRequest();
//     xhr.open("POST", '/pickup/', true);
//     xhr.setRequestHeader('Content-Type', 'application/json');
//     xhr.send(JSON.stringify(data));
//     xhr.onload = function () {
//       // do something to response
//       console.log(this.responseText);
//       this.dialogEl = document.getElementById('mod_dialog');
//       if (this.dialogEl != null) {
        
//         if (this.responseText.toLowerCase().includes("saved")) { //put in inventory
//           if (data.action.sourceObjectMod.toLowerCase() == "remove") {
//             objEl.components.mod_object.hideObject();
//           }
//           this.dialogEl.components.mod_dialog.confirmResponse("Saved to inventory!");
//           console.log('pickedup!');
//         } else if (this.responseText.toLowerCase().includes("consume")) { //
          
//           console.log("tryuna consumobjEl");
//           if (data.action.sourceObjectMod.toLowerCase() == "remove") {
//             objEl.components.mod_object.hideObject();
//           }
//           if (data.action.sourceObjectMod.toLowerCase() == "replace model") {
//             objEl.components.mod_object.replaceModel(data.action.modelID);
//           }
//           if (data.action.sourceObjectMod.toLowerCase() == "replace object") {
//             objEl.components.mod_object.replaceObject(data.action.objectID);
//           }
//           // if (data.action.sourceObjectMod.toLowerCase() == "equip") {
//           //   objEl.components.mod_object.equipObject(data.action.objectID);
//           // }

//           if (data.action.sourceObjectMod.toLowerCase() == "random location") {
//             objEl.components.mod_object.randomLocation();
//           }
//           this.dialogEl.components.mod_dialog.confirmResponse("Refreshing!");
//           console.log("consumed");
//         } else if (this.responseText.toLowerCase().includes("equip")) {
//           console.log("tryna equi9p dout");
//         } else {
//           console.log("maxed");
//           this.dialogEl.components.mod_dialog.confirmResponse("You can't have any more of those");
//         }
//       }
//     };
//   }
// }