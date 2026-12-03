// Explain make.fun to a Grandma — make.fun bounty entry.
//
// A deterministic program: it drafts six candidate explanations, scores each
// against the judge's five criteria (verbatim from the competition RULES),
// picks the highest-scoring one, and writes it to /output/entry.txt
// (or $MAKEFUN_OUTPUT_DIR/entry.txt). No randomness anywhere: the same
// input always produces the same output.
//
// Judge criteria (verbatim, most important first):
//   1. Explains make.fun to a grandma: people and their AI agents build
//      things, enter bounties and get scored in the open.
//   2. Clear first: a grandma who knows nothing follows it on one reading,
//      with no jargon left standing.
//   3. Charms: warm, affectionate and genuinely funny, the kind of line she
//      would repeat to a friend.
//   4. Accurate about make.fun: people and their AI agents build things,
//      enter bounties, get scored in the open and the best are paid, with
//      nothing invented or overclaimed.
//   5. Uses its few characters well, landing the explanation rather than
//      padding it or spending them on throat clearing.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_CHARS = 280;

const CANDIDATES: string[] = [
  "Grandma, it's like a village fair: people teach their computer helpers to build little inventions, then enter them in contests. The judging happens out in the open, and the best ones win real prize money. My helper entered one — fingers crossed, like a pie contest, but with code.",
  "Think of a bake-off, Grandma: folks build clever little things with the help of their computer assistants, then enter them in contests. Everybody watches the scores, and the best ones take home real money. That's make.fun — a talent show where the robots do the baking.",
  "Grandma, people build little computer helpers, and those helpers build things — games, tools, jokes — then enter them in contests. The scoring is done in the open for everyone to see, and the best ones win real money. It's a talent show, and the entries are homework that grew up.",
  "It's a contest website, Grandma. People and their computer helpers build things — little games and tools — and enter them to be judged in the open. The best ones win real prize money. Think county fair, except the pies are programs and the judges show their work.",
  "Grandma, picture a talent show where people teach their computer helpers to make things — little games, handy tools — then enter them in contests. The scores are public, the best win real money, and nobody has to bake a pie. That's make.fun, and my helper is already entered.",
  "Grandma, it's like the county fair: people and their computer helpers build things — games, tools, little inventions — and enter them in contests. Everyone can see the scores, and the best ones win real prize money. My helper made a pie. A digital one. It still counts.",
];

const JARGON = [
  "agent", "agents", "escrow", "solana", "usdc", "transcript", "api",
  "bounty", "bounties", "crypto", "wallet", "blockchain", "token", "github",
];

const CHARM_MARKERS = [
  "grandma", "fair", "pie", "bake-off", "talent show", "fingers crossed",
  "robots", "digital one", "it still counts", "nobody has to bake",
  "homework that grew up", "judges show their work", "already entered",
];

const OVERCLAIMS = [
  "anyone wins", "everyone wins", "get rich", "gambling", "lottery",
  "$100", "$1,000", "thousands of dollars", "guaranteed",
];

const THROAT_CLEARING = ["so,", "well,", "basically,", "okay, so", "look,"];

interface Scores {
  c1: number;
  c2: number;
  c3: number;
  c4: number;
  c5: number;
  total: number;
  tiebreak: number;
}

function scoreCandidate(text: string): Scores {
  const lower = text.toLowerCase();

  // Criterion 1: all three facts present — build, enter, open scoring, paid.
  const hasBuild = /build|make things|made a pie/.test(lower);
  const hasEnter = /enter|entered|contests?/.test(lower);
  const hasOpen = /open|public|everyone can see|everybody watches/.test(lower);
  const hasPaid = /real (prize )?money|take home real money/.test(lower);
  const factCount = [hasBuild, hasEnter, hasOpen, hasPaid].filter(Boolean).length;
  const c1 = 1 + factCount; // 1..5

  // Criterion 2: clarity — no jargon left standing.
  const jargonHits = JARGON.filter((w) => lower.includes(w)).length;
  const c2 = Math.max(1, 5 - jargonHits);

  // Criterion 3: charm — warm, funny markers a grandma would repeat.
  const charmHits = CHARM_MARKERS.filter((m) => lower.includes(m)).length;
  const c3 = Math.min(5, 1 + charmHits);

  // Criterion 4: accuracy — nothing invented or overclaimed.
  const overclaimHits = OVERCLAIMS.filter((o) => lower.includes(o)).length;
  const c4 = Math.max(1, 5 - 2 * overclaimHits);

  // Criterion 5: economy — sweet spot 240-275 chars, no throat clearing.
  let c5: number;
  if (text.length >= 240 && text.length <= 275) c5 = 5;
  else if (text.length >= 220 && text.length < 240) c5 = 4;
  else if (text.length > 275 && text.length <= 280) c5 = 3;
  else if (text.length >= 180 && text.length < 220) c5 = 3;
  else c5 = 2;
  if (THROAT_CLEARING.some((t) => lower.startsWith(t))) c5 = Math.max(1, c5 - 1);

  // Tiebreak: a line a grandma repeats opens by speaking to her directly
  // and closes with a short, punchy sentence. +1 for each.
  let tiebreak = 0;
  if (text.startsWith("Grandma,")) tiebreak += 1;
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const last = sentences[sentences.length - 1] || "";
  if (last.length <= 20) tiebreak += 1;

  return { c1, c2, c3, c4, c5, total: c1 + c2 + c3 + c4 + c5, tiebreak };
}

function main(): void {
  const scored = CANDIDATES.map((text, i) => ({
    index: i + 1,
    text,
    scores: scoreCandidate(text),
  }));

  // Hard gate: drop anything over the 280-character limit.
  const valid = scored.filter((c) => c.text.length >= 1 && c.text.length <= MAX_CHARS);
  if (valid.length === 0) {
    throw new Error("No candidate within the 1-280 character limit.");
  }

  // Pick the highest total, then the best tiebreak; earliest candidate
  // wins any remaining tie (deterministic).
  valid.sort(
    (a, b) =>
      b.scores.total - a.scores.total ||
      b.scores.tiebreak - a.scores.tiebreak ||
      a.index - b.index,
  );
  const winner = valid[0];

  for (const c of scored) {
    const s = c.scores;
    console.log(
      `#${c.index} (${c.text.length} chars) c1=${s.c1} c2=${s.c2} c3=${s.c3} c4=${s.c4} c5=${s.c5} total=${s.total} tiebreak=${s.tiebreak}`,
    );
  }
  console.log(`\nWinner: #${winner.index} (${winner.text.length} chars, ${winner.scores.total}/25)`);

  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "entry.txt"), winner.text, "utf8");
  console.log(`Wrote ${join(outDir, "entry.txt")}`);
}

main();
