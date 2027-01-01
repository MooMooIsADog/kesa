import {BufferGeometry,Float32BufferAttribute,Vector2} from 'three'

// Clockwise polygons in world XZ. Split only cells that actually overlap the
// new trench. A second cut can extend or cross the first without filling it.
export function pavement(width,length){
 const x=width/2,z=length/2
 return [[[-x,-5-z],[-x,-5+z],[x,-5+z],[x,-5-z]].map(p=>new Vector2(...p))]
}
export const RIM=.155,DEPTH=1.8
function split(cell,normal,k){
 // Snap shared vertices so that repeating an identical cut cannot grow slivers.
 const distance=p=>{const d=p.dot(normal)-k;return Math.abs(d)<1e-8?0:d}
 const inside=[],outside=[]
 let a=cell.at(-1),da=distance(a)
 for(const b of cell){
  const db=distance(b)
  if(da*db<0){
   const p=a.clone().lerp(b,da/(da-db))
   inside.push(p);outside.push(p)
  }
  if(db>=0)outside.push(b)
  if(db<=0)inside.push(b)
  a=b;da=db
 }
 return [inside,outside]
}
export function dig(cells,[a,b]){
 const start=new Vector2(a.x,a.z),end=new Vector2(b.x,b.z)
 const along=end.clone().sub(start).normalize(),side=new Vector2(-along.y,along.x)
 const edges=[[along,end.dot(along)],[along.clone().negate(),-start.dot(along)],
              [side,start.dot(side)+RIM],[side.clone().negate(),-start.dot(side)+RIM]]
 return cells.flatMap(cell=>{
  let rest=cell
  const keep=[]
  for(const [normal,k] of edges){
   const [inside,outside]=split(rest,normal,k)
   if(inside.length<3)return [cell]
   if(outside.length>=3)keep.push(outside)
   rest=inside
  }
  return keep
 })
}
function geometry(positions){
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute(positions,3))
 return geo
}
export function surfaceGeometry(cells){
 const pos=[]
 // Reflector local XY is rotated onto the road, centred at world z = -5.
 for(const cell of cells)for(let i=2;i<cell.length;i++){
  for(const p of [cell[0],cell[i-1],cell[i]])pos.push(p.x,-5-p.y,0)
 }
 const geo=geometry(pos)
 geo.computeVertexNormals()
 return geo
}
export function wallGeometry(cells){
 const pos=[]
 // Extrude the remaining slabs. Internal faces are hidden under intact paving.
 for(const cell of cells){
  let a=cell.at(-1)
  for(const b of cell){
   pos.push(a.x,0,a.y,b.x,0,b.y,b.x,-DEPTH,b.y,
            a.x,0,a.y,b.x,-DEPTH,b.y,a.x,-DEPTH,a.y)
   a=b
  }
 }
 return geometry(pos)
}
