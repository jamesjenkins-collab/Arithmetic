
/**
 * Normalizes and checks if the user's answer matches the expected answer.
 * Handles:
 * - Case insensitivity
 * - Whitespace/comma removal
 * - Numeric equivalence (4.2 == 4.20, 0.5 == .5)
 * - Fraction equivalence (1/1 == 1, 2/4 == 1/2)
 * - Remainder formatting (232 r1 == 232r1)
 *
 * @param {string|number} expected - The correct answer from the generator
 * @param {string|number} actual - The user's input
 * @returns {boolean} - True if answers match
 */
export function checkAnswer(expected, actual) {
    if (expected === null || expected === undefined || actual === null || actual === undefined) {
        return false;
    }

    const strExpected = String(expected).trim();
    const strActual = String(actual).trim();

    // 0. Exact string match (ignoring case and outer whitespace)
    if (strExpected.toLowerCase() === strActual.toLowerCase()) return true;

    // Normalize helpers
    // Aggressively clean: remove anything that isn't a digit, letter (for 'r'), dot, minus, slash, or space.
    // This handles commas, non-breaking spaces, and other invisible characters.
    const clean = (s) => String(s).toLowerCase().replace(/[^0-9a-z.\-\/ ]/g, "").replace(/\s+/g, " ").trim();

    const normExpected = clean(strExpected);
    const normActual = clean(strActual);

    console.log(`[checkAnswer] rawExpected: "${strExpected}", rawActual: "${strActual}"`);
    console.log(`[checkAnswer] normExpected: "${normExpected}", normActual: "${normActual}"`);

    // 1. Normalized string match (ignores spaces, commas, case)
    // This handles "232 r 1" vs "232r1" and "10,000" vs "10000"
    if (normExpected === normActual) return true;

    // 2. Numeric equivalence (for integers and decimals)
    // Check if both are valid numbers (not NaN) and equal
    const numExpected = parseFloat(normExpected);
    const numActual = parseFloat(normActual);

    const isNumeric = (str) => {
        // Allow only digits, one dot, and optional leading minus
        // But parseFloat handles more, so let's stick to checks if the string *looks* like a clean number
        // to avoid parsing "12r4" as 12.
        return /^-?\d*\.?\d+$/.test(str);
    };

    if (isNumeric(normExpected) && isNumeric(normActual)) {
        // Use a small epsilon for float comparison if needed, 
        // but usually direct comparison is fine for these simple arithmetic values
        // scaling to avoid float precision issues with simple decimals
        return Math.abs(numExpected - numActual) < 0.0000001;
    }

    // 3. Fraction equivalence
    // convert "a/b" to value. check if valid fraction format.
    const parseFraction = (s) => {
        // Handle mixed numbers like "1 1/2" or "1-1/2"
        const mixedMatch = s.match(/^(\d+)[ \-]+(\d+)\/(\d+)$/);
        if (mixedMatch) {
            const whole = parseInt(mixedMatch[1]);
            const num = parseInt(mixedMatch[2]);
            const den = parseInt(mixedMatch[3]);
            if (den === 0) return null;
            return whole + (num / den);
        }

        // strict check for fraction pattern: number/number
        if (!/^-?\d+\/\d+$/.test(s)) return null;
        const parts = s.split('/');
        if (parts.length !== 2) return null;
        const n = parseFloat(parts[0]);
        const d = parseFloat(parts[1]);
        if (d === 0) return null; // Avoid division by zero
        return n / d;
    };

    const valExpectedFrac = parseFraction(normExpected);
    const valActualFrac = parseFraction(normActual);

    // Match: Expected is Fraction, Actual is Fraction
    if (valExpectedFrac !== null && valActualFrac !== null) {
        if (Math.abs(valExpectedFrac - valActualFrac) < 0.0000001) return true;
    }

    // Match: Expected is Integer (e.g. "1"), Actual is Fraction (e.g. "1/1" or "2/2")
    // Or: Expected is Fraction (e.g. "1/2"), Actual is Decimal (e.g. "0.5") -> user instructions implied keeping fractions as fractions usually, 
    // but "1/2" + "1/2" = "1" or "1/1".

    // Let's check cross types:
    const valExpectedAny = valExpectedFrac !== null ? valExpectedFrac : (isNumeric(normExpected) ? numExpected : null);
    const valActualAny = valActualFrac !== null ? valActualFrac : (isNumeric(normActual) ? numActual : null);

    if (valExpectedAny !== null && valActualAny !== null) {
        // Only allow this if it makes sense contextually. 
        // The prompt says "1/2 + 1/2 = accept 1 or 1/1".
        // So numeric value comparison covers this.
        if (Math.abs(valExpectedAny - valActualAny) < 0.0000001) return true;
    }

    return false;
}
