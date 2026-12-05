Teach, Don't Tell is a Socratic AI Learning Companion for Binary Search that guides learners to trace the algorithm step by step instead of revealing answers upfront.

Powered by a server-side Generative AI model (Gemini API via structured JSON output) strictly grounded in the Binary Search Concept Card, the tutor diagnoses specific misconceptions—such as linear-scan confusion or missing low/high updates—and delivers targeted progressive hints. An HMAC-signed stateless state machine enforces every guardrail server-side: a maximum of 3 learner turns, 2 progressive hints (or 1 after a neutral Turn 1 clarification), anti-leak hint filtering, and prompt-injection resistance.

At run completion, learners receive an evidence-based understanding label (Demonstrated Understanding, Developing, or Getting Started), one tailored next-step recommendation, an interactive post-run trace stepper, and an optional isolated Code Lab—with a clearly labelled fallback if the AI provider fails.
