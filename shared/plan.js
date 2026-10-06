// The team's weekly plan. For now every member does the same work, and Weeks 1–4 repeat the same
// research cycle: choose the dataset together, each member picks 2 papers, reads them and takes notes,
// finds the code, trains the model and compares the results.
// Weeks 5–7 are "to be planned": the team leader adds a title and team tasks in the app (My Work → Edit week),
// and every member can add their own tasks to any week.
//
// Step ids ("w1-s1" …) are saved with each tick. Keep them stable once the team has started ticking:
// add new steps with new ids instead of renumbering.

/** Papers each member picks per week on the Research board. */
export const PAPERS_PER_MEMBER = 2;
/** Weeks that follow the research cycle below. */
export const CYCLE_WEEKS = 4;

const cycleSteps = (n) => [
  {
    id: `w${n}-s1`,
    html: 'Choose the dataset together: look at the candidates on the <b>Research board</b>, vote, and agree in the team meeting. The team leader marks the choice for this week.',
  },
  {
    id: `w${n}-s2`,
    html: 'Pick your <b>2 papers</b> for this week on the Research board. A paper can only be picked once by the whole team.',
  },
  {
    id: `w${n}-s3`,
    html: 'Read both papers and take notes: <i>Problem · Method · Data · Results (with page numbers) · Limits · How it helps us</i>. Save them in <code>docs/lit/&lt;your-name&gt;.md</code>.',
  },
  {
    id: `w${n}-s4`,
    html: 'Find the code for each paper (GitHub link in the paper, <b>Papers with Code</b>, or a trusted re-implementation) and add the link to your paper on the Research board.',
  },
  {
    id: `w${n}-s5`,
    html: "Train the model on the chosen dataset (Colab or Kaggle GPU). Use the team's train / val / test split, save the weights to Drive and write down the settings.",
  },
  {
    id: `w${n}-s6`,
    html: 'Compare the results: add your numbers (mAP / accuracy, FPS, training time) to the team results table, and compare them with the paper and with your teammates.',
  },
];

const cycleWeek = (n) => ({
  week: n,
  title: `Research cycle ${n} of ${CYCLE_WEEKS}`,
  goal: 'Choose the dataset together. Each member picks <b>2 papers</b>, reads them, takes notes, finds the code, trains the model and compares the results.',
  timePlan: [
    'Day 1: agree on the dataset, pick your 2 papers, read them and write your notes.',
    'Day 2: find the code, set it up, and start training (overnight if needed).',
    'Half day: evaluate, add your numbers to the team table, and make your slide.',
  ],
  steps: cycleSteps(n),
  show: [
    'The dataset chosen this week and why',
    'A 3-line summary of each of your 2 papers, with the key numbers',
    'Code links, and whether the code runs',
    'Your training results, and how they compare with the papers and your teammates',
  ],
  faculty: ['Which dataset and papers we worked on this week', 'Our results and the comparison', 'Problems that need help'],
  tips: [
    'Pick papers with code (look for a GitHub link) and with numbers you can compare: mAP, accuracy, FPS.',
    'Read with the 3-pass method: skim first, then the method and results. Write the page number next to every number.',
    'Run 2–3 epochs first to test the pipeline, then start the long training. Save checkpoints to Drive.',
    'Use the same split, image size and seed as your teammates, so results can be compared.',
  ],
  warnings: [
    'Never train or tune on the test split.',
    'Never commit datasets or weights (.pt, .onnx) to GitHub. Keep them in the shared Drive.',
    'Numbers from different datasets cannot be compared directly. Mark them separately in the table.',
  ],
});

export const PLAN = [
  ...Array.from({ length: CYCLE_WEEKS }, (_, i) => cycleWeek(i + 1)),
  { week: 5, planned: false },
  { week: 6, planned: false },
  { week: 7, planned: false },
];

export const PLAN_STEP_IDS = new Map(PLAN.flatMap((w) => (w.steps || []).map((s) => [s.id, w.week])));

export function planWeek(n) {
  return PLAN.find((w) => w.week === Number(n)) || null;
}
