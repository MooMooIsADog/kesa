import {test} from 'node:test'
import assert from 'node:assert/strict'
import {structure,damageBody,severBody,repair,percent} from '../src/health.js'
import {Charge,motion} from '../src/gesture.js'
test('200% is reachable only with a full charge and fast swipe',()=>{
 const c=new Charge(),b=structure('stone',[])
 for(const [hold,speed] of [[1,5000],[2,1500],[2,2299]]){
  c.press();c.tick(hold)
  const move=c.apply(motion(speed,1,.7))
  assert.ok(percent(move.power)<200)
  assert.equal(damageBody(b,move.power,new Set()).damage,0)
 }
 c.press();c.tick(2)
 const move=c.apply(motion(2300,1,.7))
 assert.equal(move.power,2)
 assert.equal(damageBody(b,move.power,new Set()).remaining,150)
})
test('two parts share one health pool and one strike cannot multiply damage',()=>{
 const members=[{},{}],a=structure('wood',members),b=structure('wood',[])
 const visited=new Set()
 assert.equal(damageBody(members[0].building,1,visited).damage,25)
 assert.equal(damageBody(members[1].building,1,visited),null)
 assert.equal(a.hp,150);assert.equal(b.hp,175)
 assert.equal(damageBody(a,.89,new Set()).damage,0)
 assert.equal(a.hp,150)
})
test('health persists, clamps to zero and resets',()=>{
 for(const type of ['tree','wood','stone','tower']){
  const b=structure(type,[])
  for(let i=0;i<Math.ceil(b.max/50)-1;i++)assert.equal(damageBody(b,2,new Set()).lethal,false)
  assert.equal(damageBody(b,2,new Set()).lethal,true)
  assert.equal(b.hp,0);assert.equal(damageBody(b,2,new Set()),null)
  repair(b);assert.equal(b.max,b.hp)
 }
})

test('tree health uses the same rounded damage as every other structure',()=>{
 const b=structure('tree',[])
 assert.equal(b.max,50)
 for(const power of [.74,.75,1,1.5,1.97,1.98,1.99,2]){
  repair(b)
  const hit=damageBody(b,power,new Set())
  assert.equal(hit.damage,power<.75?0:Math.round(power*100/4))
  assert.equal(hit.lethal,hit.damage===b.max)
 }
 repair(b)
 assert.equal(damageBody(b,1,new Set()).remaining,25)
 assert.equal(damageBody(b,1,new Set()).remaining,0)
})

test('a double burst removes all remaining HP, including a damaged tower',()=>{
 for(const kind of ['tree','wood','stone','tower']){
  const body=structure(kind,[])
  damageBody(body,1,new Set())
  const hp=body.hp,hit=severBody(body)
  assert.equal(hit.damage,hp);assert.equal(hit.remaining,0)
  assert.equal(hit.severed,true);assert.equal(body.visible,false)
  repair(body);assert.equal(body.visible,true);assert.equal(body.hp,body.max)
 }
})
