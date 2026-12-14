
import { sceneLocations, GoToNext, GoToPrevious, videoEl, localData } from "../../connect/connect.js";
import { primaryAudioEl, youtubeIsPlaying, youtubeReady, primaryAudioHowl, MediaTimeUpdate, currentMediaName, fancyTimeFormat, updatePrimaryTransportSlider} from "../../connect/media.js";
// import { StartPopup } from "../platforms/wgpu/wgpu_ui.js";
import { LoadPrimaryAudioHowl } from "./media.js";
import { settings, sceneType } from "./settings.js";
let timeKeysIndex = 0;
let pauseLoops = false;
let loopIntervals = [];
let eventTriggersSet = false;

let map_update = new Event("map-update"); //as in vtt map
let audio_viz = new Event("audio-viz"); //calling all audio actives
let ready_event = new Event("ready-event"); //settings and data ready, init the things
export let equip_inventory_object_event = new Event("equip-inventory-object-event");  //to reuse the dialogs.js stuff
export let drop_inventory_object_event = new Event("drop-inventory-object-event");
export let dequip_event = new Event("dequip-event");
export let sequence_event = new Event("sequence-event");
export let data_event = new Event("data-event");
export let location_event = new Event("location-event");
export let avatar_event = new Event("avatar-event");

export let timed_event = new Event("timed-event"); //good old timedEvents

export let sequenceInt = -1;

// export let remove_inventory_object_event = new Event("remove-inventory-object-event"); 

 let duration, timeString, listenerInterval, seek;
 export let percentComplete;

// export let eventEl = document.createElement("div"); //reuse for various events above
// eventEl.id = "eventEl";

let eventEl = document.getElementById("eventEl");


export let selectedPosition = {};
export let timeKeysData = {};
export let tkStarttimes = [];
export let timedEventsListenerMode;
let isListening = false;
let lastTimedEvent = "";

export let beatElements;

// let currentPrimaryAudioTime = 0;
////////////////////////////////////// main method for timed events listening to all the things.../////////////////////////

export function CreateAvatarEvent (avatarData) { //caught in wgpu_inventory.js
      
      avatar_event.details = avatarData;
      eventEl.dispatchEvent(avatar_event);
      console.log("dispatched  createavatarevent " + JSON.stringify(avatarData));
}

export function DeleteAvatarEvent(avatarID) {

      avatar_event.details = {'type': 'delete', 'avatarID': avatarID};
      eventEl.dispatchEvent(avatar_event);
}
export function MoveAvatarEvent (avatarData) { //caught in wgpu_inventory.js
      avatar_event.details = avatarData;
      eventEl.dispatchEvent(avatar_event);
}

export function UpdateRoomUsers(roomUserString) {
   avatar_event.details = {'type': 'update room users', 'stringRoomUsers': roomUserString};
   // avatar_event.details = roomUserString;
   eventEl.dispatchEvent(avatar_event);
   // console.log("roomUsersString : " + roomUserString);
}

export function SetSequenceInt (int) { //called elsewhere to limit loop depending on what is using it (skyboxes, poi locations, etc.)
   sequenceInt = int;
}

export function SequenceEvent(type) {
   if (type == "next") {
      sequenceInt++;
   }
   sequence_event.details = type;
   eventEl.dispatchEvent(sequence_event);
}

export function SettingsLoaded() {
   console.log("settings loaded READY EVENT");
      eventEl.dispatchEvent(ready_event);
}

export function LocalDataLoaded() {
   console.log("localmods data loaded from indexedDb!");
   const details = {};
   details.type = "idbloaded";
   data_event.details = details;
   eventEl.dispatchEvent(data_event);
}

export function ClearLocalSceneData() {
   console.log("tryna clear local scene data ");
   // data_event.details = "clearLocalData";
   const details = {};
   details.type = "clearLocalData";
   data_event.details = details;
   eventEl.dispatchEvent(data_event);
}

