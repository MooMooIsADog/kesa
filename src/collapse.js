import * as T from 'three'
import {scene,buildings} from './world.js'
import {V,PI,glow,wood,rock,rnd,pick} from './art.js'
import {retire} from './fracture.js'
import {repair} from './health.js'

const stone=new T.MeshLambertMaterial({map:rock}),timber=new T.MeshLambertMaterial({map:wood})
const block=new T.BoxGeometry(),log=new T.CylinderGeometry(1,1,1,10)
const active=new Set(),rubble=new Set(),object=new T.Object3D()
const dustMaterial=new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,color:0xe8b98b})
const impactDelay=.43

function fragment(groups,g,m,position,scale,q,tint=0xffffff){
 if(!groups.has(m))groups.set(m,new Map())
 const types=groups.get(m)
 if(!types.has(g))types.set(g,[])
 types.get(g).push({position,scale,q,tint})
}
function fractureWall(groups,part,stoneHouse){
 const {min,max}=part.bounds
 const nx=4,nz=6,ny=Math.ceil(max.y/1.02)
 for(let iy=0;iy<ny;iy++)for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
  if(iy>0&&iy<ny-1&&iz>0&&iz<nz-1&&ix>0&&ix<nx-1)continue
  const scale=max.clone().sub(min).divide(new V(nx,ny,nz))
  const p=new V(ix+.5,iy+.5,iz+.5).multiply(scale).add(min)
  scale.multiply(new V(rnd(.78,1),rnd(.83,1),rnd(.83,1)))
  fragment(groups,block,stoneHouse?stone:timber,p,scale,new T.Quaternion(),stoneHouse?pick([0xc3abb0,0xb3a1a2,0xeac9ac]):pick([0x794530,0x9d5334,0x4c2c2a]))
 }
}
function start(body){
 const tree=body.type==='tree',groups=new Map()
 for(const o of body.members){
  for(const part of o.pieces){
   if(part.gone)continue
   if(o.name==='町屋外墙'||o.name==='塔身'){
    fractureWall(groups,part,body.type!=='wood')
    continue
   }
   const pos=new V(),q=new T.Quaternion(),scale=new V()
   part.matrix.decompose(pos,q,scale)
   if(tree&&scale.x>.2&&part.g.type==='CylinderGeometry'){
    for(let j=0;j<5;j++){
     const p=pos.clone().add(new V(0,scale.y*(j-2)/5,0).applyQuaternion(q))
     fragment(groups,log,timber,p,new V(scale.x,scale.y/5,scale.z),q.clone(),pick([0x673524,0x4c2a26,0x7c4330]))
    }
   }else if(!tree&&part.g.type==='BoxGeometry'&&Math.max(scale.x,scale.y,scale.z)>2.5){
    const axis=scale.x>scale.y&&scale.x>scale.z?'x':scale.y>scale.z?'y':'z'
    const count=Math.ceil(scale[axis]/1.48)
    scale[axis]/=count
    for(let j=0;j<count;j++){
     const offset=new V();offset[axis]=(j-(count-1)*.5)*scale[axis]
     fragment(groups,part.g,part.m,pos.clone().add(offset.applyQuaternion(q)),scale.clone(),q.clone())
    }
   }else fragment(groups,part.g,part.m,pos,scale,q)
  }
  retire(o)
 }
 body.visible=false
 if(body.shadow)body.shadow.visible=false
 const group=new T.Group(),batches=[],dust=[]
 scene.add(group);rubble.add(group)
 for(const [m,types] of groups)for(const [g,items] of types){
  const mesh=new T.InstancedMesh(g,m,items.length)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh);batches.push({mesh,items})
  items.forEach((f,i)=>{
   mesh.setColorAt(i,new T.Color(f.tint))
   const {position:p}=f
   const leaf=tree&&g.type==='PlaneGeometry'
   const dist=p.clone().sub(body.center);dist.y=0
   f.v=dist.normalize().multiplyScalar(rnd(.2,tree?1.9:1.42))
   f.v.addScaledVector(body.across,rnd(-.78,1.65));f.v.y=rnd(.12,tree?2.65:1.45)
   f.delay=.026*p.y+rnd(0,.13)
   f.spin=rnd(-4,4);f.axis=new V(rnd(-1,1),rnd(-1,1),rnd(-1,1)).normalize()
   f.gravity=leaf?6.7:13.5
   f.endScale=0
   if(m===stone||m===timber){
    f.endScale=tree?.78:rnd(.36,.75)
   }else if(!tree&&g.type==='BoxGeometry'&&!m.isMeshBasicMaterial)f.endScale=rnd(.55,.97)
   f.floor=.14+(tree?.02:rnd(.01,.22))+f.endScale*Math.min(.32,f.scale.y*.35)
   f.flat=new T.Quaternion().setFromEuler(new T.Euler(rnd(-.18,.18),rnd(0,PI),g===log||f.scale.y>f.scale.x?PI/2:rnd(-.24,.24),'YXZ'))
   f.elapsed=0
  })
 }
 for(let i=0;i<(tree?9:22);i++){
  const s=new T.Sprite(dustMaterial.clone())
  s.position.copy(body.center)
  s.position.x+=rnd(-1,1)*(tree?.72:2.3)
  s.position.y=rnd(.24,1.22)
  s.position.z+=rnd(-1,1)*(tree?.76:3.1)
  s.material.opacity=0
  group.add(s);dust.push({s,delay:rnd(.1,.66),size:rnd(2.4,tree?4:7)})
 }
 body.debris={batches,dust,group}
}
function advance(body,dt){
 const {batches,dust,group}=body.debris
 const age=body.age-impactDelay
 let moving=false
 for(const {mesh,items} of batches){
  items.forEach((f,i)=>{
   if(f.finished)return
   if(age>f.delay){
    f.elapsed+=dt
    f.v.y-=dt*f.gravity;f.position.addScaledVector(f.v,dt)
    if(f.position.y<f.floor){
     f.position.y=f.floor;f.v.y*=-.19;f.v.x*=.62;f.v.z*=.62
     f.landed??=f.elapsed
    }
    f.q.multiply(rotation.setFromAxisAngle(f.axis,dt*f.spin))
   }
   const settle=f.landed===undefined?0:Math.min(1,(f.elapsed-f.landed)/.48)
   object.position.copy(f.position);object.quaternion.copy(f.q).slerp(f.flat,settle)
   object.scale.copy(f.scale).multiplyScalar(1+settle*(f.endScale-1))
   object.updateMatrix();mesh.setMatrixAt(i,object.matrix)
   f.finished=settle>=1
   if(!f.finished)moving=true
  })
  mesh.instanceMatrix.needsUpdate=true
 }
 for(const {s,delay,size} of dust){
  const t=T.MathUtils.clamp((age-delay)/1.7,0,1)
  s.material.opacity=.59*Math.sin(PI*t)
  s.position.y+=dt*.53;s.scale.setScalar((.24+t*1.15)*size)
 }
 if(!moving&&age>2.4){
  for(const {s} of dust){group.remove(s);s.material.dispose()}
  for(const {mesh,items} of batches){
   if(items.every(f=>!f.endScale)){group.remove(mesh);mesh.dispose()}
   else{mesh.computeBoundingSphere();mesh.frustumCulled=true}
  }
  body.debris=null;active.delete(body)
 }
}
const rotation=new T.Quaternion()
export function queueCollapse(body,across){
 body.across=across.clone();body.age=0;active.add(body)
}
export function advanceCollapse(dt,onBreak){
 for(const body of active){
  body.age+=dt
  if(body.age<impactDelay)continue
  if(body.visible){start(body);onBreak(body)}
  advance(body,dt)
 }
}
export function resetStructures(){
 for(const group of rubble){
  scene.remove(group)
  for(const m of group.children){
   if(m.isInstancedMesh)m.dispose()
   if(m.isSprite)m.material.dispose()
  }
 }
 for(const body of buildings){
  if(body.shadow)body.shadow.visible=true
  body.debris=null;repair(body)
 }
 active.clear();rubble.clear()
}
