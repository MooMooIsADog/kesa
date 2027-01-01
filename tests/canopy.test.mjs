import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Plane,Vector3} from 'three'
import {canopySupport} from '../src/canopy.js'

const branch=(parentBranch,x)=>({parentBranch,mount:new Vector3(x,0,0)})
for(const direction of [-1,1]){
 test('a severed limb takes its descendants, not the near fork, with normal '+direction,()=>{
  const trunk=branch(null,-3),limb=branch(trunk,-2)
  const near=branch(limb,-1),far=branch(limb,1)
  const twig=branch(far,-1),flowers=branch(twig,1)
  const cut=new Plane(new Vector3(direction,0,0))
  const {detached,fixedSide}=canopySupport([trunk,limb,near,far,twig,flowers],new Set([limb,twig]),cut)
  assert.deepEqual([...detached],[far,twig,flowers])
  assert.equal(fixedSide.get(limb),direction===1?0:1)
  assert.ok(!fixedSide.has(twig))
 })
}
