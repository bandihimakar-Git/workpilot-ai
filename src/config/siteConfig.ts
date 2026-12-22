/**
 * Configurable public site profile and contact details.
 * Leave optional fields as empty strings until you are ready to publish them.
 * Do not commit private secrets or API keys to this file.
 */
export const siteConfig = {
  project: {
    name: 'MeetSync AI',
    workspaceLabel: 'WorkPilot AI',
    tagline: 'Independent student portfolio project for structured meeting intelligence.',
    lastUpdated: 'December 2026',
  },
  developer: {
    name: 'Bandi Himakar',
    title: 'B.Tech Computer Science Student · AI & Machine Learning',
    bio: 'Bandi Himakar is a B.Tech Computer Science student specializing in Artificial Intelligence and Machine Learning. MeetSync AI was built independently as a portfolio project to explore practical, human-in-the-loop business applications using modern web engineering and generative AI.',
    // Set full https:// URLs when ready (for example: 'https://www.linkedin.com/in/your-handle')
    linkedinUrl: '',
    githubUrl: '',
  },
  contact: {
    // Set your preferred public email address when ready (intentionally left blank)
    email: '',
    // Optional public location or timezone label (for example: 'India · IST')
    location: '',
    availabilityNote: 'Open to internship opportunities, technical discussions, and constructive project feedback.',
  },
} as const;

export function isConfiguredUrl(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\/.+/i.test(trimmed);
}

export function isConfiguredEmail(value: string): boolean {
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}
