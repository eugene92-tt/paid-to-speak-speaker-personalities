const defaultCampaign = 'PTS-20261226';
const campaignConfig = {
  trackingEnabled: true,
  events: {[defaultCampaign]: '26 December 2026 assessment'},
  sources: {qr: 'QR link', link: 'Campaign link', direct: 'Direct'},
  // TODO before launch: confirm the support contact shown on the Instagram gate.
  supportContact: null // e.g. {label: 'hello@example.com', href: 'mailto:hello@example.com'}
};
function readCampaign(search) {
  const query = new URLSearchParams(search);
  function code(key, allowed) {
    const value = query.get(key);
    return value && Object.hasOwn(allowed, value) ? value : 'direct';
  }
  return {event: Object.hasOwn(campaignConfig.events,query.get('event')) ? query.get('event') : defaultCampaign, source: code('source',campaignConfig.sources)};
}
// Sales may revise this table independently of scoring.
const priorityRules = {
  reserve: {A:'Warm', B:'Warm', C:'Hot', D:'Warm'},
  interest: {A:'Warm', B:'Warm', C:'Warm', D:'Nurture'},
  pending: {D:'Nurture'}
};
function suggestedPriority(motivation, choice) {
  return priorityRules[choice || 'pending']?.[motivation] || 'Unclassified';
}
const staffOptions = {
  priority: ['Automatic','Hot','Warm','Nurture','Unclassified'],
  attendance: ['Not recorded','Attended','Absent'],
  followup: ['New','In progress','Completed'],
  enrolment: ['Not enrolled','Enrolled']
};
