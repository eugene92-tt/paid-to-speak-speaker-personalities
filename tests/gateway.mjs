import assert from 'node:assert/strict';
import handler from '../api/profile.mjs';
const request={headers:{host:'test.invalid',origin:'https://test.invalid','content-type':'application/json'},method:'POST',body:{action:'interest'}};
const call=async req=>{
  const result={setHeader(){},status(code){this.code=code;return this},json(body){this.body=body},end(){}};
  await handler(req,result);return result;
};
delete process.env.PROFILE_ENABLED;
assert.equal((await call(request)).code,503);
Object.assign(process.env,{PROFILE_ENABLED:'yes',PROFILE_SECRET:'x'.repeat(32),NOTICE_VERSION:'mock',PRIVACY_NOTICE:'Test only',APPS_SCRIPT_URL:'https://script.google.com/macros/s/mock/exec'});
let posted;
globalThis.fetch=async(url,options)=>{posted=JSON.parse(options.body);return{ok:true,json:async()=>({ok:true,choice:'interest'})}};
assert.equal((await call({...request,headers:{...request.headers,origin:'https://other.invalid'}})).code,403);
const safe=await call({...request,method:'GET'});assert.deepEqual(safe.body,{enabled:true,notice:'Test only'});
assert.equal((await call(request)).body.choice,'interest');assert.equal(posted.notice,'mock');assert.equal(posted.secret.length,32);
globalThis.fetch=async()=>{throw Error('offline')};assert.equal((await call(request)).code,503);
console.log('PASS isolated gateway checks: closed default, server configuration, origin, forwarding and unavailable upstream.');
