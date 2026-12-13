import test from 'node:test';
import assert from 'node:assert/strict';
import { editDigits, validInches } from '../public/keypad.mjs';
import { displayNumber } from '../public/slip.mjs';

const keys = sequence=>Array.from(sequence).reduce(editDigits,'');

test('keypad accepts each of the 397 supported tape readings in decimal and fractional form',()=>{
  for(let quarter=4;quarter<=400;quarter++){
    const value=quarter/4;
    for(const sequence of [String(value),displayNumber(value)]){
      const buffer=keys(sequence);
      assert.equal(validInches(buffer),true,sequence);
      assert.equal(+buffer,value);
    }
  }
});

test('fraction chips replace a fraction instead of adding to it and allow an undo',()=>{
  assert.equal(keys('22½¼'),'22.25');
  assert.equal(keys('22¾¾'),'22');
  assert.equal(editDigits('22.5','erase'),'22.');
  assert.equal(editDigits('22','clear'),'');
  assert.equal(keys('½'),'');
  for(const input of ['','22.','22.2','22.3','22.625','0','0.25','100.25','-5'])assert.equal(validInches(input),false);
});
