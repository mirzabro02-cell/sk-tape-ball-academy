export const ABOUT_PAGE_CONTENT = {
  kicker: 'About Us',
  title: 'SK Tape Ball Academy',
  heroDescription:
    'WHERE DREAMS MEET OPPORTUNITIES. Founded by Sami Khan to give committed tape ball cricketers organized training and genuine guidance.',
  overview: [
    'SK Tape Ball Academy grew from Sami Khan’s personal cricket journey. He experienced limited resources, fewer opportunities, and a lack of proper cricket awareness and guidance.',
    'These challenges inspired him to create a platform where young cricketers can access quality training, professional coaching, and meaningful opportunities.',
  ],
  mission: {
    title: 'Our Mission',
    description:
      'Provide organized, quality tape-ball cricket training; improve fitness and cricket skills; build discipline, confidence, and sportsmanship; and help committed players develop their potential and access cricket opportunities.',
  },
  vision: {
    title: 'Our Vision',
    description:
      'Develop SK Tape Ball Academy into a recognized, modern, professionally managed cricket training platform; introduce structured coaching and player-development systems; nurture emerging talent; and help players compete, improve, and progress.',
  },
  values: [
    'Discipline',
    'Hard Work',
    'Consistency',
    'Fitness',
    'Teamwork',
    'Respect',
    'Sportsmanship',
    'Commitment',
    'Equal Opportunity',
  ],
  philosophy: [
    {
      code: '01',
      title: 'Assess the Player',
      description: 'Evaluate each player and identify technical strengths and weaknesses.',
    },
    {
      code: '02',
      title: 'Focused Practice',
      description: 'Work on specific areas across fitness, batting, bowling, and fielding.',
    },
    {
      code: '03',
      title: 'Structured Drills',
      description: 'Apply targeted drills and practice methods suited to each skill.',
    },
    {
      code: '04',
      title: 'Progressive Repetition',
      description: 'Build timing, accuracy, control, and consistency step by step.',
    },
  ],
} as const;

export type ProgramCategory = 'Skill Track' | 'Level Track' | 'Individual Coaching';

export interface TrainingProgramDetail {
  slug: string;
  programId: string;
  code: string;
  title: string;
  category: ProgramCategory;
  focusLabel: string;
  shortDescription: string;
  introduction: string;
  skillsCovered: string[];
  trainingApproach: string[];
  relatedSlugs: string[];
  scheduleAndFeeNote: string;
}

export const TRAINING_PROGRAMS_DATA: TrainingProgramDetail[] = [
  {
    slug: 'fitness-agility',
    programId: 'prog-fitness',
    code: '01',
    title: 'Fitness',
    category: 'Skill Track',
    focusLabel: 'Stamina · Power · Speed · Mobility · Flexibility · Elasticity',
    shortDescription:
      'Targets stamina, power, speed, mobility, flexibility, and elasticity using approximately 200 exercises.',
    introduction:
      'Fitness training is designed to improve overall athletic conditioning, targeting stamina, power, speed, mobility, flexibility, and elasticity using approximately 200 exercises to develop movement and conditioning.',
    skillsCovered: [
      'Targets stamina, power, speed, mobility, flexibility, and elasticity',
      'Uses a wide range of exercises (approximately 200 exercises) to develop physical qualities',
      'Improves players’ overall movement and athletic conditioning',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Work on specific conditioning areas through structured drills and practice methods',
      'Develop physical performance progressively',
    ],
    relatedSlugs: ['batting', 'fast-bowling', 'fielding'],
    scheduleAndFeeNote: 'To be confirmed',
  },
  {
    slug: 'batting',
    programId: 'prog-batting',
    code: '02',
    title: 'Tape Ball Batting',
    category: 'Skill Track',
    focusLabel: 'Player Assessment · ~20–25 Methods Per Shot · Repetition',
    shortDescription:
      'Begins with assessing each player’s strengths and weaknesses, followed by approximately 20–25 practice methods per shot.',
    introduction:
      'Batting development begins with an assessment of each player’s strengths and weaknesses, followed by approximately 20–25 practice methods per shot with repetition to build technique, timing, control, and consistency.',
    skillsCovered: [
      'Assessment of each player’s strengths and weaknesses',
      'Shot development using approximately 20–25 practice methods per shot',
      'Repetition to build technique, timing, control, and consistency',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Practise specific batting areas and shots through structured methods',
      'Develop technique, timing, control, and consistency progressively',
    ],
    relatedSlugs: ['fast-bowling', 'fitness-agility', 'fielding'],
    scheduleAndFeeNote: 'To be confirmed',
  },
  {
    slug: 'fast-bowling',
    programId: 'prog-bowling',
    code: '03',
    title: 'Tape Ball Bowling',
    category: 'Skill Track',
    focusLabel: 'Speed · Accuracy · Line · Length',
    shortDescription:
      'Focuses on improving bowling speed, accuracy, line, and length through specific drills and repeated practice.',
    introduction:
      'Bowling training focuses on improving bowling speed, accuracy, line, and length through specific drills and repeated practice.',
    skillsCovered: [
      'Improving bowling speed and accuracy',
      'Developing line and length control',
      'Specific drills and repeated practice',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Work on specific bowling areas through targeted drills and practice methods',
      'Develop speed, accuracy, line, and length progressively',
    ],
    relatedSlugs: ['batting', 'fitness-agility', 'fielding'],
    scheduleAndFeeNote: 'To be confirmed',
  },
  {
    slug: 'fielding',
    programId: 'prog-fielding',
    code: '04',
    title: 'Fielding',
    category: 'Skill Track',
    focusLabel: 'Short Catches · Fast Catches · Long/High Catches · Ground Fielding',
    shortDescription:
      'Includes short catches, fast catches, long/high catches, and ground-fielding drills for catching, movement, reaction, and control.',
    introduction:
      'Fielding practice includes short catches, fast catches, long/high catches, and ground-fielding drills to improve catching, movement, reaction, and control.',
    skillsCovered: [
      'Short catches and fast catches',
      'Long and high catches',
      'Ground-fielding drills to improve catching, movement, reaction, and control',
    ],
    trainingApproach: [
      'Assess the player and identify strengths and weaknesses',
      'Work on catching and ground-fielding areas through specific drills',
      'Develop catching, movement, reaction, and control progressively',
    ],
    relatedSlugs: ['fitness-agility', 'batting', 'fast-bowling'],
    scheduleAndFeeNote: 'To be confirmed',
  },
];
