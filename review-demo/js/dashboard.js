(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const node = (tag,text) => Object.assign(document.createElement(tag),{textContent:text});
  const choiceNames = {reserve:'Registered',interest:'Interested',pending:'Undecided'};
  const fieldNames = {priority:'Priority override',attendance:'Attendance',followup:'Sales follow-up',enrolment:'Programme enrolment'};
  const titles = type => speakerProfiles[type]?.title || 'None';
  const answer = (row,n) => assessmentQuestions[n-1].choices[row.answers['Q'+n]];
  const detail = el('lead-detail');
  let editingId;
  let visible = [];
  function options(select,entries) {
    select.replaceChildren(...Object.entries(entries).map(([value,label]) => new Option(label,value)));
  }
  function values(list) {return Object.fromEntries(list.map(value => [value,value]));}
  options(el('campaign'),{'':'All campaigns',...campaignConfig.events});
  options(el('channel'),{'':'All sources',...campaignConfig.sources});
  options(el('priority-filter'),{'':'All priorities',...values(staffOptions.priority.slice(1))});
  options(el('choice-filter'),{'':'All choices',...choiceNames});
  for (const [key,label] of Object.entries(fieldNames)) {
    const wrapper = node('label',label);
    const select = document.createElement('select');
    select.name = key;
    options(select,values(staffOptions[key]));
    wrapper.append(select);
    el('edit-fields').append(wrapper);
  }
  function leadView(row) {
    const profile = assessSpeaker(row.answers);
    const suggestion = suggestedPriority(profile.motivation,row.choice);
    return {...row,profile,suggestion,level:row.priority==='Automatic'?suggestion:row.priority,contact:demoContacts[row.contactId]};
  }
  function chip(level,label=level) {
    const span = node('span',label);
    span.className='chip';
    span.dataset.level=level;
    return span;
  }
  function pair(label,value) {
    const block=document.createElement('div');
    block.append(node('dt',label),node('dd',value));
    return block;
  }
  function ratio(value,total) {return total ? Math.round(100*value/total)+'%' : '—';}
  function refresh() {
    const rows = demoStore.rows().filter(r =>
      (!el('campaign').value || r.event===el('campaign').value) &&
      (!el('channel').value || r.source===el('channel').value));
    const attempts=rows.filter(r=>r.kind==='attempt');
    const leads=rows.filter(r=>r.contactId && r.answers).map(leadView)
      .sort((a,b)=>b.created.localeCompare(a.created));
    const registrations=leads.filter(r=>r.choice==='reserve').length;
    const interest=leads.filter(r=>r.choice==='interest').length;
    const enrolled=leads.filter(r=>r.enrolment==='Enrolled').length;
    const completed=attempts.filter(r=>r.completed).length;
    const visits=rows.filter(r=>r.kind==='visit');
    const metrics={'Total leads':leads.length,'Masterclass registrations':registrations,'Expressions of interest':interest,'Paid enrolments':enrolled};
    el('metrics').replaceChildren(...Object.entries(metrics).map(([label,value])=>{
      const block=document.createElement('div');
      block.className='metric';
      block.append(node('span',label),node('strong',value));
      return block;
    }));
    const stages={'Landing visits':visits.length,'Assessment starts':attempts.length,'Completions':completed,'Lead submissions':leads.length,
      Registrations:registrations,'Interest only':interest,Attendance:leads.filter(r=>r.attendance==='Attended').length,'Paid enrolments':enrolled};
    el('activity').replaceChildren(...Object.entries(stages).map(([key,value])=>pair(key,value)));
    el('rates').textContent=ratio(completed,attempts.length)+' of starts completed · '+ratio(registrations,leads.length)+' of leads registered';
    el('qr').textContent=visits.filter(r=>r.source==='qr').length+' QR-attributed landing visits. Forwarded QR links also count as visits.';
    el('distribution').replaceChildren(...Object.keys(speakerProfiles).map(type=>{
      const count=leads.filter(r=>r.profile.primary===type).length;
      const label=node('div',titles(type));
      label.className='dist-label'; label.append(node('b',count));
      const bar=document.createElement('div'); bar.className='track';
      const fill=document.createElement('i'); fill.style.width=ratio(count,leads.length); bar.append(fill);
      const item=document.createElement('div'); item.append(label,bar); return item;
    }));
    el('priorities').replaceChildren(...staffOptions.priority.slice(1).map(level=>chip(level,level+' · '+leads.filter(r=>r.level===level).length)));
    el('storage-mode').textContent=demoStore.mode();
    const query=el('lookup').value.trim().toLowerCase();
    visible=leads.filter(row=>(!el('priority-filter').value || row.level===el('priority-filter').value) &&
      (!el('choice-filter').value || (row.choice||'pending')===el('choice-filter').value) &&
      [row.id,...Object.values(row.contact),titles(row.profile.primary),row.event,row.source].join(' ').toLowerCase().includes(query));
    el('matches').textContent=visible.length+' of '+leads.length+' leads';
    el('lead-list').replaceChildren(...visible.map(row=>{
      const button=document.createElement('button'); button.className='lead-row';
      const person=node('strong',row.contact.name); person.append(node('small',row.contact.email));
      const level=document.createElement('span'); level.append(chip(row.level));
      button.append(person,node('span',titles(row.profile.primary)),level,node('span',choiceNames[row.choice||'pending']),node('span','↗'));
      button.addEventListener('click',()=>openDetail(row.id));
      return button;
    }));
    if (!visible.length) el('lead-list').append(node('p','No leads match these filters.'));
    el('export').disabled=!visible.length;
  }
  function fields(row) {
    return {'Record ID':row.id,'Full name':row.contact.name,'Email':row.contact.email,'WhatsApp/mobile':row.contact.mobile,
      'Occupation':row.contact.occupation,'Primary personality':titles(row.profile.primary),'Secondary personality':titles(row.profile.secondary),
      'Background (Q1)':answer(row,1),'Speaking experience (Q6)':answer(row,6),'Speaking challenge (Q7)':answer(row,7),
      'Motivation (Q8)':answer(row,8),'Campaign':row.event,'Source':row.source,'Session status':choiceNames[row.choice||'pending'],
      'Marketing consent':row.marketing?'Opted in':'Declined','Suggested priority':row.suggestion,'Effective priority':row.level,
      'Priority override':row.priority,'Attendance':row.attendance,'Sales follow-up':row.followup,'Programme enrolment':row.enrolment};
  }
  function openDetail(id) {
    editingId=id;
    const row=leadView(demoStore.get(id));
    el('detail-name').textContent=row.contact.name;
    el('detail-fields').replaceChildren(...Object.entries(fields(row)).map(([label,value])=>pair(label,value)));
    for (const key of Object.keys(fieldNames)) el('staff-edit').elements[key].value=row[key];
    el('staff-edit').elements.attendance.disabled=row.choice!=='reserve';
    el('saved-message').textContent='';
    if (!detail.open) detail.showModal();
  }
  el('staff-edit').addEventListener('submit',event=>{
    event.preventDefault();
    const changes={};
    for (const key of Object.keys(fieldNames)) {
      const control=event.currentTarget.elements[key];
      if (!control.disabled && staffOptions[key].includes(control.value)) changes[key]=control.value;
    }
    if (demoStore.get(editingId).choice!=='reserve') changes.attendance='Not recorded';
    demoStore.revise(editingId,changes);
    refresh();
    openDetail(editingId);
    el('saved-message').textContent='Demo changes saved.';
  });
  el('detail-close').addEventListener('click',()=>detail.close());
  el('export').addEventListener('click',()=>{
    if (!visible.length) return;
    const records=visible.map(fields);
    const quote=value=>'"'+String(value).replaceAll('"','""')+'"';
    const csv=[Object.keys(records[0]),...records.map(Object.values)].map(line=>line.map(quote).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='paid-to-speak-demo-leads.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  for (const id of ['campaign','channel','priority-filter','choice-filter']) el(id).addEventListener('change',refresh);
  el('lookup').addEventListener('input',refresh);
  function route() {
    const active=location.hash==='#staff';
    el('staff').hidden=!active;
    el('main').hidden=active;
    document.querySelector('.topbar').hidden=active;
    document.querySelector('.skip').href=active?'#staff-title':'#main';
    if (active) {
      refresh();
      document.title='Lead management | PAID TO SPEAK';
      el('staff-title').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  window.addEventListener('storage',()=>{if (!el('staff').hidden) refresh();});
  window.addEventListener('hashchange',route);
  document.querySelector('.skip').addEventListener('click',event=>{
    if (!el('staff').hidden) {
      event.preventDefault();
      el('staff-title').focus();
    }
  });
  el('return-participant').addEventListener('click',()=>{
    participantService.visit();
    document.querySelector('.brand[data-home]').click();
  });
  route();
})();
