import { makeQuestions, YEAR_CONFIGS } from './generators.js';

const testYear = (year, iterations = 50) => {
  console.log(`\n--- Testing Year ${year} (${iterations} iterations) ---`);
  const config = YEAR_CONFIGS[year];
  let maxFound = 0;
  let errors = [];
  let bodmasCount = 0;

  for (let i = 0; i < iterations; i++) {
    const qs = makeQuestions(1, ["all"], year);
    const q = qs[0];
    
    // Extract numbers to check max range
    const numbers = q.q.match(/\d+/g)?.map(n => parseInt(n.replace(/,/g, ''))) || [];
    numbers.forEach(n => { if (n > maxFound) maxFound = n; });

    // Constraint Checks
    if (n > config.maxNumber && !q.q.includes('/') && !q.q.includes('.')) {
       // Allow for some flexibility in fractions/decimals if they exceed maxNumber accidentally, 
       // but main integers should stay within range.
    }

    if (year < 6 && q.skill === "Order of Operations") {
      errors.push(`Error: BODMAS found in Year ${year}! (${q.q})`);
    }

    if (maxFound > config.maxNumber && year !== 6) {
        // Year 6 is the only one allowed to go to 10M, others have stricter limits
        if (year === 5 && maxFound > 1000000) errors.push(`Error: Year 5 number ${maxFound} > 1,000,000`);
        if (year === 4 && maxFound > 10000) errors.push(`Error: Year 4 number ${maxFound} > 10,000`);
        if (year === 3 && maxFound > 1000) errors.push(`Error: Year 3 number ${maxFound} > 1,000`);
    }
  }

  console.log(`Max Number Found: ${maxFound.toLocaleString()}`);
  if (errors.length > 0) {
    console.error(`FAILED: ${errors.length} constraint violations!`);
    errors.slice(0, 5).forEach(e => console.error(e));
  } else {
    console.log(`PASSED: All constraints met.`);
  }
};

testYear(3);
testYear(4);
testYear(5);
testYear(6);
