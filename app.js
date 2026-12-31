'use strict';
const E=Winton,$=x=>document.querySelector(x),esc=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),cash=x=>(x/100).toLocaleString('en-US',{style:'currency',currency:'USD'}),offline=location.protocol==='file:',dialog=$('dialog');
let s,current='',timer;
const button=(op,text,cls='',value='')=>`<button type="button" data-op="${op}" data-val="${esc(value)}" class="${cls}">${esc(text)}</button>`;
function flash(t){clearTimeout(timer);$('#toast').textContent=t;timer=setTimeout(()=>$('#toast').textContent='',6000)}
async function api(path,data){
 const r=await fetch('/'+path,data===undefined?{}:{method:'POST',headers:{'X-Winton':'desk'},body:data instanceof File?data:JSON.stringify(data)});
 const j=await r.json();if(!r.ok)throw Error(j.error);return j
}
function modal(title,html){$('#title').textContent=title;$('#body').innerHTML=html+'<p role="alert" id="err"></p>';if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
const active=()=>s.loads.find(x=>x.ref===current);
async function commit(op,data={}){
 const c={op,ref:current,version:s.version,key:crypto.randomUUID(),...data};
 if(offline){const copy=structuredClone(s);E.apply(copy,c);copy.version++;s=copy}
 else s={...s,...await api('command',c)};
 if(op==='create'){current=data.data.ref;$('#search').value=''}
 dialog.close();render();flash(offline?'Updated for this session':'Saved to dispatch desk')
}
const status=l=>l.pending?'Review':l.hold?'On hold':E.stages[l.stage];
function list(){
 const q=$('#search').value.toLowerCase();
 $('#loads').innerHTML=s.loads.filter(l=>[l.ref,l.from,l.to,l.customer].join(' ').toLowerCase().includes(q)).map(l=>`<button class="load" data-op="select" data-val="${l.ref}" aria-pressed="${l.ref===current}"><div class="row"><small>${l.ref}</small><span class="tag ${l.hold||l.pending?'warn':''}">${status(l)}</span></div><b>${esc(l.from)} → ${esc(l.to)}</b><span class="muted">${l.miles} mi · ${cash(l.rate)}</span></button>`).join('')||'<p>No matching loads</p>'
}
function costs(t){return '<details><summary>Cost breakdown · '+cash(t.total)+'</summary><p>'+Object.entries(t.cost).map(([k,v])=>k+' '+cash(v)).join(' · ')+'</p><p>Fuel, driver and operating costs include empty miles. Estimate assumes 50 mph plus two hours for stops. Verify truck routing, weather, driver logs and breaks independently.</p></details>'}
function scenario(l,t){
 const pred=E.predict(s.loads,l);
 const fields=[['diesel','Diesel ($/gal)',l.fuel/100,.01],['empty','Empty miles',t.empty,1],['delay','Extra wait (min)',pred?.high??0,1],['hourly','Wait cost ($/h)',60,.01],['margin','Target margin (%)',15,1]];
 return `<section class="card" id="stress"><h2>What would change the bid?</h2>
 <p>${pred?'Similar deliveries · median '+pred.median+' min, 90th percentile '+pred.high+' min extra. Using the higher delay for this scenario. Matches: '+pred.refs.join(', '):'No forecast yet. Record extra wait at delivery. Winton requires five similar completed trips. Try a manual delay below.'}</p>
 <div class="fields">${fields.map(([k,label,value,step])=>`<label>${label}<input name="${k}" type="number" min="0" step="${step}" value="${value}"></label>`).join('')}</div>
 <output class="strip"></output><p>What-if only for ${t.unit}. The original tender stays unchanged. Assumes no reimbursement for extra wait. Recheck capacity and the actual route before booking.</p></section>`
}
function recalc(){
 const area=$('#stress');if(!area)return;
 const l=active(),t=E.rank(s,l)[0],fields={};
 for(const input of area.querySelectorAll('input'))fields[input.name]=input.value===''?NaN:Math.round(input.valueAsNumber*(['diesel','hourly'].includes(input.name)?100:1));
 const out=area.querySelector('output');
 try{const r=E.stress(l,t,fields);out.textContent=r.action+' · '+cash(r.profit)+' est. profit · '+cash(r.floor)+' target rate · '+Math.abs(r.slack)+' min '+(r.slack<0?'short':'spare');}
 catch{out.textContent='Check scenario values. Target margin must be 0–80%.'}
}
document.addEventListener('input',e=>{if(e.target.closest('#stress'))recalc()});
function render(){
 list();const l=active(),d=$('#desk');
 $('#mode').textContent=offline?'Preview · temporary data':'Dispatch · local database';
 $('#summary').textContent=s.loads.filter(l=>l.stage<3).length+' open loads  /  '+s.fleet.length+' trucks';
 if(!l){d.innerHTML='<div class="card">Add a truck and a new load to start.</div>';return}
 const options=E.rank(s,l),t=l.plan||options.find(t=>!t.issues.length)||options[0],st=l.stage;
 const next=['assign','pickup','deliver','invoice','pay'][st];
 const text=l.pending?'A Saltzer reviewer must decide this request.':l.hold?'Dispatch is paused. Resolve the hold before continuing.':st===0?(!t||t.issues.length?'No eligible unit. Check availability, equipment and the delivery window.':t.unit+' has the highest estimated profit among eligible trucks. '+(t.profit<0?'This load projects a loss.':'Check driver hours before booking.')):['','Verify the signed bill of lading, pallet IDs and weight.','Match the delivery receipt to the pickup record.','Delivery proof recorded. Reconcile the invoice against the tender.','Awaiting payment of '+cash(l.rate)+'.','Paid in full.'][st];
 d.innerHTML=`<section class="card"><div class="row"><small>${l.ref} · ${esc(l.customer)}</small><span class="tag">${status(l)}</span></div>
 <h2 class="route">${esc(l.from)} → ${esc(l.to)}</h2><p>${l.miles} loaded mi · ${esc(l.equipment)} · ${l.pallets} pallets · ${l.weight.toLocaleString()} lb · ${l.hours} h window</p>
 <div class="steps">${E.stages.map((n,i)=>'<span class="'+(i<st?'done':i===st?'current':'')+'">'+n+'</span>').join('')}</div>
 <div class="stats">${[['Agreed rate',l.rate],['Est. cost',t?.total],['Est. profit',t?.profit]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+(v==null?'—':cash(v))+'</strong></div>').join('')}</div>
 ${t?costs(t):''}<div class="strip ${l.hold||l.pending||!st&&(!t||t.issues.length)?'warn':''}">${esc(text)}</div>
 <div class="row">${l.pending?button('sync','Check Saltzer','primary'):st<3?button(l.hold?'release':'hold',(s.salt?'Request ':'')+(l.hold?'Release':'Hold')):''}
 ${!l.pending&&!l.hold&&st>0&&next?button(next,['','Record pickup','Confirm delivery','Issue invoice','Record payment'][st],'primary'):''}
 ${l.invoice?button('print','View invoice'):''}${s.ai?button('brief','AI handoff'):''}</div></section>
 ${!st&&t&&!t.issues.length?scenario(l,t):''}
 <section class="card"><h2>${st?'Assigned truck':'Choose a truck'}</h2>
 ${(l.plan?[l.plan]:options).map(a=>`<div class="line"><div class="row"><b>${a.unit} · ${esc(a.driver)}</b><b>${cash(a.profit)} est. profit</b></div><p>${esc(a.equipment)} · ${a.empty} empty mi · ${a.hours} h estimated / ${a.available} h available</p>${a.issues.length?'<p class="warn">'+a.issues.join(' · ')+'</p>':!st&&!l.hold&&!l.pending?button('assign','Assign '+a.unit,'primary',a.unit):''}</div>`).join('')||'Add a unit in Fleet.'}
 <p>Empty miles and available hours are manual planning inputs. Update Fleet for each offer. Estimates do not establish legal driving eligibility.</p></section>
 <section id="ledger" class="card"><div class="row"><h2>Activity</h2>${l.pending?'':button('note','Add exception or note')}</div>
 ${l.bol?'<p>BOL '+l.bol+' · '+l.tags.join(', ')+' '+(l.pod?' · POD '+l.pod:'')+'</p>':''}
 ${[...l.log].reverse().map(a=>'<div class="line"><b>'+esc(a.op)+'</b> '+esc(a.note)+'<p>'+new Date(a.at).toLocaleString()+'</p></div>').join('')}
 <div class="row">${[990,214,210].filter((_,i)=>st>=[1,2,4][i]).map(x=>button('edi','EDI '+x+' draft','',x)).join('')}${button('export','Export load')}</div></section>`
 recalc();
}
const labels={ref:'Load ID',from:'Origin',to:'Destination',customer:'Bill to',miles:'Loaded miles',hours:'Window (hours)',rate:'Rate ($)',tolls:'Tolls ($)',fuel:'Diesel ($/gal)',other:'Other costs ($)',weight:'Weight (lb)',equipment:'Equipment',pallets:'Pallet count',unit:'Truck ID',driver:'Driver',empty:'Empty miles',capacity:'Capacity (lb)',available:'Available hours',mpg:'Miles per gallon',pay:'Driver ($/mi)',overhead:'Operating ($/mi)',bol:'Bill of lading ID',delay:'Extra delay (min, optional)',pod:'Proof of delivery ID',payment:'Payment reference',amount:'Amount ($)',reason:'Reason or note',tags:'Pallet IDs, comma separated'};
const scale=k=>['rate','tolls','other','fuel','pay','overhead','amount'].includes(k)?100:k==='mpg'?10:1;
function form(title,obj,submit,callback,extra=''){
 modal(title,extra+'<form><div class="fields">'+Object.entries(obj).map(([k,v])=>`<label>${labels[k]}<input required name="${k}" ${typeof v==='number'?'type="number" min="0" step="'+1/scale(k)+'"':''} value="${esc(typeof v==='number'?v/scale(k):v)}"></label>`).join('')+'</div><button class="primary">'+submit+'</button></form>');
 const f=$('dialog form');f.onsubmit=async ev=>{ev.preventDefault();const values=Object.fromEntries(new FormData(f));for(const k in values)if(typeof obj[k]==='number')values[k]=Math.round(+values[k]*scale(k));ev.submitter.disabled=true;try{await callback(values)}catch(e){$('#err').textContent=e.message}finally{ev.submitter.disabled=false}}
}
const sample='Load: WT-1050\nOrigin: Newark, NJ\nDestination: Cleveland, OH\nCustomer: Harbor Supply\nRate: $1550\nMiles: 460\nWeight lb: 24500\nPallets: 4\nEquipment: Dry van\nHours: 16';
function intake(){
 form('New load',{...E.defaults,ref:'',from:'',to:'',customer:'',miles:0,rate:0,pallets:0,weight:0,hours:0},'Review complete · save offer',data=>commit('create',{data}),`<details><summary>Import text, EDI 204${offline?'':' or PDF'}</summary><textarea rows="5" aria-label="Tender text" placeholder="Paste a labeled tender"></textarea>${offline?'':'<input type="file" accept=".pdf" aria-label="PDF tender">'}${button('sample','Example')}${button('parse','Fill fields')}${s.ai?button('extract','Review with local AI'):''}<div id="facts"></div></details><p>Verify all values. Equipment, fuel, tolls and other costs start with editable estimates.</p>`);
 const file=$('dialog input[type=file]');if(file)file.onchange=async()=>{try{$('textarea').value=(await api('pdf',file.files[0])).text}catch(e){$('#err').textContent=e.message}}
}
function truck(t){form('Truck and driver',t,'Save unit',data=>commit('truck',{data}),'<p>Saving an existing truck ID updates its planning inputs.</p>')}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 const op=b.dataset.op||b.id,v=b.dataset.val,l=active();
 try{
 if(op==='close')dialog.close();
 if(op==='select'){current=v;render();if(innerWidth<790)$('#desk').scrollIntoView()}
 if(op==='add')intake();
 if(op==='sample')$('textarea').value=sample;
 if(op==='extract'){
  const box=$('#facts'),source=$('textarea').value;box.textContent='Checking source text…';b.disabled=true;
  try{
   const result=await api('extract',{text:source});if(!box.isConnected||source!==$('textarea').value){box.textContent='Text changed. Run again.';return}
   box.innerHTML='<p>Compare each suggestion with its source. Matching text can still have the wrong meaning.</p>';
   for(const [k,f] of Object.entries(result.accepted)){
    const line=document.createElement('p'),pick=document.createElement('button');pick.type='button';
    const value=typeof f.value==='number'?f.value/scale(k):f.value;
    pick.textContent='Use '+labels[k]+' · '+value;
    pick.onclick=()=>{if(source!==$('textarea').value){box.textContent='Text changed. Run again.';return}$('form').elements[k].value=value;pick.disabled=true};
    line.append(pick,' “'+f.quote+'”');box.append(line)
   }
   box.append('Unresolved: '+(result.unresolved.map(k=>labels[k]).join(', ')||'none'))
  }catch(err){box.textContent=err.message}finally{b.disabled=false}
 }
 if(op==='parse'){const data=E.parse($('textarea').value);for(const [k,val] of Object.entries(E.defaults))$('form').elements[k].value=data[k]===undefined?(['tolls','fuel','other'].includes(k)?val/scale(k):''):typeof val==='number'?data[k]/scale(k):data[k];$('#err').textContent='Review extracted fields and fill missing values.'}
 if(op==='fleet')modal('Fleet',s.fleet.map(t=>button('edit',t.unit+' · '+t.driver,'',t.unit)).join('')+button('new','Add truck','primary'));
 if(op==='edit')truck(s.fleet.find(x=>x.unit===v));
 if(op==='new')truck({...E.seed().fleet[0],unit:'',driver:''});
 if(op==='assign'){const t=E.rank(s,l).find(x=>x.unit===v);if(confirm('Assign '+v+' to '+l.ref+'? Estimated profit '+cash(t.profit)+'. Confirm availability and costs.'))await commit(op,{unit:v,confirmLoss:true})}
 if(['note','hold','release'].includes(op))form(op,{reason:''},'Submit '+op,x=>commit(op,x));
 if(op==='sync')await commit(op);
 if(op==='pickup')form('Pickup',{bol:'',weight:l.weight,tags:''},'Confirm pickup',x=>commit(op,x),'<p>Enter '+l.pallets+' distinct pallet IDs from the shipment, such as P01,P02. Verify the weight.</p>'+button('tags','Fill sample IDs'));
 if(op==='tags')$('form').elements.tags.value=Array.from({length:l.pallets},(_,i)=>'PL-'+(i+1)).join(',');
 if(op==='deliver')form('Delivery',{bol:'',pod:'',pallets:l.pallets,delay:''},'Confirm receipt',x=>{if(x.delay==='')delete x.delay;else x.delay=Number(x.delay);return commit(op,x)});
 if(op==='deliver')$('form').elements.delay.required=false;
 if(op==='invoice'||op==='pay')form(op==='pay'?'Payment':'Invoice',op==='pay'?{amount:l.rate,payment:''}:{amount:l.rate},'Confirm',x=>commit(op,x));
 if(op==='print')modal('Winton · '+l.invoice,'<h2>'+esc(l.customer)+'</h2><p>'+esc(l.from)+' → '+esc(l.to)+'</p><p>'+l.ref+' · BOL '+l.bol+' · POD '+l.pod+'</p><h2>Freight '+cash(l.rate)+'</h2><p>'+status(l)+' · Balance '+cash(l.payment?0:l.rate)+'</p>'+button('paper','Print or save PDF'));
 if(op==='paper')window.print();
 if(op==='brief'){modal('AI handoff','Generating local summary…');const answer=await api('brief',{ref:l.ref});if(dialog.open&&$('#title').textContent==='AI handoff')modal('AI handoff','<p>Advisory only · verify before use</p>'+esc(answer.text))}
 if(op==='edi')modal('EDI '+v+' · sample only','<pre>'+esc(E.edi(l,v))+'</pre><p>Illustrative transaction body. Requires partner mapping before transmission.</p>');
 if(op==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(l,null,2)],{type:'application/json'}));a.download=l.ref+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
 }catch(err){if(dialog.open)$('#err').textContent=err.message;else flash(err.message)}
});
$('#search').oninput=list;
let scheduled=false;
function move(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;const truck=$('.truck'),road=$('.hero');truck.style.transform='translateX('+Math.min(1,Math.max(0,scrollY/road.offsetHeight))*(road.clientWidth*.94-truck.clientWidth)+'px)'})}
if(!matchMedia('(prefers-reduced-motion: reduce)').matches){addEventListener('scroll',move,{passive:true});addEventListener('resize',move);move()}
(async()=>{s=offline?E.seed():await api('desk');current=s.loads[0]?.ref;render()})().catch(e=>flash(e.message));
