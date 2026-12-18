// Demo contract: all calls return promises. Only preset IDs can supply contact details.
const fixtureNames = ['Alex Tan','Maya Lim','Sam Lee','Priya Shah','Daniel Ng','Aisha Noor','Jordan Koh','Nina Chan','Ravi Das','Kai Wong','Hana Yap','Eli Teo'];
const fixtureContacts = Object.fromEntries(fixtureNames.map((name,index) => ['fixture'+index,{
  name, email:'sample-'+(index+1)+'@example.invalid', mobile:'DEMO-'+(1001+index),
  occupation:['Educator','Designer','Business owner','Student'][index%4]
}]));
const demoContacts = Object.freeze({
  ...fixtureContacts,
  sample: Object.freeze({name: 'Sample Participant A', email: 'participant-a@example.invalid',
    mobile: 'DEMO-0001', occupation: 'Sample educator'}),
  alternate: Object.freeze({name: 'Sample Participant B', email: 'participant-b@example.invalid',
    mobile: 'DEMO-0002', occupation: 'Sample entrepreneur'})
});
const participantService = (() => {
  let visitId;
  let attemptId;
  const campaign = readCampaign(location.search);
  function visit() {
    if (campaignConfig.trackingEnabled && !visitId) visitId = demoStore.create('visit',campaign);
  }
  function start() {
    if (!campaignConfig.trackingEnabled) return;
    visit();
    if (!attemptId) attemptId = demoStore.create('attempt',{...campaign,visit:visitId,completed:false});
  }
  return {
    visit, start,
    complete() {
      if (!campaignConfig.trackingEnabled) return;
      start();
      demoStore.revise(attemptId,{completed:true});
    },
    reset() { attemptId = null; },
    async saveLead({contactId, marketing, answers}, simulateFailure = false) {
      if (simulateFailure) throw new Error('Demo save failed. Try again.');
      if (!['sample','alternate'].includes(contactId)) throw new Error('Choose a sample contact.');
      assessSpeaker(answers);
      const clean = Object.fromEntries(assessmentQuestions.map(q => [q.id,answers[q.id]]));
      start();
      if (!attemptId) attemptId = demoStore.create('lead',campaign);
      const existing = demoStore.get(attemptId);
      demoStore.revise(attemptId,{answers:clean, contactId, marketing:marketing===true,
        priority:existing.priority || 'Automatic', attendance:existing.attendance || 'Not recorded',
        followup:existing.followup || 'New', enrolment:existing.enrolment || 'Not enrolled'});
      return {leadId:attemptId};
    },
    async saveChoice(leadId, choice, simulateFailure = false) {
      if (simulateFailure) throw new Error('Demo save failed. Try again.');
      if (leadId !== attemptId || !demoStore.get(leadId)?.contactId || !['reserve','interest'].includes(choice))
        throw new Error('Choose a sample contact and a session option.');
      if (choice==='reserve' && demoStore.get(leadId).choice!=='reserve' &&
          demoStore.rows().filter(row=>row.choice==='reserve').length >= campaignConfig.demoCapacity)
        throw Error('The demonstration session is full. Choose the interest option to receive your profile.');
      const changes = {choice};
      if (choice !== 'reserve') changes.attendance = 'Not recorded';
      demoStore.revise(leadId,changes);
      return {choice, simulated:true};
    }
  };
})();
