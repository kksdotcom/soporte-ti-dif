import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { FirebaseService } from './src/firebase.js';
const config = {projectId:process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,apiKey:process.env.EXPO_PUBLIC_FIREBASE_API_KEY};
const sessions = new Map();
const routes = new Map([['/', ['web.html','text/html']], ['/web.js',['web.js','text/javascript']], ['/src/domain.js',['src/domain.js','text/javascript']]]);
const origin = 'http://127.0.0.1:4174';
http.createServer(async (req,res) => {
  const path = new URL(req.url,origin).pathname;
  const json = (status,data) => {res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  if(req.headers.host !== '127.0.0.1:4174') return json(403,{error:'Host no permitido.'});
  if(req.method==='GET' && routes.has(path)) {
    const [file,type]=routes.get(path);
    try {const data=await readFile(new URL(file,import.meta.url));res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});return res.end(data);} catch{return json(500,{error:'Archivo no disponible.'});}
  }
  if(req.method!=='POST' || req.headers.origin!==origin || !req.headers['content-type']?.startsWith('application/json')) return json(403,{error:'Solicitud no permitida.'});
  const id = /(?:^|;\s*)sid=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
  try {
    let body=''; for await(const chunk of req){body+=chunk;if(body.length>12000) return json(413,{error:'Solicitud demasiado grande.'});}
    const data=JSON.parse(body||'{}');
    if(path==='/api/login') {
      const api=new FirebaseService(config); const user=await api.login(data.email,data.password);
      if(id && sessions.has(id)){sessions.get(id).api.logout();sessions.delete(id);}
      const sid=randomBytes(32).toString('hex');sessions.set(sid,{api,at:Date.now()});
      res.setHeader('Set-Cookie',`sid=${sid}; HttpOnly; SameSite=Strict; Path=/`);return json(200,user);
    }
    const session=sessions.get(id);
    if(!session || Date.now()-session.at>3600000) {sessions.delete(id);return json(401,{error:'Inicia sesión nuevamente.'});}
    session.at=Date.now(); const api=session.api;
    if(path==='/api/logout'){api.logout();sessions.delete(id);res.setHeader('Set-Cookie','sid=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/');return json(200,{});}
    if(path==='/api/list') return json(200,await api.list(data.module,data.pageToken));
    if(path==='/api/save') return json(200,await api.save(data.module,data.record,data.existing));
    if(path==='/api/remove'){await api.remove(data.module,data.existing);return json(200,{});}
    return json(404,{error:'Ruta no encontrada.'});
  } catch(e){return json(400,{error:e.message});}
}).listen(4174,'127.0.0.1',()=>console.log(`Soporte TI DIF: ${origin}`));
setInterval(()=>{for(const [id,s] of sessions) if(Date.now()-s.at>3600000){s.api.logout();sessions.delete(id);}},60000).unref();
