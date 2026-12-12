import test from 'node:test';
import assert from 'node:assert/strict';
import { WindowLimiter, validateEvents, withSimulationSlot, BusyError } from '../server/protection.ts';
test('concurrency slots remain occupied until actual work completes',async()=>{
  const finish=[];const tasks=Array.from({length:4},()=>withSimulationSlot(()=>new Promise(resolve=>finish.push(resolve))));
  await assert.rejects(withSimulationSlot(async()=>1),BusyError);
  finish[0](1);await tasks[0];assert.equal(await withSimulationSlot(async()=>7),7);
  for(const resolve of finish.slice(1))resolve(1);await Promise.all(tasks);
});
test('Node limits expire, stay bounded and cannot be reset by filling the client map',()=>{
  const limiter=new WindowLimiter(1);assert.equal(limiter.take('one',1,0),0);assert.equal(limiter.take('one',1,1),60);assert.equal(limiter.take('two',1,2),60);assert.equal(limiter.take('two',1,60001),0);
});
test('Node telemetry accepts numeric metric batches and rejects identifiers, unknown names and non-finite values',()=>{
  assert.deepEqual(validateEvents({events:[{name:'INP',value:100}]}),[{name:'INP',value:100}]);
  for(const payload of [{events:[]},{events:[{name:'LCP',value:1,url:'private'}]},{events:[{name:'foo',value:1}]},{events:[{name:'CLS',value:NaN}]},{events:[{name:'CLS',value:true}]}])assert.throws(()=>validateEvents(payload));
});
