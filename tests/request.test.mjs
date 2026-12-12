import test from 'node:test';
import assert from 'node:assert/strict';
import { requestSimulation, SimulationError } from '../web/data/request.ts';

const params={structure:'dynamic_array',operation:'define',values:[1,2],capacity:6,insertValue:3,insertIndex:0};
test('simulation requests hide HTML failures, preserve safe validation messages, and identify throttling',async()=>{
  await assert.rejects(requestSimulation(params,{fetcher:async()=>new Response('The page could not be found',{status:503})}),error=>error instanceof SimulationError&&error.retryable&&!error.message.includes('JSON')&&!error.message.includes('The page'));
  await assert.rejects(requestSimulation(params,{fetcher:async()=>Response.json({error:'Use capacity between 1 and 32'},{status:400})}),error=>!error.retryable&&error.message.includes('capacity'));
  await assert.rejects(requestSimulation(params,{fetcher:async()=>Response.json({error:'too many'},{status:429,headers:{'Retry-After':'12'}})}),error=>error.retryable&&error.retryAfter===12);
  await assert.rejects(requestSimulation(params,{fetcher:async()=>Response.json({not:'a trace'})}),error=>error.retryable&&error.message.includes('response'));
});
test('timeouts and external cancellation are bounded and distinct; network errors do not leak details',async()=>{
  const wait=(_url,options)=>new Promise((_resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Aborted','AbortError'))));
  await assert.rejects(requestSimulation(params,{fetcher:wait,timeoutMs:15}),error=>error instanceof SimulationError&&error.code==='timeout');
  const controller=new AbortController();const pending=requestSimulation(params,{fetcher:wait,signal:controller.signal});controller.abort();
  await assert.rejects(pending,error=>error.name==='AbortError');
  await assert.rejects(requestSimulation(params,{fetcher:async()=>{throw new Error('secret transport details')}}),error=>error.code==='network'&&!error.message.includes('secret'));
});
