import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Vector3 as V,Matrix4,CylinderGeometry} from 'three'
import {crosses,worldCut} from '../src/cut-plane.js'
import {bisect} from '../src/bisect.js'

function part(g,x,y,z,angle=0){
 const matrix=new Matrix4().makeRotationZ(angle).setPosition(x,y,z)
 g.computeBoundingBox()
 return {g,matrix,bounds:g.boundingBox.clone().applyMatrix4(matrix)}
}
const forward=new V(0,0,-1),eye=new V(0,1.61,8)
const cut=worldCut(eye,forward,new V(-1,1,0),30)

test('one diagonal crosses the tower and right facade, misses the left and reverses with the slash',()=>{
 const other=worldCut(eye,forward,new V(1,1,0),30)
 const house=x=>part(new BoxGeometry(4,7,6),x,3.5,-15)
 const tower=part(new BoxGeometry(6,17,6),6.4,8.5,-43)
 for(const [mesh,hit] of [[house(-7),false],[house(7),true],[tower,true]]){
  assert.equal(crosses(cut,mesh),hit)
  assert.equal(crosses(other,mesh),!hit)
 }
})
test('no widening with distance, no grazing hits or rotated bounding-box false positives',()=>{
 for(const z of [5,-62]){
  const box=(y)=>part(new BoxGeometry(.1,.1,.1),0,y,z)
  assert.ok(crosses(cut,box(1.61)))
  assert.ok(!crosses(cut,box(1.71)))
  const rail=part(new BoxGeometry(4,.1,.1),0,1.72,z,Math.PI/4)
  assert.ok(rail.bounds.intersectsPlane(cut.plane))
  assert.ok(!crosses(cut,rail))
 }
 assert.ok(!crosses(cut,part(new BoxGeometry(),0,1.61,12)))
 assert.ok(!crosses(cut,part(new BoxGeometry(),0,1.61,-73)))
 assert.ok(crosses(cut,part(new BoxGeometry(),0,1.61,-72)))
})
test('all generated cap vertices lie in the same world plane, independent of local pivots',()=>{
 const origin=eye.clone(),front=forward.clone()
 const stroke=worldCut(origin,front,new V(-1,1,.05),30)
 origin.set(8,7,0);front.negate()
 for(const mesh of [
  part(new CylinderGeometry(.15,.15,1.28,44),-.31,1.34,6.09),
  part(new BoxGeometry(4,6,6),5,3,-2,.31),
  part(new BoxGeometry(7,17,7),6.4,8.5,-43)
 ]){
  assert.ok(crosses(stroke,mesh))
  const pivot=mesh.bounds.getCenter(new V())
  for(const half of bisect(mesh,stroke.plane,pivot,{})){
   const g=half.geometry,{start,count}=g.groups[1]
   assert.ok(count>=3)
   for(let i=start;i<start+count;i++){
    const p=new V().fromBufferAttribute(g.attributes.position,i).add(pivot)
    assert.ok(Math.abs(stroke.plane.distanceToPoint(p))<1e-6)
   }
   g.dispose()
  }
 }
})

test('a finite stroke has parallel ends at 1, 40 and 79 metres',()=>{
 const short=worldCut(eye,forward,new V(-1,1,0),2)
 const long=worldCut(eye,forward,new V(-1,1,0),4)
 for(const d of [1,40,79])for(const sign of [-1,1]){
  const at=s=>{
   const v=eye.clone().addScaledVector(forward,d).addScaledVector(short.across,sign*s)
   return part(new BoxGeometry(.1,.1,.1),v.x,v.y,v.z)
  }
  assert.ok(crosses(short,at(.91)))
  assert.ok(crosses(short,at(1.03)))
  assert.ok(!crosses(short,at(1.12)))
  assert.ok(crosses(long,at(1.12)))
  assert.ok(!crosses(long,at(2.12)))
 }
})
test('a tilted rail cannot be hit just because its bounds overlap the blade end',()=>{
 const cut=worldCut(eye,forward,new V(0,1,0),2)
 const rail=part(new BoxGeometry(4,.05,.1),1,1.1,0,Math.PI/4)
 assert.ok(rail.bounds.min.x<1&&rail.bounds.intersectsPlane(cut.plane))
 assert.ok(!crosses(cut,rail))
})
