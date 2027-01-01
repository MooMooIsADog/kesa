import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Vector3 as V,Raycaster} from 'three'
import {groundLine,worldCut,RANGE,strokeSpan} from '../src/cut-plane.js'
import {pavement,dig,surfaceGeometry,wallGeometry,DEPTH,RIM} from '../src/trench.js'

test('ground line stops exactly at the finite blade edges, and never extends a near miss',()=>{
 const eye=new V(0,1.61,8),level=new V(0,0,-1),normal=new V(1,1,0)
 assert.equal(groundLine(worldCut(eye,level,normal,2)),null)
 assert.equal(groundLine(worldCut(eye,level,new V(0,1,0),6)),null)
 const line=groundLine(worldCut(eye,level,normal,6))
 assert.ok(Math.abs(line[0].distanceTo(line[1])-RANGE)<1e-6)
 for(const v of line)assert.ok(Math.abs(v.x-1.61)<1e-6&&v.y===0)
 const cut=worldCut(eye,new V(0,-.5,-1),normal,strokeSpan(100,800))
 const points=groundLine(cut)
 for(const v of points){
  assert.ok(Math.abs(cut.plane.distanceToPoint(v))<1e-6)
  assert.ok(Math.abs(Math.abs(v.sub(eye).dot(cut.across))-1)<1e-6)
 }
})
test('crossing and repeating a trench leaves both holes open and walls reach the bottom',()=>{
 const a=[new V(0,0,-10),new V(0,0,10)],b=[new V(-5,0,0),new V(5,0,0)]
 const first=dig(pavement(42,76),a)
 const cells=dig(dig(first,b),a)
 const floor=new Mesh(surfaceGeometry(cells))
 floor.rotation.x=-Math.PI/2;floor.position.z=-5;floor.updateMatrixWorld()
 const solid=(x,z)=>new Raycaster(new V(x,3,z),new V(0,-1,0)).intersectObject(floor).length>0
 assert.ok(!solid(0,0)&&!solid(0,-7)&&!solid(0,7)&&!solid(-4,0)&&!solid(4,0))
 assert.ok(solid(0,10.1)&&solid(5.1,0)&&solid(RIM+.01,RIM+.01)&&solid(-2,4))
 const walls=wallGeometry(cells)
 walls.computeBoundingBox()
 assert.ok(Math.abs(walls.boundingBox.min.y+DEPTH)<1e-6)
 assert.ok(DEPTH>1.5)
})
