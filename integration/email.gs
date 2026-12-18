function profileEmail(name,answers){
  return composeEmail(name,assessSpeaker(answers));
}
function composeEmail(name,score){
  const p=speakerProfiles[score.primary];
  const lines=['Hello '+name+',','Your PAID TO SPEAK profile',p.title+' | '+p.identity,p.description,'Three strengths to explore',...p.strengths,'Your next practice step',developmentTips[score.challenge],'Where you might speak',...p.opportunities,'Speaker Discovery Masterclass','Explore a marketable topic, a memorable talk and speaking opportunities with Melvin Soh and the PAID TO SPEAK team.','An informal self-discovery profile based on your answers.','PAID TO SPEAK · Thriving Talents'];
  const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const html='<div style="max-width:600px;margin:auto;font:16px/1.55 Arial;color:#06131b"><div style="background:#06131b;color:white;border-bottom:5px solid #139bfd;padding:20px;font-weight:bold">PAID TO SPEAK</div>'+lines.map((line,i)=>[2,4,8,10,14].includes(i)?'<h2>'+escape(line)+'</h2>':'<p>'+escape(line)+'</p>').join('')+'</div>';
  return {subject:'Your PAID TO SPEAK profile · '+p.title,body:lines.join('\n\n'),htmlBody:html};
}
