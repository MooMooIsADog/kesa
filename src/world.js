import {groundLine,RANGE} from './cut-plane.js'
import {pavement,dig,surfaceGeometry,wallGeometry,DEPTH,RIM} from './trench.js'
import {structure} from './health.js'
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {V,PI,rnd,pick,glow,blossom,paving,wood,rock,lettering,paint,flower,grain} from './art.js'

export const scene=new T.Scene(), solids=[]
scene.fog=new T.Fog(0xf7af96,1,59)
export const sun=new T.DirectionalLight(0xffcd88,3.72)
sun.position.set(-7,15,-44);sun.target.position.set(0,0,-6)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-13,right:13,top:15,bottom:-15,far:88,near:1})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.018;sun.shadow.bias=-.00018;sun.shadow.radius=2
scene.add(sun,sun.target,new T.HemisphereLight(0xf7eaff,0xd5a4ae,1.64))
const basic=(color,option)=>new T.MeshBasicMaterial({color,...option})
const lit=(color,map)=>new T.MeshLambertMaterial({color,map:map||null})
const breeze={sweepNormal:{value:new V()},forward:{value:new V()},strength:{value:0},age:{value:5}}
// Only light and displaced clouds fade. The cut pavement is scene geometry.
const rift={sweepNormal:{value:new V()},forward:{value:new V()},origin:{value:new V()},age:{value:10},
 across:{value:new V()},span:{value:0},reach:{value:RANGE},start:{value:new V()},end:{value:new V()},rim:{value:RIM}}
