const fields=['id','submitted','name','mobile','email','occupation','background','primary','secondary','scoreA','scoreB','scoreC','scoreD','experience','challenge','motivation','marketing','consentAt','notice','event','source','registration','priority','attendance','followup','enrolment','emailStatus','suggestedPriority','fingerprint'];
function doPost(e){
  const reply=x=>ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);
  const lock=LockService.getScriptLock();
  try{
    const config=PropertiesService.getScriptProperties().getProperties();
    const envelope=JSON.parse(e.postData.contents);
    if(!config.PROFILE_SECRET || envelope.secret!==config.PROFILE_SECRET || !envelope.notice)throw Error();
    lock.waitLock(10000);
    const tab=SpreadsheetApp.openById('1Jr11F4wub2_Orghj2qz2MbZqf19y2O1b_HA4erNWoGc').getSheetByName(config.TAB_NAME);
    const col=mapColumns(tab,config);
    return reply(processRequest(tab,col,envelope.data,envelope.notice));
  }catch{return reply({ok:false});}finally{if(lock.hasLock())lock.releaseLock();}
}
function mapColumns(tab,config){
    const aliases=JSON.parse(config.COLUMN_MAP||'{}');
    const headings=tab.getRange(1,1,1,tab.getLastColumn()).getDisplayValues()[0];
    const col={};
    fields.forEach(f=>{const h=aliases[f]||f;const i=headings.indexOf(h);if(i<0||headings.lastIndexOf(h)!==i)throw Error();col[f]=i+1;});
    if(new Set(Object.values(col)).size!==fields.length)throw Error();
    return col;
}
function processRequest(tab,col,d,notice){
  if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(d.id))throw Error();
  const existing=tab.getLastRow()>1 && tab.getRange(2,col.id,tab.getLastRow()-1,1).createTextFinder(d.id).matchEntireCell(true).findNext();
  let row=existing?existing.getRow():0;
  const get=k=>tab.getRange(row,col[k]).getValue();
  const set=(k,v)=>tab.getRange(row,col[k]).setValue(v);
  if(d.action==='interest'){
    if(!row)throw Error();
    const suggestion=suggestedPriority(String(get('motivation')).slice(0,1),'interest');
    if(get('registration')!=='Interest' && ['Pending',''].includes(String(get('registration')))){
      set('suggestedPriority',suggestion);
      set('registration','Interest');
    }
    if(get('registration')!=='Interest')throw Error();
    return {ok:true,choice:'interest'};
  }
  if(d.action!=='lead'||typeof d.marketing!=='boolean')throw Error();
  const score=assessSpeaker(d.answers), c=d.contact;
  for(const [key,max] of Object.entries({name:100,email:254,mobile:24,occupation:120}))
    if(typeof c[key]!=='string'||!c[key].trim()||c[key].length>max||/[\r\n\x00-\x1f]/.test(c[key]))throw Error();
  if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(c.email)||!/^\d{7,15}$/.test(c.mobile.replace(/\D/g,''))||!/^[+\d\s().-]+$/.test(c.mobile))throw Error();
  const fingerprint=Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify([c.name,c.email,c.mobile,c.occupation,d.marketing,...assessmentQuestions.map(q=>d.answers[q.id])])));
  if(row && get('fingerprint')!==fingerprint)throw Error();
  if(!row){
    const at=new Date().toISOString(), label=n=>d.answers['Q'+n]+' · '+assessmentQuestions[n-1].choices[d.answers['Q'+n]];
    const priority=suggestedPriority(score.motivation,null);
    const values={...c,id:d.id,submitted:at,background:label(1),experience:label(6),challenge:label(7),motivation:label(8),primary:speakerProfiles[score.primary].title,secondary:score.secondary?speakerProfiles[score.secondary].title:'',
      marketing:d.marketing,consentAt:at,notice,event:Object.hasOwn(campaignConfig.events,d.campaign?.event)?d.campaign.event:'direct',source:Object.hasOwn(campaignConfig.sources,d.campaign?.source)?d.campaign.source:'direct',
      registration:'Pending',priority,suggestedPriority:priority,attendance:'Not recorded',followup:'New',enrolment:'Not enrolled',emailStatus:'pending',fingerprint};
    for(const k of 'ABCD')values['score'+k]=score.scores[k];
    const cells=Array(tab.getLastColumn()).fill('');
    for(const k of fields){const v=values[k];cells[col[k]-1]=typeof v==='string'&&/^\s*[=+@-]/.test(v)?"'"+v:v;}
    row=tab.getLastRow()+1;
    // The initial formula follows the suggestion until Sales replaces it with a manual value.
    let number=col.suggestedPriority, letters='';
    while(number){number--;letters=String.fromCharCode(65+number%26)+letters;number=Math.floor(number/26);}
    cells[col.priority-1]='='+letters+row;
    tab.getRange(row,1,1,cells.length).setValues([cells]);SpreadsheetApp.flush();
  }
  let status=String(get('emailStatus'));
  if(status==='pending'){
    try{
      const message=profileEmail(c.name,d.answers);
      if(MailApp.getRemainingDailyQuota()>0){
        set('emailStatus','sending');SpreadsheetApp.flush();status='sending';
        MailApp.sendEmail({...message,to:c.email,name:'PAID TO SPEAK'});
        set('emailStatus','submitted');SpreadsheetApp.flush();status='submitted';
      }
    }catch{status='review';set('emailStatus','review');}
  }
  return {ok:true,emailStatus:status};
}

// Run from the authorised owner's editor after quota recovers. Ambiguous sends require review.
function retryPendingProfiles(){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const cfg=PropertiesService.getScriptProperties().getProperties();
    const tab=SpreadsheetApp.openById('1Jr11F4wub2_Orghj2qz2MbZqf19y2O1b_HA4erNWoGc').getSheetByName(cfg.TAB_NAME);
    const col=mapColumns(tab,cfg), data=tab.getDataRange().getValues();
    let batch=0;
    for(let i=1;i<data.length && batch<10;i++){
      const value=k=>data[i][col[k]-1];
      if(value('emailStatus')!=='pending'||!value('fingerprint'))continue;
      if(!MailApp.getRemainingDailyQuota())break;
      const primary=Object.keys(speakerProfiles).find(k=>speakerProfiles[k].title===value('primary'));
      const message=composeEmail(String(value('name')),{primary,challenge:String(value('challenge'))[0]});
      const cell=tab.getRange(i+1,col.emailStatus);
      cell.setValue('sending');SpreadsheetApp.flush();
      try{MailApp.sendEmail({...message,to:String(value('email')),name:'PAID TO SPEAK'});cell.setValue('submitted');}
      catch{cell.setValue('review');}
      SpreadsheetApp.flush();batch++;
    }
  }finally{lock.releaseLock();}
}
