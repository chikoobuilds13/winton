const {DatabaseSync}=require('node:sqlite'),fs=require('node:fs'),http=require('node:http'),crypto=require('node:crypto'),E=require('./engine'),{execFile}=require('node:child_process');
const {PORT='8040',DB='winton.sqlite',SALTZER_AGENT,OLLAMA_MODEL}=process.env;
process.umask(0o077);
const db=new DatabaseSync(DB);
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS desk(id INTEGER PRIMARY KEY,body TEXT); CREATE TABLE IF NOT EXISTS commands(id TEXT PRIMARY KEY, body TEXT)');
db.prepare('INSERT OR IGNORE INTO desk VALUES(1,?)').run(JSON.stringify(process.env.EMPTY==='1'?{version:0,loads:[],fleet:[]}:E.seed()));
const state=()=>JSON.parse(db.prepare('SELECT body FROM desk WHERE id=1').get().body);
const assert=(x,m)=>{if(!x)throw Error(m)};
async function salt(path,body){
 const r=await fetch('http://127.0.0.1:8765'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+SALTZER_AGENT,'Content-Type':'application/json'},body:body&&JSON.stringify(body),signal:AbortSignal.timeout(5000)});
 assert(r.ok,'Saltzer unavailable or record missing. Register this load in Saltzer first.');return r.json()
}
async function command(c){
 assert(typeof c.key==='string'&&/^[a-f0-9-]{36}$/.test(c.key),'Invalid request key');
 const raw=JSON.stringify(c),old=db.prepare('SELECT body FROM commands WHERE id=?').get(c.key);
 if(old){assert(old.body===raw,'Request key conflict');return state()}
 const s=state();assert(c.version===s.version,'Stale desk. Reload and review again.');
 const l=s.loads.find(x=>x.ref===c.ref);
 if(l?.pending){
  assert(c.op==='sync'&&SALTZER_AGENT,'Resolve the pending Saltzer review first');
  const r=await salt('/requests/'+l.pending);
  assert(r.id===l.pending&&r.ref===l.ref&&r.action===l.intent&&r.state!=='pending','Still awaiting Saltzer review');
  if(r.state==='applied')E.apply(s,{ref:l.ref,op:r.action,reason:r.reason});
  E.apply(s,{ref:l.ref,op:'note',reason:'Saltzer '+r.state+' '+r.id});
  delete l.pending;delete l.intent
 }else if(SALTZER_AGENT&&['hold','release'].includes(c.op)){
  E.apply(structuredClone(s),c);
  const item=await salt('/loads/'+l.ref);
  assert(item.kind==='shipment'&&item.status===(l.hold?'held':'clear'),'Reconcile Saltzer status first');
  const r=await salt('/requests',{ref:l.ref,revision:item.revision,idem:c.key,reason:c.reason,action:c.op});
  l.pending=r.id;l.intent=c.op
 }else E.apply(s,c);
 db.exec('BEGIN IMMEDIATE');
 try{
  assert(state().version===s.version,'Concurrent update. Reload.');s.version++;
  db.prepare('UPDATE desk SET body=? WHERE id=1').run(JSON.stringify(s));
  db.prepare('INSERT INTO commands VALUES(?,?)').run(c.key,raw);
  db.exec('COMMIT');return s
 }catch(err){db.exec('ROLLBACK');throw err}
}
let queue=Promise.resolve();
const server=http.createServer(async(req,res)=>{
 const send=(code,data,type='application/json')=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'"});res.end(typeof data==='string'?data:JSON.stringify(data))};
 try{
  const host=req.headers.host;
  if(!['127.0.0.1:'+PORT,'localhost:'+PORT].includes(host)||req.headers.origin&&req.headers.origin!=='http://'+host)return send(403,{error:'Local only'});
  if(req.method==='GET'){
   if(req.url==='/desk')return send(200,{...state(),ai:!!OLLAMA_MODEL,salt:!!SALTZER_AGENT});
   if(['/','/app.js','/engine.js','/style.css'].includes(req.url))return send(200,fs.readFileSync(__dirname+(req.url==='/'?'/index.html':req.url),'utf8'),req.url==='/'?'text/html; charset=utf-8':req.url.endsWith('.js')?'text/javascript':'text/css');
  }
  if(req.method!=='POST'||req.headers['x-winton']!=='desk')return send(403,{error:'Local desk required'});
  const chunks=[];let size=0;
  for await(const chunk of req){size+=chunk.length;assert(size<=(req.url==='/pdf'?3000000:32000),'File too large');chunks.push(chunk)}
  const buf=Buffer.concat(chunks);
  if(req.url==='/pdf'){
   assert(buf.subarray(0,5).toString()==='%PDF-','Invalid PDF');
   const text=await new Promise((resolve,reject)=>{const p=execFile('pdftotext',['-f','1','-l','5','-layout','-','-'],{timeout:5000,maxBuffer:200000},(e,out)=>e?reject(Error('PDF extraction failed. Check Poppler or paste text.')):resolve(out));p.stdin.on('error',()=>{});p.stdin.end(buf)});
   return send(200,{text})
  }
  const c=JSON.parse(buf);
  if(req.url==='/command'){const job=queue.then(()=>command(c));queue=job.catch(()=>{});return send(200,await job)}
  if(req.url==='/extract'&&OLLAMA_MODEL)return send(200,await require('./evidence').extract(c.text,OLLAMA_MODEL));
  if(req.url==='/brief'&&OLLAMA_MODEL){
   const s=state(),l=s.loads.find(x=>x.ref===c.ref);assert(l,'Unknown load');
   const facts={stage:E.stages[l.stage],hold:l.hold,pending:!!l.pending,rateCents:l.rate,miles:l.miles,options:(l.plan?[l.plan]:E.rank(s,l)).map(t=>[t.unit,t.profit,t.issues])};
   const r=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:OLLAMA_MODEL,stream:false,prompt:'Write a two sentence dispatch handoff. No safety or legal advice. Use only these facts. Options are unit, estimated profit cents, blockers. '+JSON.stringify(facts)}),signal:AbortSignal.timeout(40000)});
   assert(r.ok,'Check Ollama model');return send(200,{text:(await r.json()).response})
  }
  send(404,{error:'Unknown endpoint'})
 }catch(e){send(409,{error:e.message})}
});
server.listen(+PORT,'127.0.0.1',()=>console.log('Winton http://127.0.0.1:'+PORT));
