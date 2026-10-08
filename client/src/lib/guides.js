// "How we work": step-by-step guides for the research cycle (read → notes → code → train → compare → report).
// Text is trusted HTML written for this team; edit freely.

export const GUIDES = [
  {
    id: 'rhythm',
    icon: 'CalendarClock',
    title: 'Our weekly rhythm',
    summary: 'When each part of the week happens, from Tuesday to the Monday 12:00 PM deadline.',
    steps: [
      {
        title: 'Tuesday: meeting and planning',
        when: 'Tue',
        html: 'Morning: progress meeting with the faculty (show last week). At <b>12:00 PM the new week opens</b>. In the evening: a 15-minute team call. Agree on the dataset for the week and make sure everyone picks their papers on the Research board.',
      },
      {
        title: 'Wednesday to Saturday: main work',
        when: 'Wed–Sat',
        html: 'Your 1.5–2.5 working days. Read and take notes first, then find and run the code. Start long trainings in the evening so they run overnight.',
      },
      {
        title: 'Saturday night: share',
        when: 'Sat',
        html: 'Post your first results, code links and problems in Weekly Chat, so teammates can compare and help before the deadline.',
      },
      {
        title: 'Sunday to Monday morning: finish',
        when: 'Sun–Mon',
        html: 'Evaluate, add your numbers to the team results table, write your part of the weekly report and make your slide. Push your work to GitHub.',
      },
      {
        title: 'Monday 12:00 PM: deadline',
        when: 'Mon',
        html: 'The week closes. Unfinished tasks move to the top of next week. The next 24 hours are for the report and the faculty meeting.',
      },
    ],
    note: 'Every day: post one short <b>Done / Next / Blocked</b> stand-up (the ＋ button). Blocked for more than a day? Tell the team leader straight away.',
  },
  {
    id: 'read',
    icon: 'BookOpen',
    title: 'How to read a paper (3 passes)',
    summary: 'Read in three rounds, each deeper than the last. Most papers only need the first two.',
    steps: [
      {
        title: 'Pass 1: survey the paper',
        when: '10–15 min',
        html: 'Read the <b>title, abstract and the last paragraph of the introduction</b> (where the authors list their contributions), then the section headings, every figure and table, and the conclusion. Skip everything else.<br><b>Goal:</b> say in 3 lines what problem it solves, how, and how well. Decide whether it is useful for us.',
      },
      {
        title: 'Pass 2: understand the method and results',
        when: '60–90 min',
        html: 'Read the <b>method</b> and <b>experiments</b> carefully. Skip proofs and heavy maths for now. For each figure, read the axes; for each table, find the best row and what it is compared with.<br>Write down: the <b>dataset</b> (name, size, public?), the <b>model</b> (backbone, input size), the <b>training setup</b> (epochs, augmentation, GPU) and every <b>result number</b> with its page. Look up any term you don’t know.',
      },
      {
        title: 'Pass 3: rebuild it in your head',
        when: 'only for the paper you will build on',
        html: 'Without looking, draw the pipeline (input → model → output) and explain each block. List the assumptions and the weak points: what would fail on our Bangladeshi plates (two lines, Bangla letters, night, blur)? Plan how you would reproduce it: which code, which settings, which dataset.',
      },
      {
        title: 'Check yourself',
        when: '5 min',
        html: 'Can you explain the paper to a teammate in 2 minutes, with its main number? If not, go back to Pass 2 for the part you can’t explain.',
      },
    ],
    note: 'Be honest about quality: a paper in a small or unknown venue can still be useful as a how-to guide, but use stronger papers when you cite results.',
  },
  {
    id: 'notes',
    icon: 'NotebookPen',
    title: 'How to take notes',
    summary: 'One short note per paper, in the same format for everyone, so the team can compare quickly.',
    steps: [
      { title: 'Problem', html: 'What exactly is being solved? (e.g. “detect and read two-line Bangladeshi plates in real time”).' },
      { title: 'Method', html: 'The idea in 2–3 sentences: detector, OCR approach, anything special (character-level detection, super-resolution, voting …).' },
      { title: 'Data', html: 'Dataset name, number of images, where it came from, and whether it is public (with the link).' },
      { title: 'Results', html: 'The key numbers with the metric and the <b>page number</b>: mAP@50, accuracy, CER, FPS and the hardware it ran on.' },
      { title: 'Limits', html: 'What the paper does not handle, or how its testing could be unfair (for example near-duplicate images in train and test).' },
      { title: 'How it helps us', html: 'One sentence: what we can reuse (code, idea, dataset, a number to compare with).' },
    ],
    code: {
      caption: 'docs/lit/<your-name>.md: one block per paper',
      code: '## <Paper title> (<year>)\nProblem:   ...\nMethod:    ...\nData:      ... (size, public?, link)\nResults:   ... (metric = value, page N, hardware)\nLimits:    ...\nFor us:    ...\nCode:      <GitHub link or "none found">\nBibTeX:    <key from Google Scholar>',
    },
    note: 'Also fill one row of the team literature table: Paper · Year · Venue · Dataset (size) · Detector · OCR method · Metrics · Code? · Limitation · How it helps us. Write in your own words: the report is checked for plagiarism.',
  },
  {
    id: 'code',
    icon: 'Code',
    title: 'How to find and run the code',
    summary: 'Find working code fast, check it before you trust it, and run the demo before training.',
    steps: [
      {
        title: 'Look in the right places',
        html: 'The paper itself (abstract, introduction or footnotes), its arXiv page, <b>Papers with Code</b>, a GitHub search for the paper title, and the authors’ pages. No official code? Use a trusted library with the same model: <b>Ultralytics</b> (YOLO, RT-DETR), MMDetection or PaddleOCR.',
      },
      {
        title: 'Check the repository',
        html: 'Look at the last update date, open issues, license, <code>requirements.txt</code> and whether pretrained weights exist. A repository untouched for years may not run with current libraries.',
      },
      {
        title: 'Run the demo first',
        html: 'In Colab or Kaggle with a GPU runtime: install the requirements, download the weights and run the example on a few of our images. If the demo fails, fix that before you train anything.',
      },
      {
        title: 'Make it repeatable',
        html: 'Write the exact library versions in <code>requirements.txt</code>, keep your notebook in the team repo, and save outputs to the shared Drive (Colab deletes files when it disconnects).',
      },
      {
        title: 'Share it',
        html: 'Add the code link and a short note (“runs on Colab”, “needs a fix for …”) to your paper on the Research board.',
      },
    ],
  },
  {
    id: 'train',
    icon: 'FlaskConical',
    title: 'How to train and compare fairly',
    summary: 'Results only mean something if everyone measures the same way.',
    steps: [
      {
        title: 'Use the same data split',
        html: 'Everyone uses the <b>team’s</b> train / validation / test split of the chosen dataset. Never move images between splits, and never train or tune on the test split.',
      },
      {
        title: 'Agree on the settings',
        html: 'Same image size, number of epochs and random seed for every model, unless changing them is the point of your experiment.',
      },
      {
        title: 'Test the pipeline, then train',
        html: 'Run 2–3 epochs first to check that everything works end to end. Then start the full training, saving checkpoints to Drive.',
      },
      {
        title: 'Log everything',
        html: 'Write down the model, settings, training time and GPU for every run. You will need them for the report tables.',
      },
      {
        title: 'Evaluate once on the test set',
        html: 'Report mAP@50 and mAP@50-95 (detection), accuracy or CER (OCR), and FPS <b>with the hardware named</b> (e.g. “Colab T4, batch 1”).',
      },
      {
        title: 'Compare and explain',
        html: 'Add your row to the team results table. Compare with the paper’s own numbers and with teammates, and explain big gaps (different data, fewer epochs, smaller model, other hardware).',
      },
    ],
    note: 'Numbers measured on different datasets are not comparable. Keep them in a separate part of the table.',
  },
  {
    id: 'report',
    icon: 'Presentation',
    title: 'Tuesday update (10 minutes)',
    summary: 'What to bring to the faculty meeting every week.',
    steps: [
      { title: 'Team slide', html: 'Where we are versus the plan: on track, slightly late or blocked, and the dataset and papers of the week.' },
      { title: 'Your slide (2 minutes)', html: '<b>What I did</b> (3 bullets) · <b>my numbers</b> (a table or plot) · <b>one problem and how I fixed it</b> · <b>next week</b>.' },
      { title: 'Always a new number', html: 'Show at least one new result or figure every week. A failure with a clear explanation is fine.' },
      { title: 'Questions', html: 'End with your questions for the supervisor.' },
    ],
  },
  {
    id: 'github',
    icon: 'GitBranch',
    title: 'GitHub workflow',
    summary: 'Keep the repo clean and your contribution visible.',
    steps: [
      { title: 'Your own branch', html: 'Work on a branch with your name (e.g. <code>rokib-dev</code>). Open a Pull Request before Monday 12:00 PM.' },
      { title: 'Small, clear commits', html: 'Commit small and often with a clear message, e.g. <code>add yolo11n training notebook (week 2)</code>. Your history is proof of your work.' },
      { title: 'Never commit', html: 'Images, videos, datasets, <code>.pt</code> / <code>.onnx</code> weights or API keys. Data and weights go to the shared Drive.' },
    ],
  },
];

