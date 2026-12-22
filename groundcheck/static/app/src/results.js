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
  heldOut: { right: 68, of: 75 },
  liveSite: { right: 24, of: 24 },
  documents: { of: 93, groundcheck: 86, aiAlone: 87 },
  heldOutDocuments: { of: 65, groundcheck: 58, aiAlone: 61 },
  untrue: { of: 62, groundcheck: 1, aiAlone: 3 }, // untrue claims marked Verified
};
