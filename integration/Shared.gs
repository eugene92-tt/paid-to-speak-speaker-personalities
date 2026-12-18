// Source: PAID TO SPEAK development brief, section 3. IDs follow the original order.
const assessmentQuestions = [
  {
    "id": "Q1",
    "prompt": "What best describes your current background?",
    "choices": {
      "A": "Professional, specialist, educator or academic",
      "B": "Someone with meaningful life experiences or personal stories",
      "C": "Entrepreneur, business owner, manager or salesperson",
      "D": "Student, beginner or someone still discovering their direction"
    }
  },
  {
    "id": "Q2",
    "prompt": "What would you MOST enjoy sharing with an audience?",
    "choices": {
      "A": "Knowledge, expertise or practical advice",
      "B": "Personal stories and life lessons",
      "C": "Business insights, strategies or leadership experiences",
      "D": "My thoughts and ideas, once I build more confidence"
    }
  },
  {
    "id": "Q3",
    "prompt": "What do people usually approach you for?",
    "choices": {
      "A": "Knowledge, explanations or professional advice",
      "B": "Encouragement, emotional support or inspiration",
      "C": "Business advice, leadership or solving problems",
      "D": "I am still discovering what I can offer others"
    }
  },
  {
    "id": "Q4",
    "prompt": "Which statement best describes you?",
    "choices": {
      "A": "I enjoy helping people learn something useful",
      "B": "I enjoy sharing experiences that connect with people emotionally",
      "C": "I enjoy influencing decisions and creating opportunities",
      "D": "I want to become better at expressing my thoughts"
    }
  },
  {
    "id": "Q5",
    "prompt": "If you were invited to give a 10-minute talk tomorrow, what topic would you choose?",
    "choices": {
      "A": "Something related to my expertise or interests",
      "B": "A powerful personal story or life lesson",
      "C": "A business, career or leadership topic",
      "D": "I would need help deciding what to talk about"
    }
  },
  {
    "id": "Q6",
    "prompt": "How experienced are you in speaking to groups?",
    "choices": {
      "A": "I have presented, taught or spoken several times",
      "B": "I have spoken occasionally to small groups",
      "C": "I speak regularly for work, business or networking",
      "D": "I have little or no experience"
    }
  },
  {
    "id": "Q7",
    "prompt": "What is your biggest challenge when it comes to public speaking?",
    "choices": {
      "A": "Turning my knowledge into an engaging presentation",
      "B": "Structuring my stories to create a powerful impact",
      "C": "Positioning myself and attracting speaking opportunities",
      "D": "Confidence, language fluency or fear of speaking"
    }
  },
  {
    "id": "Q8",
    "prompt": "What would excite you MOST about becoming a speaker?",
    "choices": {
      "A": "Being recognised as an expert and sharing knowledge",
      "B": "Inspiring people and making a difference",
      "C": "Building my brand, attracting business or earning speaking fees",
      "D": "Becoming confident and finding my voice"
    }
  },
  {
    "id": "Q9",
    "prompt": "If you became a successful speaker, what would success look like to you?",
    "choices": {
      "A": "People seeking me out for my expertise",
      "B": "People remembering my stories and feeling inspired",
      "C": "Receiving speaking invitations and potentially earning income",
      "D": "Being able to speak confidently in front of an audience"
    }
  },
  {
    "id": "Q10",
    "prompt": "What would you MOST like to learn next?",
    "choices": {
      "A": "How to turn my expertise into a signature talk",
      "B": "How to tell powerful stories that move people",
      "C": "How to market myself and explore paid speaking opportunities",
      "D": "How to overcome nervousness and become a better speaker"
    }
  }
];

function assessSpeaker(answers) {
  const scores = {A: 0, B: 0, C: 0, D: 0};
  for (let n = 1; n <= 10; n++) {
    if (!Object.hasOwn(scores, answers['Q' + n])) throw new Error('Complete all ten questions.');
  }
  for (const question of ['Q2', 'Q3', 'Q4', 'Q5', 'Q8', 'Q9', 'Q10']) {
    scores[answers[question]]++;
  }
  // Stable sort preserves A, B, C, D for the final fallback.
  const ranked = Object.keys(scores).sort((a, b) =>
    scores[b] - scores[a] ||
    Number(b === answers.Q8) - Number(a === answers.Q8) ||
    Number(b === answers.Q10) - Number(a === answers.Q10)
  );
  return {
    primary: ranked[0], secondary: scores[ranked[1]] ? ranked[1] : null, scores,
    background: answers.Q1, experience: answers.Q6, challenge: answers.Q7, motivation: answers.Q8
  };
}

const speakerProfiles = {
  A: {
    title: 'Expert Speaker', identity: 'The Knowledge Sharer',
    description: 'You see a subject someone is struggling with and want to make it clearer. Your experience can become a talk that helps an audience put an idea to work.',
    strengths: ['Explaining a complex idea in plain language', 'Finding examples that make a lesson stick', 'Turning practical experience into useful guidance'],
    opportunities: ['A hands-on workshop', 'An educational talk', 'An industry conference']
  },
  B: {
    title: 'Inspirational Speaker', identity: 'The Storyteller',
    description: 'A moment from your own life could help someone see theirs differently. You may connect with people by sharing what happened, what changed and what you learned.',
    strengths: ['Recognising the lesson in a lived experience', 'Helping listeners feel understood', 'Sharing a memorable moment with honesty'],
    opportunities: ['A community gathering', 'A school assembly', 'A personal development conference']
  },
  C: {
    title: 'Business Speaker', identity: 'The Authority Builder',
    description: 'You may have a business decision, a client problem or a leadership lesson that others could learn from. Speaking gives you a way to share that insight and start a conversation.',
    strengths: ['Connecting ideas to business decisions', 'Spotting questions that matter to customers', 'Offering a perspective that opens a discussion'],
    opportunities: ['A business conference', 'A professional association meeting', 'A client seminar']
  },
  D: {
    title: 'Emerging Speaker', identity: 'The Rising Voice',
    description: 'You are exploring what you want to say and where you feel comfortable saying it. A short conversation with a familiar group can be a good place to try out your voice.',
    strengths: ['Staying curious about possible topics', 'Listening for ideas worth exploring', 'Recognising the skills you want to practise'],
    opportunities: ['A small-group talk', 'A workplace presentation', 'A community sharing session']
  }
};
const developmentTips = {
  A: 'Choose one idea you know well. Open with a problem your audience recognises, explain the idea with one example, and finish with a step they can try.',
  B: 'Pick one turning point in your story. Practise telling what happened before it, the choice you made and the lesson a listener can take away.',
  C: 'Name one audience and one problem you can help them solve. Write a two-sentence talk description and ask a potential organiser what would make it useful.',
  D: 'Practise a one-minute talk in the language you feel most comfortable using. Share it with someone you trust and ask which idea came through most clearly.'
};

const defaultCampaign = 'PTS-20261226';
const campaignConfig = {
  trackingEnabled: true,
  events: {[defaultCampaign]: '26 December 2026 assessment'},
  sources: {qr: 'QR link', link: 'Campaign link', direct: 'Direct'}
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
