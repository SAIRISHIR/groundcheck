/**
 * The recorded accuracy results shown on the front page and the Accuracy tab.
 *
 * Copied by hand from the runs of 22 December 2026 on the demo site (README,
 * "Accuracy eval"). They are labelled with that date wherever they appear, and
 * the live runner under Accuracy lets anyone repeat them. If the evals are run
 * again, update this file and the README together.
 */
export const RECORDED = {
  date: '22 December 2026',
  heldOut: { right: 32, of: 35 },
  liveSite: { right: 24, of: 24 },
  documents: { of: 53, groundcheck: 50, aiAlone: 48 },
  heldOutDocuments: { of: 25, groundcheck: 22, aiAlone: 22 },
  untrue: { of: 32, groundcheck: 0, aiAlone: 2 }, // untrue claims marked Verified
};