export function cleaveWorld(cut){
 const {origin,front,plane,across,halfSpan}=cut
 rift.origin.value.copy(origin);rift.forward.value.copy(front);rift.sweepNormal.value.copy(plane.normal)
 rift.across.value.copy(across);rift.span.value=halfSpan;rift.age.value=0
 const line=groundLine(cut)
 if(line){
  rift.start.value.copy(line[0]);rift.end.value.copy(line[1])
  slabs=dig(slabs,line);shadows=dig(shadows,line)
  rebuildRoad(true)
 }else{
  rift.start.value.set(0,-100,0);rift.end.value.copy(rift.start.value)
 }
 return line
}
export function resetWorldCut(){
 rift.age.value=10;scene.fog.far=59
 if(walls.visible){
  slabs=pavement(42,76);shadows=pavement(8,66)
  rebuildRoad(false)
 }
}
export function gust(normal,forward,power,cut=null){
 breeze.cut=cut
 breeze.sweepNormal.value.copy(normal);breeze.forward.value.copy(forward)
 breeze.strength.value=power;breeze.age.value=0
}
export const sky=new T.Mesh(new T.SphereGeometry(100,48,32),new T.ShaderMaterial({
 uniforms:rift,side:T.BackSide,depthWrite:false,
 vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 varying vec3 dir;
 uniform vec3 sweepNormal,forward,origin,across;uniform float age,span,reach;
 float hash(vec2 v){vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fb(vec2 p){return n(p)*.5+n(2.12*p)*.28+n(4.17*p)*.13+n(8.32*p)*.065+n(16.64*p)*.03;}
 void main(){
  vec3 d=normalize(dir);
  // Intersect the view ray with a fixed cloud layer, using the same metres
  // and endpoints as the mesh test, even after the player moves.
  vec3 offset=cameraPosition-origin+d*((14.-cameraPosition.y)/max(.001,d.y));
  float cut=dot(offset,sweepNormal)/14.;
  float depth=dot(offset,forward);
  float lift=(1.-smoothstep(.76*span,span+.0001,abs(dot(offset,across))))*
   step(0.,depth)*step(depth,reach)*step(.001,d.y)*(1.-smoothstep(2.3,5.4,age));
  float opening=lift*(.012+.001*sin(age*4.))*smoothstep(0.,.65,age);
  d=normalize(d-sweepNormal*sign(cut)*opening*exp(-abs(cut)*4.));
  float y=max(.001,d.y);
  float r=distance(d,normalize(vec3(-.044,.361,-1.)));
  vec3 c=mix(vec3(1.,.64,.48),vec3(1.,.41,.38),smoothstep(.08,.33,y));
  c=mix(c,vec3(.145,.115,.33),smoothstep(.19,.61,y));
  c=mix(c,vec3(.022,.046,.16),smoothstep(.49,1.,y));
  vec2 uv=d.xz/(y+.055)*vec2(1.8,4.);
  float clouds=fb(uv+fb(uv*2.3)*.32);
  c=mix(c,mix(vec3(1.,.65,.43),vec3(.44,.19,.29),smoothstep(.15,.55,y)),smoothstep(.47,.7,clouds)*.85);
  c+=vec3(1.,.50,.085)*.83*exp(-r*6.2)+vec3(1.,.66,.23)*.73*exp(-r*20.);
  c=mix(c,vec3(1.,1.,.86),1.-smoothstep(.053,.055,r));
  float a=atan(d.x,d.z);
  for(int i=0;i<3;i++){float f=float(i);float h=fb(vec2(a*7.,f*16.))*.24+.046-f*.046;
   c=mix(c,mix(vec3(.86,.43,.365),vec3(.41,.19,.255),f*.39),.66*(1.-smoothstep(h-.002,h,y)));}
  float seam=abs(cut)-opening;
  c=mix(c,vec3(.036,.014,.16)+vec3(.16,.08,.32)*exp(-abs(cut)*48.),lift*(1.-smoothstep(-.0008,.0008,seam)));
  c+=lift*(vec3(1.,.43,.15)*exp(-abs(seam)*127.)+vec3(1.,.95,.8)*1.7*exp(-abs(seam)*930.)+vec3(.68,.74,1.)*exp(-abs(cut)*1700.));
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`
}))
sky.renderOrder=-10;scene.add(sky)
const floor=new Reflector(new T.PlaneGeometry(42,76),{
 textureWidth:640,textureHeight:360,multisample:0,clipBias:.0001,
 shader:{
 uniforms:{tDiffuse:{value:null},color:{value:null},textureMatrix:{value:null},stone:{value:paving}},
 vertexShader:`uniform mat4 textureMatrix;varying vec4 p;varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;p=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`
 uniform vec3 start,end;uniform float age,rim;
 uniform sampler2D tDiffuse,stone;varying vec4 p;varying vec3 world;
 void main(){
 vec2 uv=world.xz/5.;vec3 tile=texture2D(stone,uv).rgb;
 vec2 grit=texture2D(stone,uv*2.31).rg;
 float h=texture2D(stone,uv*.28).r;
 vec2 v=p.xy/p.w+vec2((grit.x-.16)*.021,(h-.16)*.18+(grit.y-.16)*.16);
 vec3 refl=texture2D(tDiffuse,v).rgb*.4;
 for(int i=1;i<=3;i++){vec2 o=vec2(.0013,.006)*float(i);refl+=(texture2D(tDiffuse,v+o).rgb+texture2D(tDiffuse,v-o).rgb)*.1;}
 float dist=length(world-cameraPosition);
 float ao=1.-.65*smoothstep(2.85,3.88,abs(world.x));
 vec3 c=tile*vec3(.63,.5,.64)*ao+refl*(.105+smoothstep(.052,.26,h)*.33)*smoothstep(.024,.15,tile.r)*ao;
 c+=vec3(.48,.17,.029)*exp(-1.6*abs(abs(world.x)-3.55)-.72*abs(mod(world.z+1.5,6.)-3.))*tile.r*4.;
 vec3 path=end-start;
 float along=clamp(dot(world-start,path)/max(.00001,dot(path,path)),0.,1.);
 float edge=distance(world,start+along*path)-rim;
 float heat=1.-smoothstep(.65,3.5,age);
 c+=heat*vec3(1.,.38,.07)*(1.6*exp(-abs(edge)*120.)+.3*exp(-abs(edge)*8.));
 gl_FragColor=vec4(mix(c,vec3(.88,.42,.31),smoothstep(1.,47.,dist)),1.);
 #include <colorspace_fragment>
 }`
 }})
Object.assign(floor.material.uniforms,rift)
floor.position.z=-5;floor.rotation.x=-PI/2;scene.add(floor)
const shade=new T.Mesh(new T.PlaneGeometry(8,66),new T.ShadowMaterial({opacity:.23,transparent:true,depthWrite:false}))
shade.rotation.x=-PI/2;shade.position.set(0,.002,-5);shade.receiveShadow=true;scene.add(shade)
let slabs=pavement(42,76),shadows=pavement(8,66)
const walls=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({
 uniforms:{...rift,stone:{value:rock}},side:T.DoubleSide,
 vertexShader:`varying vec3 point;
 void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D stone;uniform float age;uniform vec3 start,end;
 varying vec3 point;
 void main(){
  float h=-point.y;
  vec2 uv=vec2(point.x+point.z*.76,h);
  float grit=texture2D(stone,uv*vec2(1.4,2.6)).r;
  float strata=.67+.24*sin(h*91.+grit*4.+uv.x);
  vec3 c=vec3(.001,.0004,.002)+vec3(.24,.145,.16)*grit*strata*exp(-h*17.);
  c+=vec3(.52,.36,.25)*grit*(1.-smoothstep(.006,.029,h));
  vec3 path=end-start;
  float d=length(point-start-path*clamp(dot(point-start,path)/max(.00001,dot(path,path)),0.,1.));
  c+=vec3(1.,.22,.04)*(1.-smoothstep(.65,3.5,age))*exp(-h*5.)*(1.-smoothstep(.17,.34,d));
  gl_FragColor=vec4(mix(c,vec3(.88,.42,.31),smoothstep(1.,47.,distance(point,cameraPosition))),1.);
  #include <colorspace_fragment>
 }`
}))
const bottom=new T.Mesh(new T.PlaneGeometry(42,76),basic(0x0d0713))
bottom.rotation.x=-PI/2;bottom.position.set(0,-DEPTH,-5)
walls.visible=bottom.visible=false
scene.add(walls,bottom)
function rebuildRoad(visible){
 for(const [mesh,g] of [[floor,surfaceGeometry(slabs)],[shade,surfaceGeometry(shadows)],[walls,wallGeometry(slabs)]]){
  mesh.geometry.dispose()
  mesh.geometry=g
 }
 walls.visible=bottom.visible=visible
}
const boxes=new T.BoxGeometry(), plane=new T.PlaneGeometry(),cyl=new T.CylinderGeometry(1,1,1,12),sphere=new T.SphereGeometry(1,20,14)
const cache=new Map(),batches=new Map(),obj=new T.Object3D()
function mat(m){
 if(typeof m!=='number')return m
 if(!cache.has(m))cache.set(m,lit(m))
 return cache.get(m)
}
export const objects=[],buildings=[]
let current=null
function group(kind,name){
 const previous=current
 const item={kind,name,pieces:[],bounds:new T.Box3()}
 objects.push(item);current=item
 return ()=>{current=previous}
}
// Separate logical assemblies keep each gate, wall and stretch of curb together.
function assemble(start){
 const unit={members:objects.slice(start),visible:true}
 for(const o of unit.members)o.assembly=unit
 return unit
}
function surface(g,m,y){
 if(g===petalGeo)return group('petal','落樱')
 if(m===wall)return group('wall','灰泥墙')
 if(m===stone||y<.16)return group('stone','石板')
 if(m===roof||m===tile)return group('tile','陶瓦')
 if(windows.includes(m))return group('paper','窗纸')
 return group('beam','木梁')
}
function put(g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
 m=mat(m)
 const key=g.id+'-'+m.id+'-'+Math.floor(z/15)
 if(!batches.has(key))batches.set(key,{g,m,items:[]})
 obj.position.set(x,y,z);obj.scale.set(w,h,d)
 if(rx.isQuaternion)obj.quaternion.copy(rx)
 else obj.rotation.set(rx,ry,rz,'YXZ')
 obj.updateMatrix()
 const done=current?null:surface(g,m,y)
 const matrix=obj.matrix.clone()
 if(!g.boundingBox)g.computeBoundingBox()
 const bounds=g.boundingBox.clone().applyMatrix4(matrix)
 const piece={g,m,matrix,bounds,inverse:matrix.clone().invert(),owner:current}
 current.pieces.push(piece);current.bounds.union(bounds)
 batches.get(key).items.push(piece)
 if(done)done()
 return piece
}
function box(...args){put(boxes,...args)}
function rod(a,b,r,m,g=cyl){
 const v=b.clone().sub(a),q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.clone().normalize()),p=a.clone().lerp(b,.5)
 return put(g,m,p.x,p.y,p.z,r,v.length()+.008,r,q)
}
const dark=lit(0x37232a,wood),cedar=lit(0xb85f42,wood),rail=lit(0x623328,wood),roof=lit(0x343243,rock),tile=lit(0x535062,rock),wall=lit(0xebccb2,rock),stone=lit(0x89808a,rock)
const windows=[0xffbd69,0xef8a49,0xffcf80,0x593339,0xa15340].map(c=>basic(c))
const haloMat=new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,opacity:.69,depthWrite:false,color:0xff8034})
function halo(x,y,z,s){
 const sprite=new T.Sprite(haloMat);sprite.position.set(x,y,z);sprite.scale.set(s,s,1);scene.add(sprite);current.light=sprite
}
const paper=basic(0xffffff,{map:paint(128,256,(c,w,h)=>{
 const g=c.createLinearGradient(0,0,0,h)
 ;['#ab1e18','#ff4c23','#ff9846','#ffb45b','#ff8132','#ff4820','#aa151a'].forEach((a,i)=>g.addColorStop(i/6,a))
 c.fillStyle=g;c.fillRect(0,0,w,h)
 for(let i=0;i<h;i+=8){c.fillStyle='#67142688';c.fillRect(0,i,w,2)}
 grain(c,w,h,9)
})})
const crest=basic(0xffffff,{map:paint(128,128,c=>{
 flower(c,64,64,52,'#601519');c.strokeStyle='#601519';c.lineWidth=5;c.beginPath();c.arc(64,64,59,0,2*PI);c.stroke()
}),alphaTest:.45,side:T.DoubleSide})
function lantern(x,y,z,r){
 const done=group("paper","纸灯笼")
 put(sphere,paper,x,y,z,r,1.38*r,r)
 for(const f of [-1,1])put(cyl,dark,x,y+f*1.32*r,z,r*.59,r*.26,r*.59)
 put(cyl,dark,x,y+1.38*r+.13,z,.012,.26,.012)
 put(plane,crest,x,y,z+r,.94*r,.94*r,1)
 put(plane,crest,x-Math.sign(x)*r,y,z,r,r,1,0,PI/2)
 halo(x,y,z,11*r);done()
}
const signs=['花見茶屋','桜川','酒処','春風堂','甘味処','夢見屋','蕎麦','月の宿'].map((s,i)=>basic(0xffffff,{map:lettering(s,i%2?'#64282b':'#ffcb83',i%2?'#ffd49c':'#441a18'),side:T.DoubleSide}))
const curtains=['#29253f','#8e2f2c','#253647','#612234'].map(bg=>lit(0xffffff,paint(256,200,(c,w,h)=>{
 c.fillStyle=bg;c.fillRect(0,0,w,h);flower(c,w/2,h/2,58,'#f1d9b2')
 c.strokeStyle='#edcfaa';c.lineWidth=4;c.beginPath();c.arc(w/2,h/2,67,0,PI*2);c.stroke();grain(c,w,h,13)
})))
function shop(s,z,i){
 const start=objects.length
 const H=rnd(4.85,6.4),b=(a,y,l,w,h,d,angle=0,m=dark)=>box(m,s*a,y,z+l,w,h,d,0,0,angle*s)
 const shell=group("wall","町屋外墙")
 const material=pick([dark,wall,cedar])
 const stoneHouse=z===6?s>0:material===wall
 b(7,H/2,0,4,H,5.98,0,stoneHouse?wall:material===wall?cedar:material)
 shell()
 b(5,.23,0,.3,.46,5.97,0,stone)
 for(const v of [-2.91,-.97,.97,2.91]) b(4.88,H/2,v,.25,H,.17,0,rail)
 for(const y of [.52,2.26,2.82,3.29,H-.18])b(4.9,y,0,.24,.15,6)
 for(let k=-1;k<=1;k++){
  const l=k*1.94
  for(const [y,h] of [[1.4,1.64],[(3.34+H-.25)/2,H-3.59]]){
   const frame=group("lattice","格子窗")
   b(4.938,y,l,.07,h,1.79,0,pick(windows))
   for(let j=-6;j<=6;j++) b(4.9,y,l+j*.137,.05,h,j%3===0?.053:.029)
   for(let j=-2;j<=2;j++) b(4.89,y+h*j/5,l,.08,.033,1.78)
   frame()
  }
  if(k===0){
   const door=group("plank","木门")
   b(4.75,1.21,0,.1,2.22,1.82,0,rail)
   for(let j=-6;j<=6;j++)b(4.68,1.21,j*.13,.044,2.16,.038)
   door()
   let cloth=pick(curtains)
   for(let j=-1;j<=1;j++){const curtain=group("cloth","门帘");put(plane,cloth,4.46*s,1.94,j*.645+z,.628,.72,1,0,-s*PI/2,.02*j);curtain()}
   b(4.46,2.32,0,.06,.06,2.38)
   b(4.58,.17,0,.74,.16,2.16,0,stone)
  }
 }
 b(4.48,3.2,0,1.02,.13,6,0,rail)
 for(let j=-11;j<=11;j++)b(4.01,3.54,j*.26,.065,.64,.05,0,rail)
 b(4.01,3.87,0,.12,.1,6,0,rail)
 for(const [y,a,len,slant] of [[2.64,4.29,1.93,.28],[H+.27,5.39,3.72,.38]]){
  b(a,y,0,len,.17,6.08,slant,roof)
  const edge=a-len/2*Math.cos(slant),height=y-len/2*Math.sin(slant)
  b(edge,height-.02,0,.16,.17,6.1,0,tile)
  b(edge+.09,height-.15,0,.14,.12,6.06,0,dark)
  for(let j=-14;j<=14;j++){
   const zz=z+j*.208
   rod(new V(s*edge,height+.091,zz),new V(s*(a*2-edge),y*2-height+.091,zz),.056,tile)
   if(j%2===0)b(edge+.31,height-.1,j*.208,.62,.14,.1,slant,rail)
  }
 }
 const sign=signs[i%signs.length]
 b(3.68,4.79,1.56,1.5,.1,.09)
 const board=group("plank","木招牌")
 b(3.38,3.76,1.56,.54,1.84,.11,0,rail)
 for(let f of [-1,1])put(plane,sign,s*3.38,3.76,z+1.56+f*.061,.49,1.79,1,0,f===1?0:PI)
 board()
 for(const k of [-1.38,1.5])lantern(s*3.62,1.87,z+k,.213)
 if(i%3){
  for(let k=0;k<3;k++){
   const barrel=group("barrel","箍木桶")
   const l=-2.45+k*.41
   put(cyl,cedar,4.24*s,.4,z+l,.193,.55,.193)
   for(const y of [.23,.58])put(cyl,dark,4.24*s,y,z+l,.201,.042,.201)
   barrel()
  }
 }else{
  const bench=group("plank","长凳")
  b(4.14,.54,-2.15,.6,.12,1.48,0,cedar)
  for(const j of [-2.7,-1.6])b(4.16,.33,j,.47,.45,.1)
  bench()
 }
 const body=structure(stoneHouse?'stone':'wood',objects.slice(start),new V(s*7,0,z))
 body.height=H;buildings.push(body)
}
const petalGeo=new T.SphereGeometry(1,5,3)
const petals=basic(0xffffff,{map:blossom,alphaTest:.47,side:T.DoubleSide})
const bark=lit(0x39212b,wood)
function sakura(x,z,h,thick=false){
 const tree=group("tree","樱木")
 if(thick){
  const body=structure('tree',[current],new V(x,0,z))
  body.height=h;buildings.push(body)
  solids.push([x,z,.46,body])
 }else solids.push([x,z,.38,current])
 current.visible=true
 const s=Math.sign(x),root=new V(x,0,z),joint=new V(x-.28*s,h*.43,z+.18),fork=new V(x-.05*s,h*.69,z)
 // Pieces are emitted root first. The actual attachment (not the bounding
 // box center) decides which end of a cut branch can still support children.
 function branch(start,end,r,parent){
  const part=rod(start,end,r,bark)
  part.parentBranch=parent;part.mount=start
  return part
 }
 const lower=branch(root,joint,thick?.36:.185)
 const upper=branch(joint,fork,thick?.251:.143,lower)
 for(let i=0;i<12;i++){
  const a=i*2.4,u=Math.cos(a),v=Math.sin(a),l=rnd(1.6,3.12)
  const base=i%4===0?joint:fork
  const p=new V(x+l*.42*u+.1*s,base.y+rnd(.64,1.56),z+v*l*.58)
  const end=new V(x+u*l*.71+.15*s,p.y+rnd(.28,1.07),z+v*l)
  const limb=branch(base,p,.073,base===joint?lower:upper)
  const outer=branch(p,end,.044,limb)
  for(let j=0;j<5;j++){
   const tip=end.clone().add(new V(rnd(-.64,.64),rnd(-.24,.78),rnd(-1,1)))
   const twig=branch(p.clone().lerp(end,.65),tip,.022,outer)
   for(let k=0;k<5;k++){
    let size=rnd(.74,1.36)
    const flowers=put(plane,petals,tip.x+rnd(-.5,.5),tip.y+rnd(-.3,.4),tip.z+rnd(-.44,.44),size,size*.87,1,rnd(-1.48,1.48),rnd(0,6.28),rnd(-1,1))
    flowers.parentBranch=twig;flowers.mount=tip
   }
  }
 }
 tree()
}
function gate(z){
 const parts=[],start=objects.length
 for(const s of [-1,1]){
  const post=group("post","鸟居立柱")
  parts.push(current)
  put(cyl,0xb12f19,s*2.82,2.45,z,.229,4.9,.229)
  put(cyl,dark,s*2.82,.48,z,.286,.96,.286)
  post()
  put(cyl,stone,s*2.82,.13,z,.4,.26,.4)
  box(dark,s*2.82,4.67,z,.69,.18,.74)
  lantern(s*2.14,3.14,z,.278)
  solids.push([s*2.82,z,.48,parts.at(-1)])
  parts.at(-1).visible=true
 }
 const lintel=group("post","鸟居横梁")
 const arch=current
 box(0xbc381e,0,3.86,z,7.72,.245,.26)
 box(0xbf3d1a,0,4.8,z,8.13,.27,.54)
 lintel()
 box(roof,0,5.04,z,6.1,.235,.78)
 for(let s of [-1,1])box(roof,3.74*s,5.12,z,1.65,.25,.78,0,0,s*.105)
 box(dark,0,4.32,z,.58,.97,.34)
 const support={parts,arch,attached:objects.slice(start).filter(o=>!parts.includes(o)&&o!==arch&&o.bounds.max.y>3)}
 for(const pillar of parts)pillar.support=support
 arch.support=support
 assemble(start)
}
function pagoda(x,z){
 const start=objects.length
 for(let i=0;i<5;i++){
  let y=i*3.16,w=11-i*.97
  const tower=group("beam","塔身")
  box(rail,x,y+1.49,z,w*.64,3.1,w*.64)
  tower()
  for(let k=-3;k<=3;k++){
   box(windows[1],x+k*w*.077,y+1.61,z+w*.33,w*.048,1.19,.08)
  }
  box(dark,x,y+2.81,z,w*.94,.19,w*.77)
  for(let f of [-1,1]){
   box(roof,x+f*w*.25,y+3.24,z,w*.54,.38,w*.78,0,0,-f*.24)
   box(tile,x+f*w*.56,y+3.03,z,w*.12,.29,w*.78,0,0,f*.31)
  }
 }
 const top=group("metal","塔刹")
 put(cyl,dark,x,17.9,z,.12,6,.12)
 for(let i=0;i<9;i++)put(cyl,roof,x,17+i*.37,z,.65-i*.052,.19,.65-i*.052)
 top()
 const body=structure('tower',objects.slice(start),new V(x,0,z))
 body.height=17;buildings.push(body)
}
const shadowMat=basic(0x130d21,{map:glow,transparent:true,opacity:.93,depthWrite:false})
export function contact(x,z,w,d){
 const mesh=new T.Mesh(plane,shadowMat);mesh.position.set(x,.009,z);mesh.rotation.x=-PI/2;mesh.scale.set(w,d,1);scene.add(mesh);return mesh
}
export function createStreet(){
 for(const s of [-1,1]){
  for(let j=-6;j<5;j++)shop(s,j*6,(s===-1?8:11)+j)
  let curb=objects.length
  for(let i=-39;i<27;i++){
   box(stone,s*4.64,.054,i+.5,2.72,.106,.995)
   box(tile,s*3.19,.064,i+.5,.21,.128,.98)
   box(roof,s*3.02,.018,i+.5,.128,.04,.995)
   if((i+40)%6===0){assemble(curb);curb=objects.length}
  }
  for(let j=0;j<5;j++){
   const z=19-j*12+2*s
   const thick=j%2===1
   sakura(s*3.03,z,rnd(5.24,6.15),thick)
   const shadow=contact(s*3.03,z,2.7,2.4)
   objects.at(-1).shadow=shadow
   if(thick)buildings.at(-1).shadow=shadow
   box(stone,s*3.03,.168,z,.73,.33,.76)
  }
 }
 // Courtyard boundary behind the row of shops becomes visible through collapsed sections.
 for(const s of [-1,1]){
  for(let i=-6;i<5;i++){
   box(wall,s*11,1.21,i*6,.27,2.42,6)
   box(roof,s*11,2.48,i*6,.73,.19,6)
   box(rail,s*10.8,1.21,i*6-2.98,.18,2.42,.19)
   assemble(objects.length-3)
  }
 }
 gate(-16);gate(20)
 pagoda(6.4,-43)
 for(const z of [-36,26]){
  box(wall,0,1.23,z,11,2.46,.39);box(roof,0,2.59,z,11,.32,.91);assemble(objects.length-2)
  for(let s of [-1,1])sakura(s*4.6,z+Math.sign(z)*1.1,6)
 }
 const petalColors=[0xffc2bc,0xf5a4ba,0xffdad4,0xca647e].map(c=>basic(c))
 for(let i=0;i<2900;i++){
  let x=rnd(-3.3,3.3),z=rnd(-36,26)
  if(rnd()>.38)x=Math.sign(x)*rnd(1.96,3.07)
  let r=rnd(.009,.032)
  put(petalGeo,pick(petalColors),x,.009,z,r,.004,r*.52,0,rnd(0,PI))
 }
 for(const {g,m,items} of batches.values()){
  const mesh=new T.InstancedMesh(g,m,items.length)
  items.forEach((part,i)=>{mesh.setMatrixAt(i,part.matrix);part.mesh=mesh;part.index=i})
  mesh.castShadow=!m.isMeshBasicMaterial||m===petals;mesh.receiveShadow=true
  mesh.computeBoundingSphere();scene.add(mesh)
 }
 batches.clear()
}
const count=450,falling=new T.InstancedMesh(new T.SphereGeometry(1,5,3),basic(0xffd4d0,{side:T.DoubleSide}),count)
const seeds=Array.from({length:count},()=>[rnd(-5,5),rnd(0,8),rnd(-36,26),rnd(.4,1.1),rnd(.014,.045)])
scene.add(falling);falling.frustumCulled=false
const windOffset=new V()
export function wind(t,dt,pos,charge){
 breeze.age.value+=dt
 rift.age.value+=dt
 // Blow back the haze to reveal the cut through the distant pagoda.
 scene.fog.far=59+49*T.MathUtils.smoothstep(rift.age.value,0,.42)*(1-T.MathUtils.smoothstep(rift.age.value,3,6))
 const gustPower=breeze.strength.value*Math.max(0,1-breeze.age.value/.98)*Math.sin(Math.min(1,breeze.age.value*2.8)*PI*.5)
 seeds.forEach(([x,y,z,v,r],i)=>{
  obj.position.set(x+Math.sin(t*v+y)+.47*Math.cos(t*1.4+z),(y+8-t*v%8)%8,z+Math.sin(y+t*.54)+Math.cos(t*v))
  windOffset.copy(obj.position).sub(pos)
  const dist=windOffset.length()
  if(dist<8){
   const f=1-dist/8
   if(gustPower>0&&windOffset.dot(breeze.forward.value)>0&&
      (!breeze.cut||Math.abs(windOffset.dot(breeze.cut.across))<breeze.cut.halfSpan)){
    obj.position.addScaledVector(breeze.sweepNormal.value,Math.sign(windOffset.dot(breeze.sweepNormal.value))*gustPower*f*1.5)
    obj.position.addScaledVector(breeze.forward.value,gustPower*1.7*f)
   }
   if(charge>0){
    obj.position.x+=windOffset.z*f*charge*.74;obj.position.z-=windOffset.x*f*charge*.74
    obj.position.y+=charge*f*(1+Math.sin(t*5+i)*.46)
   }
  }
  obj.rotation.set(t*3*v+i,t*1.3+i,z+t*v*2)
  obj.scale.set(r,r*.58,r*.138);obj.updateMatrix();falling.setMatrixAt(i,obj.matrix)
 });falling.instanceMatrix.needsUpdate=true
}
