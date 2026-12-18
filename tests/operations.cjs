const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const src=n=>fs.readFileSync('integration/'+n+'.gs','utf8');
const output='output/phase-6'; fs.mkdirSync(output,{recursive:true});
let sent=[],quota=20,fail=false;
const ctx=vm.createContext({SpreadsheetApp:{flush(){}},Utilities:{base64Encode:x=>Buffer.from(x).toString('base64'),DigestAlgorithm:{SHA_256:1},computeDigest:(_,v)=>crypto.createHash('sha256').update(v).digest()},MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:m=>{if(fail)throw Error();sent.push(m);}}});
vm.runInContext([src('Shared'),src('email'),src('Code')].join('\n'),ctx);
const keys=vm.runInContext('fields',ctx),col=Object.fromEntries(keys.map((k,i)=>[k,i+1]));
const rows=[keys];const tab={getLastRow:()=>rows.length,getLastColumn:()=>keys.length,getRange(r,c){return {
  createTextFinder(v){return {matchEntireCell(){return this},findNext(){const i=rows.findIndex(a=>a[c-1]===v);return i<0?null:{getRow:()=>i+1};}}},getValue:()=>rows[r-1][c-1],setValue:v=>rows[r-1][c-1]=v,setValues:a=>rows[r-1]=[...a[0]]
};}};
const d={action:'lead',id:crypto.randomUUID(),contact:{name:'Sample Reader',email:'sample@example.invalid',occupation:'Sample occupation',mobile:'+60100000000'},marketing:false,answers:Object.fromEntries(Array.from({length:10},(_,i)=>['Q'+(i+1),'A'])),campaign:{event:'PTS-20261226',source:'qr'}};
const save=()=>ctx.processRequest(tab,col,d,'draft-test');
assert.equal(save().emailStatus,'submitted');assert.equal(save().emailStatus,'submitted');
assert.equal(sent.length,1);assert.equal(rows.length,2);assert.equal(rows[1][col.event-1],'PTS-20261226');assert.equal(rows[1][col.source-1],'qr');assert.equal(rows[1][col.secondary-1],'');assert.equal(rows[1][col.marketing-1],false);
rows[1][col.followup-1]='Staff note';rows[1][col.priority-1]='Hot';
ctx.processRequest(tab,col,{action:'interest',id:d.id},'test');assert.equal(rows[1][col.priority-1],'Hot');assert.equal(rows[1][col.followup-1],'Staff note');
assert.match(sent[0].body,/Sample Reader/);assert(!sent[0].htmlBody.includes('Secondary'));fs.writeFileSync(output+'/sample-email.html',sent[0].htmlBody);fs.writeFileSync(output+'/sample-email.txt',sent[0].body);
d.id=crypto.randomUUID();d.marketing=true;quota=0;assert.equal(save().emailStatus,'pending');quota=10;assert.equal(save().emailStatus,'submitted');assert.equal(sent.length,2);
d.id=crypto.randomUUID();fail=true;assert.equal(save().emailStatus,'review');fail=false;assert.equal(save().emailStatus,'review');assert.equal(sent.length,2);assert.equal(rows.length,4);
for(const [field,invalid] of [['email','bad'],['mobile','abc']]){const original=d.contact[field];d.contact[field]=invalid;assert.throws(save);d.contact[field]=original;}
assert.equal(rows.length,4);console.log('PASS mocked Sheets + mail: save, retry, consent, staff preservation, quota, ambiguous send, validation and email previews.');
