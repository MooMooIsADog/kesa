import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const license=readFileSync('node_modules/three/LICENSE','utf8')
const js=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',minify:true,write:false})
const html=readFileSync('src/game.html','utf8')
writeFileSync('index.html',html.replace('</head>','<!-- Three.js\n'+license+'-->\n</head>').replace('/* GAME */',()=>js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')))
