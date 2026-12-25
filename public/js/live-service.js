const participantService = (() => {
  let id, enabled=false, saved=false;
  const form=document.getElementById('lead-form');
  const submit=form.querySelector('button');
  submit.disabled=true;
  async function configure(){
    if(saved){document.getElementById('availability').textContent='Your profile request was saved. Restart to begin a new assessment.';return true;}
    if(location.protocol==='file:') return false;
    try{
      const response=await fetch('/api/profile',{cache:'no-store'});
      const config=await response.json();
      if(!response.ok || !config.enabled || !config.notice) return false;
      enabled=true;
      document.getElementById('notice').textContent=config.notice;
      document.getElementById('availability').textContent='All four fields are required.';
      document.getElementById('contact-fields').disabled=false;
      submit.disabled=false;
    }catch{ /* On-screen profiles remain available offline. */ }
    return enabled;
  }
  async function request(data){
    if(!enabled)throw Error('Submission is unavailable. You can read your profile on screen.');
    const response=await fetch('/api/profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,id})});
    if(!response.ok)throw Error('Your request could not be confirmed. Please retry or read your profile on screen.');
    const result=await response.json();
    if(result.ok!==true)throw Error('Unable to confirm your request. Please retry.');
    return result;
  }
  return {configure,reset(){id=null;saved=false;enabled=false;submit.disabled=true;document.getElementById('contact-fields').disabled=true;},
    async saveLead({contact,marketing,answers}){
      if(!/^[+\d\s().-]+$/.test(contact.mobile)||!/^\d{7,15}$/.test(contact.mobile.replace(/\D/g,'')))throw Error('Enter a mobile number with 7 to 15 digits.');
      if(!contact.name||!contact.occupation)throw Error('Enter your name and current occupation.');
      id ||= crypto.randomUUID();
      const result=await request({action:'lead',contact,marketing,answers,campaign:readCampaign(location.search)});
      saved=true;
      document.getElementById('contact-fields').disabled=true;
      submit.disabled=true;
      return {...result,leadId:id};
    },
    async saveChoice(leadId,choice){if(leadId!==id||!saved)throw Error('Please save your contact details first.');return request({action:'interest',choice});}
  };
})();
