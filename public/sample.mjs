// This example only processes fixed commands against a disposable book.
// No microphone, storage, model, network or paired WhatsApp account.
import {createInitialState} from './core.mjs';
import {deskCommand} from './workday.mjs';

export function sampleFitting(hi = false) {
  const phrases = hi ? [
    'रवि का नया कुर्ता लंबाई 40 कमर 36 कंधा 17',
    'सीना 38, आस्तीन 23', 'आस्तीन आधा इंच कम करो', 'नाप सुनाओ', 'पक्का'
  ] : [
    'New kurta for Ravi, length 40, waist 36, shoulder 17',
    'Chest 38, sleeve 23', 'Shorten the sleeve by half an inch', 'Read back', 'Confirm'
  ];
  let state = createInitialState();
  const steps=[];
  for(const [i,phrase] of phrases.entries()) {
    state=deskCommand(state,phrase,null,{source:'voice',now:new Date()});
    if(i===1 || i===2) steps.push(state.draft);
    if(i===4) steps.push(state.orders[0]);
  }
  return steps;
}
