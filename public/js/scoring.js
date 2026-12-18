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
