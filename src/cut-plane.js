import {Plane,Vector3} from 'three'

export const RANGE=80
const epsilon=1e-7
// The locked cursor reports displacement. Centre its chord on the reticle,
// one viewport height spans 16 m, enough to cross the pagoda eaves.
export function strokeSpan(pixels,height){
 return 16*Math.min(1,pixels/height)
}
export function worldCut(position,front,normal,span){
 if(!(span>0&&Number.isFinite(span)))throw new RangeError('Expected a finite slash length')
 const origin=position.clone()
 front=front.clone().normalize()
 const across=new Vector3().crossVectors(front,normal).normalize()
 const plane=new Plane().setFromNormalAndCoplanarPoint(across.clone().cross(front),origin)
 return {plane,origin,front,across,halfSpan:span/2}
}

// Clip a line in world space to the two pairs of parallel edges of the stroke.
function interval(range,at,slope,min,max){
 if(Math.abs(slope)<1e-12)return at>=min&&at<=max
 const a=(min-at)/slope,b=(max-at)/slope
 range[0]=Math.max(range[0],Math.min(a,b))
 range[1]=Math.min(range[1],Math.max(a,b))
 return range[1]-range[0]>epsilon
}
function within(cut,range,offset,delta){
 const {front,across,halfSpan}=cut
 return interval(range,offset.dot(front),delta.dot(front),0,RANGE)&&
        interval(range,offset.dot(across),delta.dot(across),-halfSpan,halfSpan)
}

// Intersection of the finite blade rectangle and the horizontal street.
export function groundLine(cut){
 const {plane,origin}=cut,n=plane.normal
 const dir=new Vector3(-n.z,0,n.x)
 if(dir.lengthSq()<1e-12)return null
 const p=new Vector3(n.x,0,n.z).multiplyScalar(n.y*origin.y/dir.lengthSq())
 p.y=-origin.y
 dir.normalize()
 const range=[-Infinity,Infinity]
 if(!within(cut,range,p,dir))return null
 p.add(origin)
 return range.map(t=>p.clone().addScaledVector(dir,t))
}

// Bounds only reject misses. For boundary cases clip the actual mesh/plane
// intersection segments, not the mesh's full projected width.
export function crosses(cut,part){
 const {plane,origin,front,across,halfSpan}=cut,{g,matrix,bounds}=part
 if(part.gone||!bounds.intersectsPlane(plane))return false
 const pos=g.attributes.position,v=new Vector3()
 let lo=Infinity,hi=-Infinity,near=Infinity,far=-Infinity,left=Infinity,right=-Infinity
 for(let i=0;i<pos.count;i++){
  v.fromBufferAttribute(pos,i).applyMatrix4(matrix)
  const d=plane.distanceToPoint(v)
  lo=Math.min(lo,d);hi=Math.max(hi,d)
  v.sub(origin)
  const depth=front.dot(v),s=across.dot(v)
  near=Math.min(near,depth);far=Math.max(far,depth)
  left=Math.min(left,s);right=Math.max(right,s)
 }
 if(lo>=-epsilon||hi<=epsilon||far<=0||near>=RANGE||left>=halfSpan||right<=-halfSpan)return false
 if(near>=0&&far<=RANGE&&left>=-halfSpan&&right<=halfSpan)return true
 const tri=[new Vector3(),new Vector3(),new Vector3()]
 const ds=[],ends=[new Vector3(),new Vector3()]
 for(let i=0;i<(g.index?.count??pos.count);i+=3){
  for(let j=0;j<3;j++){
   tri[j].fromBufferAttribute(pos,g.index?g.index.getX(i+j):i+j).applyMatrix4(matrix)
   ds[j]=plane.distanceToPoint(tri[j])
  }
  let n=0
  for(let j=0;j<3;j++){
   const k=(j+1)%3
   if((ds[j]>0)===(ds[k]>0))continue
   ends[n++].lerpVectors(tri[j],tri[k],ds[j]/(ds[j]-ds[k])).sub(origin)
  }
  if(n!==2)continue
  v.subVectors(ends[1],ends[0])
  if(v.lengthSq()>1e-14&&within(cut,[0,1],ends[0],v))return true
 }
 return false
}

// Once a rigid structure is hit, finish its cross-section on the same plane.
// This never selects another target or a separate prop.
export function straddles(plane,part){
 if(part.gone||!part.bounds.intersectsPlane(plane))return false
 const pos=part.g.attributes.position,v=new Vector3()
 let above=false,below=false
 for(let i=0;i<pos.count;i++){
  const d=plane.distanceToPoint(v.fromBufferAttribute(pos,i).applyMatrix4(part.matrix))
  above||=d>epsilon;below||=d< -epsilon
  if(above&&below)return true
 }
 return false
}
