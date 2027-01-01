// Map each supported, intersected piece to the half still connected to its
// parent. A branch can grow across the blade in either direction.
export function canopySupport(pieces,intersections,plane){
 const detached=new Set(),fixedSide=new Map()
 const side=point=>Number(plane.distanceToPoint(point)>0)
 for(const part of pieces){
  const parent=part.parentBranch
  if(part.gone||detached.has(parent)||
    (fixedSide.has(parent)&&fixedSide.get(parent)!==side(part.mount))){
   detached.add(part)
  }else if(intersections.has(part)){
   fixedSide.set(part,side(part.mount))
  }
 }
 return {detached,fixedSide}
}
