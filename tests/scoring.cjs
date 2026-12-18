const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const script = fs.readFileSync(path.join(__dirname,'../public/js/scoring.js'),'utf8');
const score = vm.runInThisContext('(function(){' + script + ';return assessSpeaker})()');
const letters = Array.from('ABCD');
const scored = [2,3,4,5,8,9,10];
const primaries = new Set();
function reference(counts, candidates, q8, q10) {
  const high = Math.max(...candidates.map(k => counts[k]));
  if (!high) return null;
  const tied = candidates.filter(k => counts[k] === high);
  return [q8, q10, ...letters].find(k => tied.includes(k));
}
for (let i = 0; i < 16384; i++) {
  const answers = {};
  const counts = {A:0,B:0,C:0,D:0};
  const digits = i.toString(4).padStart(7,'0');
  scored.forEach((q,j) => {
    const letter = letters[Number(digits[j])];
    counts[letter]++;
    answers['Q'+q] = letter;
  });
  const primary = reference(counts, letters, answers.Q8, answers.Q10);
  const secondary = reference(counts, letters.filter(k => k !== primary), answers.Q8, answers.Q10);
  for (const background of letters) for (const experience of letters) for (const challenge of letters) {
    Object.assign(answers,{Q1:background,Q6:experience,Q7:challenge});
    const actual = score(answers);
    assert.deepEqual(actual,{primary,secondary,scores:counts,background,experience,challenge,motivation:answers.Q8});
  }
  assert.equal(Object.values(counts).reduce((a,b)=>a+b),7);
  primaries.add(primary);
}
assert.equal(primaries.size,4);
console.log('PASS 16,384 scored combinations, each with 64 unscored variations (1,048,576 assessments).');
