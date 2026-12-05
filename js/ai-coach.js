export function detectLanguage(text, fallbackLang = "Python") {
  if (/\bdef\s+\w+\s*\(|\belif\b|indentationerror|traceback|\brange\s*\(/i.test(text)) return "Python";
  if (/\bpublic\s+(class|static\s+void\s+main)\b|System\.out\.print|\bArrayList\b/.test(text)) return "Java";
  if (/#include\s*<[\w.]+>|\bstd::(cout|cin|vector)\b|\busing\s+namespace\s+std\b/.test(text)) return "C/C++";
  if (/<\/?[a-z][\s\S]*>/i.test(text) && !/\b(const|let|var|function)\b/.test(text)) return "HTML";
  if (/\{[\s\S]*:[\s\S]*;\s*\}/.test(text) && !/\b(function|let|const|int\s+main)\b/.test(text)) return "CSS";
  if (/\b(const|let|var)\s+\w+|\bfunction\s+\w+\s*\(|console\.log|===/.test(text)) return "JavaScript";
  return fallbackLang;
}

export function buildLocalCoachResponse(mode, inputText, lang) {
  const lower = inputText.toLowerCase();
  const firstLine =
    inputText
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#") && !l.startsWith("//") && !l.startsWith("/*")) || "your snippet";

  const shortExcerpt = firstLine.length > 58 ? `${firstLine.slice(0, 58)}…` : firstLine;

  if (mode === "socratic") {
    let probe = "Which variable, selector, or condition changes first, and how can you verify its value midway?";
    if (/for\s*\(|for\s+\w+\s+in|while\s*\(/.test(inputText)) {
      probe = "Trace the exact value of your loop index on iteration 1 and on the final iteration—does it stay inside valid bounds?";
    } else if (/if\s*\(|if\s+/.test(inputText)) {
      probe = "What exact boolean value does your condition evaluate to, and are you comparing values or mutating state?";
    }
    return {
      one: `Socratic Check (${lang}): Before modifying syntax around "${shortExcerpt}", what exact output or layout do you expect for the simplest valid input?`,
      two: `Deeper Probe: ${probe}`,
      three: `Your Prediction: Write your expected result in one sentence, run a minimal 2-step test, and note the exact line where reality diverges.`,
    };
  }

  if (mode === "bug") {
    let one = `${lang} diagnostic focused on "${shortExcerpt}". Check operator intent, boundary conditions, or block structure before editing.`;
    let two = `Pinpoint the exact expression where your expected state disagrees with runtime behavior—verify variable types, bounds, or nesting.`;
    let three = `Run a minimal 2-element or single-branch test case and log/inspect state immediately before and after the suspect line.`;

    if (/\bif\b[^\n]*[^=!<>]=[^=]/.test(inputText) && ["Python", "JavaScript", "C/C++"].includes(lang)) {
      one = `${lang} conditional uses single '=' (assignment) where a comparison operator is likely intended.`;
      two = `Inspect every 'if' and 'while' predicate to ensure you are testing equality rather than assigning a value inside the condition.`;
      three = `Trace that branch twice—once with an input that should match and once with an input that must skip the branch.`;
    } else if (/<=\s*\w+\.length|<=\s*\d+/.test(inputText)) {
      one = `${lang} loop condition uses '<=' near a collection size or upper bound, risking an off-by-one out-of-bounds access.`;
      two = `Compare the maximum index your loop counter reaches against the last valid 0-based index (length - 1).`;
      three = `Hand-trace the very first and very last iterations on a tiny 3-item array and record which index is read.`;
    } else if (lang === "HTML" && /<(section|div|article|header|main|h[1-6]|p)\b/i.test(inputText)) {
      one = `HTML tag hierarchy around "${shortExcerpt}" shows potential unclosed or mismatched container boundaries.`;
      two = `Match each opening tag from innermost to outermost—remember that the last tag opened must close before its parent closes.`;
      three = `Inspect the rendered DOM tree in DevTools to see where the browser auto-closed or nested an element unexpectedly.`;
    } else if (lang === "CSS" && /width\s*:\s*100%/i.test(inputText) && /padding|border/i.test(inputText) && !/border-box/i.test(inputText)) {
      one = `CSS rule combines 'width: 100%' with padding or border without declaring how box sizing is calculated.`;
      two = `Under default 'content-box', padding and border add on top of 100% width, pushing the element beyond its container.`;
      three = `Check the Computed Box Model diagram in DevTools and verify total rendered width versus parent container width.`;
    } else if (lang === "Python" && /def\s+\w+\s*\([^)]*=\s*(\[\]|\{\})/.test(inputText)) {
      one = `Python function signature defines a mutable default argument, which is evaluated once at definition time.`;
      two = `Every subsequent call that omits that argument shares and mutates the exact same underlying object in memory.`;
      three = `Call the function twice in a row without passing the optional argument and inspect whether state leaks from call 1 to call 2.`;
    } else if (/==[^=]/.test(inputText) && lang === "JavaScript") {
      one = `JavaScript snippet uses loose equality ('=='), which performs implicit type coercion across different types.`;
      two = `Check whether operands could arrive as strings, numbers, null, or booleans and coerce unexpectedly.`;
      three = `Test the comparison with both numeric and string versions of the same value to verify your intent.`;
    }

    if (/fixed code|give me the code|just fix it|write the solution|complete code/.test(lower)) {
      one = `Anti-Spoonfeed Guard Active: Direct fixed code is blocked so you master the diagnostic step. ${one}`;
    }
    return { one, two, three };
  }

  if (mode === "concept") {
    return {
      one: `${lang} Concept Framing: "${shortExcerpt}" transforms known inputs into a predictable output by following a deterministic rule.`,
      two: `Decompose the mechanism into three checkpoints: incoming state, the core rule or boundary check, and the resulting state or side effect.`,
      three: `Self-Check: Explain in two plain sentences how this behaves on a normal input versus an empty, zero, or boundary input.`,
    };
  }

  return {
    one: `Priority ${lang} Focus: Isolate the single blocking sub-problem inside "${shortExcerpt}" before touching surrounding logic.`,
    two: `Editing multiple parts at once obscures which assumption actually caused the failure and slows down debugging feedback.`,
    three: `Start a 10-minute focus block: verify one assumption with a tiny test input, record the observation in your Notebook, then move forward.`,
  };
}

export async function runCoachAnalysis({ apiKey, mode, inputText, fallbackLang }) {
  const lang = detectLanguage(inputText, fallbackLang);
  if (!apiKey || !apiKey.trim()) {
    return { source: "Local Guided", lang, data: buildLocalCoachResponse(mode, inputText, lang) };
  }

  const systemInstruction = `
You are TriageCoach, a strict anti-spoonfeed programming mentor and Socratic tutor.
Language: ${lang}. Mode: ${mode}.
RULES:
1. NEVER output corrected/fixed source code blocks or complete ready-made solutions.
2. NEVER write full replacement code for the user's snippet.
3. In "socratic" mode, ask guiding questions that lead the student to discover the answer themselves.
4. Keep each field concise (2-3 sentences max).
Return ONLY valid JSON with exact string keys: "one", "two", "three".
`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey.trim()
    )}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: `Mode: ${mode}\nLanguage: ${lang}\nInput:\n${inputText}` }] }],
        generationConfig: { temperature: 0.35, responseMimeType: "application/json" },
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json();
    const text = raw?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsed = JSON.parse(text);

    if (
      typeof parsed?.one !== "string" ||
      typeof parsed?.two !== "string" ||
      typeof parsed?.three !== "string" ||
      !parsed.one.trim() ||
      !parsed.two.trim() ||
      !parsed.three.trim()
    ) {
      throw new Error("Schema validation failed");
    }

    return { source: "Live Gemini", lang, data: parsed };
  } catch {
    return { source: "Local Fallback", lang, data: buildLocalCoachResponse(mode, inputText, lang) };
  }
}