export function SendLocationEvent(eventType, filename, filetype, position) {
   console.log("sending location event!");
   location_event.details = {};
   location_event.details.eventType = eventType;
   location_event.details.filename = filename;
   location_event.details.filetype = filetype;
   location_event.details.position = position;

   eventEl.dispatchEvent(location_event);
}

export function SetSelectedPosition(tilename, xpos, ypos) { //bit for aframe
   selectedPosition.x = parseFloat(xpos).toFixed(2);
   selectedPosition.y = parseFloat(ypos).toFixed(2);
   selectedPosition.tilename = tilename; 
}

export function InitAudioViz (mode) {

   if (!mode) {
      mode == "Classic LEDs";
   }
      audio_viz.details = mode;
      eventEl.dispatchEvent(audio_viz);
}
export function ResetTimedEvents () {
    timeKeysIndex = 0;
}

export function MapUpdate(phID) {
   map_update.details = phID;
   eventEl.dispatchEvent(map_update);
   console.log("tryhna fire map-update")
}
//    SetEventTriggers();
// function SetEventTriggers () {
//    eventTriggersSet = true;

//    beatEvent = new CustomEvent('beat-event', {
//    bubbles: true,
//    detail: {
//       message: 'Data passed with the event',
//       timestamp: Date.now()
//    }
// });
// }
export function UpdatePrimaryTransportSlider(value) {
   const secs = primaryAudioHowl.duration() * value * .01;
   console.log("transport slider value " + value +" secs "+ secs);
      if (primaryAudioHowl) {
         // primaryAudioHowl.seek(value)
   
         // localStorage
         // currentPrimaryAudioTime = secs;

         console.log("seeking " + secs +  " in primaryAudioHowl");
         primaryAudioHowl.seek(secs);
      }
}

