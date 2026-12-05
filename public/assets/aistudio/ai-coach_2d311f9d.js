export function detectLanguage(text, fallbackLang = "Python") {
  if (/\bdef\s+\w+\s*\(|\belif\b|indentationerror|traceback/i.test(text)) return "Python";
  if (/\bpublic\s+(class|static\s+void\s+main)\b|System\.out\.print/.test(text)) return "Java";
  if (/#include\s*<[\w.]+>|\bstd::(cout|cin|vector)\b/.test(text)) return "C/C++";
  if (/<\/?[a-z][\s\S]*>/i.test(text) && !/\b(const|let|var|function)\b/.test(text)) return "HTML";
  if (/\{[\s\S]*:[\s\S]*;\s*\}/.test(text) && !/\b(function|let|const)\b/.test(text)) return "CSS";
  if (/\b(const|let|var)\s+\w+|\bfunction\s+\w+\s*\(|console\.log/.test(text)) return "JavaScript";
  return fallbackLang;
}

export function buildLocalCoachResponse(mode, inputText, lang) {
  const lower = inputText.toLowerCase();
  const firstLine =
    inputText
      .split("\n")
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith("#") && !l.startsWith("//")) || "your snippet";

  if (mode === "socratic") {
    return {
      one: `Socratic Check (${lang}): Before looking at syntax, what exact output do you expect for the simplest valid input on "${firstLine.slice(0, 55)}"?`,
      two: `Follow-up Question: Which variable or condition changes first, and how can you verify its value midway?`,
      three: `Your Move: Write down your prediction in 1 line, test a small input, and compare expected vs actual behavior.`,
    };
  }

  if (mode === "bug") {
    let one = `${lang} snippet analyzed around "${firstLine.slice(0, 60)}". Check syntax, types, or control-flow assumptions.`;
    let two = `Inspect the exact line where behavior diverges and verify loop bounds, operators, or variable state.`;
    let three = `Test with a minimal 2-element or boundary input first, changing only one thing at a time.`;

    if (/[^=!<>]=[^=]/.test(inputText) && ["Python", "JavaScript", "C/C++"].includes(lang)) {
      one = `${lang} shows an assignment '=' where a comparison check may be intended.`;
      two = `Inspect conditional checks ('if' / 'while') to verify you are comparing values rather than assigning.`;
      three = `Trace that condition with one matching input and one non-matching input.`;
    } else if (/<=\s*\w+\.length|<=\s*\d+/.test(inputText)) {
      one = `${lang} loop uses '<=' near a size/length boundary, risking an out-of-bounds access.`;
      two = `Compare the maximum index your loop reaches against the valid 0-based index range.`;
      three = `Trace the very first and very last iterations on a 3-item sample.`;
    }

    if (/fixed code|give me the code|just fix it|write the solution/.test(lower)) {
      one = `[No-Spoonfeed Guard] Direct fixed code is blocked. ${one}`;
    }
    return { one, two, three };
  }

  if (mode === "concept") {
    return {
      one: `${lang} Concept: "${firstLine.slice(0, 65)}" maps an input to a predictable result using a clear rule.`,
      two: `Break it into three parts: input data, decision/transformation step, and final output.`,
      three: `Self-Check: Explain in 2 sentences what happens on a normal input versus an empty/zero input.`,
    };
  }

  return {
    one: `Next ${lang} Focus: Isolate the single blocking sub-problem in "${firstLine.slice(0, 60)}".`,
    two: `Tackling multiple pieces simultaneously hides which assumption needs attention first.`,
    three: `Start a 10-minute focus block on one small piece, verify it works, then advance.`,
  };
}

export async function runCoachAnalysis({ apiKey, mode, inputText, fallbackLang }) {
  const lang = detectLanguage(inputText, fallbackLang);
  if (!apiKey || !apiKey.trim()) {
    return { source: "Guided", lang, data: buildLocalCoachResponse(mode, inputText, lang) };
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

    // Strict JSON structure validation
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
    return { source: "Fallback", lang, data: buildLocalCoachResponse(mode, inputText, lang) };
  }
}