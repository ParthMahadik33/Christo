export interface PersonalLetterContent {
  /** Subtle instruction above/below the sealed 3D envelope before opening */
  envelopePrompt: string;
  /** Accessible button / aria label for opening the wax-sealed envelope */
  openButtonLabel: string;
  /** Greeting line at the top of the unfolded handwritten letter */
  greeting: string;
  /** Body paragraphs — edit freely here without touching any 3D or animation code */
  paragraphs: readonly string[];
  /** Closing signature at the bottom of the handwritten letter */
  signature: string;
  /** Understated ink-stroke link at the end of the letter leading to the final question */
  finalQuestionLinkLabel: string;
  /** Optional path to a real scanned/photographed handwritten letter (replaces font text if set) */
  handwrittenScanSrc?: string | null;
  /** Accessible alt text if a handwritten scan image is provided later */
  handwrittenScanAlt?: string;
  /** Comfortable stagger cadence (seconds) between progressive line reveals */
  lineRevealStaggerSec: number;
}

/**
 * Single editable configuration file for the Personal Letter (Prompt 2).
 * Replace any text here directly (or set `handwrittenScanSrc` to a real scan of
 * your handwriting in `/public/media/letter-scan.webp`) without touching scene code.
 */
export const PERSONAL_LETTER: PersonalLetterContent = {
  envelopePrompt: "Open when you're ready",
  openButtonLabel: "Open the sealed letter",
  greeting: "Hiii Laishu,",
  paragraphs: [
    "I know i have told you how I feel before and a lot of times and i dont want to keep repeating or make you feel like you owe me an answer",
    "I just didnt want this little journey to end without me telling you the Last time how you mean to me, all the little and big moments which we have shared together, all the boops, laughs, crying and even the ordinary days have become memories with you.",
    "I care about you and i really love the way you are and now I m going to ask you something for the Last time because i felt i should end this year with a complete full and final closure, I want you to feel completely free to choose whatever feels right for you and best for you.",
  ],
  signature: "With all my heart.",
  finalQuestionLinkLabel: "One last question →",
  handwrittenScanSrc: null,
  handwrittenScanAlt: "A handwritten personal letter on warm ivory paper.",
  lineRevealStaggerSec: 0.24,
};