function TimedEventListener () { 

   if (timedEventsListenerMode == "" && timeKeysData && timeKeysData.listenTo) {
         timedEventsListenerMode = timeKeysData.listenTo;
   }
   
   console.log("TimedEventsListener " + timedEventsListenerMode + " tkStarttimes " + tkStarttimes);

   
   if (isListening) {
      return;
   }
   isListening = true;
   timeKeysIndex = 0;
   let timekey = 0;
   // let lastTimeKey = -1;
   let lastTimeKeysIndex = -1;

 if (timeKeysData != null && timeKeysData.timekeys != undefined && timeKeysData.timekeys.length > 0) {
   
      let listenerInterval = setInterval(function () {


         if (timedEventsListenerMode != null && timedEventsListenerMode == "Primary Audio") {
         
            if (primaryAudioHowl && primaryAudioHowl != undefined && primaryAudioHowl != null && primaryAudioHowl.playing()) {
                  var seek = primaryAudioHowl.playing() ? primaryAudioHowl.seek() : 0;
               seek = Number(seek).toFixed(1);
               
               if (!duration) {
                  duration = primaryAudioHowl.duration().toFixed(2);
               }
               
               percentComplete = ((seek / duration) * 100).toFixed(2);
               updatePrimaryTransportSlider(percentComplete);
              
               if (!isNaN(seek) && seek != 0) {
                  // console.log(seek + " of " + duration);
                  if (primaryAudioHowl.playing()) {
                     //  console.log(seek + " of " + duration);
                      timeString = currentMediaName + "<br><span style='color: lightgreen'><strong> playing </strong></span>" + fancyTimeFormat(seek) + " / " + fancyTimeFormat(duration) + " - " + percentComplete + "%";
                     MediaTimeUpdate(timeString, percentComplete);
                    
                  } else {
                     timeString = currentMediaName + "<br><span style='color: red'><strong> stopped </strong></span>" + fancyTimeFormat(seek) + " / " + fancyTimeFormat(duration) + " - " + percentComplete + "%";
                     MediaTimeUpdate(timeString, percentComplete);
                     
                  }
               } else {
                  timeString = currentMediaName + "<br><span style='color: red'><strong> stopped </strong></span>" + fancyTimeFormat(seek) + " / " + fancyTimeFormat(duration) + " - " + percentComplete + "%";
                     MediaTimeUpdate(timeString, percentComplete);
                    
               }
            

               const primaryAudioTime = primaryAudioHowl.seek(); //why not use seek above //bc it might be nan?
               if (primaryAudioTime == 0) {
                  return;
               }
               percentComplete = ((primaryAudioTime / duration) * 100).toFixed(2);
               // console.log("primaryAudio " + percentComplete);
               updatePrimaryTransportSlider(percentComplete);
               
               if (timeKeysIndex < tkStarttimes.length  && timeKeysIndex > lastTimeKeysIndex) { 
                  timekey = parseFloat(tkStarttimes[timeKeysIndex]);
                
                  if (primaryAudioTime > timekey && timekey < primaryAudioTime + .1) { //hrm...
                     // lastTimeKey = timekey;
                   lastTimeKeysIndex = timeKeysIndex; //um, if scrubbed, look up closest one? 
                              
                     if (timekey && timekey != NaN) {//not not a number

                           console.log("TRYNA PLAY TIMEKEY "+ JSON.stringify(timeKeysData.timekeys[timeKeysIndex]) +" at primaryAudioTime "+ primaryAudioTime.toString() );
                           PlayTimedEvent(timeKeysData.timekeys[timeKeysIndex]);
                           
                           timeKeysIndex++;
                
                     }
                  }
               } else {
                  timeKeysIndex = 0;
               }
            }
               // }
         } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'primary video') {
            if (videoEl != null && !videoEl.paused && timekey > 0) {
            console.log(videoEl.currentTime + " timeKeysIndex " + timeKeysIndex + " type " + timeKeysData.timekeys[timeKeysIndex].keytype);
               
               if (videoEl.currentTime < 1) {
                  timeKeysIndex = 0; 
                  console.log("resetting timekeysindex!");
               }
               if (videoEl.currentTime <= timekey) {
                  //prease stanby...
               } else {
                  if (timeKeysIndex < tkStarttimes.length) {
                     // console.log("vid event " + timeKeysData[timeKeysIndex]);
                     PlayTimedEvent(timeKeysData.timekeys[timeKeysIndex]);
                     timeKeysIndex++;
                  } else {
                     console.log("end");
                     clearInterval(listenerInterval);
                  }
               
               }
            }
         } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'youtube') { 
         // if (timeKeysData.timekeys[timeKeysIndex].keytype == "Reset Timekeys") {
         //    timeKeysIndex = 0;
         // }
            // console.log("tryna listen to youtube timedEvents " + youtubeIsPlaying + " " +  timekey);
            if (timeKeysIndex < tkStarttimes.length) { //TODO 
                  timekey = parseFloat(tkStarttimes[timeKeysIndex]);
            }
            if (youtubeReady && youtubePlayer && window.youtubePlayer != null && youtubeIsPlaying && timekey > 0) {
               if (window.youtubePlayer.getCurrentTime() <= .1) {
                  timeKeysIndex = 0; 
                  console.log("resetting timekeysindex!");
               }
               if (window.youtubePlayer.getCurrentTime() <= timekey) {
               //    wait a scootch
               //    console.log(window.youtubePlayer.getCurrentTime() + " vs " + timekey);
               } else { 
                  
               if(timeKeysIndex < tkStarttimes.length) {
                     // console.log("FIRING " + window.youtubePlayer.time + " vs " + timekey);
                  //    console.log("youtube event index " + timeKeysIndex + " " + JSON.stringify(timeKeysData.timekeys[timeKeysIndex]));
                     PlayTimedEvent(timeKeysData.timekeys[timeKeysIndex]);
                     timeKeysIndex++;
                  } else {
                     console.log("end timedEvents for youtube");
                     clearInterval(listenerInterval);
                     // ClearIntervals();
                  }
               }
            } else {
               // console.log("youtube not playing!");
            }
         } else {
            console.log("no listener mode!?!@");
         }

         // }
         // } else {
         //    console.log("no listener mode!?!@");
         // }
   
      }, 50);
   }
}

