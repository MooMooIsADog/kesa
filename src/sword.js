import * as T from 'three'
import {V,PI,rnd,paint,grain,glow,flower} from './art.js'

export const view=new T.Scene(),eye=new T.PerspectiveCamera(66,1,.02,4)
const sword=new T.Group()
view.add(sword)
const steel=paint(256,2048,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,w,0)
 ;[[0,'#ffffff'],[.035,'#fff9e7'],[.055,'#bee1f7'],[.24,'#8babd0'],[.27,'#496587'],[.55,'#1a253b'],[.67,'#425574'],[.68,'#faffff'],[.7,'#90b3cb'],[.93,'#43668e'],[.95,'#ffdea9'],[1,'#fffef4']].forEach(([p,a])=>g.addColorStop(p,a))
 c.fillStyle=g;c.fillRect(0,0,w,h)
 for(let y=0;y<h;y++){
  let x=45+7*Math.sin(y*.036)+6*Math.cos(y*.08)+rnd(-3,3)
  c.fillStyle='#e7f7ff9c';c.fillRect(0,y,x,1);c.fillStyle='#ffffffeb';c.fillRect(x,y,3,1)
 }
 for(let i=0;i<170;i++){c.fillStyle='#eeeeff16';c.fillRect(rnd(w),rnd(h),1,rnd(0,420))}
 const a=c.createLinearGradient(0,0,-320,h)
 ;[[0,'#ffc283a8'],[.13,'#ffffff00'],[.29,'#89458300'],[.33,'#fff3cd7d'],[.38,'#ff889100'],[.57,'#00062155'],[.64,'#f0faff96'],[.76,'#fcb56c00'],[1,'#ffbb9055']].forEach(([p,k])=>a.addColorStop(p,k))
 c.fillStyle=a;c.fillRect(0,0,w,h);grain(c,w,h,6)
},false)
const position=[],uv=[],idx=[]
const length=.89
function edge(t){return .043*t*t-.018}
for(let i=0;i<=90;i++){
 const t=i/90,w=.043*(1-.24*t),f=Math.max(0,(t-.942)/.058)
 const left=edge(t)+w*f*f*.99
 for(const [u,z] of [[0,0],[.68,.005],[1,.003],[1,-.003],[.68,-.005],[0,0]]){
  position.push(left+(edge(t)+w-left)*u,length*t,z*(1-f));uv.push(u,t)
 }
 if(i)for(let j=0;j<5;j++){const k=(i-1)*6+j;idx.push(k,k+1,k+6,k+1,k+7,k+6)}
}
const blade=new T.BufferGeometry()
blade.setAttribute('position',new T.Float32BufferAttribute(position,3))
blade.setAttribute('uv',new T.Float32BufferAttribute(uv,2));blade.setIndex(idx)
const steelMat=new T.MeshBasicMaterial({map:steel,side:T.DoubleSide})
sword.add(new T.Mesh(blade,steelMat))
const brass=new T.MeshStandardMaterial({color:0xf1b855,metalness:.31,roughness:.33}),black=new T.MeshStandardMaterial({color:0x1f131c,roughness:.64}),red=new T.MeshStandardMaterial({color:0x831c17})
const light=new T.DirectionalLight(0xffedd1,3)
light.position.set(-1,2,2)
view.add(light,new T.HemisphereLight(0xffecdc,0xcf8486,1.73))
function obj(g,m,x,y,z){
 const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);sword.add(mesh);return mesh
}
function rim(r,t,y,m,x=0,z=0){
 const mesh=obj(new T.TorusGeometry(r,t,8,52),m,x,y,z);mesh.rotation.x=PI/2;return mesh
}
obj(new T.BoxGeometry(.046,.045,.016),brass,.003,.021,0)
for(let i=0;i<4;i++)obj(new T.BoxGeometry(.0465,.001,.0164),black,.003,.002+i*.0032,0)
obj(new T.CylinderGeometry(.087,.087,.012,64),black,0,-.009,0)
for(const y of [-.016,-.002]){
 rim(.085,.0027,y,brass);rim(.079,.001,y,brass);rim(.036,.0016,y,brass)
 for(let i=0;i<8;i++){
  const a=i*PI/4,x=Math.cos(a)*.057,z=Math.sin(a)*.057
  for(let j=0;j<5;j++){
   const b=j*PI*.4
   const petal=obj(new T.SphereGeometry(.007,8,6),brass,x+.01*Math.cos(b),y,z+.01*Math.sin(b));petal.scale.set(1.24,.28,.68);petal.rotation.y=-b
  }
  rim(.003,.0015,y,brass,x,z)
 }
}
const silk=paint(512,1024,(c,w,h)=>{
 c.fillStyle='#16131d';c.fillRect(0,0,w,h)
 for(let i=0;i<8;i++)for(let j=0;j<4;j++){
  c.save();c.translate(64+j*128,64+i*128);c.scale(.79,1.12);c.rotate(PI/4)
  c.fillStyle='#b98342';c.fillRect(-34,-34,68,68);c.fillStyle='#ffdfaa';c.fillRect(-27,-27,54,54);c.restore()
 }
 grain(c,w,h,27)
})
const handle=obj(new T.CylinderGeometry(.025,.023,.247,40),new T.MeshBasicMaterial({map:silk}),0,-.146,0)
handle.scale.z=.76
for(const [y,r,h,m] of [[-.021,.031,.012,brass],[-.034,.027,.014,red],[-.043,.027,.004,brass],[-.27,.027,.014,brass]]){
 obj(new T.CylinderGeometry(r,r,h,32),m,0,y,0).scale.z=.81
}
const shine=new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false,color:0xffefd2}))
sword.add(shine)
const forward=new V(),across=new V(),normal=new V(),basis=new T.Matrix4(),p=new V(),q=new V(),base=new V(),end=new V()
const clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x))
const strips=18,verts=new Float32Array((strips+1)*6),coords=[],indices=[]
for(let i=0;i<=strips;i++){
 coords.push(0,i/strips,1,i/strips)
 if(i){let k=i*2;indices.push(k-2,k-1,k,k-1,k+1,k)}
}
const trailGeo=new T.BufferGeometry()
trailGeo.setAttribute('position',new T.BufferAttribute(verts,3));trailGeo.setIndex(indices);trailGeo.setAttribute('uv',new T.Float32BufferAttribute(coords,2))
const trail=new T.Mesh(trailGeo,new T.ShaderMaterial({
 transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,uniforms:{strength:{value:0}},
 vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v; uniform float strength; void main(){float a=smoothstep(.0,.33,v.x)*pow(1.-v.y,2.)*(.35+.84*smoothstep(.926,.99,v.x)+.08*sin(81.*v.x));gl_FragColor=vec4(.56,.85,1.,a*strength);}`
}))
view.add(trail);trail.frustumCulled=false
function arc(t,dir,tilt){
 const a=(t-.5)*2
 const x=dir*tilt,y=Math.sqrt(1-tilt*tilt)
 p.set(dir*(.39*a-.18),-.27*a-.225,-.345-.123*(1-a*a))
 q.set(x*a*1.64+dir*.14,-y*a*1.66+.145,-1.22+1.06*a*a)
 forward.subVectors(q,p).normalize()
}
const energy=new T.Group()
sword.add(energy)
const auraMat=new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false,color:0x57e9ff})
for(let i=0;i<34;i++){
 const s=new T.Sprite(auraMat),f=(i+.5)/34
 s.position.set(edge(f),length*f,.009);s.scale.setScalar(.117);energy.add(s)
}
export function pose(t,walk,swing,amount=0,surge=0,lower=0){
 energy.visible=amount>0
 auraMat.color.setHex(surge===1?0xffac43:0x57e9ff)
 auraMat.opacity=amount*(.26+.1*Math.sin(t*10)+surge*surge*(.52+.18*Math.sin(t*24)))
 const ax=Math.min(1.9,eye.aspect)
 base.set(.17*ax+Math.sin(t*1.9)*.003+walk*.012,-.18+Math.sin(t*2)*.004+Math.abs(walk)*.012,-.405)
 end.set(.038*ax+Math.sin(t*.99)*.006,.376+Math.cos(t*1.9)*.007,-1.04)
 base.x+=amount*.027;end.y+=amount*.076;end.x+=amount*.09+surge*surge*.011*Math.sin(t*37)
 // Leave the center clear during the slow separation of the distant tower.
 base.y-=lower*.095;end.y-=lower*.33;end.x+=lower*.54
 p.copy(base);forward.subVectors(end,base).normalize();trail.visible=false
 let twist=-.29
 if(swing){
  const {dir,elapsed,windup,stroke,tilt,power,rest}=swing
  const f=(elapsed-windup)/stroke
  const u=clamp(f),active=smooth(elapsed/windup)*(1-smooth((elapsed-windup-stroke)/rest))
  if(f>0&&f<1.44){
   trail.visible=true;trail.material.uniforms.strength.value=(.48+power*.63)*(1-smooth((f-1)*2.27))
   for(let i=0;i<=strips;i++){
    arc(clamp(f-.44*i/strips),dir,tilt)
    p.toArray(verts,i*6);q.copy(p).addScaledVector(forward,length).toArray(verts,i*6+3)
   }
   trailGeo.attributes.position.needsUpdate=true
  }
  arc(u,dir,tilt);p.lerp(base,1-active)
  forward.lerp(end.sub(base).normalize(),1-active).normalize()
  twist+=active*(.53+dir*(u-.45))
 }
 across.crossVectors(forward,q.copy(p).negate()).normalize().applyAxisAngle(forward,twist)
 normal.crossVectors(across,forward).normalize()
 sword.quaternion.setFromRotationMatrix(basis.makeBasis(across,forward,normal));sword.position.copy(p)
 const f=(t*.19)%1
 shine.position.set(edge(f),f*length,.006);shine.scale.setScalar(.078);shine.material.opacity=.82*Math.sin(f*PI)**8
}
