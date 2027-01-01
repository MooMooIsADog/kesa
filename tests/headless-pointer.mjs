// Headless Chrome on macOS rejects native pointer lock. Gameplay replays use
// the same asynchronous events. verify-pointer.mjs separately tests Chrome.
export function simulatePointerLock(){
 let owner=null
 Object.defineProperty(document,'pointerLockElement',{get:()=>owner})
 function change(element){
  owner=element
  document.dispatchEvent(new Event('pointerlockchange'))
 }
 Element.prototype.requestPointerLock=function(){
  return Promise.resolve().then(()=>change(this))
 }
 document.exitPointerLock=()=>{if(owner)queueMicrotask(()=>change(null))}
}