export function PauseIntervals (pauseBool) {
   
   pauseLoops = pauseBool;
   console.log("loops are paused " + pauseLoops + " percentCOmpklete "  +percentComplete);
   timeString = currentMediaName + "<br><span style='color: red'><strong> stopped </strong></span>" + fancyTimeFormat(seek) + " / " + fancyTimeFormat(duration) + " - " + percentComplete + "%";
   MediaTimeUpdate(timeString, percentComplete);
   updatePrimaryTransportSlider(percentComplete);

}
export function ClearIntervals () {
   console.log("tryna ClearIntervals");
   for (let i = 0; i < loopIntervals.length; i++) {
      console.log("clearing interval " + i);
      clearInterval(loopIntervals[i]);
   }
   // clearInterval(listenerInterval);
}



function LoopTimedEvent(keyType, duration, keydata, keytags) {
   
   console.log("tryna LoopTimedEvent pausedLoops " + pauseLoops );
   duration = parseFloat(duration).toFixed(2) * 1000;
   console.log("tryna looop " + keyType  + " " +duration);
   if (!beatElements) { 
      beatElements = document.getElementsByClassName("beatme"); //aframe or plain html
   }
   
   let envEl = document.getElementById('enviroEl');
   let skyEl = document.getElementById('skyEl');
   
   let theInterval = setInterval(function () {
      if (!pauseLoops) {

         console.log("tryna displatch looped timed_event " + keyType);
         const details = {};
         
         details.keytype = keyType; //umm, should just pass in the original timedeventkey?
         details.keyduration = duration;
         details.keydata = keydata;
         details.keytags = keytags;
         timed_event.details = details;

         eventEl.dispatchEvent(timed_event);

         if (keyType == "Next") {
            console.log("next loop " + duration);
            GoToNext();
         } 
         if (keyType.toLowerCase().includes("beat")) {
            console.log("beat loop " + duration);

            if (sceneType == "aframe" && beatElements != null) {
               // console.log("beat objex " + beatElements.length)
               
               for (let i = 0; i < beatElements.length; i++) {
               // if (Math.random() > .5) { //hrm, toggle how?
                  if (beatElements[i].components.mod_model != undefined) {
                     beatElements[i].components.mod_model.beat(.75, duration);
                  } else if (beatElements[i].components.mod_object != undefined) {
                     beatElements[i].components.mod_object.beat(.75, duration);
                  } else if (beatElements[i].components.cloud_marker != undefined) {
                     beatElements[i].components.cloud_marker.beat(.15, duration);
                  } else if (beatElements[i].components.mod_physics != undefined) {
                     beatElements[i].components.mod_physics.randomPush();
                  }
               // }
               }
            } else {
             
            }
            if (envEl != null) {
               envEl.components.enviro_mods.beat(.5);
               
            }
         }
         if (keyType.toLowerCase().includes("random time")) {
            if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'primary audio') {
               if (primaryAudioEl != null) {
                  // console.log("beat volume " + volume);
                  primaryAudioEl.components.primary_audio_control.randomTime();//only for aframe!
               }
            } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'primary video') {
               var videoControllerEl = document.getElementById('primary_video_0');  
               if (videoControllerEl != null) {
                  console.log("gotsa video embedVideo");
                  let videoController = videoControllerEl.components.vid_materials_embed;
                  if (videoController) {
                     videoController.randomTime();
                  }
               }
            } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'youtube') {
               let youtube_player = document.getElementById("youtubePlayer").components.youtube_player;
               if (youtube_player) {
                  youtube_player.randomTime();
               }
            }
         }

         if (keyType.toLowerCase().includes("color tweak")) {
            console.log("tryna beat loop");
            if (envEl != null) {
               // console.log("beat volume " + volume);
               envEl.components.enviro_mods.colortweak();
            }
         }
         if (keyType.toLowerCase().includes("color lerp")) {
            console.log("tryna color lerp");
            if (envEl != null) {
               // console.log("beat volume " + volume);
               envEl.components.enviro_mods.colorlerp(duration);
            } else if (skyEl != null) {
               
               skyEl.components.mod_sky.colorlerp();
            }
         }
         if (keyType.toLowerCase().includes("picture next")) {
            let picGroupMangler = document.getElementById("pictureGroupsData");

            if (picGroupMangler != null && picGroupMangler != undefined && picGroupMangler.components.picture_groups_control) {
            console.log("picture next event!");
            //    document.querySelector("#pictureGroupPanel").setAttribute('visible', true);
            //   picGroupMangler.components.picture_groups_control.toggleOnPicGroup();
            //   picGroupMangler.components.picture_groups_control.NextButtonClick();
              // console.log(JSON.stringify(this.skyboxData));
            }
            let picGroupEls = document.querySelectorAll(".picgroup");
            for (let i = 0; i < picGroupEls.length; i++) {
               let cloudmarker = picGroupEls[i].components.cloud_marker;
               if (cloudmarker) {
                  cloudmarker.loadMedia();
               } else {
                  let localmarker = picGroupEls[i].components.local_marker;
                  if (localmarker) {
                     localmarker.loadMedia();
                  }
               }
               
            }
         }
         if (keyType == "Player Look") {

            if (keytags && keytags.length && keytags != "undefined") {
              //otherwise check the tags against classes
            //   camLockButton
               console.log("checking tags for Player Look timedevent " + keytags);
               let theQuery = "." + keytags;
               let taggedEls = document.querySelectorAll(theQuery);  //need to split!
               let randomIndex = Math.floor(Math.random()*taggedEls.length);
               
               if (taggedEls[randomIndex] && taggedEls[randomIndex].id) {
                  console.log("tryna get random index " + randomIndex +" of taggedEls "+ taggedEls.length + " id "+ taggedEls[randomIndex].id) ;
                  player.components.player_mover.lookAt(0, "#" +CSS.escape(taggedEls[randomIndex].id));
               }
               
               // for (let i = 0; i < taggedEls.length; i++) {

               // }
               
            }

         } 
      } else {
         console.log("loops are paused");
      }
   }, duration);
   loopIntervals.push(theInterval);
}  //end loop event

