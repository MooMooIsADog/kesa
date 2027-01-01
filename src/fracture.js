import * as T from 'three'
import {V} from './art.js'
import {scene} from './world.js'

import {crosses} from './cut-plane.js'
import {bisect} from './bisect.js'
const hidden=new T.Matrix4().makeScale(0,0,0),damaged=new Set(),moving=[]
export function setPiece(part,visible){
 part.mesh.setMatrixAt(part.index,visible?part.matrix:hidden)
 part.mesh.instanceMatrix.needsUpdate=true;part.gone=!visible
}
export function release(group){
 if(!group)return
 group.removeFromParent()
 for(const m of group.children){
  if(m.userData.owned)m.geometry.dispose()
  if(m.isInstancedMesh)m.dispose()
 }
}
export function restore(){
 for(const o of damaged){
  for(const part of o.pieces)setPiece(part,true)
  if(o.light)o.light.visible=true
  if(o.shadow)o.shadow.visible=true
  o.visible=true
  release(o.stump);o.stump=null;o.broken=false;o.collapsed=false
 }
 for(const f of moving)release(f.body)
 damaged.clear();moving.length=0
}
export function markSevered(o){
 damaged.add(o)
 o.visible=false;o.collapsed=o.broken=true
 if(o.shadow)o.shadow.visible=false
 if(o.light)o.light.visible=false
}
export function scatter(parts){
 for(const part of parts){setPiece(part,false);damaged.add(part.owner)}
}
// Normal props, practice stands and previously cut stumps share the same
// spinning, gravity-driven debris. Recenter before launch to avoid orbiting
// a point far outside an off-center fragment.
const bounds=new T.Box3()
function toss(body,v,axis,spin){
 if(!body.children.length){release(body);return}
 const c=bounds.setFromObject(body).getCenter(new V())
 body.worldToLocal(c)
 for(const mesh of body.children)mesh.position.sub(c)
 body.position.add(c)
 moving.push({body,v,spin,axis,age:0})
}
export function meshParts(group){
 group.updateWorldMatrix(true,true)
 const parts=[]
 for(const mesh of group.children){
  if(!mesh.visible)continue
  const g=mesh.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
   const matrix=mesh.matrixWorld.clone()
   if(mesh.isInstancedMesh){
    const local=new T.Matrix4()
    mesh.getMatrixAt(i,local)
    matrix.multiply(local)
   }
   parts.push({g,matrix,m:Array.isArray(mesh.material)?mesh.material[0]:mesh.material,
    bounds:g.boundingBox.clone().applyMatrix4(matrix)})
  }
 }
 return parts
}
export function splitDebris(parts,cut,face,halves){
 for(const part of parts){
  bisect(part,cut.plane,cut.origin,face).forEach((mesh,side)=>{
   if(mesh)halves[side].add(mesh)
  })
 }
}
export function looseHalves(cut){
 return [-1,1].map(()=>{
  const group=new T.Group()
  group.position.copy(cut.origin)
  scene.add(group)
  return group
 })
}
export function flingHalves(halves,cut){
 const normal=cut.plane.normal
 const axis=new V(0,1,0).cross(normal).normalize()
 halves.forEach((body,i)=>{
  const sign=halves.length===1||i===1?1:-1
  const v=normal.clone().multiplyScalar(sign*1.7).addScaledVector(cut.front,1.2)
  v.y=sign>0?2.15:.62
  toss(body,v,axis,sign*4.1)
 })
}
export function cutStump(o,cut,face){
 if(!o.stump||!o.stumpBounds.intersectsPlane(cut.plane))return false
 const parts=meshParts(o.stump)
 if(!parts.some(p=>crosses(cut,p)))return false
 const halves=looseHalves(cut)
 splitDebris(parts,cut,face,halves)
 flingHalves(halves,cut)
 release(o.stump);o.stump=null
 markSevered(o)
 return true
}
export function split(o,point,normal,velocity,cap,worldPlane=null){
 damaged.add(o)
 if(o.broken){
  release(o.stump);o.stump=null;return
 }
 o.broken=true
 const tree=o.kind==='tree',hanging=['paper','cloth'].includes(o.kind)
 const center=o.bounds.getCenter(new V())
 const pivot=tree?new V(center.x,point.y,center.z):center
 if(o.name==="鸟居立柱")pivot.y=T.MathUtils.clamp(point.y,.5,4.45)
 if(tree){
  const trunk=o.pieces[0].bounds.getCenter(new V())
  pivot.x=trunk.x;pivot.z=trunk.z;pivot.y=T.MathUtils.clamp(pivot.y,.46,2.3)
 }
 const plane=worldPlane??new T.Plane().setFromNormalAndCoplanarPoint(normal,pivot)
 const halves=[new T.Group(),new T.Group()]
 for(const group of halves){group.position.copy(pivot);scene.add(group)}
 const canopy=new Map()
 for(const [i,part] of o.pieces.entries()){
  if(part.gone)continue
  setPiece(part,false)
  if(tree&&i>0){
   if(!canopy.has(part.mesh))canopy.set(part.mesh,[])
   canopy.get(part.mesh).push(part)
   continue
  }
  bisect(part,plane,pivot,cap).forEach((m,s)=>{if(m)halves[s].add(m)})
 }
 for(const parts of canopy.values()){
  const {g,m}=parts[0]
  const batch=new T.InstancedMesh(g,m,parts.length)
  const offset=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z)
  parts.forEach((p,i)=>batch.setMatrixAt(i,new T.Matrix4().multiplyMatrices(offset,p.matrix)))
  halves[1].add(batch)
 }
 if(o.light)o.light.visible=false
 const detached=hanging?0:1
 o.stump=halves[1-detached]
 if(worldPlane||hanging||o.kind==='lattice'||o.kind==='plank'){
  // Hanging fragments peel away on both sides.
  const v=velocity.clone().multiplyScalar(-.26);v.y=.46
  toss(o.stump,v,new V(0,1,.22).normalize(),-3.7)
  o.stump=null
 }
 const body=halves[detached],axis=new V(velocity.z,0,-velocity.x).normalize()
 const v=velocity.clone().multiplyScalar(tree?.18:1)
 if(tree)moving.push({body,v,axis,spin:1.44,age:0,tree})
 else toss(body,v,axis,4.22)
}
export function fall(dt){
 for(let i=moving.length-1;i>=0;i--){
  const f=moving[i]
  f.age+=dt
  if(f.age>(f.tree?1.63:2.3)){release(f.body);moving.splice(i,1);continue}
  if(f.resting)continue
  if(f.tree){
   f.spin+=dt*1.22
   if(f.age>.62)f.v.y-=14*dt
  }else f.v.y-=9.81*dt
  f.body.rotateOnWorldAxis(f.axis,dt*f.spin)
  f.body.position.addScaledVector(f.v,dt)
  if(!f.tree&&f.v.y<0){
   const bottom=bounds.setFromObject(f.body,true).min.y
   if(bottom<.002){
    f.body.position.y+=.002-bottom
    f.v.multiplyScalar(.54);f.v.y*=-.38;f.spin*=.52
    if(f.v.y<.34)f.resting=true
   }
  }
 }
}

// Retire all remaining instances and clipped fragments when a structure gives way.
export function retire(o){
 scatter(o.pieces)
 if(o.stump){release(o.stump);o.stump=null}
 if(o.light)o.light.visible=false
 o.broken=true;o.collapsed=true
}
