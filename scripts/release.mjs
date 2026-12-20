import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { zipSync, unzipSync } from 'three/addons/libs/fflate.module.js'

// 从同一份生产构建导出静态站点、可直接双击的单页与完整源码包。文件名用相对路径。
await mkdir('release',{recursive:true})
const license=await readFile('node_modules/three/LICENSE','utf8')
await writeFile('dist/THREE-LICENSE.txt',license)
const page=await readFile('dist/index.html','utf8')
const script=page.match(/<script[^>]*\bsrc="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/)
const css=page.match(/<link[^>]*\bhref="\.\/(assets\/[^"]+\.css)"[^>]*>/)
assert.ok(script && css,'未找到构建入口，请检查 Vite 输出。')
const [js,style,pin]=await Promise.all([
  readFile('dist/'+script[1],'utf8'),readFile('dist/'+css[1],'utf8'),readFile('dist/pin.svg','base64'),
])
const config={}
for(const name of ['city','traffic','weather','tasks']) {
  config[name]=JSON.parse(await readFile('dist/config/'+name+'.json','utf8'))
}
const data=JSON.stringify(config).replaceAll('<','\\u003c')
const standalone=page
  .replace(script[0],()=>'<script type="application/json" id="offline-config">'+data+'</script>\n'+
    '<script type="module">\n/* Three.js\n'+license+'*/\n'+js.replace(/<\/script/gi,'<\\/script')+'\n</script>')
  .replace(css[0],()=>'<style>'+style+'</style>')
  .replaceAll('"./pin.svg"','"data:image/svg+xml;base64,'+pin+'"')
assert.ok(!standalone.includes('src="./assets/') && !standalone.includes('href="./assets/'),'离线版仍依赖外部构建资源')
await writeFile('release/城市漫游.html',standalone)

async function collect(folder,files,prefix='') {
  for(const entry of await readdir(folder,{withFileTypes:true})) {
    if(entry.name.startsWith('.')) continue
    const path=folder+'/'+entry.name, key=prefix+entry.name
    if(entry.isDirectory()) await collect(path,files,key+'/')
    else if(entry.isFile()) files[key]=await readFile(path)
  }
}
async function archive(name,files) {
  const zip=zipSync(files,{level:8})
  const restored=unzipSync(zip)
  for(const [path,data] of Object.entries(files)) assert.ok(data.equals(restored[path]),'压缩校验失败 '+path)
  await writeFile('release/'+name+'.zip',zip)
  console.log(name+'.zip',Object.keys(files).length,'个文件，',Math.round(zip.length/1024),'KiB')
}
const site={}
await collect('dist',site)
await archive('city-roam-web',site)
const source={}
for(const folder of ['src','public','tests','scripts','docs']) await collect(folder,source,'city-3d-game/'+folder+'/')
for(const name of ['.gitignore','package.json','pnpm-lock.yaml','tsconfig.json','vite.config.ts','index.html','README.md','PROGRESS.md']) {
  source['city-3d-game/'+name]=await readFile(name)
}
await archive('city-roam-source',source)
console.log('离线单文件已生成，可直接打开 release/城市漫游.html')