function PlayTimedEvent(timeKey) {
   
      console.log("PlayTimedEvent timekey: " + JSON.stringify(timeKey));
   if (lastTimedEvent.keystarttime === timeKey.keystarttime && lastTimedEvent.keytype === timeKey.keytype) {
      console.log("lastTimedEvent is the same as this timeKey!");
      return;
   }
   lastTimedEvent = timeKey;


   let duration = 1;
   if (timeKey.keyduration) {
      duration = timeKey.keyduration * 1000;
   }

         // console.log("tryna displatch beatz");


   let posObj = {};
   let rotObj = {};
   let tempLabel = "";
   if (timeKey.keydata.toLowerCase().includes('loop')) {
      LoopTimedEvent(timeKey.keytype, timeKey.keyduration, timeKey.keydata, timeKey.keytags); //above
      // return null;
      if (timeKey.keytype.toLowerCase().includes("color lerp")) {
         console.log("tryna beat loop");
         let envEl = document.getElementById('enviroEl');
         if (envEl != null && envEl.components.enviro_mods) {
            // console.log("beat volume " + volume);
            duration = timeKey.keyduration * 1000;
            envEl.components.enviro_mods.colorlerp(duration); //does loop on arg
         }
      }
   } else {
      timed_event.details = timeKey;
      eventEl.dispatchEvent(timed_event);
   }


   if (timeKey.keytype.toLowerCase().includes("Player Follow Path")) {
      let curveDriver = document.getElementById("cameraCurve");
      if (curveDriver && settings && timedEventsListenerMode ) {
        let modCurveComponent = curveDriver.components.mod_curve;
        if (modCurveComponent) {
          modCurveComponent.toggleMove(true);
          // PlayPauseMedia();
        }
      }
   }
   if (timeKey.keytype.toLowerCase().includes("beat")) {
      if (primaryAudioEl != null) { //i.e. aframe
         // console.log("beat volume " + volume);
         primaryAudioEl.components.primary_audio_control.timekey_beat(.5);
      } else {
         // console.log("tryna displatch beatz");
         // timed_event.details.type = "beat";
         // eventEl.dispatchEvent(timed_event);

      }
      if (!beatElements) { 
         beatElements = document.getElementsByClassName("beatme"); //aframe or plain html
      }
      // let beatElements = document.getElementsByClassName("beatme");
      let envEl = document.getElementById('enviroEl');
      // let skyEl = document.getElementById('skyEl');
      console.log("beat loop " + duration);
      if (beatElements != null) {
         // console.log("beat objex " + beatElements.length)
         
      for (let i = 0; i < beatElements.length; i++) {
         // if (Math.random() > .5) { //hrm, toggle how?
            if (beatElements[i].components.mod_model != undefined) {
               beatElements[i].components.mod_model.beat(.75, duration);
            } else if (beatElements[i].components.mod_object != undefined) {
               beatElements[i].components.mod_object.beat(.75, duration);
            } else if (beatElements[i].components.cloud_marker != undefined) {
               beatElements[i].components.cloud_marker.beat(.15, duration);
            } else if (beatElements[i].components.mod_physics != undefined) {
               beatElements[i].components.mod_physics.randomPush();
            }
         // }
      }
      }
      if (envEl != null) {
         envEl.components.enviro_mods.beat(.5);
         
      }
   }
   if (timeKey.keytype.toLowerCase().includes("stop trigger audio")) {
      var triggerAudioController = document.getElementById("triggerAudio");
      if (triggerAudioController != null) {
        triggerAudioController.components.trigger_audio_control.stopTriggerAudio();
      }
   }

   if (timeKey.keytype.toLowerCase().includes("random time")) {
      if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'primary audio') {
         if (primaryAudioEl != null) {
            // console.log("beat volume " + volume);
            primaryAudioEl.components.primary_audio_control.randomTime();
         }
      } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'primary video') {
         var videoControllerEl = document.getElementById('primary_video_0');  
         if (videoControllerEl != null) {
            console.log("gotsa video embedVideo");
            let videoController = videoControllerEl.components.vid_materials_embed;
            if (videoController) {
               videoController.randomTime();
            }
         }
      } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'youtube') {
         let youtube_player = document.getElementById("youtubePlayer").components.youtube_player;
         if (youtube_player) {
            youtube_player.randomTime();
         }
      }
   }
   if (timeKey.keytype.toLowerCase().includes("goto time")) {
      if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'primary audio') {
         if (primaryAudioEl != null) {
            // console.log("beat volume " + volume);
            primaryAudioEl.components.primary_audio_control.gotoTime(timeKey.keydata);
         }
      } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'primary video') {
         if (settings.sceneType == "Default" || settings.sceneType == "AFrame") {
            var videoControllerEl = document.getElementById('primary_video_0');  
            if (videoControllerEl != null) {
               console.log("gotsa video embedVideo");
               let videoController = videoControllerEl.components.vid_materials_embed;
               if (videoController) {
                  videoController.gotoTime(timeKey.keydata);
               }
            }
         } else { //normal html, just ?
            video.currentTime = timeKey.keydata;
         }
      } else if (timedEventsListenerMode != null && timedEventsListenerMode.toLowerCase() == 'youtube') {
         let youtube_player = document.getElementById("youtubePlayer").components.youtube_player;
         if (youtube_player) {
            youtube_player.goToTime(timeKey.keydata);
         }
      }
   }
   if (timeKey.keytype.toLowerCase().includes("text show")) {
      console.log("tryna text show ");
      let greetingDialogEl = document.getElementById("sceneGreetingDialog");
      if (greetingDialogEl) {
         let dialogComponent = greetingDialogEl.components.scene_greeting_dialog;
         if (dialogComponent) {
            console.log("tryna modGreeting " + timeKey.keydata);
            dialogComponent.setLocation();
            dialogComponent.modQuest(timeKey.keydata);
         } else {
            console.log("caint find no dangblurn dialog component!");
         }
      } else {
         console.log("sceneGreetingDialog element missing!");
      }
   }
   if (timeKey.keytype.toLowerCase().includes("text index")) {
      let greetingDialogEl = document.getElementById("sceneGreetingDialog");
      if (greetingDialogEl) {
         let dialogComponent = greetingDialogEl.components.scene_greeting_dialog;
         if (dialogComponent) {
            console.log("tryna modGreeting " + timeKey.keydata);
            dialogComponent.setLocation();
            dialogComponent.modQuest(timeKey.keydata);
         } else {
            console.log("caint find no dangblurn dialog component!");
         }
      }
   }
   if (timeKey.keytype.toLowerCase().includes("text next")) {
      let greetingDialogEl = document.getElementById("sceneGreetingDialog");
      if (greetingDialogEl) {
         let dialogComponent = greetingDialogEl.components.scene_greeting_dialog;
         if (dialogComponent) {
            console.log("tryna modGreeting " + timeKey.keydata);
            dialogComponent.setLocation();
            dialogComponent.modQuest(timeKey.keydata);
         } else {
            console.log("caint find no dangblurn dialog component!");
         }
      }
   }
   if (timeKey.keytype.toLowerCase().includes("clear")) {
      ClearIntervals();
   } 
   if (timeKey.keytype == "Next") {
      GoToNext();
   } 
   if (timeKey.keytype == "Previous") {
      GoToPrevious();
   } 
   if (timeKey.keytype == "Player Look") {
      let tkElID = null;
      if (timeKey.keydata) {
         tkElID = document.getElementById(timeKey.keydata.toString());
      }
      if (tkElID) { //has a specific element ID (timestamp)
         posObj = tkElID.getAttribute("position");
         player.components.player_mover.lookAt(duration, "#" +CSS.escape(timeKey.keydata.toString()));
      } else if (timeKey.tags && timeKey.keytags.length) { //otherwise check the tags against classes
         console.log("checking tags for Player Look timedevent " + timeKey.keytags);
         
      } else { //try to match element name
         console.log("caint find el " + timeKey.keydata);
         for (let s = 0; s < sceneLocations.locations.length; s++) {
            if (timeKey.keydata.toString() == sceneLocations.locations[s].name) {
               tkElID = document.getElementById(sceneLocations.locations[s].timestamp);
               if (tkElID) {
                  posObj = tkElID.getAttribute("position");
                  player.components.player_mover.lookAt(duration, "#" +CSS.escape(timeKey.keydata.toString())); // bc ids aren't supporsed to have leading number! ok then...
               }
            }
         }  
      }
   } 
   if (timeKey.keytype == "Player Snap") {
      console.log("tryna play a Player Snap event " + timeKey.keydata.toString());
    
      let tkElID = document.getElementById(timeKey.keydata.toString());
      if (tkElID) {
         posObj = tkElID.getAttribute("position");
         player.components.player_mover.move('player', posObj, rotObj, 0, "#" +CSS.escape(timeKey.keydata.toString()));
      } else {
         console.log("caint find el " + timeKey.keydata);
         for (let s = 0; s < sceneLocations.locations.length; s++) {
            if (timeKey.keydata.toString() == sceneLocations.locations[s].name) {
               tkElID = document.getElementById(sceneLocations.locations[s].timestamp);
               if (tkElID) {
                  posObj = tkElID.getAttribute("position");
                  player.components.player_mover.move('player', posObj, rotObj, 0, "#" +CSS.escape(timeKey.keydata.toString())); // bc ids aren't supporsed to have leading number! ok then...
               }
            }
         }  
      }
   } 
   if (timeKey.keytype == "Player Lerp") {
      if (sceneType == "aframe") {
         console.log("trynba lerp to " + timeKey.keydata.toString());
         let tkElID = document.getElementById(timeKey.keydata.toString());
         // duration = timeKey.keyduration;
         if (tkElID) {
            posObj = tkElID.getAttribute("position");
            player.components.player_mover.move('player', posObj, rotObj, timeKey.keyduration, "#" +CSS.escape(timeKey.keydata.toString())); // bc ids aren't supporsed to have leading number! ok then...
         } else {
            console.log("caint find timeKey.keyData el " + timeKey.keydata);
            for (let s = 0; s < sceneLocations.locations.length; s++) {
               if (timeKey.keydata.toString() == sceneLocations.locations[s].name) {
                  tkElID = document.getElementById(sceneLocations.locations[s].timestamp);
                  if (tkElID) {
                     posObj = tkElID.getAttribute("position");
                     player.components.player_mover.move('player', posObj, rotObj, timeKey.keyduration, "#" +CSS.escape(timeKey.keydata.toString())); // bc ids aren't supporsed to have leading number! ok then...
                  }
               }
            }
         }
      } else {
         // timed_event.details.type = timeKey.keytype;
         // eventEl.dispatchEvent(timed_event);
      } 
   }
}



