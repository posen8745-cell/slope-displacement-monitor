// Run with Node.js. Exercises the actual inline model in index.html.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const entry="init().catch(e=>{system('錯誤：'+e.message,'var(--red)');log(e.message)});";
assert.ok(source.includes(entry));
const drawing=new Proxy({}, {get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const dom={},values={thY:'80',thO:'150',thR:'200',stationSelect:'T',scenarioSelect:'dry',pollSec:'10',compareScenario:'rain_event',siteLat:'',siteLon:''};
function element(id){return dom[id]??={value:values[id]??'',checked:false,style:{},dataset:{},children:[],textContent:'',innerHTML:'',classList:{add(){},remove(){}},prepend(){},addEventListener(){},focus(){},getContext(){return drawing},width:1000,height:300};}
let timerId=0;const saved={};
const context={console,document:{getElementById:element,createElement:()=>({}),activeElement:null},localStorage:{setItem:(k,v)=>saved[k]=v,getItem:k=>saved[k]??null,removeItem:k=>delete saved[k]},alert(){},confirm:()=>true,window:{},setInterval:()=>++timerId,clearInterval(){},setTimeout:()=>0};
vm.createContext(context);
const exp=`globalThis.test={makeMove,advanceStationMovement,sampleNoise,compareExperiment,presetLevel,nextRandom,simulatedRain,setupEvents,start,stop,clearAll,initMovement,renderComparison,STEP_MS,MINUTE,HOUR,intervals,dom:$,state:()=>({simulationTime,histMap,moveMap,activePollMs,rainRngState,timer}),reset:()=>{simulationTime=0;simulationOrigin=0;stations=[{StationId:'T',StationName:'Test',Precipitation:1}];histMap={T:[]};moveMap={T:makeMove(0)};scenarioSteps=0;rainRngState=8745;previousLevels={};lastRiskText=null;lastRealUpdate=null;},seed:n=>{rainRngState=n;},setConfig:c=>{scenarioConfig=c;},persistMovement:()=>store(LS_MOVE,moveMap)};`;
vm.runInContext(source.replace(entry,exp),context);
const a=context.test,{MINUTE:m,HOUR:h,STEP_MS:step}=a;
const noise=t=>a.sampleNoise('test',t,0);
function advance(x,start,end,target=0,nowLevel=target,extra={}){a.advanceStationMovement(x,start,end,target,nowLevel,{noise,...extra})}
{
 const x=a.makeMove(0);for(let t=step;t<=360*h;t+=step)advance(x,t-step,t);
 assert.equal(x.count,360);assert.equal(x.alert,false);assert.equal(x.truth,0);assert.ok(x.total<=.005);
}
{
 const x=a.makeMove(0);x.pending=6;x.pendingAt=11*m;
 for(let t=step;t<60*m;t+=step)advance(x,t-step,t);
 assert.equal(x.eventOccurredAt,11*m);assert.equal(x.truth,6);assert.equal(x.count,0);assert.equal(x.alert,false);assert.equal(x.next,60*m);
 advance(x,50*m,60*m);assert.equal(x.firstAlertAt,60*m);assert.equal(x.alert,true);assert.equal(x.level,3);
 advance(x,60*m,70*m);assert.equal(x.count,11);
}
{
 const x=a.makeMove(0);x.pending=1;x.pendingAt=11*m;
 advance(x,0,10*m,0,3);advance(x,10*m,20*m,3,3);
 assert.equal(x.alert,true);assert.ok(x.total<5);assert.ok(x.speed>=2||x.firstAlertAt===11*m);
 const y=a.makeMove(0);y.total=4.99;y.truth=5.01;advance(y,0,60*m,0,0,{noise:()=>0});
 assert.equal(y.alert,true);assert.ok(y.speed<2);
}
{
 for(const [rain,level,interval] of [[0,0,60],[80,1,10],[150,2,5],[200,3,1]]){
  const x=a.makeMove(0);advance(x,0,step,0,a.presetLevel(rain));assert.equal(x.level,level);assert.equal(a.intervals[x.level],interval);
 }
 const x=a.makeMove(0);advance(x,0,step,0,3);
 let dropped=null,returned=null;
 for(let t=2*step;t<=32*h;t+=step){
  const start=t-step,target=start-step<24*h?3:0,now=t-step<24*h?3:0;
  advance(x,start,t,target,now);
  if(now===0&&dropped===null)dropped=t;
  if(x.level===0&&returned===null)returned=t;
 }
 assert.equal(returned-dropped,6*h);
}
{
 a.reset();a.dom('scenarioSelect').value='normal';
 const seq=Array.from({length:10},()=>a.simulatedRain({StationId:'T',Precipitation:1}));
 a.seed(8745);assert.deepEqual(Array.from({length:10},()=>a.simulatedRain({StationId:'T',Precipitation:1})),seq);
 a.dom('scenarioSelect').value='dry';
 a.setupEvents();a.start();
 const before=a.state();assert.equal(before.simulationTime,step);assert.equal(before.histMap.T.length,1);
 a.dom('pollSec').value='60';a.dom('pollSec').onchange();const after=a.state();
 assert.equal(after.simulationTime,before.simulationTime);assert.equal(after.histMap.T.length,1);assert.equal(after.activePollMs,60000);assert.equal(after.rainRngState,before.rainRngState);a.stop();
}
const cases=['rain_event','dry_event','rain_no_event','dry_no_event'];const result={};
for(const key of cases){
 const r=a.compareExperiment(key);assert.deepEqual(JSON.parse(JSON.stringify(a.compareExperiment(key))),JSON.parse(JSON.stringify(r)));
 assert.equal(r.rows[0].samples,24);
 if(key.endsWith('no_event')){assert.equal(r.rows[0].alert,false);assert.equal(r.rows[1].alert,false);}
 result[key]=JSON.parse(JSON.stringify(r));
}
assert.equal(result.rain_event.rows[0].delayMinutes,42.5);
assert.equal(result.rain_event.rows[1].delayMinutes,.5);
assert.equal(result.dry_event.rows[0].delayMinutes,result.dry_event.rows[1].delayMinutes);
assert.equal(result.dry_no_event.rows[1].samples,24);
assert.equal(result.rain_event.rainTotal,result.rain_no_event.rainTotal);
if(process.argv.includes('--json'))fs.writeFileSync(path.join(__dirname,'../validation-results.json'),JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(result,JSON.parse(fs.readFileSync(path.join(__dirname,'../validation-results.json'),'utf8')));
console.log('PASS: stable baseline/no false alert, scheduled sample after event, independent amount/speed thresholds, rain thresholds and 6h hold, reproducible rainfall, speed change without extra simulation step, four reproducible comparisons.');
console.log(JSON.stringify(result,null,2));
