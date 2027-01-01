import {worldCut} from './cut-plane.js'
import {sever,advanceSever,resetSever} from './sever.js'
import {damageBody} from './health.js'
import {queueCollapse,advanceCollapse,resetStructures} from './collapse.js'
import * as T from 'three'
import {V,rnd,pick,PI,paint} from './art.js'
import {scene,objects,gust} from './world.js'
import {split,restore,scatter,fall} from './fracture.js'

export const hardness={
 petal: .04, paper:.12, cloth:.19, lattice:.44, plank:.56, barrel:.72,
 beam:.77, tree:.89, post:1.08, tile:1.14, wall:1.25, stone:1.52, metal:1.74
}
const colors={paper:0xff813d,cloth:0xffddae,lattice:0xffcf80,plank:0xe6a660,barrel:0xfbb966,tree:0xd89350,beam:0xd19a5c,post:0xe57846,stone:0xb9ada6,wall:0xffd1a6,tile:0x837c95,metal:0xffdf88,petal:0xffbcc7}
const caps=Object.fromEntries(Object.keys(colors).map(k=>[k,new T.MeshLambertMaterial({color:colors[k],side:T.DoubleSide})]))
const road={kind:'stone',name:'石板路'}
const up=new V(0,1,0),ray=new T.Ray(),local=new T.Ray(),tmp=new V()
const wounds=[],bits=[],dummy=new T.Object3D(),shards=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),420)
scene.add(shards);shards.frustumCulled=false;shards.count=0
export function burst(p,kind,count,direction,power){
 const hard=['stone','tile','metal','wall'].includes(kind),soft=kind==='petal'||kind==='paper'||kind==='cloth'
 for(let i=0;i<count;i++){
  const spark=hard&&i%3!==0,s=rnd(.018,.069)*(soft?1.33:1)
  const v=direction.clone().multiplyScalar(rnd(-.42,1.75)*power)
  v.add(new V(rnd(-1.45,1.45),rnd(.65,3.7),rnd(-1.45,1.45)))
  if(spark)v.multiplyScalar(1.49)
  bits.push({pos:p.clone().add(new V(rnd(-.19,.19),.06,rnd(-.19,.19))),v,
   color:new T.Color(spark?pick([0xffb044,0xfff7c3]):colors[kind]).multiplyScalar(rnd(.65,1.35)),
   scale:spark?new V(.008,.008,rnd(.06,.19)):new V(s*.64,s*.22,soft?s:1.88*s),
   life:rnd(.45,1.02)*(soft?1.68:1),spark,gravity:soft?4.8:10})
 }
 if(bits.length>420)bits.splice(0,bits.length-420)
}
export function animateDamage(dt,onBreak){
 advanceSever(dt,burst)
 advanceCollapse(dt,body=>{
  for(const o of body.members)forgetMarks(o)
  burst(body.center.clone().addScaledVector(up,body.type==='tree'?3.8:2.3),body.type==='tree'?'petal':body.type==='wood'?'plank':'wall',112,body.across,2.2)
  onBreak(body)
 })
 fall(dt)
 for(let i=bits.length-1;i>=0;i--){
  const b=bits[i];b.life-=dt;b.v.y-=dt*b.gravity;b.pos.addScaledVector(b.v,dt)
  if(b.life<=0||b.pos.y<0){bits.splice(i,1);continue}
 }
 shards.count=bits.length
 bits.forEach((b,i)=>{
  dummy.position.copy(b.pos)
  if(b.spark)dummy.lookAt(tmp.copy(b.pos).add(b.v))
  else dummy.rotation.set(b.life*10+i,i,b.life*7)
  dummy.scale.copy(b.scale).multiplyScalar(Math.min(1,b.life*4))
  dummy.updateMatrix();shards.setMatrixAt(i,dummy.matrix);shards.setColorAt(i,b.color)
 })
 shards.instanceMatrix.needsUpdate=true
 if(shards.instanceColor)shards.instanceColor.needsUpdate=true
 for(const w of wounds){
  w.age+=dt
  if(w.flare.visible){
   const duration=w.owner.building?.hp===0?1.6:w.owner.building ? .83 : .46
   w.flare.material.opacity=Math.max(0,1-w.age/duration)
   if(w.age>duration)w.flare.visible=false
  }
 }
}
const scars=[false,true].map(broken=>paint(1024,256,c=>{
 function path(points,color,width){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 const pts=[]
 for(let i=0;i<=64;i++){
  const x=12+i*15.6,y=128+Math.sin(i*.22)*2+rnd(-2,2)
  pts.push([x,y])
  if(broken&&i%3===1){
   const d=pick([-1,1])
   const crack=[[x,y],[x+13,y+d*27],[x-4,y+d*33],[x+rnd(-39,41),y+d*rnd(48,112)]]
   path(crack,'#ffcc86',5);path(crack,'#170e1d',3.5)
  }
 }
 for(let i=1;i<pts.length;i++){
  const f=Math.sin(i/65*PI),seg=pts.slice(i-1,i+1)
  path(seg,'#f5bc7b',f*(broken?31:14));path(seg,'#381922',f*(broken?27:10));path(seg,'#120c15',f*(broken?18:5))
 }
},false))
const flat=new T.PlaneGeometry(),decals=scars.map(map=>new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,side:T.DoubleSide}))
function discard(w){
 scene.remove(w.mark,w.flare);w.flare.material.dispose()
 if(w.mark.geometry!==flat)w.mark.geometry.dispose()
}
// Bend each mark around the trunk so repeated cuts remain attached when viewed from the side.
function barkMark(hit,across,progress){
 const {part,p}=hit
 const local=p.clone().applyMatrix4(part.inverse)
 const middle=Math.atan2(local.x,local.z)
 const length=part.bounds.getSize(new V()).y
 const slope=Math.sign(across.clone().transformDirection(part.inverse).dot(new V(Math.cos(middle),0,-Math.sin(middle))))||1
 const geometry=new T.PlaneGeometry(1,1,36,1)
 const pos=geometry.attributes.position,center=local.y+rnd(-.125,.125)
 for(let i=0;i<pos.count;i++){
  const u=pos.getX(i),v=pos.getY(i)
  const a=middle+u*slope*(1.75+progress*.89)
  const height=T.MathUtils.clamp(center+(v*(.19+progress*.22)-u*(.55+progress*.28))/length,-.498,.498)
  const pt=new V(Math.sin(a)*1.021,height,Math.cos(a)*1.021).applyMatrix4(part.matrix)
  pos.setXYZ(i,pt.x,pt.y,pt.z)
 }
 return geometry
}
function scar(hit,across,broken,body){
 const {p,normal,size}=hit
 const u=across.clone().projectOnPlane(normal)
 if(u.lengthSq()<.002)u.set(1,0,0).projectOnPlane(normal)
 u.normalize()
 const v=normal.clone().cross(u).normalize()
 const progress=body?1-body.hp/body.max:0
 const curved=body?.type==='tree'
 const mark=new T.Mesh(curved?barkMark(hit,across,progress):flat,decals[+broken])
 if(!curved){
 mark.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(u,v,normal))
 mark.position.copy(p).addScaledVector(normal,.014)
 if(body){
  mark.position.addScaledVector(v,rnd(-.36,.36)*Math.min(1,size*.5))
  mark.rotateZ(rnd(-.19,.19))
 }
 const length=Math.min(broken?2.4+progress*1.7:body?1.78:1.32,size)
 mark.scale.set(length,length*(broken?.39:.21),1)
 }
 const flare=mark.clone()
 flare.material=new T.MeshBasicMaterial({map:scars[+broken],color:broken?0xffe3ab:0xffba53,blending:T.AdditiveBlending,transparent:true,depthWrite:false,side:T.DoubleSide})
 flare.renderOrder=2
 scene.add(mark,flare);wounds.push({mark,flare,age:0,owner:hit.o})
 if(wounds.length>150)discard(wounds.shift())
}
function forgetMarks(o){
 for(let i=wounds.length-1;i>=0;i--)if(wounds[i].owner===o)discard(wounds.splice(i,1)[0])
}
export function clearDamage(){
 resetSever();resetStructures();gust(new V(),new V(),0);restore();bits.length=0;shards.count=0
 for(const w of wounds)discard(w)
 wounds.length=0
}
// Cast a fan along the on-screen diagonal. Only the front surface of each ray is hit.
function trace(origin,dir,range,candidates){
 ray.set(origin,dir)
 let d=range,best=null
 if(dir.y<0&&-origin.y/dir.y<d){
  d=-origin.y/dir.y;best={o:road,p:ray.at(d,new V()),normal:up,size:2.6,d}
 }
 for(const o of candidates){
  if(!ray.intersectsBox(o.bounds))continue
  if(o.broken){
   const hit=ray.intersectBox(o.stumpBounds,tmp)
   if(hit&&hit.distanceTo(origin)<d){d=hit.distanceTo(origin);best={o,p:hit.clone(),normal:dir.clone().negate(),size:.22,d}}
   continue
  }
  for(const part of o.pieces){
   if(part.gone||!ray.intersectsBox(part.bounds))continue
   local.copy(ray).applyMatrix4(part.inverse)
   if(!local.intersectBox(part.g.boundingBox,tmp))continue
   const p=tmp.clone().applyMatrix4(part.matrix),dist=p.distanceTo(origin)
   if(dist>=d)continue
   const normal=new V(),box=part.g.boundingBox
   let min=Infinity
   for(const k of ['x','y','z'])for(const f of [-1,1]){
    const diff=Math.abs(tmp[k]-(f===1?box.max[k]:box.min[k]))
    if(diff<min){min=diff;normal.set(0,0,0);normal[k]=f}
   }
   normal.transformDirection(part.matrix)
   if(normal.dot(dir)>0)normal.negate()
   d=dist
   const dims=part.bounds.getSize(new V()).toArray().sort((a,b)=>b-a)
   best={o,p,normal,part,size:Math.min(dims[0]*.83,Math.max(.16,dims[1]*1.24)),d}
  }
 }
 return best
}
export function basis(yaw,pitch){
 const right=new V(Math.cos(yaw),0,-Math.sin(yaw))
 const front=new V(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
 return {right,front,vertical:right.clone().cross(front)}
}
export function sweep(pos,yaw,pitch,swing){
 const {dir,power,tilt,charge}=swing
 const {right,front,vertical}=basis(yaw,pitch)
 const across=right.clone().multiplyScalar(dir*tilt).addScaledVector(vertical,-Math.sqrt(1-tilt*tilt))
 const normal=right.clone().multiplyScalar(dir*Math.sqrt(1-tilt*tilt)).addScaledVector(vertical,tilt)
 if(swing.ultimate){
  const cut=worldCut(pos,front,normal,swing.span)
  gust(normal,front,3.75,cut)
  return {hits:sever(cut,forgetMarks,burst),cut}
 }
 gust(normal,front,charge===1?power:power*.36)
 const range=4.25+power*1.12+(charge===1?18:0)
 const nearby=objects.filter(o=>!o.collapsed&&o.kind!=='petal'&&(!o.broken||o.stump)&&o.bounds.distanceToPoint(pos)<range)
 const hits=new Map()
 for(const offset of [0,-.105,.105]){
  for(let i=-24;i<=24;i++){
   const a=i*.037
   const dir=front.clone().addScaledVector(across,a).addScaledVector(normal,offset).normalize()
   const hit=trace(pos,dir,range,nearby)
   if(!hit)continue
   hit.rank=Math.abs(a)+Math.abs(offset)*1.35+hit.d*.024
   if(!hits.has(hit.o)||hits.get(hit.o).rank>hit.rank)hits.set(hit.o,hit)
  }
 }
 const sorted=[...hits.values()].sort((a,b)=>a.rank-b.rank)
 const impacts=[],visited=new Set()
 const fling=right.clone().multiplyScalar(dir*(1.15+power*.93)).addScaledVector(front,.66)
 fling.y=1.25
 for(const hit of sorted){
  const {o,p,part}=hit
  if(o.collapsed||part?.gone)continue
  let kind=o.kind,name=o.name
  if(kind==='tree'&&part&&o.pieces.indexOf(part)>1){
   const petals=part.g.type==='PlaneGeometry'
   kind=petals?'petal':'plank';name=petals?'樱花':'樱枝'
  }
  const structural=o.building&&!o.stump&&(
   kind==='tree'||kind==='wall'||kind==='beam'||kind==='tile'||kind==='metal'||kind==='lattice'||name==='木门')
  const body=structural?o.building:null
  if(body&&!body.hp)continue
  const status=body?damageBody(body,power,visited):null
  const threshold=body?body.required/100:hardness[kind]
  const broken=power>=threshold
  // An intact trunk cut through in one hit falls in two pieces. Accumulated damage shatters it.
  const cleanCut=status?.lethal&&kind==='tree'&&status.damage===body.max
  if(status?.lethal&&!cleanCut){
   queueCollapse(body,across)
   for(const w of wounds)if(w.owner.building===body){
    w.age=0;w.flare.visible=true;w.flare.material.color.setHex(0xffbf62)
   }
  }
  let result=broken?'斩断':'浅痕'
  if(body&&!cleanCut&&kind!=='lattice'&&kind!=='plank'){
   result=status?.lethal?'崩碎':broken?'劈裂':'浅痕'
   if(kind==='tree'||kind==='wall'||status)scar(hit,across,broken,body)
   if(status?.damage&&kind==='tree')burst(p.clone().addScaledVector(up,1.92),'petal',26,across,power)
   if(status?.damage&&body.hp<=body.max*.5){
    scar(hit,across.clone().addScaledVector(vertical,1.45),true,body)
   }
  }else if(kind!==o.kind){
   if(broken)scatter(o.pieces.filter((q,i)=>i>1&&q.bounds.distanceToPoint(p)<.48+power*.51&&(kind!=='petal'||q.g.type==='PlaneGeometry')))
   burst(p,'petal',35,across,power);result=broken?'斩落':'擦过'
  }else if(['beam','stone','tile','wall','metal'].includes(kind)){
   scar(hit,across,broken);result=broken?'劈裂':'浅痕'
  }else if(power>=hardness[kind]){
   result=cleanCut?'一刀两断':'斩断'
   forgetMarks(o)
   if(kind==='tree')burst(p.clone().addScaledVector(up,1.9),'petal',74,across,power)
   split(o,p,normal,fling,caps[kind])
   if(o.stump)o.stumpBounds=new T.Box3().setFromObject(o.stump)
   else if(o.building?.type==='tree'){
    o.building.visible=false
    if(o.building.shadow)o.building.shadow.visible=false
   }
   if(o.support){
    const {parts,attached,arch}=o.support
    if(o===arch||parts.every(q=>q.broken)){
     for(const q of [arch,...attached]){
      if(q.collapsed)continue
      forgetMarks(q)
      if(!q.broken)split(q,p,normal,fling,caps[q.kind])
      if(q.stump)split(q,p,normal,fling,caps[q.kind])
      q.collapsed=true
     }
    }
   }
  }else scar(hit,across,false)
  burst(p,kind,broken?22:11,across,power)
  const surface=kind==='lattice'||kind==='plank'
  impacts.push({name,kind,result,status,threshold:surface?hardness[kind]:threshold,broken:surface?power>=hardness[kind]:broken,rank:hit.rank})
  if(impacts.length>=(charge===1?14:8))break
 }
 const blown=[]
 for(const o of objects){
  if(o.kind!=='petal'||o.pieces[0].gone)continue
  const p=o.bounds.getCenter(tmp),delta=p.clone().sub(pos),d=delta.dot(front)
  if(d>.1&&d<Math.min(range,4.5)&&Math.abs(delta.dot(right))<.43+d*.31){
   blown.push(o.pieces[0]);burst(p,'petal',1,across,power)
  }
 }
 scatter(blown)
 return {hits:impacts}
}
