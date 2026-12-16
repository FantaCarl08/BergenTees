import {readFileSync as read,writeFileSync as write,mkdirSync,cpSync} from 'node:fs'
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
cpSync('.openai/hosting.json','dist/.openai/hosting.json')
cpSync('drizzle','dist/drizzle',{recursive:true})
const files=Object.fromEntries(['terrain.js','game.js','index.html','bergen.json','favicon.svg','login.html'].map(n=>[n,read(n,'utf8')]))
const worker=read('accounts.mjs','utf8')+'\n'+read('worker.mjs','utf8')
write('dist/server/index.js','const files='+JSON.stringify(files)+';\n'+worker)
