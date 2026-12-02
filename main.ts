/**
 * Standup Alibi Sprint — make.fun bounty entry.
 *
 * A single funny line (at most 180 characters): the funniest excuse for
 * missing the morning standup meeting. The program writes exactly that
 * line to /output/entry.txt.
 *
 * Node 22+, standard library only. Fully deterministic: no input, no
 * network, no randomness. The entry text is a constant; before writing,
 * validateEntry() enforces the bounty gate through separate named
 * sub-validations (validateLength, validateSingleLine, validateNotBlank,
 * validateNoEdgeWhitespace: one line, 1-180 characters, not only white
 * space, no leading or trailing white space), and after writing,
 * verifyEntry() reads the file back and compares it in three
 * independent ways (verifyText, verifyByteLength, verifyFileMode):
 * the text itself, the UTF-8 byte count, and the file mode.
 *
 * The grader runs as an unprivileged user (65534) with the repository
 * read-only, so this program only ever writes under the output directory
 * it is given and never changes any directory mode: it reads
 * MAKEFUN_OUTPUT_DIR (falling back to /output) and writes nothing
 * anywhere else. The entry file itself is written with mode 0644
 * (unlink-before-write, so a pre-existing file cannot keep a different
 * mode).
 */
import {
  chmodSync,
  mkdirSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

const ENTRY =
  "I set three alarms for standup, and all three agreed to meet without me at 9:00 — I only found out when my phone sent me the meeting notes.";

// Bounty gate, verified against the bounty requirements on 2026-12-01:
// /output/entry.txt is UTF-8 text of 1 to 180 characters, not only white
// space. The chosen line (139 characters) is the strongest of three
// drafted candidates (see RESUME.md): three alarms that conspire to hold
// the standup meeting without me, and the payoff lands at the very end,
// when my phone sends me the meeting notes — a concrete detail (three
// alarms, 9:00, meeting notes) and a twist no reader sees coming, in a
// voice that still sounds like something a person would really say.
const MIN_LENGTH = 1;
const MAX_LENGTH = 180;

// Each sub-validation throws its own distinct error, so a gate failure
// says exactly which rule the entry broke instead of only reporting a
// combined length range.
function validateLength(text: string): void {
  if (text.length < MIN_LENGTH) {
    throw new Error(
      `Entry too short: minimum ${MIN_LENGTH} character${MIN_LENGTH === 1 ? "" : "s"}, got ${text.length}: ${JSON.stringify(text)}`,
    );
  }
  if (text.length > MAX_LENGTH) {
    throw new Error(
      `Entry too long: maximum ${MAX_LENGTH} characters, got ${text.length}: ${JSON.stringify(text)}`,
    );
  }
}

function validateSingleLine(text: string): void {
  if (text.includes("\n") || text.includes("\r")) {
    throw new Error(`Entry must be exactly one line: ${JSON.stringify(text)}`);
  }
}

function validateNotBlank(text: string): void {
  if (text.trim().length === 0) {
    throw new Error("Entry must not be only white space");
  }
}

function validateNoEdgeWhitespace(text: string): void {
  if (text !== text.trim()) {
    throw new Error(
      `Entry must not start or end with white space: ${JSON.stringify(text)}`,
    );
  }
}

function validateEntry(text: string): void {
  validateLength(text);
  validateSingleLine(text);
  validateNotBlank(text);
  validateNoEdgeWhitespace(text);
}

// Output file name, fixed by the bounty: the grader reads
// <output directory>/entry.txt.
const OUTPUT_FILE = "entry.txt";

function writeEntry(text: string): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, OUTPUT_FILE);
  try {
    unlinkSync(outFile);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }
  writeFileSync(outFile, text, { encoding: "utf8", mode: 0o644 });
  // writeFileSync's mode is masked by the process umask, so set the
  // mode explicitly to guarantee 0644 in any environment.
  chmodSync(outFile, 0o644);
}

// The read-back verification compares three independent things, so a
// defect caught by one check cannot be masked by another: the decoded
// text, the UTF-8 byte count (a stray newline changes the byte count
// even when a text comparison might be trimmed elsewhere), and the
// file mode.
function verifyText(expected: string, readBack: string): void {
  if (readBack !== expected) {
    throw new Error(
      `Read-back mismatch: expected ${JSON.stringify(expected)}, got ${JSON.stringify(readBack)}`,
    );
  }
  if (readBack.length !== expected.length) {
    throw new Error(
      `Length mismatch after read-back: expected ${expected.length}, got ${readBack.length}`,
    );
  }
}

function verifyByteLength(expected: string, actualBytes: Buffer, fileSize: number): void {
  const expectedBytes = Buffer.byteLength(expected, "utf8");
  if (actualBytes.length !== expectedBytes) {
    throw new Error(
      `Byte mismatch: expected ${expectedBytes} UTF-8 bytes, got ${actualBytes.length}`,
    );
  }
  if (!actualBytes.equals(Buffer.from(expected, "utf8"))) {
    throw new Error(
      `Byte content mismatch: expected ${expectedBytes} UTF-8 bytes, got ${actualBytes.length}`,
    );
  }
  // File-size check: the on-disk size must equal the entry's UTF-8 byte
  // length, so a stray newline or trailing byte cannot hide behind the
  // text comparison.
  if (fileSize !== expectedBytes) {
    throw new Error(
      `File size mismatch: expected ${expectedBytes} bytes, got ${fileSize}`,
    );
  }
}

function verifyFileMode(outFile: string): void {
  // Mode check: the entry file must be readable, mode 0644.
  const fileMode = statSync(outFile).mode & 0o777;
  if (fileMode !== 0o644) {
    throw new Error(
      `File mode mismatch: expected 0644, got ${fileMode.toString(8)}`,
    );
  }
}

function verifyEntry(expected: string): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  const outFile = join(outDir, OUTPUT_FILE);
  const actualBytes = readFileSync(outFile);
  const readBack = actualBytes.toString("utf8");
  verifyText(expected, readBack);
  verifyByteLength(expected, actualBytes, statSync(outFile).size);
  verifyFileMode(outFile);
}

validateEntry(ENTRY);
writeEntry(ENTRY);
verifyEntry(ENTRY);

console.log(`Wrote ${ENTRY.length} characters to entry.txt`);
console.log(`Entry: ${ENTRY}`);
