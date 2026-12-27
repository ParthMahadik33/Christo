export type FinalResponseChoiceId = "yes" | "talk" | "no";

export interface FinalQuestionChoice {
  id: FinalResponseChoiceId;
  label: string;
}

export interface FinalResponseContent {
  id: FinalResponseChoiceId;
  message: string;
  /**
   * Optional configurable contact link shown ONLY on the "talk" response when
   * explicitly configured by the site owner (never invented automatically).
   */
  optionalLink?: {
    label: string;
    /** Leave null until you configure your own real contact link (e.g. "mailto:..." or "https://...") */
    href: string | null;
  };
}

export interface FinalQuestionConfig {
  question: string;
  supportingLine: string;
  /** Optional keepsake photo displayed above the final question choices */
  photo?: {
    src: string;
    alt: string;
  } | null;
  choices: readonly FinalQuestionChoice[];
  responses: Record<FinalResponseChoiceId, FinalResponseContent>;
}

/**
 * Editable copy for Scene 06 — The Final Question & Respectful Responses.
 * Privacy note: responses stay strictly local to the browser session and are
 * never transmitted, tracked, or stored on a server.
 */
export const FINAL_QUESTION_CONTENT: FinalQuestionConfig = {
  question: "Would you let me take you on a date?",
  supportingLine:
    "No pressure. Just an honest question, and you can answer however feels right.",
  photo: {
    src: "/media/photos/final-question-photo.webp",
    alt: "A playful keepsake photo holding up a YES sign.",
  },
  choices: [
    { id: "yes", label: "I'd love to ❤️" },
    { id: "talk", label: "I'd like to talk first" },
    { id: "no", label: "I don't feel the same" },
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
