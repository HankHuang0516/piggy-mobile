import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
await mkdir('www',{recursive:true});await cp('web','www',{recursive:true});
await build({entryPoints:['native.js'],bundle:true,format:'iife',outfile:'www/native.js',target:['safari15','chrome100']});
const config=JSON.parse(await readFile('capacitor.config.json','utf8'));
if(config.server?.url)throw new Error('Remote server.url is forbidden: ship all assets in the app.');
console.log('Local assets bundled; no remote runtime.');
