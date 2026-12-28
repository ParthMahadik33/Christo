export type FinalResponseChoiceId = "yes" | "talk" | "no";

export interface FinalQuestionChoice {
  id: "yes" | "no";
  emoji: string;
  label: string;
  /** Exact full visible text combining emoji + choice text */
  fullText: string;
  imageSrc: string;
  imageAlt: string;
  objectPosition: string;
  accent: "warm" | "neutral";
}

export interface FinalResponseContent {
  id: FinalResponseChoiceId;
  message: string;
  optionalLink?: {
    label: string;
    href: string | null;
  };
}

export interface FinalQuestionConfig {
  /** Exact two paragraphs — no heading, subtitle, or extra question */
  paragraphs: readonly [string, string];
  /** Two balanced side-by-side image-led choices (LEFT = YES / Pic 17, RIGHT = NO / Pic 18) */
  choices: readonly [FinalQuestionChoice, FinalQuestionChoice];
  responses: Record<FinalResponseChoiceId, FinalResponseContent>;
}

/**
 * Editable configuration for Scene 06 — Final Response Screen.
 * Uses exact original photographs from `public/media/photos/`:
 * - LEFT (YES): `public/media/photos/pic 17.jpeg`
 * - RIGHT (NO): `public/media/photos/pic 18.jpeg`
 * Privacy: choices stay strictly local to the browser session and are never transmitted or stored.
 */
export const FINAL_QUESTION_CONTENT: FinalQuestionConfig = {
  paragraphs: [
    "Some stories are beautiful as memories. Some deserve a chance to become something more.",
    "I don't want to assume what you feel. I just want to know if your heart sees a possibility in us, too.",
  ],
  choices: [
    {
      id: "yes",
      emoji: "❤️",
      label: "Yes, I'd like to give us a chance.",
      fullText: "❤️ Yes, I'd like to give us a chance.",
      imageSrc: "/media/photos/pic%2017.jpeg",
      imageAlt: "Photograph holding up a playful YES paper sign with a smile",
      objectPosition: "46% 42%",
      accent: "warm",
    },
    {
      id: "no",
      emoji: "🤍",
      label: "No, I see us as friends.",
      fullText: "🤍 No, I see us as friends.",
      imageSrc: "/media/photos/pic%2018.jpeg",
      imageAlt: "Playful close-up photograph captioned no",
      objectPosition: "50% 54%",
      accent: "neutral",
    },
  ],
  responses: {
    yes: {
      id: "yes",
      message:
        "That makes me really happy. Whenever you're comfortable, let's choose a day and make a new memory.",
    },
    talk: {
      id: "talk",
      message:
        "Of course. Take your time. I'd appreciate an honest conversation whenever you're comfortable.",
      optionalLink: {
        label: "Let's talk",
        href: null,
      },
    },
    no: {
      id: "no",
      message:
        "Thank you for being honest with me. I respect that, and I wish you only good things.",
    },
  },
};
