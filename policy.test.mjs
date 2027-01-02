import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {verified,denied,unsubscribe,limitLabel} from './lib/policy.mjs';
test('Webhook authenticates exact bytes',()=>{
 const sig='sha256='+createHmac('sha256','test').update('abc').digest('hex');
 assert(verified('abc',sig,'test'));
 assert(!verified('abcd',sig,'test'));assert(!verified('abc',sig,''));assert(!verified('abc',null,'test'))
});
test('Only current verified inbound opens service',()=>{
 const c={verified_inbound:new Date(0).toISOString()};
 assert(!denied(c,null,86399999));assert(denied(c,null,86400000));assert(denied({},null));
 assert(denied({...c,blocked_at:'now'},null,1))
});
test('Scope and evidence',()=>{
 const c={opted_in:true,consent_at:'time',consent_scope:'UTILITY',consent_source:'form',consent_proof:'ref'};
 assert(!denied(c,'UTILITY'));assert(denied(c,'MARKETING'));assert(denied({...c,blocked_at:'now'},'UTILITY'));assert(denied({opted_in:true},'UTILITY'))
});
test('Opt outs',()=>{for(const x of ['STOP','Unsubscribe','Opt_out','message mat bhejo',"Don't message me"])assert(unsubscribe(x));assert(!unsubscribe('hello'))});
test('Meta portfolio tiers',()=>{assert.equal(limitLabel('TIER_2K'),2000);assert.equal(limitLabel('TIER_UNLIMITED'),'Unlimited');assert.equal(limitLabel(undefined),null)});
