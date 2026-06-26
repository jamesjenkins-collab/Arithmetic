
export const rint = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
export const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const comma = (n) => (typeof n === "number" ? n.toLocaleString("en-GB") : n);

export function round2(val) {
  if (typeof val !== "number") val = parseFloat(val);
  if (isNaN(val)) return val;
  const r = Math.round(val * 100) / 100;
  return comma(r);
}

export function simplify(num, den) {
  let g = (function gcd(a, b) {
    return b ? gcd(b, a % b) : a;
  })(Math.abs(num), Math.abs(den));
  return [num / g, den / g];
}

// --- Question generators ---
export const wrapFrac = (n, d) => `<span class="frac"><span class="top">${n}</span><span class="bottom">${d}</span></span>`;

export function qPlace(max = 1000) {
  // Year 3/4 style: 300 + ? + 9 = 349 or 3000 + 40 + ? = 3042
  const isY3 = max <= 1000;
  const isY4 = max <= 10000 && !isY3;
  
  const n = isY4 ? rint(1000, 9999) : rint(100, Math.min(max, 1000));
  const type = Math.random();
  
  if (type < 0.6) {
     const th = Math.floor(n / 1000) * 1000;
     const h = Math.floor((n % 1000) / 100) * 100;
     const t = Math.floor((n % 100) / 10) * 10;
     const u = n % 10;
     const missing = isY4 ? choice(["th", "h", "t", "u"]) : choice(["h", "t", "u"]);
     
     let parts = [];
     if (th > 0 || isY4) parts.push({val: th, tag: "th"});
     if (h > 0 || !isY4) parts.push({val: h, tag: "h"});
     if (t > 0) parts.push({val: t, tag: "t"});
     if (u > 0) parts.push({val: u, tag: "u"});
     
     const missPart = choice(parts);
     const qStr = parts.map(p => p === missPart ? "__" : comma(p.val)).join(" + ") + ` = ${comma(n)}`;

     
     return {
       q: qStr,
       skill: "Place value / partitioning",
       answer: missPart.val,
       stepByStep: `Partition ${n} into its place value parts: ${parts.map(p => p.val).join(" + ")}`
     };
  }

  const part = 10 ** rint(1, String(n).length - 1);
  const known = n - (n % part);
  const missing = n - known;
  return {
    q: `${comma(n)} = ${comma(known)} + __`,
    skill: "Place value / partitioning",
    answer: missing,
    stepByStep: `To find the missing number, subtract the known part from the total: ${comma(n)} - ${comma(known)} = ${comma(missing)}`
  };
}

export function qAddSub(max = 1000000) {
  const isY3 = max <= 1000;
  const isY4 = max <= 10000 && !isY3;
  
  // Year 4 Special: a + b + c or a - b - c
  if (isY4 && Math.random() < 0.25) {
    if (Math.random() < 0.7) {
      // 3-number addition (often multiples of 10 or small constants)
      const useMultiples = Math.random() < 0.5;
      const a = useMultiples ? choice([10, 20, 30, 40, 50, 60, 70, 80, 90]) : rint(10, 50);
      const b = useMultiples ? rint(2, 9) : rint(2, 20);
      const c = useMultiples ? b : rint(2, 20);
      return {
        q: `${comma(a)} + ${comma(b)} + ${comma(c)} =`,
        skill: "Addition/Subtraction",
        answer: a + b + c,
        stepByStep: `Add the first two: ${a} + ${b} = ${a + b}. Then add the third: ${a + b} + ${c} = ${a + b + c}`
      };
    } else {
      // 3rd-number subtraction (e.g. 45 - 9 - 9)
      const a = rint(30, 90);
      const b = rint(5, 15);
      const c = rint(5, 15);
      if (a - b - c > 0) {
        return {
          q: `${comma(a)} − ${comma(b)} − ${comma(c)} =`,
          skill: "Addition/Subtraction",
          answer: a - b - c,
          stepByStep: `Subtract the second: ${a} - ${b} = ${a - b}. Then subtract the third: ${a - b} - ${c} = ${a - b - c}`
        };
      }
    }
  }


  const a = rint(Math.min(100, max), max);
  const b = rint(10, Math.min(max, isY3 ? 999 : 9999));
  const op = choice(["+", "-"]);
  const isMissing = Math.random() < 0.3;

  if (op === "+") {
    const sum = a + b;
    if (isMissing && (isY3 || isY4)) {
      const qFirst = Math.random() < 0.5;
      return {
        q: qFirst ? `__ + ${comma(b)} = ${comma(sum)}` : `${comma(a)} + __ = ${comma(sum)}`,
        skill: "Addition/Subtraction",
        answer: qFirst ? a : b,
        stepByStep: `Subtract the known number from the total: ${comma(sum)} - ${comma(qFirst ? b : a)} = ${comma(qFirst ? a : b)}`
      };
    }
    return {
      q: `${comma(a)} + ${comma(b)} =`,
      skill: "Addition/Subtraction",
      answer: round2(sum),
      stepByStep: `Use column addition: Line up your digits. ${comma(a)} + ${comma(b)} = ${comma(sum)}`
    };
  } else {
    let big = Math.max(a, b),
      small = Math.min(a, b);
    const diff = big - small;
    if (isMissing && (isY3 || isY4)) {
      const qFirst = Math.random() < 0.5;
      return {
        q: qFirst ? `__ - ${comma(small)} = ${comma(diff)}` : `${comma(big)} - __ = ${comma(diff)}`,
        skill: "Addition/Subtraction",
        answer: qFirst ? big : small,
        stepByStep: qFirst ? `Add the two numbers together: ${comma(diff)} + ${comma(small)} = ${comma(big)}` : `Subtract the result from the starting number: ${comma(big)} - ${comma(diff)} = ${comma(small)}`
      };
    }
    return {
      q: `${comma(big)} - ${comma(small)} =`,
      skill: "Addition/Subtraction",
      answer: round2(diff),
      stepByStep: `Use column subtraction: Line up the numbers and subtract from right to left. Don't forget to exchange if needed! ${comma(big)} - ${comma(small)} = ${comma(diff)}`
    };
  }
}

