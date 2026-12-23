export type PassKind = "valid" | "expired" | "other-machine" | "edited";

export type Pass = {
  label: string;
  computer: string;
  allows: string;
  expires: string;
  flaw: "computer" | "allows" | "expires" | null;
  accepted: boolean;
  reason: string;
};

export const PASSES: Record<PassKind, Pass> = {
  valid: {
    label: "A good pass",
    computer: "Studio Mac",
    allows: "View and control",
    expires: "In 2 minutes",
    flaw: null,
    accepted: true,
    reason: "Signed by a key this computer trusts, made for this browser, and still fresh.",
  },
  expired: {
    label: "An old one",
    computer: "Studio Mac",
    allows: "View and control",
    expires: "An hour ago",
    flaw: "expires",
    accepted: false,
    reason: "Passes last five minutes at most, so a copied one is soon useless.",
  },
  "other-machine": {
    label: "For another computer",
    computer: "Office Mac",
    allows: "View and control",
    expires: "In 2 minutes",
    flaw: "computer",
    accepted: false,
    reason: "Each pass names one computer. This one opens a different door.",
  },
  edited: {
    label: "Edited on the way",
    computer: "Studio Mac",
    allows: "View and control, was view",
    expires: "In 2 minutes",
    flaw: "allows",
    accepted: false,
    reason: "Changing anything breaks the signature, and the computer checks it.",
  },
};

export const PASS_KINDS = Object.keys(PASSES) as PassKind[];
