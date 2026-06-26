
// Mocking helpers from generators.js
const rint = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];
const comma = (n) => (typeof n === "number" ? n.toLocaleString("en-GB") : n);

function round2(val) {
    if (typeof val !== "number") val = parseFloat(val);
    if (isNaN(val)) return val;
    const r = Math.round(val * 100) / 100;
    return comma(r);
}

// Validation logic from validation.js
function checkAnswer(expected, actual) {
    if (expected === null || expected === undefined || actual === null || actual === undefined) {
        return false;
    }

    const strExpected = String(expected).trim();
    const strActual = String(actual).trim();

    console.log(`Checking: Expected="${strExpected}" vs Actual="${strActual}"`);

    // 0. Exact string match (ignoring case and outer whitespace)
    if (strExpected.toLowerCase() === strActual.toLowerCase()) return true;

    // Normalize helpers
    // Aggressively clean: remove anything that isn't a digit, letter (for 'r'), dot, minus, or slash.
    const clean = (s) => String(s).toLowerCase().replace(/[^0-9a-z.\-\/]/g, "");

    const normExpected = clean(strExpected);
    const normActual = clean(strActual);

    console.log(`Normalized: Expected="${normExpected}" vs Actual="${normActual}"`);

    // 1. Normalized string match (ignores spaces, commas, case)
    if (normExpected === normActual) return true;

    // 2. Numeric equivalence
    const numExpected = parseFloat(normExpected);
    const numActual = parseFloat(normActual);

    const isNumeric = (str) => {
        return /^-?\d*\.?\d+$/.test(str);
    };

    if (isNumeric(normExpected) && isNumeric(normActual)) {
        if (Math.abs(numExpected - numActual) < 0.0000001) return true;
    }

    // 3. Fraction equivalence
    const parseFraction = (s) => {
        if (!/^-?\d+\/\d+$/.test(s)) return null;
        const parts = s.split('/');
        if (parts.length !== 2) return null;
        const n = parseFloat(parts[0]);
        const d = parseFloat(parts[1]);
        if (d === 0) return null;
        return n / d;
    };

    const valExpectedFrac = parseFraction(normExpected);
    const valActualFrac = parseFraction(normActual);

    if (valExpectedFrac !== null && valActualFrac !== null) {
        if (Math.abs(valExpectedFrac - valActualFrac) < 0.0000001) return true;
    }

    const valExpectedAny = valExpectedFrac !== null ? valExpectedFrac : (isNumeric(normExpected) ? numExpected : null);
    const valActualAny = valActualFrac !== null ? valActualFrac : (isNumeric(normActual) ? numActual : null);

    if (valExpectedAny !== null && valActualAny !== null) {
        if (Math.abs(valExpectedAny - valActualAny) < 0.0000001) return true;
    }

    return false;
}

// Test Cases
const cases = [
    { name: "Comma Addition", expected: "51,520", actual: "51,520" },
    { name: "Comma Addition 2", expected: "51,520", actual: "51520" },
    { name: "Fraction of", expected: "38", actual: "38" }, // 2/6 of 114
    { name: "Decimal Div", expected: 71.96, actual: "71.96" },
    { name: "Zero result", expected: "0", actual: "0" },
    { name: "Zero result 2", expected: 0, actual: "0" },
    { name: "Comma Multiplication", expected: "3,696", actual: "3,696" },
    { name: "Mixed Spacing", expected: "12345", actual: "12 345" },
    { name: "Non-breaking Space", expected: "12345", actual: "12\u00A0345" }, // NBSP
    { name: "Thin Space", expected: "12345", actual: "12\u2009345" }       // Thin space
];

let failed = false;
cases.forEach(c => {
    const result = checkAnswer(c.expected, c.actual);
    console.log(`Case: ${c.name} -> ${result ? "PASS" : "FAIL"}`);
    if (!result) failed = true;
});

// Check generators precision
console.log("Checking math precision:");
const fracVal = (2 / 6) * 114;
console.log(`(2/6)*114 = ${fracVal}`);
console.log(`round2((2/6)*114) = "${round2(fracVal)}"`);

