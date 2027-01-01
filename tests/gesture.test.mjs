import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Gesture} from '../src/gesture.js'
function swipe(steps,wheel=true){
 const g=new Gesture(wheel)
 return steps.map(([x,y,t])=>g.push(x,y,t)).filter(Boolean)
}
test('physical direction is independent of natural scrolling',()=>{
 for(const s of [-1,1]){
  assert.equal(swipe([[32*s,24*s,0]])[0].dir,1)
  assert.equal(swipe([[-32*s,24*s,0]])[0].dir,-1)
 }
})
test('speed changes force and stroke duration over the same distance',()=>{
 const sample=period=>swipe(Array.from({length:10},(_,i)=>[2,2,i*period]))[0]
 const fast=sample(3),medium=sample(8),slow=sample(17)
 assert.ok(fast.power>medium.power&&medium.power>slow.power)
 assert.ok(slow.power<.26&&fast.power>.26)
 assert.ok(fast.stroke<slow.stroke)
})
test('horizontal and vertical movement cannot trigger a slash',()=>{
 assert.equal(swipe([[100,2,0],[0,-70,210]]).length,0)
})
test('one stroke plus inertial scrolling fires only once',()=>{
 const inputs=[2,6,14,30,52,34,28,24,21,19,17,15,14,12,10,8,7,6,5,4,3,2,2,1,1,1]
 const steps=inputs.map((x,i)=>[x,x,i*15])
 assert.equal(swipe(steps).length,1)
 assert.equal(swipe([...steps,[30,26,402]]).length,2)
})
test('single finger resets on lift or upward return',()=>{
 const inputs=[[65,-55,30],[47,48,63],[63,64,80],[-55,-55,201],[-44,50,280]]
 assert.deepEqual(swipe(inputs,false).map(a=>a.dir),[1,-1])
})

test('burst tracks displacement through windup, freezes at contact and ignores wheel inertia',()=>{
 const g=new Gesture()
 const move=g.push(36,48,0)
 move.ultimate=true
 assert.equal(move.pixels,60)
 assert.equal(g.push(54,72,28),undefined)
 assert.equal(move.pixels,150)
 move.hit=true
 g.push(30,40,50)
 assert.equal(move.pixels,150)
 const wheel=new Gesture(true),flick=wheel.push(-30,40,0)
 flick.ultimate=true
 wheel.push(-30,40,65)
 wheel.push(-30,40,129)
 assert.equal(flick.pixels,100)
})
