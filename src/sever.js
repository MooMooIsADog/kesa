import * as T from 'three'
import {V,wood,rock} from './art.js'
import {objects,scene,cleaveWorld,resetWorldCut} from './world.js'
import {severBody} from './health.js'
import {bisect} from './bisect.js'
import {canopySupport} from './canopy.js'
import {scatter,markSevered,release,split,cutStump} from './fracture.js'

import {RIM} from './trench.js'
import {crosses,RANGE,straddles} from './cut-plane.js'

const moving=[],remains=[]
const cap=new T.MeshBasicMaterial({color:0xffda92,side:T.DoubleSide,fog:false,map:rock})
const timberFace=new T.MeshLambertMaterial({color:0xb3724d,map:wood,side:T.DoubleSide})
const stoneFace=new T.MeshLambertMaterial({color:0xac9c9f,map:rock,side:T.DoubleSide})
const gold=new T.Color(0xffe5a4)
const loose=new Set(['纸灯笼','木招牌','门帘','长凳','箍木桶'])
const groundBounds=new T.Box3()
const heat={value:0},edges=new Map()
function hotEdge(material){
 if(edges.has(material))return edges.get(material)
 const m=material.clone()
 m.onBeforeCompile=shader=>{
  shader.uniforms.heat=heat
  shader.vertexShader='attribute float gap; varying float seam;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nseam=gap;')
  shader.fragmentShader='uniform float heat; varying float seam;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
   #include <fog_fragment>
   float d=abs(seam);
   gl_FragColor.rgb+=heat*(vec3(1.,.36,.07)*exp(-d*9.)+vec3(1.,.91,.7)*1.8*exp(-d*51.));
  `)
 }
 edges.set(material,m)
 return m
}
export function resetSever(){
 for(const f of moving)release(f.top)
 for(const g of remains)release(g)
 moving.length=remains.length=0
 resetWorldCut()
}

// Keep UVs, normals and exposed end faces. Only pieces touching the plane need clipping.
// Each side moves as a single rigid body even when it includes hundreds of roof tiles.
function slice(cut,members,intersections,pivot,tower){
 const {plane}=cut,{normal}=plane
 const axis=new V(0,1,0).cross(normal).normalize()
 const tree=members[0].kind==='tree'
 const support=tree?canopySupport(members[0].pieces,intersections,plane):null
 const stone=members[0].building?.type==='stone'||(!members[0].building&&['stone','wall'].includes(members[0].kind))
 const face=stone?stoneFace:timberFace
 const launch=normal.clone().multiplyScalar(1.7)
 const halves=[new T.Group(),new T.Group()],batches=[new Map(),new Map()]
 const whole=[new Map(),new Map()],hidden=[],center=new V()
 const local=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z)
 function collect(side,m,list,start,end){
  const batch=batches[side]
  if(!batch.has(m))batch.set(m,{position:[],normal:[],uv:[],gap:[]})
  const b=batch.get(m)
  for(let i=start;i<end;i++){
   const {p,n,uv}=list[i]
   b.position.push(p.x-pivot.x,p.y-pivot.y,p.z-pivot.z)
   b.normal.push(n.x,n.y,n.z)
   if(m===cap)b.uv.push((p.x+p.y*.3)*.6,p.z*.45)
   else b.uv.push(uv.x,uv.y)
   b.gap.push(plane.distanceToPoint(p))
  }
 }
 for(const o of members){
  if(o.collapsed||o.broken)continue
  const prop=loose.has(o.name)
  const grounded=o.kind==='barrel'||o.name==='长凳'
  const struck=o.pieces.some(p=>intersections.has(p))
  if(grounded&&!struck)continue
  if(prop&&struck){
   split(o,pivot,normal,launch,face,plane)
   markSevered(o)
   continue
  }
  // Uncut hanging signs and lanterns follow their mounting point.
  const hanging=prop&&plane.distanceToPoint(o.bounds.getCenter(center).setY(o.bounds.max.y))>0
  if(prop&&!hanging)continue
  for(const part of o.pieces){
   if(part.gone)continue
   if(intersections.has(part)){
    if(tree){
     const keep=support.fixedSide.get(part)
     bisect(part,plane,pivot,cap,(side,...data)=>collect(side===keep?0:1,...data))
    }else bisect(part,plane,pivot,cap,collect)
   }else{
    // Uncut pieces follow the side supporting them. No new cuts are made.
    const detached=tree?support.detached.has(part):hanging||plane.distanceToPoint(part.bounds.getCenter(center))>0
    if(!detached&&!tree)continue
    const batch=whole[Number(detached)]
    if(!batch.has(part.mesh))batch.set(part.mesh,[])
    batch.get(part.mesh).push(part)
   }
   hidden.push(part)
  }
  markSevered(o)
 }
 scatter(hidden)
 if(!hidden.length)return
 const [base,top]=halves
 for(const [side,group] of halves.entries()){
  group.position.copy(pivot)
  for(const [m,b] of batches[side]){
   const g=new T.BufferGeometry()
   for(const [key,size] of [['position',3],['normal',3],['uv',2],['gap',1]]){
    g.setAttribute(key,new T.Float32BufferAttribute(b[key],size))
   }
   const mesh=new T.Mesh(g,m===cap?cap:hotEdge(m))
   mesh.userData.owned=true;mesh.castShadow=!side;mesh.receiveShadow=true
   if(!side)mesh.userData.cold=m===cap?face:m
   group.add(mesh)
  }
  scene.add(group)
 }
 for(const [side,batch] of whole.entries())for(const [source,parts] of batch){
  const mesh=new T.InstancedMesh(source.geometry,source.material,parts.length)
  const matrix=new T.Matrix4()
  parts.forEach((p,i)=>mesh.setMatrixAt(i,matrix.multiplyMatrices(local,p.matrix)))
  mesh.castShadow=!side&&source.castShadow
  mesh.userData.cold=source.material
  halves[side].add(mesh)
 }
 if(tree){
  const o=members[0]
  o.stump=base;o.stumpBounds=new T.Box3().setFromObject(base)
 }else remains.push(base)
 moving.push({top,base,pivot,normal,axis,tower,tree,age:0})
}
export function advanceSever(dt,burst){
 for(let i=moving.length-1;i>=0;i--){
  const f=moving[i],{top,normal,pivot,tower}=f
  f.age+=dt
  const t=f.age
  const separation=T.MathUtils.smoothstep(t,.16,.97)
  const fall=Math.max(0,(f.landed??t)-(tower?2.48:f.tree?.28:.79))
  const size=tower?1.65:Math.min(.56,.12+pivot.y*.12)
  top.position.copy(pivot).addScaledVector(normal,size*(separation+.56*fall))
  // A heavy upper section first slides down its cut face under gravity.
  const drop=fall*fall*(f.tree?4.905:5.7)
  top.position.y-=drop
  if(tower)top.position.addScaledVector(normal,Math.min(drop,10)*normal.y)
  top.quaternion.setFromAxisAngle(f.axis,(.022*separation+fall*fall*.34))
  if(f.tree){
   // After impact the crown settles among the petals before being retired.
   if(f.landed!==undefined)top.scale.y=1-.84*T.MathUtils.smoothstep(t-f.landed,0,.56)
   top.updateMatrixWorld(true)
   const bottom=groundBounds.setFromObject(top,true).min.y
   if(bottom<.05&&f.landed===undefined){
    f.landed=t
    const point=groundBounds.getCenter(new V()).setY(.05)
    burst(point,'petal',32,normal,.72)
   }
   if(f.landed!==undefined)top.position.y+=.05-bottom
  }
  if(t>(tower?4.96:f.tree?(f.landed??2.5)+1.1:2.65)){
   for(const mesh of f.base.children)mesh.material=mesh.userData.cold
   release(top);moving.splice(i,1)
  }
 }
 if(moving.length){
  const age=moving[0].age
  heat.value=1-T.MathUtils.smoothstep(age,1.42,3.18)
  cap.color.setHex(0x63332e).lerp(gold,heat.value)
 }
}
export function sever(cut,forgetMarks,burst){
 const {origin,front,plane}=cut
 const line=cleaveWorld(cut)
 const gap=line&&new T.Line3(...line),point=new V(),nearest=new V()
 const seen=new Set(),impacts=[],petals=[],aim=new T.Ray(origin,front)
 for(const o of objects){
  if(o.kind==='petal'){
   if(gap){
    o.bounds.getCenter(point)
    if(gap.closestPointToPoint(point,true,nearest).distanceTo(point)<RIM)petals.push(o.pieces[0])
   }
   continue
  }
  if(o.stump&&cutStump(o,cut,timberFace)){
   forgetMarks(o)
   const p=o.stumpBounds.getCenter(new V())
   burst(p,'plank',32,plane.normal,1.5)
   impacts.push({name:o.name,rank:p.distanceTo(origin)})
   continue
  }
  // Freestanding props can survive a previous hit to their shop.
  const independent=loose.has(o.name)&&o.building?.hp===0
  const body=independent?null:o.building,unit=independent?o:body||o.assembly||o
  if(o.collapsed||seen.has(unit)||body&&!body.hp)continue
  seen.add(unit)
  const members=unit.members||[o],tower=body?.type==='tower'
  const intersections=new Set(),touched=[]
  for(const item of members){
   if(item.collapsed||item.broken||!item.bounds.intersectsPlane(plane))continue
   const before=intersections.size
   for(const part of item.pieces)if(crosses(cut,part))intersections.add(part)
   if(intersections.size>before)touched.push(item)
  }
  if(!touched.length)continue

  // Loose props are separate targets. Any hit to a health-bearing object,
  // including branches and structural trim, consumes its entire remaining HP.
  const tree=o.kind==='tree'
  const structural=touched.some(item=>!loose.has(item.name))
  const rigid=structural&&o.kind!=='stone'
  const affected=rigid?members:touched
  if(rigid&&!tree){
   for(const item of members){
    if(item.collapsed||item.broken||loose.has(item.name))continue
    for(const p of item.pieces)if(straddles(plane,p))intersections.add(p)
   }
  }
  const hitBounds=new T.Box3()
  for(const p of intersections)hitBounds.union(p.bounds)
  // The pivot is only a local origin for animation, never a new cutting plane.
  const pivot=plane.projectPoint(hitBounds.getCenter(new V()),new V())
  for(const item of affected){
   if(touched.includes(item)||rigid&&!loose.has(item.name))forgetMarks(item)
  }
  const status=body&&structural?severBody(body):null
  slice(cut,affected,intersections,pivot,tower)
  burst(pivot,tree?'petal':touched[0].kind,tree?52:22,plane.normal,1.5)
  const centered=tree?aim.intersectsBox(o.pieces[0].bounds):touched.some(item=>aim.intersectsBox(item.bounds))
  const rank=tower?-1:(centered?0:RANGE)+pivot.distanceTo(origin)
  impacts.push({name:status?body.name:touched[0].name,status,rank})
 }
 scatter(petals)
 return impacts.sort((a,b)=>a.rank-b.rank)
}
