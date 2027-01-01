import * as T from 'three'
const V=T.Vector3
// Split convex props in world coordinates, retaining the original UVs on both sides.
export function bisect(part,plane,origin,cap,collect){
 const {g,matrix,m}=part,vertices=[],edges=[]
 const solid=!['PlaneGeometry','CircleGeometry','TorusGeometry'].includes(g.type)
 const normalMatrix=new T.Matrix3().getNormalMatrix(matrix)
 for(let i=0;i<g.attributes.position.count;i++){
  const p=new V().fromBufferAttribute(g.attributes.position,i).applyMatrix4(matrix)
  vertices.push({p,d:plane.distanceToPoint(p),uv:new T.Vector2().fromBufferAttribute(g.attributes.uv,i),
   n:new V().fromBufferAttribute(g.attributes.normal,i).applyMatrix3(normalMatrix).normalize()})
 }
 const sides=[[],[]],count=g.index?.count||vertices.length
 for(let i=0;i<count;i+=3){
  const tri=[0,1,2].map(k=>vertices[g.index?g.index.getX(i+k):i+k])
  const paths=[[],[]]
  for(let j=0;j<3;j++){
   const a=tri[j],b=tri[(j+1)%3]
   paths[Number(a.d>0)].push(a)
   if((a.d>0)===(b.d>0))continue
   const t=a.d/(a.d-b.d)
   const v={p:a.p.clone().lerp(b.p,t),uv:a.uv.clone().lerp(b.uv,t),n:a.n.clone().lerp(b.n,t).normalize()}
   for(const path of paths)path.push(v)
   if(!edges.some(e=>e.distanceToSquared(v.p)<1e-10))edges.push(v.p)
  }
  paths.forEach((path,s)=>{for(let j=2;j<path.length;j++)sides[s].push(path[0],path[j-1],path[j])})
 }
 if(edges.length>=3&&solid){
  const c=edges.reduce((sum,p)=>sum.add(p),new V()).divideScalar(edges.length)
  const u=edges[0].clone().sub(c).normalize(),v=plane.normal.clone().cross(u)
  const angle=p=>Math.atan2(v.dot(p.clone().sub(c)),u.dot(p.clone().sub(c)))
  edges.sort((a,b)=>angle(a)-angle(b))
 }
 return sides.map((list,s)=>{
  if(!list.length)return null
  const outer=list.length
  if(edges.length>=3&&solid){
   const n=plane.normal.clone().multiplyScalar(s?-1:1),uv=new T.Vector2()
   for(let j=2;j<edges.length;j++){
    for(const p of [edges[0],edges[s?j:j-1],edges[s?j-1:j]])list.push({p,n,uv})
   }
  }
  // A street-wide cut can batch many clipped parts under the same material.
  if(collect){
   collect(s,m,list,0,outer)
   if(outer<list.length)collect(s,cap,list,outer,list.length)
   return
  }
  const geo=new T.BufferGeometry(),pts=[],normals=[],uvs=[]
  for(const v of list){
   pts.push(v.p.x-origin.x,v.p.y-origin.y,v.p.z-origin.z)
   normals.push(v.n.x,v.n.y,v.n.z);uvs.push(v.uv.x,v.uv.y)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2))
  geo.addGroup(0,outer,0)
  if(outer<list.length)geo.addGroup(outer,list.length-outer,1)
  const mesh=new T.Mesh(geo,[m,cap]);mesh.receiveShadow=true;mesh.userData.owned=true;return mesh
 })
}
