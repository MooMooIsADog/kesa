import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'

// Exercise the real meshes at fixed heights, without adding debug state to the game.
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {scene,createStreet,buildings} from './src/world.js'
 import {createTargets,targets,cutTargets,resetTargets} from './src/targets.js'
 import {worldCut} from './src/cut-plane.js'
 import {sever,advanceSever} from './src/sever.js'
 import {fall} from './src/fracture.js'
 import {clearDamage} from './src/damage.js'
 createStreet();createTargets()
 const cutAt=y=>worldCut(new T.Vector3(0,y,8),new T.Vector3(0,0,-1),new T.Vector3(0,1,0),8)
 const noop=()=>{},original=new Set(scene.children)
 const standScore=cutTargets(cutAt(.4),noop)
 const floating=scene.children.filter(o=>!original.has(o))
 const hit=targets.filter(t=>t.cut&&!t.stand.visible&&!t.whole.visible)
 const repeat=cutTargets(cutAt(.4),noop)
 for(let i=0;i<120;i++)fall(1/60)
 const floors=floating.map(g=>new T.Box3().setFromObject(g,true).min.y)
 clearDamage();resetTargets()
 const first=cutTargets(cutAt(1.3),noop)
 const intact=targets.filter(t=>t.cut&&t.stand.visible).length
 const second=cutTargets(cutAt(.4),noop)
 const stumps=targets.filter(t=>!t.stand.visible).length
 clearDamage();resetTargets()
 const tree=buildings.find(b=>b.type==='tree'&&b.center.x<0&&b.center.z===5)
 const crown=sever(cutAt(tree.height*.8),noop,noop)
 const zero=crown.filter(h=>h.status).every(h=>h.status.body.hp===0)
 const crownHP=tree.hp
 let contacts=0
 for(let i=0;i<180;i++)advanceSever(1/60,()=>contacts++)
 const trunk=tree.members[0]
 const rooted=!!trunk.stump
 sever(cutAt(1.2),noop,noop)
 const removed=!trunk.stump
 clearDamage();resetTargets()
 const reset=buildings.every(b=>b.hp===b.max)&&targets.every(t=>!t.cut&&t.stand.visible&&t.whole.visible)
 window.result={standScore,hit:hit.length,repeat,floors,first,intact,second,stumps,zero,crownHP,contacts,rooted,removed,reset,leaks:scene.children.filter(o=>!original.has(o)).length}
`},bundle:true,write:false})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 page.on('pageerror',err=>console.error(err))
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const r=await page.evaluate(()=>window.result)
 console.log(r)
 assert.deepEqual([r.standScore,r.hit,r.repeat],[7,7,0])
 assert.equal(r.floors.length,14)
 assert.ok(r.floors.every(y=>Math.abs(y-.002)<.001),'both sides of every stand land')
 assert.deepEqual([r.first,r.intact,r.second,r.stumps],[7,7,0,7])
 assert.ok(r.zero&&r.crownHP===0&&r.contacts>0&&r.rooted&&r.removed&&r.reset)
 assert.equal(r.leaks,0)
}finally{await browser.close()}