//////////////////////////////////////////////// set events data //////////////

export function SetPrimaryAudioEventsData () {

   // timeKeysData = JSON.parse(localStorage.getItem(room+ "_timeKeys"));
   // let timekeysData = settings.sceneTimedEvents;
   console.log("setting primary audio events data! " + JSON.stringify(timeKeysData));
   tkStarttimes = [];
   if (timeKeysData != undefined && timeKeysData != null && timeKeysData.timekeys != undefined && timeKeysData.timekeys.length > 0 )
      timeKeysData.timekeys.forEach(function (timekey) {
      tkStarttimes.push(parseFloat(timekey.keystarttime).toFixed(2));
   });
   tkStarttimes.sort(function(a, b){
      return a - b;
   });
   SetTimedEventsListenerMode("Primary Audio");
   
   TimedEventListener();

}

export function SetVideoEventsData (type) { 
   console.log("tryna SetVideoEventsData " + type);
   tkStarttimes = []; //either audio or video, not both

   
   if (timeKeysData != undefined && timeKeysData != null && timeKeysData.timekeys != undefined && timeKeysData.timekeys.length > 0 ) {
     timeKeysData.timekeys.forEach(function (timekey) {
     tkStarttimes.push(parseFloat(timekey.keystarttime).toFixed(2));
   });
   tkStarttimes.sort(function(a, b){
     return a - b;
   });
   

   // if (tkStarttimes.length > 0) {
   //    let teMode = "Primary Video";
   //       if (!timedEventsListenerMode) {
   //          teMode = timedEventsListenerMode;
   //       }
      console.log("tryna run video events listenr with timedEventsListenerMode : " + type);
      TimedEventListener();
      // }
   }
}
function SetYoutubeEventsData() {

}


export function SetTimedEventsListenerMode(mode) {
   if (mode) {
   timedEventsListenerMode = mode;
   console.log("timedEventsListnenerMode " + timedEventsListenerMode);
   } else {
      if (settings && settings.primary_mp3url) {
        
         timedEventsListenerMode = "primary audio";
         LoadPrimaryAudioHowl();
      }
   }
   



}

export function SetTimeKeysData (tkData) {
   if (tkData && tkData.timekeys && tkData.timekeys.length) {
      timeKeysData = tkData;
      console.log("SetTimeKeysData for " + timeKeysData.listenTo);
      // 
      
      localData.timedEvents = timeKeysData;

      if (timeKeysData.listenTo) {
         timedEventsListenerMode = timeKeysData.listenTo;
         if (timedEventsListenerMode.toLowerCase() == "youtube" || timedEventsListenerMode.toLowerCase() == "primary video") {
            SetVideoEventsData("youtube");
         }
      }
      // if (timedEventsListenerMode == "Primary Audio") {
      //    SetPrimaryAudioEventsData();
      // }
   }
   // if (timedEventsListenerMode) 
   // SetEventTriggers();
  
}