export function qSquaresCubes(max = 1000) {
  // Year 5: 2^3 + 2^2 or 5^2 + 10
  const type = Math.random();
  if (type < 0.5) {
     const n1 = choice([2, 3, 4, 5, 10]);
     const p1 = choice([2, 3]);
     const n2 = choice([2, 3, 4, 5, 10]);
     const p2 = choice([2, 3]);
     const val1 = Math.pow(n1, p1);
     const val2 = Math.pow(n2, p2);
     return {
       q: `${n1}<sup>${p1}</sup> + ${n2}<sup>${p2}</sup> =`,
       skill: "Squares and Cubes",
       answer: val1 + val2,
       stepByStep: `${n1}<sup>${p1}</sup> = ${val1}. ${n2}<sup>${p2}</sup> = ${val2}. ${val1} + ${val2} = ${val1 + val2}`
     };
  } else {
     const n1 = choice([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
     const val1 = n1 * n1;
     const n2 = rint(5, 50);
     return {
       q: `${n1}<sup>2</sup> + ${n2} =`,
       skill: "Squares and Cubes",
       answer: val1 + n2,
       stepByStep: `${n1}<sup>2</sup> = ${val1}. ${val1} + ${n2} = ${val1 + n2}`
     };
  }
}


export function qMultThree(max = 10000) {
  // Year 4: a x b x c
  const a = rint(2, 9), b = rint(2, 5), c = rint(2, 5);
  return {
    q: `${a} × ${b} × ${c} =`,
    skill: "Multiplication (three numbers)",
    answer: a * b * c,
    stepByStep: `Multiply the first two: ${a} × ${b} = ${a * b}. Then multiply by the third: ${a * b} × ${c} = ${a * b * c}`
  };
}

export function qMultShort(max = 1000) {
  const isY3 = max <= 1000;
  const isY4 = max <= 10000 && !isY3;
  
  const a = isY3 ? rint(10, 99) : isY4 ? rint(100, 999) : rint(Math.min(100, max), Math.min(max, 9999));
  const b = isY3 ? choice([2, 3, 4, 5, 8]) : rint(2, 12);

  return {
    q: `${comma(a)} × ${b} =`,
    skill: "Multiplication (short)",
    answer: round2(a * b),
    stepByStep: `Multiply each digit of ${a} by ${b}: 
    ${a % 10} × ${b} = ${(a % 10) * b}
    ${Math.floor((a % 100) / 10) * 10} × ${b} = ${Math.floor((a % 100) / 10) * 10 * b}
    ${a >= 100 ? `${Math.floor((a % 1000) / 100) * 100} × ${b} = ${Math.floor((a % 1000) / 100) * 100 * b}` : ''}
    ${a >= 1000 ? `${Math.floor(a / 1000) * 1000} × ${b} = ${Math.floor(a / 1000) * 1000 * b}` : ''}
    Total = ${a * b}`
  };
}
export function qMultLong(max = 1000000) {
  const isY5 = max <= 1000000 && max > 10000;
  const a = isY5 ? rint(11, 99) : rint(Math.min(1000, max), Math.min(max, 9999)),
    b = rint(11, 99);

  return {
    q: `${comma(a)} × ${b} =`,
    skill: "Multiplication (long)",
    answer: round2(a * b),
  };
}
export function qDivShort(max = 1000) {
  const isY3 = max <= 1000;
  const isY4 = max <= 10000 && !isY3;
  
  const b = choice(isY3 ? [2, 3, 4, 5, 8, 10] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  const a = isY3 ? b * rint(1, 12) : isY4 ? b * rint(1, 12) : b * rint(10, Math.floor(Math.min(max, 9999) / b));
  
  if ((isY3 || (isY4 && Math.random() < 0.3)) && Math.random() < 0.4) {
    const type = Math.random();
    if (type < 0.5) {
      // ? / b = ans
      return {
        q: `__ ÷ ${b} = ${comma(a / b)}`,
        skill: "Division (short)",
        answer: a,
        stepByStep: `Use multiplication to find the missing number: ${comma(a / b)} × ${b} = ${comma(a)}`
      };
    } else {
      // a / ? = ans
      return {
        q: `${comma(a)} ÷ __ = ${comma(a / b)}`,
        skill: "Division (short)",
        answer: b,
        stepByStep: `How many ${comma(a / b)}s go into ${comma(a)}? ${comma(a)} ÷ ${comma(a / b)} = ${b}`
      };
    }
  }

  return {
    q: `${comma(a)} ÷ ${b} =`,
    skill: "Division (short)",
    answer: round2(a / b),
  };
}
export function qDivLong(max = 10000000) {
  const b = rint(11, 99);
  const limit = Math.min(max, 9999);
  const q = rint(Math.floor(100 / b), Math.floor(limit / b));
  const a = q * b; // Ensure no remainders
  
  return {
    q: `${comma(a)} ÷ ${b} =`,
    skill: "Division (long)",
    answer: comma(q),
    stepByStep: `1. How many ${b}s in ${a}? 2. ${a} ÷ ${b} = ${q} exactly.`
  };
}
export function qEquations(max = 1000) {
  const isY3 = max <= 1000;
  if (isY3) {
    // Y3: Missing number multiplication/division tables (e.g. 8 * ? = 56)
    const b = choice([2, 3, 4, 5, 8, 10]);
    const a = rint(1, 12);
    const prod = a * b;
    const qFirst = Math.random() < 0.5;
    return {
      q: qFirst ? `__ × ${b} = ${comma(prod)}` : `${b} × __ = ${comma(prod)}`,
      skill: "Missing number / inverse",
      answer: a,
      stepByStep: `Think of your ${b} times table: ${a} × ${b} = ${comma(prod)}`
    };
  }
  const limit = Math.min(max, 9999); // missing number only up to 4 digits
  const b = rint(10, Math.floor(limit / 2));
  const a = rint(10, Math.floor(limit / 2));
  const sum = a + b;
  
  return {
    q: `${comma(a)} + __ = ${comma(sum)}`,
    skill: "Missing number / inverse",
    answer: comma(b),
    stepByStep: `To find the missing number, subtract: ${comma(sum)} - ${comma(a)} = ${comma(b)}`
  };
}

export function qScale10s(max = 1000000) {
  const n = rint(1, Math.min(max, 1000000)),
    f = choice([10, 100, 1000]);

  const dir = choice(["×", "÷"]);
  let ans = dir === "×" ? n * f : n / f;
  
  // Cap answer at 1,000,000
  if (dir === "×" && ans > 1000000) {
    return qScale10s(max);
  }

  return {
    q: `${comma(n)} ${dir} ${comma(f)} =`,
    skill: "× / ÷ 10,100,1000",
    answer: dir === "×" ? comma(ans) : ans, 
    stepByStep: `Move the digits ${f === 10 ? 'one' : f === 100 ? 'two' : 'three'} space(s) to the ${dir === "×" ? 'left' : 'right'}.`
  };
}

export function qFracAddSub(max = 1000) {
  const isY3 = max <= 1000;
  const typeSelection = Math.random();
  const op = choice(["+", "-"]);
  let n1, d1, n2, d2;

  // 1. SELECT FRACTION TYPES
  if (isY3) {
    // Year 3: Always same denominator
    d1 = d2 = choice([2, 3, 4, 5, 8, 10]);
    n1 = rint(1, d1 - 1);
    n2 = rint(1, d1 - 1);
  } else if (typeSelection < 0.15 && op === "-") {
    // Special Case: Whole Number - Fraction (e.g. 1 - 3/8)
    d1 = 1; n1 = choice([1, 2]); // Usually 1 or 2
    d2 = choice([2, 3, 4, 5, 8, 10]);
    n2 = rint(1, d2 - 1);
  } else if (typeSelection < 0.35) {
    // Type A: Same Denominators (e.g., 2/7 + 5/7)
    d1 = d2 = choice([3, 4, 5, 7, 8, 9, 10]);
    n1 = rint(1, d1 - 1);
    n2 = rint(1, d1 - 1);
  } else if (typeSelection < 0.60) {
    // Type B: Direct Multiples (e.g., 1/5 + 3/10)
    d1 = choice([2, 3, 4, 5, 6, 7]);
    d2 = d1 * choice([2, 3]);
    n1 = rint(1, d1 - 1);
    n2 = rint(1, d2 - 1);
    if (Math.random() > 0.5) [n1, d1, n2, d2] = [n2, d2, n1, d1];
  } else if (typeSelection < 0.75) {
    // Type C: Common Multiples (e.g., 1/6 + 1/4)
    [d1, d2] = choice([[6, 4], [3, 4], [2, 3], [5, 4], [2, 5], [6, 8]]);
    n1 = rint(1, d1 - 1);
    n2 = rint(1, d2 - 1);
  } else {
    // Type D: Mixed Numbers (e.g., 1 1/4 - 3/8)
    d1 = choice([2, 3, 4, 5, 8]);
    d2 = choice([d1, d1 * 2, 4, 5, 10]);
    n1 = d1 * rint(1, 2) + rint(1, d1 - 1);
    n2 = rint(1, d2 - 1);
    // 50% chance the second one is mixed instead
    if (Math.random() > 0.5) [n1, d1, n2, d2] = [n2, d2, n1, d1];

    // Forced Regrouping for subtraction in Mixed Number case
    if (op === "-" && Math.random() < 0.5) {
      d1 = choice([2, 3, 4]); d2 = d1 * 2;
      n2 = choice([3, 5]);
      n1 = d1 + 1;
      if ((n1 % d1) / d1 >= n2 / d2) n1 = d1 + 1;
    }
  }

  // 2. SAFETY CHECK: No negative subtraction
  if (op === "-" && (n1 / d1 < n2 / d2)) [n1, d1, n2, d2] = [n2, d2, n1, d1];

  const format = (n, d) => {
    if (d === 1) return `${n}`;
    if (n < d) return wrapFrac(n, d);
    const w = Math.floor(n / d);
    const rem = n % d;
    return rem === 0 ? `${w}` : `${w} ${wrapFrac(rem, d)}`;
  };

  const qStr = `${format(n1, d1)} ${op} ${format(n2, d2)} =`;

  // 3. CALCULATE ANSWER
  const commonDen = (d1 * d2) / (function gcd(a, b) { return b ? gcd(b, a % b) : a; })(d1, d2);
  const v1 = n1 * (commonDen / d1);
  const v2 = n2 * (commonDen / d2);
  const ansNum = op === "+" ? v1 + v2 : v1 - v2;
  const [sn, sd] = simplify(ansNum, commonDen);

  // 4. STEP-BY-STEP GUIDANCE
  let help = "";
  if (d1 === d2) {
    help = `Since denominators are both ${d1}, just ${op === "+" ? "add" : "subtract"} the tops: ${n1} ${op} ${n2} = ${ansNum}. Result: ${ansNum}/${d1}`;
  } else if (op === "-" && (n1 > d1) && (n1 % d1) / d1 < n2 / d2) {
    help = `TRICKY REGROUPING! 
    1. Convert ${format(n1, d1)} to improper: ${n1}/${d1}.
    2. Find common denominator (${commonDen}): ${v1}/${commonDen}.
    3. Subtract ${v1}/${commonDen} - ${v2}/${commonDen} = ${ansNum}/${commonDen}.`;
  } else if (d1 === 1) {
    help = `1. Turn the whole number into a fraction: ${n1}/1 becomes ${d2 * n1}/${d2}.
    2. Now subtract: ${d2 * n1}/${d2} - ${n2}/${d2} = ${ansNum}/${d2}.`;
  } else {
    help = `1. Find a common denominator: ${commonDen}.
    2. Convert fractions: ${v1}/${commonDen} ${op} ${v2}/${commonDen}.
    3. ${op === "+" ? "Add" : "Subtract"} the tops: ${v1} ${op} ${v2} = ${ansNum}.`;
  }


  return {
    q: qStr,
    skill: "Fractions add/subtract",
    answer: ansNum === 0 ? "0" : (ansNum % commonDen === 0 ? `${ansNum / commonDen}` : `${ansNum}/${commonDen}`),
    stepByStep: help
  };
}

export function qFracXFrac() {
  const d1 = choice([2, 3, 4, 5, 6, 8, 9, 10]);
  const d2 = choice([2, 3, 4, 5, 6, 8, 9, 10]);
  const n1 = rint(1, d1 - 1);
  const n2 = rint(1, d2 - 1);
  const resNum = n1 * n2;
  const resDen = d1 * d2;
  return {
    q: `${wrapFrac(n1, d1)} × ${wrapFrac(n2, d2)} =`,
    skill: "Fractions multiply",
    answer: resNum % resDen === 0 ? `${resNum / resDen}` : `${resNum}/${resDen}`,
    stepByStep: `Simply multiply across:
    Tops: ${n1} × ${n2} = ${n1 * n2}
    Bottoms: ${d1} × ${d2} = ${d1 * d2}
    Result: ${n1 * n2}/${d1 * d2}`
  };
}

export function qFracDivInt() {
  const isFastTrack = Math.random() < 0.5;
  let n, d, k;

  if (isFastTrack) {
    // Numerator is a multiple of k (e.g., 4/9 ÷ 2)
    k = choice([2, 3, 4, 5]);
    const numMult = choice([1, 2, 3]);
    n = k * numMult;
    d = choice([2, 3, 4, 5, 7, 8, 9, 10]);
    while (n >= d) { d = rint(n + 1, n + 20); }
  } else {
    // Normal case (e.g., 1/3 ÷ 2)
    d = choice([2, 3, 4, 5, 6, 8, 10]);
    n = rint(1, d - 1);
    k = rint(2, 5);
  }

  const resNum = n;
  const resDen = d * k;

  let help = "";
  if (n % k === 0) {
    help = `FAST TRACK TRICK! 
    Since ${n} is a multiple of ${k}, just divide the top:
    ${n} ÷ ${k} = ${n / k}. 
    Keep the denominator: ${d}.
    Result: ${n / k}/${d}`;
  } else {
    help = `Standard Method:
    1. Keep the top: ${n}.
    2. Multiply the bottom by the integer: ${d} × ${k} = ${d * k}. 
    Result: ${n}/${d * k}`;
  }

  return {
    q: `${wrapFrac(n, d)} ÷ ${k} =`,
    skill: "Fractions divide",
    answer: resNum % resDen === 0 ? `${resNum / resDen}` : `${resNum}/${resDen}`,
    stepByStep: help
  };
}

export function qMixedMultInt() {
  // Year 5: 1 1/3 x 2
  const d = choice([3, 4, 5]);
  const n = rint(1, d - 1);
  const w = rint(1, 2);
  const k = rint(2, 4);
  
  // (w + n/d) * k = w*k + (n*k)/d
  const totalN = (w * d + n) * k;
  const sn = totalN;
  const sd = d;
  
  const formatMixed = (nn, dd) => {
    const ww = Math.floor(nn / dd);
    const rr = nn % dd;
    return rr === 0 ? `${ww}` : `${ww} ${rr}/${dd}`;
  };

  return {
    q: `${w} ${wrapFrac(n, d)} × ${k} =`,
    skill: "Fractions × integer",
    answer: formatMixed(sn, sd),
    stepByStep: `1. Convert to improper: ${w} ${n}/${d} = ${(w * d + n)}/${d}.
    2. Multiply by ${k}: ${(w * d + n)}/${d} × ${k} = ${(w * d + n) * k}/${d}.
    3. Convert back: ${formatMixed(sn, sd)}`
  };
}

export function qFracXDivInt(max = 1000000) {
  const isY5 = max <= 1000000 && max > 10000;
  const opSelection = Math.random();
  if (opSelection < 0.4 && isY5) {
    return qMixedMultInt();
  }
  if (opSelection < 0.7) {
    const d = choice([2, 3, 4, 5, 6, 8, 10]);
    const n = rint(1, d - 1);
    const isBig = Math.random() < 0.3;
    const k = isBig ? choice([100, 200, 400, 500, 800, 1000]) : rint(2, 12);
    const [sn, sd] = simplify(n * k, d);
    const qFirst = Math.random() < 0.5;
    const qStr = qFirst ? `${wrapFrac(n, d)} × ${comma(k)} =` : `${comma(k)} × ${wrapFrac(n, d)} =`;
    const ansStr = sn % sd === 0 ? comma(sn / sd) : `${sn}/${sd}`;
    return {
      q: qStr,
      skill: "Fractions ×/÷ integer",
      answer: (n * k) % d === 0 ? comma((n * k) / d) : `${n * k}/${d}`,
      stepByStep: `Tip: Imagine ${k} is ${k}/1. Multiply the tops: ${n} × ${k} = ${n * k}. Multiply the bottoms: ${d} × 1 = ${d}.`
    };
  } else {
    return qFracDivInt();
  }
}

export function qFracOf(max = 1000) {

  const isY3 = max <= 1000;
  const d = isY3 ? choice([2, 3, 4, 5, 8, 10]) : choice([2, 3, 4, 5, 6, 8, 10]);
  const n = isY3 ? (Math.random() < 0.7 ? 1 : rint(2, d - 1)) : rint(1, d - 1);
  
  const mult = isY3 ? rint(1, 12) : (Math.random() < 0.4 ? choice([10, 20, 25, 50, 100, 200, 250]) : rint(2, 30));
  const amt = d * mult;
  const ans = (n / d) * amt;
  return {
    q: `${wrapFrac(n, d)} of ${comma(amt)} =`,
    skill: "Fraction of amount",
    answer: comma(ans),
    stepByStep: `1. Divide by the bottom: ${comma(amt)} ÷ ${d} = ${comma(amt / d)}
    2. Multiply by the top: ${comma(amt / d)} × ${n} = ${comma(ans)}`
  };
}

export function qDecOps(max = 10000) {
  const isY4 = max <= 10000 && max > 1000;
  const isY5 = max <= 1000000 && max > 10000;
  
  let a, b;
  if (isY5) {
     // Year 5 Special: Different DP (e.g. 16.3 + 1.87)
     const type = Math.random();
     if (type < 0.6) {
        a = (rint(10, 50) + Math.random()).toFixed(1);
        b = (rint(1, 9) + Math.random()).toFixed(2);
     } else {
        a = (rint(100, 999) / 100).toFixed(2);
        b = (rint(100, 999) / 10).toFixed(1);
     }
  } else {
     const aRate = isY4 ? 999 : Math.min(max, 10000);
     a = (rint(100, aRate) / 100).toFixed(rint(1, 2));
     b = (rint(100, aRate) / 100).toFixed(parseFloat(a).toString().split('.')[1]?.length || 1);
  }

  const op = choice(["+", "-"]);
  if (op === "+") {
    const ans = parseFloat(a) + parseFloat(b);
    return {
      q: `${a} + ${b} =`,
      skill: "Decimals +/−",
      answer: ans.toString().includes('.') ? round2(ans) : ans,
      stepByStep: `Align the decimal points: 
      ${a}
    + ${b}
    -------
      ${(parseFloat(a) + parseFloat(b)).toFixed(2)}`
    };
  } else {
    let big = Math.max(parseFloat(a), parseFloat(b)),
      small = Math.min(parseFloat(a), parseFloat(b));
    const ans = big - small;
    return {
      q: `${big.toFixed(big.toString().split('.')[1]?.length || 1)} - ${small.toFixed(small.toString().split('.')[1]?.length || 1)} =`,
      skill: "Decimals +/−",
      answer: ans.toString().includes('.') ? round2(ans) : ans,
    };
  }
}

export function qDecTimesInt(max = 1000) {
  const a = (rint(1, Math.min(max, 999)) / 10).toFixed(1);
  const b = rint(2, Math.min(20, Math.floor(max / parseFloat(a))));

  return {
    q: `${a} × ${b} =`,
    skill: "Decimals × integer",
    answer: round2(parseFloat(a) * b),
  };
}
export function qFDP(max = 100) {
  const type = choice(["f2p", "p2d", "d2f"]);

  if (type === "f2p") {
    const f = choice([
      [1, 2],
      [3, 4],
      [1, 5],
      [2, 5],
    ]);
    return {
      q: `${f[0]}/${f[1]} = ____%`,
      skill: "F→D→%",
      answer: `${round2((f[0] / f[1]) * 100)}%`,
    };
  } else if (type === "p2d") {

    const p = choice([10, 25, 50, 75]);
    return {
      q: `${p}% = ____ as a decimal`,
      skill: "F→D→%",
      answer: (p / 100).toString(),
    };
  } else if (type === "d2p") {
    const d = choice([0.03, 0.07, 0.15, 0.25, 0.5, 0.7, 0.99]);
    return {
      q: `${d} = ____ %`,
      skill: "F→D→%",
      answer: `${Math.round(d * 100)}%`,
    };
  } else {
    const d = choice([0.25, 0.5, 0.75, 0.2, 0.4]);
    return {
      q: `${d} = ____ as a fraction`,
      skill: "F→D→%",
      answer:
        d === 0.25
          ? "1/4"
          : d === 0.5
            ? "1/2"
            : d === 0.75
              ? "3/4"
              : d === 0.2
                ? "1/5"
                : "2/5",
    };
  }
}
export function qPercent(max = 10000000) {
  // Percentages based on SATs 2016-2025 analysis
  // Common: 15% (very common), 10%, 20%, 5%, 7%, 2%, 35%, 45%, 65%, 95%
  const pType = Math.random();
  let p;
  if (pType < 0.35) {
    p = 15; // 35% chance of 15%
  } else if (pType < 0.55) {
    p = choice([10, 20]); // 20% chance of 10 or 20
  } else if (pType < 0.75) {
    p = choice([5, 35, 45, 65, 95]); // 20% chance of multiples of 5
  } else if (pType < 0.9) {
    p = choice([2, 7, 3, 4, 6, 8, 9]); // 15% chance of single digits
  } else {
    p = rint(1, 99); // 10% chance of any other
  }

  // Numbers (n) usually end in 0 or 00
  const nType = Math.random();
  let n;
  if (nType < 0.6) {
    // Multiples of 100 or 1000 (e.g. 400, 1500, 3000)
    const options = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1200, 1500, 1800, 2000, 2300, 3000, 3400, 4000, 8400].filter(o => o <= max);
    n = options.length > 0 ? choice(options) : rint(10, max);
  } else {
    // Multiples of 20 or 10 (e.g. 420, 460, 540, 860)
    n = rint(1, Math.floor(max / 10)) * 10;
  }


  const ans = (p / 100) * n;

  // Create a step-by-step guide
  let steps = "";
  if (p === 10) {
    steps = `To find 10% of ${comma(n)}, simply divide by 10: ${comma(n)} ÷ 10 = ${comma(ans)}`;
  } else if (p === 5) {
    steps = `Find 10% first: ${comma(n)} ÷ 10 = ${comma(n / 10)}. Then halve it for 5%: ${comma(n / 10)} ÷ 2 = ${comma(ans)}`;
  } else if (p === 15) {
    const ten = n / 10;
    const five = ten / 2;
    steps = `Find 10%: ${comma(n)} ÷ 10 = ${comma(ten)}. Find 5%: ${comma(ten)} ÷ 2 = ${comma(five)}. Add them: ${comma(ten)} + ${comma(five)} = ${comma(ans)}`;
  } else if (p === 20) {
    steps = `Find 10%: ${comma(n)} ÷ 10 = ${comma(n / 10)}. Double it for 20%: ${comma(n / 10)} × 2 = ${comma(ans)}`;
  } else {
    steps = `Calculate 1% first: ${comma(n)} ÷ 100 = ${comma(n / 100)}. Then multiply by ${p}: ${comma(n / 100)} × ${p} = ${comma(ans)}`;
  }

  return {
    q: `${p}% of ${comma(n)} =`,
    skill: "Percent of amount",
    answer: round2(ans),
    stepByStep: steps
  };
}
export function qBodmas(max = 100) {
  const a = rint(2, 10), b = rint(2, 10), c = rint(2, 10), d = choice([2, 5, 10, 20, 50, 100]);
  
  const templates = [
    // 2-number ops with priority
    { disp: `${a}² + ${b}`, calc: `${a*a} + ${b}` },
    { disp: `${d} - ${a} × ${b}`, calc: `${d} - ${a*b}` },
    { disp: `${d} + ${a} × ${b}`, calc: `${d} + ${a*b}` },
    { disp: `${d} + (${a} × ${b})`, calc: `${d} + ${a*b}` },
    { disp: `(${d} - ${a}) × ${b}`, calc: `(${d} - ${a}) * ${b}` },
    
    // 3-number ops
    { disp: `(${a}² + ${b}) - ${c}`, calc: `${a*a + b} - ${c}` },
    { disp: `${d} ÷ (${a} + ${b})`, calc: `${d} / (${a+b})` },
    { disp: `(${d} + ${a}) ÷ ${b}`, calc: `(${d}+${a}) / ${b}` },
    { disp: `${a}² - ${b} × ${c}`, calc: `${a*a} - ${b*c}` },
    { disp: `${d} - ${a}² ÷ ${b}`, calc: `${d} - (${a*a}/${b})` },
    { disp: `${a} × ${b} + ${c} × ${b}`, calc: `${a*b} + ${c*b}` }
  ];
  
  const t = choice(templates);
  // Function constructor for safe calculation of controlled numeric strings
  const ans = Function('"use strict";return (' + t.calc + ')')();

  if (ans < 0 || !Number.isInteger(ans) || ans > 1000) {
    return qBodmas(max);
  }

  return {
    q: t.disp,
    skill: "Order of Operations",
    answer: round2(ans),
    stepByStep: `1. Do Brackets/Indices first. 2. Then Multiplication/Division. 3. Finally Addition/Subtraction.`
  };
}


export const BANK = {
  place: [qPlace],
  addsub: [qAddSub],
  mult_short: [qMultShort],
  mult_long: [qMultLong],
  div_short: [qDivShort],
  div_long: [qDivLong],
  equations: [qEquations],
  scale10s: [qScale10s],
  frac_addsub: [qFracAddSub],
  frac_xfrac: [qFracXFrac],
  frac_div_int: [qFracDivInt],
  frac_xdiv_int: [qFracXDivInt],
  frac_of: [qFracOf],
  dec_ops: [qDecOps],
  dec_times_int: [qDecTimesInt],
  fdp: [qFDP],
  percent: [qPercent],
  bodmas: [qBodmas],
  mult_three: [qMultThree],
  squares_cubes: [qSquaresCubes],
};



export function makePaper(max = 10000000) {
  let qs = [];
  qs.push(qPlace(max), qScale10s(max));
  qs.push(qAddSub(max), qAddSub(max));
  qs.push(qMultShort(max), qDivShort(max));
  qs.push(qFracAddSub(max), qFracXFrac(max), qFracOf(max), qFracXDivInt(max), qFracAddSub(max), qFracOf(max));
  qs.push(qDecOps(max), qDecTimesInt(max), qDecOps(max));
  qs.push(qPercent(max), qPercent(max), qFDP(max));
  qs.push(qMultLong(max), qDivLong(max));
  qs.push(qEquations(max), qBodmas(max), qBodmas(max));
  const pool = [
    qAddSub,
    qFracAddSub,
    qFracOf,
    qPercent,
    qDecOps,
    qMultShort,
    qDivShort,
  ];
  while (qs.length < 36) {
    qs.push(choice(pool)(max));
  }
  return qs;
}


export const YEAR_CONFIGS = {
  3: {
    maxNumber: 1000,
    skills: ["place", "addsub", "mult_short", "div_short", "equations", "frac_addsub", "frac_of"],
    weights: { 
      place: 2, 
      addsub: 6, 
      mult_short: 3, 
      div_short: 2, 
      equations: 3, 
      frac_addsub: 2, 
      frac_of: 2 
    }
  },

  4: {
    maxNumber: 10000,
    skills: ["place", "addsub", "mult_short", "mult_three", "div_short", "equations", "frac_addsub", "dec_ops"],
    weights: { 
      place: 2, 
      addsub: 5, 
      mult_short: 4, 
      mult_three: 2, 
      div_short: 3, 
      equations: 2, 
      frac_addsub: 2, 
      dec_ops: 1 
    }
  },

  5: {
    maxNumber: 1000000,
    skills: ["place", "addsub", "mult_short", "mult_long", "div_short", "div_long", "scale10s", "equations", "frac_addsub", "frac_of", "frac_xdiv_int", "dec_ops", "dec_times_int", "percent", "fdp", "squares_cubes"],
    weights: { 
      place: 1, 
      addsub: 3, 
      mult_short: 1, 
      mult_long: 2, 
      div_short: 1, 
      div_long: 1, 
      scale10s: 1, 
      equations: 1, 
      frac_addsub: 3, 
      frac_of: 2, 
      frac_xdiv_int: 2, 
      dec_ops: 3, 
      dec_times_int: 1, 
      percent: 2, 
      fdp: 1,
      squares_cubes: 2
    }


  },

  6: {
    maxNumber: 10000000,
    skills: ["all"], // Standard SATs Mix
    weights: {
      addsub: 3, mult_short: 2, mult_long: 1, div_short: 2, div_long: 1,
      frac_addsub: 2, frac_xfrac: 1, frac_div_int: 2, frac_xdiv_int: 1, frac_of: 2, dec_ops: 2, dec_times_int: 1,
      percent: 2, fdp: 1, scale10s: 1, equations: 1, bodmas: 1, place: 1
    }
  }
};

export function makeQuestions(count, selectedSkills, yearGroup = 6) {
  const config = YEAR_CONFIGS[yearGroup] || YEAR_CONFIGS[6];
  const max = config.maxNumber;

  // Local helper to inject maxNumber into generators that need it
  const wrapGenerator = (gen) => {
    return () => gen(max);
  };

  // If no skills selected or 'all' is selected:
  if (!selectedSkills || selectedSkills.length === 0 || selectedSkills.includes("all")) {
    const weights = config.weights;
    const keys = Object.keys(weights);
    const total = Object.values(weights).reduce((a, b) => a + b, 0);

    const pickWeighted = () => {
      let r = Math.random() * total;
      for (let k of keys) {
        r -= weights[k];
        if (r <= 0) return k;
      }
      return keys[0];
    };

    let qs = [];
    for (let i = 0; i < count; i++) {
      const skill = pickWeighted();
      const generator = choice(BANK[skill]);
      qs.push(generator(max));
    }
    return qs;
  }

  if (selectedSkills.includes("paper")) return makePaper(max);

  const gens = selectedSkills.flatMap((s) => BANK[s] || []);
  let qs = [];
  if (gens.length === 0) return []; // Fallback
  for (let i = 0; i < count; i++) {
    qs.push(choice(gens)(max));
  }
  return qs;
}

