// One storage key per synthetic visit or assessment attempt. No contact text or raw URL is stored.
const demoStore = (() => {
  const prefix = 'pts.demo.v5.' + location.pathname + '.';
  const memory = new Map();
  let storage;
  try { storage = window.localStorage; } catch { /* Storage is optional. */ }
  function put(row) {
    memory.set(row.id,row);
    try { storage?.setItem(prefix + row.id, JSON.stringify(row)); }
    catch { storage = null; }
  }
  function rows() {
    if (storage) {
      try {
        for (let i=0; i<storage.length; i++) {
          const key = storage.key(i);
          if (!key?.startsWith(prefix)) continue;
          try {
            const row = JSON.parse(storage.getItem(key));
            if (row?.id === key.slice(prefix.length)) memory.set(row.id,row);
          } catch { /* Ignore an unreadable demonstration record. */ }
        }
      } catch { storage = null; }
    }
    return [...memory.values()];
  }
  function get(id) { return rows().find(row => row.id === id); }
  function revise(id, fields) {
    const row = get(id);
    if (!row) throw new Error('This demo record is unavailable.');
    put({...row,...fields});
  }
  // Fixed examples are generated in memory. Staff changes persist as individual overrides.
  for (let i=0; i<18; i++) {
    const campaign = {event:i%3 ? 'demo01':'demo02',source:i%4 ? 'qr':'link'};
    const base = { ...campaign, created:'2026-12-15T' + String(8+Math.floor(i/4)).padStart(2,'0') + ':' + String(i*3).padStart(2,'0') + ':00Z'};
    const visit = 'sample-visit-'+i;
    memory.set(visit,{...base,id:visit,kind:'visit'});
    if (i>=15) continue;
    const id = 'sample-'+String(i+1).padStart(2,'0');
    const row = {...base,id,kind:'attempt',visit,completed:i<13};
    if (i<12) {
      const answers = Object.fromEntries(assessmentQuestions.map((q,n) => [q.id,'ABCD'[(n%3 ? i : i+1)%4]]));
      answers.Q8='ABCD'[i%4];
      const choice=i<7 ? 'reserve':i<11 ? 'interest':null;
      Object.assign(row,{contactId:'fixture'+i,answers,marketing:i%3===0,choice,
        priority:'Automatic',attendance:i<3?'Attended':'Not recorded',followup:i<3?'Completed':'New',
        enrolment:i===1?'Enrolled':'Not enrolled'});
    }
    memory.set(id,row);
  }
  function create(kind, fields) {
    const id = kind+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
    put({id,kind,created:new Date().toISOString(),...fields});
    return id;
  }
  return {rows,get,create,revise,mode:()=>storage?'Saved in this browser':'Session memory only'};
})();
