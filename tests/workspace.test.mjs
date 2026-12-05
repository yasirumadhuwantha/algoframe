import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS } from '../web/data/curriculum.ts';
import { validateOperation } from '../web/data/validation.ts';
import { makeShareURL, readSharedExample } from '../web/data/sharing.ts';
import { pushHistory, moveHistory, limitHistory } from '../web/data/history.ts';

const lesson=LESSONS[0];
const params={...lesson.defaults,operation:'insert',values:[10,20],insertValue:30,insertIndex:2};

test('validation resolves endpoints, checks real index bounds and reports specific input fields',()=>{
  assert.equal(validateOperation(lesson,params,'10, 20','','custom','end').params.insertIndex,2);
  assert.match(validateOperation(lesson,{...params,insertIndex:3},'10, 20','','custom','index').errors.insertIndex,/0.*2/);
  assert.match(validateOperation(lesson,params,'10, nope','','custom','index').errors.values,/comma-separated/);
  assert.ok(validateOperation(lesson,params,Array(25).fill('1').join(','),'','custom','index').errors.values);
  assert.ok(validateOperation(lesson,{...params,insertValue:Infinity},'10','','custom','start').errors.insertValue);
  assert.ok(validateOperation(lesson,{...params,operation:'delete'},'','','custom','end').errors.insertIndex);
  assert.deepEqual(validateOperation(lesson,{...params,insertValue:0},'0, -1000000','','custom','start').params.values,[0,-1000000]);
});

test('history is bounded and a new edit after Undo discards the redo branch',()=>{
  let history={entries:[],index:-1};
  assert.equal(moveHistory(history,-1).index,-1);
  for(let i=0;i<25;i++)history=pushHistory(history,{value:i});
  assert.equal(history.entries.length,20);assert.equal(history.entries[0].value,5);
  history=moveHistory(history,-1);assert.equal(history.entries[history.index].value,23);
  history=pushHistory(history,{value:100});
  assert.equal(history.entries.at(-1).value,100);assert.equal(moveHistory(history,1).index,history.index);
  assert.ok(!history.entries.some(entry=>entry.value===24));
});

test('history frame budgeting retains the active checkpoint when pruning either side',()=>{
  for(const index of [0,1,2]) {
    const history={entries:[{value:0,weight:2000},{value:1,weight:2000},{value:2,weight:2000}],index};
    const limited=limitHistory(history,entry=>entry.weight,4000);
    assert.equal(limited.entries[limited.index].value,index);
    assert.ok(limited.entries.reduce((sum,entry)=>sum+entry.weight,0)<=4000);
    assert.equal(history.entries.length,3);
  }
});

test('share links round-trip exact replay inputs and selected settings and reject unsafe/malformed content',()=>{
  const example={replay:params,draft:{...params,values:[10,20,30],operation:'delete'},position:'end',replayPosition:'index'};
  const url=makeShareURL('https://example.test/app?secret=omit#old',example);
  assert.ok(!url.includes('secret'));assert.equal(new URL(url).hash,'#workspace');
  assert.deepEqual(readSharedExample(new URL(url).search).example,example);
  for(const input of ['?example=not-json','?example='+encodeURIComponent(JSON.stringify({...example,v:2})),'?example='+encodeURIComponent(JSON.stringify({v:1,...example,replay:{...params,operation:'exec'}})),'?example='+encodeURIComponent('x'.repeat(17000))])assert.equal(readSharedExample(input).invalid,true);
  assert.deepEqual(readSharedExample(''),{example:null,invalid:false});
  assert.throws(()=>makeShareURL('javascript:alert(1)',example));
  assert.ok(!makeShareURL('https://user:password@example.test/',example).includes('password'));
  const extra=readSharedExample('?example='+encodeURIComponent(JSON.stringify({v:1,...example,replay:{...params,code:'ignored'}})));
  assert.ok(!('code' in extra.example.replay));
  assert.equal(readSharedExample('?example='+encodeURIComponent(JSON.stringify({v:1,...example,position:['end']}))).invalid,true);
});
