(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const screens = ['home', 'quiz', 'gate', 'result', 'contact', 'session', 'full'];
  const questions = assessmentQuestions;
  const answers = {};
  let current = 0;
  let assessment;
  let leadId;
  let emailNote = '';
  let activeScreen = 'home';
  let saveVersion = 0;
  let saving = false;
  // ponytail: click, not follow, is all a browser can confirm. Kept for the tab's lifetime so restarts don't re-gate.
  const gateClicks = {clicked_paid_to_speak: false, clicked_thriving_talents: false};
  const gateOpen = () => Object.values(gateClicks).every(Boolean);

  
  const options = byId('options');
  const menu = byId('menu');
  const restartDialog = byId('confirm');
  const startButtons = document.querySelectorAll('[data-start]');
  const originalLabels = Array.from(startButtons, button => button.querySelector('span').textContent);
  const homeTitle = document.title;

  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
  }

  menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
  byId('links').addEventListener('click', () => toggleMenu(false));
  document.addEventListener('click', event => {
    if (!byId('navigation').contains(event.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      toggleMenu(false);
      menu.focus();
    }
  });
  byId('navigation').addEventListener('focusout', event => {
    if (!event.currentTarget.contains(event.relatedTarget)) toggleMenu(false);
  });

  function showScreen(name, heading, title) {
    activeScreen = name;
    const error = byId(name).querySelector('.save-error');
    if (error) error.textContent = '';
    saveVersion++;
    saving = false;
    toggleMenu(false);
    for (const id of screens) byId(id).hidden = id !== name;
    byId('navigation').hidden = name !== 'home';
    byId('reset').hidden = name === 'home';
    document.title = title;
    byId(heading).focus({preventScroll: true});
    window.scrollTo(0, 0);
  }

  function showHome() {
    const started = Object.keys(answers).length > 0;
    startButtons.forEach((button, i) => {
      button.querySelector('span').textContent = started ? 'Resume assessment' : originalLabels[i];
    });
    showScreen('home', 'headline', homeTitle);
  }

  function updateProgress() {
    const count = Object.keys(answers).length;
    byId('percent').textContent = Math.round(count * 100 / questions.length) + '% answered';
    byId('progress').max = questions.length;
    byId('progress').value = count;
    byId('progress').setAttribute('aria-valuetext', count + ' of 10 answered');
  }

  function drawProfile(panelId) {
    const panel = byId(panelId);
    const type = assessment.primary;
    const profile = speakerProfiles[type];
    panel.dataset.type = type;
    panel.querySelector('h1').textContent = profile.title;
    panel.querySelector('.identity').textContent = profile.identity;
    panel.querySelector('img').src = 'assets/profile-' + type + '.svg';
    return profile;
  }

  function showResult() {
    const profile = drawProfile('basic-panel');
    byId('basic-description').textContent = profile.description;
    byId('email-note').textContent = emailNote;
    byId('email-note').hidden = !emailNote;
    showScreen('result', 'result-title', profile.title + ' | PAID TO SPEAK');
  }

  function showGate() {
    if (gateOpen()) return showResult();
    showScreen('gate', 'gate-title', 'Unlock your result | PAID TO SPEAK');
  }
  function updateGate() {
    const opened = Object.values(gateClicks).filter(Boolean).length;
    for (const link of document.querySelectorAll('[data-gate]')) {
      link.classList.toggle('done', gateClicks[link.dataset.gate]);
      link.querySelector('.gate-state').textContent = gateClicks[link.dataset.gate] ? 'Opened ✓' : 'Open & follow';
    }
    byId('gate-status').textContent = opened + ' of 2 pages opened.' + (opened === 2 ? ' Your result is unlocked.' : '');
    byId('gate-unlock').disabled = !gateOpen();
  }
  for (const link of document.querySelectorAll('[data-gate]')) {
    link.addEventListener('click', () => { gateClicks[link.dataset.gate] = true; updateGate(); });
  }
  byId('gate-unlock').addEventListener('click', () => gateOpen() && showResult());

  function showContact() {
    byId('motivation').textContent = questions.find(q => q.id === 'Q8').choices[assessment.motivation];
    showScreen('contact', 'contact-title', 'Contact | PAID TO SPEAK');
  }

  function showSession() {
    showScreen('session', 'session-title', 'Masterclass invitation | PAID TO SPEAK');
  }

  function showFull(choice) {
    const profile = drawProfile('full-panel');
    byId('receipt').textContent = choice === 'interest' ? 'Your Masterclass interest has been recorded.' : '';
    byId('receipt').hidden = !choice;
    byId('edit-choice').hidden = !leadId;
    byId('full-description').textContent = profile.description;
    byId('recommendation').textContent = developmentTips[assessment.challenge];
    for (const section of ['strengths', 'opportunities']) {
      byId(section).replaceChildren(...profile[section].map(text => {
        const item = document.createElement('li');
        item.textContent = text;
        return item;
      }));
    }
    showScreen('full', 'full-title', profile.title + ' profile | PAID TO SPEAK');
  }

  async function saveStep(operation, onSaved) {
    if (saving) return;
    const screen = byId(activeScreen);
    const error = screen.querySelector('.save-error');
    const version = saveVersion;
    error.textContent = '';
    saving = true;

    try {
      const response = await operation();
      if (version === saveVersion) onSaved(response);
    } catch (reason) {
      if (version === saveVersion) error.textContent = reason.message;
    } finally {
      if (version === saveVersion) saving = false;
    }
  }

  byId('continue').addEventListener('click', () => showFull());
  byId('back-result').addEventListener('click', () => renderQuestion(questions.length - 1));
  byId('session-profile').addEventListener('click', () => showFull());
  byId('back-contact').hidden = true;
  byId('edit-choice').addEventListener('click', showSession);
  byId('lead-form').addEventListener('submit', event => {
    event.preventDefault();
    saveStep(() => participantService.saveLead({
      contact: Object.fromEntries(['name','email','mobile','occupation'].map(k => [k,byId(k).value.trim()])), marketing: byId('marketing').checked, answers
    }), saved => {
      leadId = saved.leadId;
      const email = byId('email').value.trim();
      // Only claim "sent" when MailApp accepted it; quota or review states are still queued.
      emailNote = saved.emailStatus === 'submitted'
        ? 'A copy of your full profile has been sent to ' + email + '.'
        : 'We\'ll email a copy of your full profile to ' + email + ' shortly.';
      showGate();
    });
  });
  for (const button of document.querySelectorAll('[data-choice]')) {
    button.addEventListener('click', () => saveStep(
      () => participantService.saveChoice(leadId, button.dataset.choice),
      saved => showFull(saved.choice)
    ));
  }

  function clearError() {
    byId('error').hidden = true;
    options.removeAttribute('aria-invalid');
  }

  function renderQuestion(index) {

    current = index;
    const question = questions[index];
    const number = index + 1;
    const position = 'Question ' + number + ' of ' + questions.length;
    byId('position').textContent = position;
    updateProgress();
    byId('prompt').textContent = question.prompt;
    byId('next').querySelector('span').textContent = number === questions.length ? 'Discover My Speaker Personality' : 'Next';
    clearError();
    options.replaceChildren();

    for (const [letter, text] of Object.entries(question.choices)) {
      const label = document.createElement('label');
      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = question.id;
      radio.value = letter;
      radio.required = true;
      radio.checked = answers[question.id] === letter;

      const badge = document.createElement('span');
      badge.className = 'letter';
      badge.textContent = letter;
      const copy = document.createElement('span');
      copy.className = 'choice';
      copy.textContent = text;

      label.append(radio, badge, copy);
      options.append(label);
    }
    showScreen('quiz', 'prompt', position + ' | PAID TO SPEAK');
  }

  options.addEventListener('change', event => {
    const radio = event.target;
    if (radio.checked) {
      answers[radio.name] = radio.value;
      updateProgress();
      clearError();
    }
  });

  byId('assessment').addEventListener('submit', event => {
    event.preventDefault();
    if (!options.querySelector('input:checked')) {
      byId('error').hidden = false;
      options.setAttribute('aria-invalid', 'true');
      options.querySelector('input').focus();
      return;
    }
    if (current < questions.length - 1) {
      renderQuestion(current + 1);
      return;
    }

    const missing = questions.findIndex(q => !Object.hasOwn(q.choices, answers[q.id]));
    if (missing !== -1) {
      renderQuestion(missing);
      return;
    }

    assessment = assessSpeaker(answers);

    // ponytail: once a lead is saved, re-submitting after "Review answers" skips the form; the email keeps the first answers.
    if (leadId) {
      showGate();
    } else {
      byId('next').disabled = true;
      participantService.configure().then(captureOn => {
        byId('next').disabled = false;
        // Capture switched off or unreachable: skip the form so the quiz still works.
        captureOn ? showContact() : showGate();
      });
    }
    // Preserve the local completion event for existing listeners.
    document.dispatchEvent(new CustomEvent('assessment:complete', {
      detail: {answers: Object.freeze({...answers})}
    }));
  });

  byId('back').addEventListener('click', () => current ? renderQuestion(current - 1) : showHome());
  byId('review').addEventListener('click', () => renderQuestion(questions.length - 1));
  byId('reset').addEventListener('click', () => {
    restartDialog.returnValue = '';
    restartDialog.showModal();
  });
  restartDialog.addEventListener('close', () => {
    if (restartDialog.returnValue !== 'restart') return;
    for (const id of Object.keys(answers)) delete answers[id];
    participantService.reset();
    byId('lead-form').reset();

    leadId = assessment = null;
    emailNote = '';

    byId('receipt').textContent = '';
    byId('motivation').textContent = '';
    renderQuestion(0);
  });

  startButtons.forEach(button => button.addEventListener('click', () => renderQuestion(current)));
  document.querySelectorAll('[data-home]').forEach(control => {
    control.addEventListener('click', event => {
      event.preventDefault();
      showHome();
    });
  });
})();
