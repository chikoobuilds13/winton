'use strict';
const Winton=(()=>{
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 const str=(v,n=100)=>{check(typeof v==='string'&&v.trim()&&v.length<=n&&!/[\x00-\x1f]/.test(v),'Check text fields');return v.trim()};
 const num=(v,min=0,max=1000000)=>{check(typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max,'Invalid quantity or money amount');return v};
 function id(v){check(/^[A-Z0-9-]{2,28}$/.test(str(v)),'Use uppercase letters, numbers and hyphens for IDs');return v}
 const stages=['Offered','Assigned','In transit','Delivered','Invoiced','Paid'];
 const defaults={ref:'WT-1048',from:'Newark, NJ',to:'Chicago, IL',customer:'Linden Supply',miles:790,rate:280000,pallets:18,weight:31000,equipment:'Dry van',hours:21,tolls:8200,fuel:385,other:8500};
 const fleet=[{unit:'T-14',driver:'Sam Rivera',empty:28,capacity:42000,equipment:'Dry van',available:10,mpg:70,pay:65,overhead:37},{unit:'T-27',driver:'Lee Morgan',empty:52,capacity:44000,equipment:'Dry van',available:19,mpg:74,pay:69,overhead:35},{unit:'T-31',driver:'Alex Chen',empty:16,capacity:41000,equipment:'Reefer',available:18,mpg:65,pay:74,overhead:42}];
 function newLoad(x){
  const a={ref:id(x.ref),from:str(x.from),to:str(x.to),customer:str(x.customer),equipment:str(x.equipment),stage:0,hold:false,log:[]};
  for(const k of ['miles','hours','weight','pallets','rate','fuel','other','tolls'])a[k]=num(x[k],['other','tolls'].includes(k)?0:1,k==='rate'?100000000:k==='pallets'?100:k==='miles'?10000:1000000);
  check(a.from!==a.to,'Choose different endpoints');return a
 }
 function truck(t){
  const a={unit:id(t.unit),driver:str(t.driver),equipment:str(t.equipment)};
  for(const k of ['empty','capacity','available','mpg','pay','overhead'])a[k]=num(t[k],['empty','overhead'].includes(k)?0:1,k==='mpg'?200:k==='capacity'?100000:10000);
  return a
 }
 function rank(s,l){
  return s.fleet.map(t=>{
   const distance=t.empty+l.miles, hours=Math.ceil(distance/50)+2;
   const cost={Fuel:Math.round(distance*l.fuel*10/t.mpg),Driver:t.pay*distance,Operating:t.overhead*distance,Tolls:l.tolls,Other:l.other};
   const total=Object.values(cost).reduce((a,b)=>a+b,0),profit=l.rate-total,issues=[];
   if(t.equipment!==l.equipment)issues.push('Equipment mismatch');
   if(t.capacity<l.weight)issues.push('Weight exceeds capacity');
   if(hours>l.hours)issues.push('Delivery window too short');
   if(hours>t.available)issues.push('Insufficient availability');
   if(s.loads.some(x=>x!==l&&[1,2].includes(x.stage)&&(x.plan.unit===t.unit||x.plan.driver.toLowerCase()===t.driver.toLowerCase())))issues.push('Already assigned');
   return {...t,cost,total,profit,hours,issues}
  }).sort((a,b)=>Number(!!a.issues.length)-Number(!!b.issues.length)||b.profit-a.profit)
 }
 function apply(s,c,now=new Date().toISOString()){
  let l=s.loads.find(x=>x.ref===c.ref);let note='';
  if(c.op==='truck'){let t=truck(c.data);check(!s.loads.some(a=>[1,2].includes(a.stage)&&a.plan.unit===t.unit),'Unit in use');s.fleet=s.fleet.filter(x=>x.unit!==t.unit).concat(t);return}
  if(c.op==='create'){l=newLoad(c.data);check(!s.loads.some(x=>x.ref===l.ref),'Duplicate load');s.loads.unshift(l)}
  else{
   check(l,'Unknown load');
   if(['hold','release'].includes(c.op)){
    check(l.stage<3&&l.hold===(c.op==='release'),'Invalid hold transition');note=str(c.reason,300);l.hold=!l.hold
   }else if(c.op==='note'){note=str(c.reason,300)}
   else{
    check(!l.hold,'Resolve the hold first');
    check(['assign','pickup','deliver','invoice','pay'][l.stage]===c.op,'Invalid or duplicate transition');
    if(l.stage===0){
     const t=rank(s,l).find(x=>x.unit===c.unit);check(t&&!t.issues.length,'Unit ineligible');check(t.profit>=0||c.confirmLoss===true,'Confirm loss before booking');l.plan=t;note=t.unit+' · '+t.driver
    }else if(l.stage===1){
     const tags=str(c.tags,3000).split(',').map(x=>id(x.trim()));
     check(tags.length===l.pallets&&new Set(tags).size===tags.length,'Pallet count or duplicate ID mismatch');
     check(c.weight===l.weight,'Weight differs from tender');l.bol=id(c.bol);l.tags=tags;note=l.bol
    }else if(l.stage===2){
     check(c.bol===l.bol&&c.pallets===l.pallets,'Delivery does not match bill of lading');
     if(c.delay!==undefined)l.delay=num(c.delay,0,1440);l.pod=id(c.pod);check(!s.loads.some(x=>x!==l&&x.pod===l.pod),'Duplicate delivery proof');note=l.pod
    }else if(l.stage===3){
     check(c.amount===l.rate,'Invoice differs from agreed rate');l.invoice='INV-'+l.ref;note=l.invoice
    }else{check(c.amount===l.rate,'Payment differs from invoice');l.payment=id(c.payment);note=l.payment}
    l.stage++
   }
  }
  l.log.push({at:now,op:c.op,note})
 }
 function seed(){
  const s={loads:[],fleet:structuredClone(fleet),version:0};
  for(const data of [{...defaults,ref:'WT-1046',from:'Phoenix, AZ',to:'Tucson, AZ',miles:115,rate:69000,equipment:'Reefer',pallets:3,tolls:0},{...defaults,ref:'WT-1047',from:'Dallas, TX',to:'Austin, TX',miles:195,rate:84000,hours:5},defaults])apply(s,{op:'create',data});
  return s
 }
 function parse(text){
  const data={};let lines=text.trim().split(/[\n~]+/).map(x=>x.trim());
  if(lines.includes('ST*204*0001')||lines.some(x=>x.startsWith('ST*204*'))){
   let part='';
   for(const line of lines){const [k,a,b,c]=line.split('*');
    if(k==='B2')data.ref=line.split('*')[4];
    if(k==='S5')part=b==='CL'?'from':b==='CU'?'to':'';
    if(k==='N4'&&part)data[part]=a+', '+b;
    if(k==='L3'&&b==='G')data.weight=Number(a);
    if(k==='N1'&&a==='BT')data.customer=b;
   }
  }else for(const line of lines){
   let [key,...rest]=line.split(':');let v=rest.join(':').trim();
   let k=({load:'ref',origin:'from',destination:'to',customer:'customer',miles:'miles',rate:'rate',pallets:'pallets','weight lb':'weight',equipment:'equipment',hours:'hours'})[key.trim().toLowerCase()];
   if(k&&v)data[k]=typeof defaults[k]==='number'?Math.round(Number(v.replace(/[$,]/g,''))*(k==='rate'?100:1)):v
  }
  check(Object.keys(data).length,'No recognized fields. Use the example format.');return data
 }
 function edi(l,type){
  check(l.stage>=({990:1,214:2,210:4})[type],'Document unavailable');
  const date=l.log.find(x=>x.op==='invoice')?.at.slice(0,10).replaceAll('-','');
  const body=type==='990'?['B1*WINT*'+l.ref+'**A']:type==='214'?['B10*'+l.bol+'*'+l.ref+'*WINT','LX*1','AT7*'+(l.stage>=3?'D1':'AF')+'*NS']:['B3**'+l.invoice+'*'+l.ref+'*PP**'+date+'*'+l.rate+'****WINT','L3*'+l.weight+'*G***'+l.rate];
  return ['ST*'+type+'*0001',...body,'SE*'+(body.length+2)+'*0001'].join('~\n')+'~'
 }
 // Predict extra delay beyond normal service from completed trips only.
 function predict(rows,load){
  const norm=v=>v.trim().toLowerCase();
  const candidates=rows.filter(r=>r.ref!==load.ref&&r.stage>=3&&Number.isInteger(r.delay)&&norm(r.to)===norm(load.to)&&r.equipment===load.equipment)
   .map(r=>({r,d:Math.abs(r.pallets-load.pallets)/10+Math.abs(r.weight-load.weight)/20000+(norm(r.customer)===norm(load.customer)?0:1)}))
   .filter(x=>x.d<=2).sort((a,b)=>a.d-b.d).slice(0,12).map(x=>x.r);
  if(candidates.length<5)return null;
  const sorted=candidates.map(r=>r.delay).sort((a,b)=>a-b);
  return {median:sorted[Math.ceil(sorted.length*.5)-1],high:sorted[Math.ceil(sorted.length*.9)-1],refs:candidates.map(r=>r.ref)}
 }
 function stress(l,t,{diesel,empty,delay,hourly,margin}){
  num(diesel,1,10000);num(empty,0,10000);num(delay,0,1440);num(hourly,0,100000);num(margin,0,80);
  const miles=l.miles+empty,waitCost=Math.round(delay*hourly/60);
  const cost=Math.round(miles*diesel*10/t.mpg)+miles*(t.pay+t.overhead)+l.other+l.tolls+waitCost;
  const slack=60*(Math.min(t.available,l.hours)-Math.ceil(miles/50)-2)-delay;
  const floor=Math.ceil(cost*100/(100-margin));
  return {cost,waitCost,slack,floor,profit:l.rate-cost,action:slack<0?'Replan':l.rate<floor?'Counter':'Review'}
 }
 return {predict,stress,defaults,seed,rank,apply,stages,parse,edi}
})();
if(typeof module!=='undefined')module.exports=Winton;
