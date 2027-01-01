export const SITE_NAME = 'SK Tape Ball Academy';
export const SITE_TAGLINE = 'WHERE DREAMS MEET OPPORTUNITIES.';
export const SITE_DESCRIPTION =
  'SK Tape Ball Academy is a professional cricket training academy in Sabzazar, Lahore, Pakistan, founded by Sami Khan on 18 August 2024.';

export const ACADEMY = {
  name: SITE_NAME,
  founder: 'Sami Khan',
  established: '18 August 2024',
  location: 'Sabzazar, Lahore, Pakistan',
  tagline: SITE_TAGLINE,
};

export const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/programs', label: 'Programs' },
  { href: '/coaches', label: 'Coaches' },
  { href: '/batches', label: 'Batches' },
  { href: '/players', label: 'Players' },
  { href: '/achievements', label: 'Achievements' },
  { href: '/matches', label: 'Matches' },
  { href: '/gallery', label: 'Gallery' },
  { href: '/news', label: 'News' },
  { href: '/facilities', label: 'Facilities' },
  { href: '/contact', label: 'Contact' },
] as const;

export const PROGRAMS = [
  { slug: 'batting', title: 'Batting Training', description: 'Technique, timing, shot selection and power hitting for tape-ball cricket.', icon: 'CricketBat' },
  { slug: 'bowling', title: 'Bowling Training', description: 'Pace, swing, accuracy and variations for tape-ball conditions.', icon: 'Target' },
  { slug: 'fielding', title: 'Fielding Training', description: 'Catching, ground fielding, throwing accuracy and agility.', icon: 'Shield' },
  { slug: 'wicketkeeping', title: 'Wicketkeeping', description: 'Glove work, footwork and match awareness behind the stumps.', icon: 'Hand' },
  { slug: 'fitness', title: 'Fitness & Agility', description: 'Strength, speed, endurance and injury prevention.', icon: 'Activity' },
  { slug: 'match-practice', title: 'Match Practice', description: 'Simulated match scenarios and game intelligence.', icon: 'Trophy' },
  { slug: 'overall-development', title: 'Overall Cricket Development', description: 'Holistic growth across all disciplines of the game.', icon: 'Star' },
] as const;

export const CONTACT = {
  phone: '+92 300 0000000',
  email: 'info@sktapeballacademy.com',
  whatsapp: '+92 300 0000000',
  address: 'Sabzazar, Lahore, Pakistan',
};