/** The weekly rhythm in short form, for My Work's “Follow” tab. */
export const RHYTHM = GUIDES[0];
export const TUESDAY_UPDATE = GUIDES.find((g) => g.id === 'report');

/** Questions the faculty will likely ask, with how to answer them. */
export const FACULTY_QA = [
  {
    q: 'Why YOLO and not a two-stage detector like Faster R-CNN?',
    a: 'We need real-time speed. One-stage detectors such as YOLO reach similar accuracy on a single class (the plate) while running many times faster. Show your speed-versus-accuracy table to prove it.',
  },
  {
    q: 'Why not just use EasyOCR or Tesseract for reading the plate?',
    a: 'Bangladeshi plates have two lines and a closed vocabulary (district names, series letters, Bangla digits). General OCR tools often read them wrongly. Show the comparison of OCR methods you measured on the same test images.',
  },
  {
    q: 'How did you avoid data leakage?',
    a: 'Similar photos of the same car were kept in the same split, so the test set only has truly new images. We also tested on our own photos taken around NSU, which the model never saw.',
  },
  {
    q: 'What is your own contribution?',
    a: 'Explain what you built or measured yourselves: the cleaned dataset and your own test set, the comparison of methods on the same data, and any improvement you added (for example post-processing or real-time voting on video).',
  },
  {
    q: 'Does it run without a GPU?',
    a: 'Show the FPS measured on a normal laptop CPU (for example with ONNX or OpenVINO export), next to the GPU numbers, and name the hardware.',
  },
  {
    q: 'Where does it fail?',
    a: 'Show a gallery of failures grouped by cause: night, motion blur, steep angles, dirty or bent plates, rare districts. Explaining failures honestly makes the work stronger.',
  },
];
