const {test}=require('node:test'),assert=require('node:assert/strict'),E=require('./engine'),{spawn}=require('node:child_process'),{randomUUID}=require('node:crypto');
test('Eligibility before profit and manual rates',()=>{
 const s=E.seed(),[a,b]=E.rank(s,s.loads[0]);assert.equal(a.unit,'T-27');assert(b.profit>a.profit);assert.equal(a.profit,131925);assert(E.rank(s,s.loads[1]).every(t=>t.issues.length));
});
test('Intake formats',()=>{
 assert.equal(E.parse('Rate: $1,230.42').rate,123042);
 assert.equal(E.parse('ST*204*0001~B2**WINT**WT-77~S5*1*CL~N4*Newark*NJ~').from,'Newark, NJ')
});
test('Conflicting assignment and duplicate tender',()=>{
 const s=E.seed();E.apply(s,{op:'assign',ref:'WT-1048',unit:'T-27'});
 assert.throws(()=>E.apply(s,{op:'create',data:E.defaults}));
 E.apply(s,{op:'create',data:{...E.defaults,ref:'WT-99'}});
 assert(E.rank(s,s.loads[0]).every(x=>x.issues.length))
});
test('HTTP workflow, concurrent updates, idempotency, documents and settlement',async ctx=>{
 const proc=spawn(process.execPath,['server.js'],{env:{...process.env,DB:':memory:',PORT:'18041',SALTZER_AGENT:'',EMPTY:'0'}});
 ctx.after(()=>proc.kill());await new Promise(r=>proc.stdout.once('data',r));
 const base='http://127.0.0.1:18041',post=async c=>fetch(base+'/command',{method:'POST',headers:{'X-Winton':'desk'},body:JSON.stringify(c)});
 const cmd=(op,version,more={})=>({op,ref:'WT-1048',key:randomUUID(),version,...more});
 const go=async(c,n=200)=>{let r=await post(c);let a=await r.json();assert.equal(r.status,n,JSON.stringify(a.error));return a};
 assert.equal((await fetch(base+'/command',{method:'POST'})).status,403);
 const c=cmd('hold',0,{reason:'Missing docs'});await go(c);await go(c);await go({...c,reason:'New reason'},409);
 await go(cmd('assign',1,{unit:'T-27'}),409);await go(cmd('release',1,{reason:'Docs checked'}));
 const results=await Promise.all([1,2].map(()=>post(cmd('assign',2,{unit:'T-27'}))));assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
 const pickup=cmd('pickup',3,{bol:'BL-90',tags:Array.from({length:18},(_,i)=>'P'+i).join(','),weight:31000});
 await go({...pickup,tags:Array(18).fill('P1').join(',')},409);await go(pickup);
 const deliver=cmd('deliver',4,{bol:'BL-90',pod:'POD-99',pallets:18});await go({...deliver,bol:'BL-91'},409);await go(deliver);
 await go(cmd('invoice',5,{amount:1}),409);await go(cmd('invoice',5,{amount:280000}));
 const final=await go(cmd('pay',6,{amount:280000,payment:'ACH-45'}));assert.equal(final.loads[0].stage,5);
 for(const t of [990,214,210])assert(E.edi(final.loads[0],t).includes('WT-1048'));
});
