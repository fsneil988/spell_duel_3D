import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root = new URL('./', import.meta.url);
const types = {jpg:'image/jpeg',glb:'model/gltf-binary',html:'text/html',js:'text/javascript',mjs:'text/javascript',py:'text/plain; charset=utf-8',zip:'application/zip',json:'application/json',css:'text/css',png:'image/png',wasm:'application/wasm',task:'application/octet-stream'};
createServer(async (req,res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!/^\/(?:index\.html|style\.css|src\/(?:ultimates\/)?[\w-]+\.js|python\/[a-z_]+\.py|node_modules\/pyodide\/(?:pyodide\.mjs|pyodide\.asm\.(?:js|wasm)|pyodide-lock\.json|python_stdlib\.zip)|assets\/(?:(?:ryuk|duelist)\.glb|(?:raider|martial)\.jpg|hand_landmarker\.task|(?:flame_04|flare_01|smoke_04|spark_04|twirl_02|magic_03|slash_02|trace_02)\.png)|node_modules\/(?:three|@mediapipe\/tasks-vision)\/[\w./-]+)$/.test(path)) throw Error();
    if (path.split('/').includes('..')) throw Error();
    const file = fileURLToPath(new URL('.'+path,root));
    if (!(await stat(file)).isFile()) throw Error();
    res.writeHead(200,{'Content-Type':types[file.split('.').pop()] ?? 'application/octet-stream','Permissions-Policy':'camera=(self)'});
    createReadStream(file).pipe(res);
  } catch {res.writeHead(404).end('Not found');}
}).listen(Number(process.env.PORT || 3000),'0.0.0.0');
