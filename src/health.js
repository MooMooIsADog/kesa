// Damage is in integer points. Thresholds use the same whole percents as the HUD.
const profiles={
 tree:['古樱木',50,75],
 wood:['木造町屋',175,90],
 stone:['石砌町屋',200,200],
 tower:['五重塔',250,200]
}
export function structure(type,members,center){
 const [name,max,required]=profiles[type]
 const body={type,name,max,hp:max,required,members,center,age:0,hits:0,visible:true}
 for(const o of members)o.building=body
 return body
}
export const percent=power=>Math.floor(power*100+1e-8)
export function damageBody(body,power,visited){
 if(!body.hp||visited.has(body))return null
 visited.add(body)
 const force=percent(power)
 const damage=force<body.required?0:Math.min(body.hp,Math.round(force/4))
 body.hp-=damage
 body.hits++
 return {body,damage,remaining:body.hp,lethal:!body.hp}
}
export function repair(body){
 body.hp=body.max;body.age=body.hits=0;body.visible=true
}

// A burst ignores both the material threshold and the swipe's speed.
export function severBody(body){
 const damage=body.hp
 body.hp=0;body.hits++;body.visible=false
 if(body.shadow)body.shadow.visible=false
 return {body,damage,remaining:0,lethal:true,severed:true}
}
