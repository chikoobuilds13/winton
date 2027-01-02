'use strict';
const desk=require('./engine');
function quote({fleet,loads}){
 const state={fleet:[],loads:[]};
 if(!Array.isArray(fleet)||!fleet.length||!Array.isArray(loads)||!loads.length)throw Error('Provide a fleet and loads');
 for(const data of fleet){
  const count=state.fleet.length;
  desk.apply(state,{op:'truck',data});
  if(count===state.fleet.length)throw Error('Duplicate unit')
 }
 for(const data of loads)desk.apply(state,{op:'create',data});
 return [...state.loads].reverse().map(l=>({ref:l.ref,candidates:desk.rank(state,l).map(({unit,hours,issues,total,profit})=>({unit,hours,issues,costCents:total,profitCents:profit}))}))
}
if(require.main===module){
 try{console.log(JSON.stringify(quote(JSON.parse(require('node:fs').readFileSync(process.argv[2]||0,'utf8'))),null,2))}
 catch(e){console.error('Quote failed. '+e.message);process.exitCode=1}
}
module.exports=quote;
