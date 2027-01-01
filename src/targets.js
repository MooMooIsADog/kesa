import {crosses} from './cut-plane.js'
import {meshParts,looseHalves,flingHalves,splitDebris} from './fracture.js'
import * as T from 'three'
import {V,PI,wood,straw,tatami,rnd,pick} from './art.js'
import {scene,contact,solids} from './world.js'

const timber=new T.MeshLambertMaterial({color:0x743b25,map:wood}),iron=new T.MeshLambertMaterial({color:0x2f2431})
const roll=new T.MeshLambertMaterial({map:straw,side:T.DoubleSide}),cap=new T.MeshLambertMaterial({map:tatami,side:T.DoubleSide})
const cord=[0xaf2717,0xdd4221,0x781613,0xebaa55].map(color=>new T.MeshLambertMaterial({color}))
const box=new T.BoxGeometry(),ring=new T.TorusGeometry(.151,.008,7,40)
function mesh(group,geo,mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m
}
function beam(g,m,x,y,z,w,h,d){
 const a=mesh(g,box,m,x,y,z);a.scale.set(w,h,d);return a
}
function segment(bot,top,slope,upper){
 const mid=(bot+top)*.5,g=new T.Group(),pts=[],uv=[],indices=[]
 for(let i=0;i<=44;i++){
  const a=i/22*PI,x=Math.cos(a)*.15,z=Math.sin(a)*.15,dy=slope.x*x+slope.z*z
  const l=bot+(upper?dy:0),h=top+(upper?0:dy)
  pts.push(x,l-mid,z,x,h-mid,z);uv.push(i/44,l/1.28,i/44,h/1.28)
  let k=i*2
  if(i)indices.push(k-2,k-1,k,k-1,k+1,k)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices);geo.computeVertexNormals();mesh(g,geo,roll)
 for(const h of [bot,top]){
  const disk=new T.CircleGeometry(.151,44)
  disk.rotateX(h===bot?PI/2:-PI/2)
  if((upper&&h===bot)||(!upper&&h===top)){
   const p=disk.attributes.position
   for(let i=0;i<p.count;i++)p.setY(i,slope.x*p.getX(i)+slope.z*p.getZ(i))
   disk.computeVertexNormals()
  }
  mesh(g,disk,cap,0,h-mid,0)
 }
 for(const y of [.835,1.81]){
  if(y<bot||y>top)continue
  for(let j=-3;j<=3;j++){
   const loop=mesh(g,ring,cord[j===0?3:Math.abs(j)%3],0,y-mid+j*.014,0)
   loop.rotation.x=PI/2
  }
 }
 g.position.y=mid;return g
}
export const targets=[],chips=[]
const plank=new T.BoxGeometry(.008,.011,1)
for(let i=0;i<70;i++){
 const m=mesh(scene,plank,pick([cord[3],cap,roll]))
 m.visible=false;chips.push({m,v:new V(),life:0})
}
export function createTargets(){
 for(const [x,z] of [[-.31,6.09],[1.45,1.25],[-1.32,-4],[.52,-10.8],[-1.53,-18.4],[1.19,-24.1],[-.6,-30],[.42,15.85]]){
  const g=new T.Group();scene.add(g);g.position.set(x,0,z)
  const shadow=contact(x,z,1.86,1.38)
  const stand=new T.Group();stand.rotation.y=rnd(-.43,.43);g.add(stand)
  for(let s of [-1,1]){
   beam(stand,timber,s*.254,.06,0,.114,.114,.67)
   beam(stand,timber,.135*s,.29,0,.076,.44,.083,0).rotation.z=s*.62
  }
  beam(stand,timber,0,.139,0,.73,.115,.16)
  beam(stand,timber,0,.407,0,.164,.58,.164)
  beam(stand,iron,0,.576,0,.167,.053,.167)
  beam(stand,timber,0,.655,0,.32,.096,.32)
  const whole=segment(.70,1.98,new V(),false);g.add(whole)
  targets.push({x,z,g,whole,stand,shadow,parts:[],cut:false,shake:0})
  solids.push([x,z,.31,stand])
 }
}
export function resetTargets(){
 for(const t of targets){
  for(const part of t.parts){
   t.g.remove(part);part.children.forEach(m=>{if(m.geometry!==ring)m.geometry.dispose()})
  }
  t.stand.visible=true;t.shadow.visible=true;t.parts=[];t.cut=false;t.whole.visible=true;t.whole.rotation.z=0;t.shake=0
 }
 for(const c of chips){c.life=0;c.m.visible=false}
}
export function aim(pos,yaw,stump=false){
 let best=null,score=Infinity
 for(const t of targets){
  if(t.cut!==stump||!t.stand.visible)continue
  const dx=t.x-pos.x,dz=t.z-pos.z
  const depth=-dx*Math.sin(yaw)-dz*Math.cos(yaw),side=dx*Math.cos(yaw)-dz*Math.sin(yaw)
  const dist=Math.hypot(dx,dz)
  if(depth>.1&&Math.abs(side)<.23+depth*.39&&dist<score){score=dist;best=t}
 }
 return {target:best,distance:score}
}
export function cut(t,yaw,swing){
 const {power,dir,tilt}=swing
 const right=new V(Math.cos(yaw),0,-Math.sin(yaw)).multiplyScalar(dir)
 const away=new V(-Math.sin(yaw),0,-Math.cos(yaw))
 const strong=power>=.26
 for(let i=0;i<Math.min(chips.length,strong?25+36*power:12);i++){
  let c=chips[i];c.life=rnd(.21,.81);c.m.visible=true
  c.m.position.set(t.x+rnd(-.09,.09),rnd(1.22,1.47),t.z+rnd(-.09,.09));c.m.scale.z=rnd(.025,.126)
  c.v.copy(right).multiplyScalar(rnd(-1,1+4*power)).addScaledVector(away,rnd(-1,2));c.v.y=rnd(-.85,2.88)
 }
 if(!strong){t.shake=.32;return false}
 const slope=right.clone().multiplyScalar(-Math.min(1.46,Math.sqrt(1-tilt**2)/tilt))
 const lo=segment(.7,1.33,slope,false),hi=segment(1.33,1.98,slope,true)
 t.cut=true;t.whole.visible=false;t.g.add(lo,hi);t.parts=[lo,hi]
 t.v=right.clone().multiplyScalar(.96+2.25*power).addScaledVector(away,1.14+power)
 t.v.y=.48+1.36*power;t.axis=new V(right.z,0,-right.x);t.spin=4.61+power*3.24;t.settled=false
 return true
}
// A stand is one load-bearing assembly. Cutting even its foot knocks
// the target down, but an intact roll falls whole unless the plane crosses it.
export function cutTargets(cut,burst){
 let count=0
 for(const t of targets){
  if(!t.stand.visible)continue
  const wasCut=t.cut
  const stand=meshParts(t.stand),rollGroup=t.cut?t.parts[0]:t.whole
  const straw=meshParts(rollGroup)
  const woodHit=stand.some(part=>crosses(cut,part))
  const strawHit=straw.some(part=>crosses(cut,part))
  if(!woodHit&&!strawHit)continue
  const halves=looseHalves(cut)
  splitDebris(straw,cut,cap,halves)
  if(woodHit||wasCut){
   splitDebris(stand,cut,timber,halves)
   t.stand.visible=t.shadow.visible=false
  }
  rollGroup.visible=false
  if(!t.cut){
   count++;t.cut=true;t.settled=true
  }
  t.shake=0
  if(!woodHit&&!wasCut){
   // As with an ordinary roll cut, the supported lower end stays on the stand.
   const stump=halves.shift()
   t.g.attach(stump)
   t.parts.push(stump)
  }
  flingHalves(halves,cut)
  burst(new V(t.x,woodHit?.4:1.33,t.z),'plank',32,cut.plane.normal,1.5)
 }
 return count
}
export function debris(dt){
 for(const t of targets){
  if(t.shake>0){t.shake=Math.max(0,t.shake-dt);t.whole.rotation.z=Math.sin(t.shake*54)*t.shake*.16}
  if(!t.cut||t.settled)continue
  const piece=t.parts[1];t.v.y-=10*dt;piece.position.addScaledVector(t.v,dt)
  piece.rotateOnWorldAxis(t.axis,t.spin*dt)
  if(Math.abs(t.x+piece.position.x)>2.97&&t.v.x*(t.x+piece.position.x)>0)t.v.x*=-.34
  const axis=new V(0,1,0).applyQuaternion(piece.quaternion)
  const bottom=.15+.29*Math.abs(axis.y)
  if(piece.position.y<bottom){
   piece.position.y=bottom;t.v.y=Math.abs(t.v.y)*.24;t.v.x*=.66;t.v.z*=.66;t.spin*=.62
   if(t.spin<.45){
    t.settled=true
    const flat=axis.setY(0).normalize()
    if(flat.lengthSq()>.5)piece.quaternion.setFromUnitVectors(new V(0,1,0),flat)
    piece.position.y=.151
   }
  }
 }
 for(const c of chips)if(c.life>0){
  c.v.y-=8*dt;c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=dt*14;c.m.rotation.z+=dt*9
  c.life-=dt;if(c.life<=0||c.m.position.y<0)c.m.visible=false
 }
}
