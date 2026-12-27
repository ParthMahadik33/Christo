export interface PersonalLetterContent {
  /** Quiet label shown on the sealed folded letter before opening */
  envelopeLabel: string;
  /** Accessible button label on the sealed letter */
  openButtonLabel: string;
  /** Greeting accent at the top of the unfolded letter */
  greeting: string;
  /** Body paragraphs — edit freely here without touching any animation or UI code */
  paragraphs: readonly string[];
  /** Closing signature accent at the bottom of the letter */
  signature: string;
  /** Primary action label leading to the final question scene */
  continueButtonLabel: string;
  /** Comfortable stagger cadence (seconds) between paragraph reveals */
  paragraphStaggerSec: number;
}

/**
 * Editable personal letter content for Scene 05 (The Personal Letter).
 * Replace any text here directly; no animation or component files need edits.
 */
export const PERSONAL_LETTER: PersonalLetterContent = {
  envelopeLabel: "A quiet note for you",
  openButtonLabel: "Open letter",
  greeting: "Hey you,",
  paragraphs: [
    "I know I've told you how I feel before, and I don't want to keep repeating myself or make you feel like you owe me an answer.",
    "I just didn't want this year to pass without telling you that knowing you and sharing these little moments has genuinely meant a lot to me.",
    "I'm grateful for the memories, the laughs and the little things that made their way into this story. I care about you, and I genuinely wish beautiful things for you.",
    "This isn't me asking you to carry my feelings. It's simply me being honest, one more time, and leaving the choice completely with you.",
  ],
  signature: "With all my heart.",
  continueButtonLabel: "Continue",
  paragraphStaggerSec: 0.46,
};
