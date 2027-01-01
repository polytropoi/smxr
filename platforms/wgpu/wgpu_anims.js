import * as THREE from 'three';

import gsap from '/main/js/gsap/index.js';

import { player, camera, PauseControls } from './wgpu_controls.js';

// export function Animations (type, source, target, startpos, endpos, duration) {

export function Animations (animData) {

    const type = animData.keytype
    console.log("Animations " + type);
    switch (type) {
    
    case "Player Lerp":
        console.log("tryna player lerp to " + JSON.stringify(animData.endpos));
        // if (!target) {
        //     target = new THREE.Vector3(0, 3, -10);
        // }
        if (player) {
            let endpos = animData.endpos;

            if (!endpos) {
                endpos = new THREE.Vector3();
                endpos.x = -15;
                endpos.y = 20;
                endpos.z = -10;
                
            }
            gsap.to(player.position, {
                x: endpos.x,
                y: endpos.y,
                z: endpos.z,
                duration: 5,
                ease: "sine.inOut",
                onUpdate: () => {
                    // camera.lookAt(endpos);
                },
                onComplete: () => {
                    PauseControls (false);
                }
            });
        } else { //i.e. it's an orbit / map controller, no player parent
            PauseControls (true);
            let endpos = animData.endpos;

            let lookTarget = animData.lookTarget;

            if (!endpos) {
                endpos = new THREE.Vector3();
                endpos.x = -15;
                endpos.y = 20;
                endpos.z = -10;
                
            }
            gsap.to(camera.position, {
                x: endpos.x,
                y: endpos.y,
                z: endpos.z,
                duration: 5,
                ease: "sine.inOut",
                onUpdate: () => {
                     const worldSpacePos = new THREE.Vector3();
                     lookTarget.getWorldPosition(worldSpacePos);
                    if (lookTarget) {
                        if (controls) {
                            // controls.target.set(worldSpacePos.x,worldSpacePos.y,worldSpacePos.z); 
                            camera.lookAt(worldSpacePos);
                        } else {
                            camera.lookAt(worldSpacePos);
                        }
                    }
                },
                onComplete: () => {
                    // PauseControls (false);
                    const worldSpacePos = new THREE.Vector3();
                    lookTarget.getWorldPosition(worldSpacePos);
                    if (lookTarget) {
                        if (controls) {
                            controls.target.set(worldSpacePos.x,worldSpacePos.y,worldSpacePos.z); 
                        } else {
                            camera.lookAt(worldSpacePos);
                        }
                    }
                    // camera.attach(lookTarget);
                }
            });
        }
        break;
    }
}

export class Beatable {
    constructor(options){
        console.log("new beatable " + options.mesh.name);
        this.oScale = 1;
        this.mesh = options.mesh;
        this.targetScale = new THREE.Vector3(2, 2, 2);
        this.alpha = 0;
        this.beatMe = false;
        this.useTween = false;
    }
    triggerBeat () {
        console.log("triggerBeat!")
        this.beatMe = true;

        this.mesh.scale.set(1, 1, 1);
        // this.mesh.material.opacity = 1;

        if (this.useTween) {
        const scaleUp = new TWEEN.Tween(this.mesh.scale)
            .to({ x: 1.5, y: 1.5, z: 1.5 }, 100)
            .easing(TWEEN.Easing.Quadratic.Out);
            // .repeat(1);
            // .start();
        const scaleDown = new TWEEN.Tween(this.mesh.scale)
            .to({ x: 1, y: 1, z: 1 }, 100)
            .easing(TWEEN.Easing.Quadratic.Out);
            // .repeat(1);
            // .start();

            scaleUp.chain(scaleDown);
            scaleUp.start();
        }

        gsap.to(this.mesh.scale, {
            x: 1,
            y: 1.2,
            z: 1,
            duration: 0.2,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: 1,
            });

        // gsap.to(this.mesh.material, {
        //     opacity: 0.25,
        //     duration: 0.9,
        //     ease: 'sine.inOut',
        //     yoyo: true,
        //     repeat: 1,
        //     });
        // new TWEEN.Tween(this.mesh.material)
        //     .to({ opacity: 0 }, 1200)
        //     .easing(TWEEN.Easing.Quadratic.Out)
        //     .repeat(1)
        //     .start();
        // this.update();
    }
    // cameraMove (position, duration, lookTarget) {

    //     const target = new THREE.Vector3(0, 1, 0);

    //             gsap.to(camera.position, {
    //             x: 5,
    //             y: 3,
    //             z: 8,
    //             duration: 1.5,
    //             ease: "power3.inOut",
    //             onUpdate: () => {
    //                 camera.lookAt(target);
    //             },
    //     });

    // }
    update (delta) {

        if (this.beatMe) {
            console.log("tryna update a beatable!");
            if (this.alpha == 1) {
                this.beatMe = false;
                this.mesh.scale.set(this.oScale,this.oScale,this.oScale);
                this.alpha = 0;
            } else {
                this.alpha = 1 - Math.exp(-10 * delta);
                this.mesh.scale.lerp(this.targetScale, this.alpha);
                // this.update();
            }
        
        }

    }
}