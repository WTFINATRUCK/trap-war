// node --experimental-transform-types --test scripts/rush.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shift } from '../src/demo/shift.ts';

const start=()=>new Shift(()=>0);
function advance(s, seconds){
  for(let i=0;i<seconds*4;i++)s.tick(.25);
}
test('no clock until a manual sale, no prerequisites or double taps',()=>{
  const s=start();
  advance(s,60);
  assert.deepEqual([s.cash,s.stock,s.heat,s.line.length,s.now],[500,25,5,4,0]);
  assert.ok(s.sell());
  assert.ok(!s.sell());
  assert.deepEqual([s.cash,s.stock,s.sales],[650,23,1]);
});
test('streak, early Ray call, one redemption only',()=>{
  const s=start();
  for(let i=0;i<3;i++){assert.ok(s.sell());advance(s,1)}
  assert.equal(s.streak,3);
  assert.equal(s.news.type,'ray');
  const cash=s.cash;
  assert.ok(s.respond(true));
  assert.ok(!s.respond(true));
  assert.equal(s.cash,cash+575);
});
test('passing on Ray never blocks orders or starts dialogue',()=>{
  const s=start();
  s.sell();advance(s,11);assert.equal(s.news.type,'ray');
  s.respond(false);assert.ok(s.sell());advance(s,12);
  assert.equal(s.news,null);
  assert.equal(s.streak,0);
  assert.equal(s.line.length,7);
});
test('deadlines, patrol risk, cooling and bust recovery',()=>{
  const s=start();s.sell();advance(s,30);
  assert.ok(s.customer.id>1 && s.patrol && s.heatCost>=15);
  s.cool();assert.ok(!s.sell());advance(s,3);
  s.heat=99;s.sell();assert.equal(s.heat,24);
  assert.ok(s.stock<12 && s.wait===4);
  advance(s,4);s.cash=s.stock=0;
  assert.ok(s.restock());assert.ok(s.sell());
});
test('crew serves orders and income continues, no overdraft',()=>{
  const s=start();assert.ok(!s.buy('staff'));
  s.sell();assert.ok(s.buy('staff'));advance(s,15);assert.equal(s.sales,2);
  s.cash=2200;s.buy('business');advance(s,10);assert.equal(s.cash,85);
});
test('rival pressure can cost a block, robbery and betrayal apply losses',()=>{
  const s=start();s.sell();s.cash=3000;assert.ok(s.expand());
  advance(s,60);assert.equal(s.control,45);
  for (const type of ['rival','robbery','betrayal']){
    s.news={type,time:.1,prize:95};s.tick(.25);
  }
  assert.deepEqual([s.blocks,s.stock,s.cash],[1,17,1480]);
});
test('daily bonus pays once and next shift starts automatically',()=>{
  const s=start();s.gross=2400;s.sell();assert.equal(s.cash,1150);
  advance(s,1);s.sell();assert.equal(s.cash,1213);
  advance(s,119);assert.deepEqual([s.day,s.goal,s.gross],[2,3000,0]);
});
