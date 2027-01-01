import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Charge,motion} from '../src/gesture.js'
test('one full press doubles the same swipe exactly once',()=>{
 const c=new Charge()
 c.press();c.tick(1.05)
 const action=motion(1300,1,.7),base=action.power
 assert.equal(c.apply(action).power,2*base)
 assert.equal(c.apply(motion(1300,1,.7)).power,base)
 assert.equal(c.release(),false)
})
test('short taps change mode, partial charges scale and released charge expires',()=>{
 const c=new Charge()
 c.press();c.tick(.08);assert.equal(c.release(),true)
 c.press();c.tick(.6)
 assert.ok(Math.abs(c.ratio-.5)<.001)
 assert.equal(c.release(),false);c.tick(.95)
 assert.ok(c.ratio>.4)
 c.tick(.5);assert.equal(c.ratio,0)
})

test('double burst requires both stages and spends cooldown only on a stroke',()=>{
 const c=new Charge(),swipe=()=>c.apply(motion(300,1,.7))
 c.press();c.tick(2.29)
 assert.equal(swipe().ultimate,false)
 assert.equal(c.cooldown,0)
 c.press();c.tick(1.05);c.release();c.tick(.75);c.press();c.tick(1.25)
 assert.equal(c.boost,1)
 c.release();c.tick(.8)
 assert.equal(swipe().ultimate,true)
 assert.equal(c.cooldown,12)
 c.clear();c.press();c.tick(5)
 assert.equal(c.ratio,1)
 assert.equal(swipe().ultimate,false)
 c.press();c.tick(7.5)
 assert.ok(Math.abs(c.boost-.4)<1e-8)
 c.tick(.76);assert.equal(swipe().ultimate,true)
 c.reset();c.press();c.tick(3);c.release();c.tick(1.3)
 assert.equal(swipe().ultimate,false)
 assert.equal(c.cooldown,0)
})
