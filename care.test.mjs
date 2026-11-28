import test from 'node:test';
import assert from 'node:assert/strict';
import {respond,initial} from './care.mjs';
const friday=new Date(2026,10,27,10);
test('mixed language question and Telugu reply',()=>{
  assert.match(respond(initial(),'నా appointment ఎప్పుడు?','te-IN'),/శుక్రవారం/);
});
test('reminder prompts for time and leaves Friday visit intact',()=>{
  const s=initial();
  assert.match(respond(s,'Remind me Thursday evening'),/What time/);
  respond(s,'seven','en-IN',friday);
  const d=new Date(s.reminder.when);
  assert.equal(d.getDay(),4);
  assert.equal(d.getHours(),19);
  assert.match(respond(s,'clinic visit'),/Friday at 9 AM/);
});
test('ambiguous time is confirmed and invalid time is rejected',()=>{
  const s=initial();
  assert.match(respond(s,'remind me Thursday at 7'),/morning or evening/);
  assert.equal(s.reminder,null);
  respond(s,'evening','en-IN',friday);
  const when=s.reminder.when;
  respond(s,'remind me Friday at 99 pm');
  assert.equal(s.reminder.when,when);
});
test('unknown log, reported dose, undo and midnight rollover',()=>{
  const s=initial();
  assert.match(respond(s,'Did I log my tablet?'),/no dose entry/);
  respond(s,'I took my evening medicine','en-IN',friday);
  assert.match(respond(s,'my dose','en-IN',friday),/reported/);
  assert.match(respond(s,'my dose','en-IN',new Date(2026,10,28)),/no dose entry/);
  respond(s,'undo dose');assert.equal(s.dose,null);
});
test('emergency simulation order and distinct contact outcomes',()=>{
  for (const neighbor of ['answered','missed'])for(const family of ['answered','missed']){
    const s=initial();
    respond(s,'My son already called an ambulance');
    assert.deepEqual(s.events,[]);
    respond(s,'Call an ambulance');
    respond(s,'neighbor '+neighbor);
    respond(s,'family '+family);
    assert.equal(s.stage,0);
    assert.equal(s.events.length,4);
    assert.match(s.events[0],/Dispatcher/);
    assert.equal(s.events[3].includes('text sent'),family==='missed');
  }
});
test('Telugu reminder and source line',()=>{
  const s=initial();
  respond(s,'గురువారం సాయంత్రం గుర్తు చేయి','te-IN');
  respond(s,'ఏడు','te-IN',friday);
  assert.equal(new Date(s.reminder.when).getHours(),19);
  assert.match(respond(s,'అసలు ప్రణాళిక','te-IN'),/డైరీ/);
});
