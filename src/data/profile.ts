// Edit contact details and links here. Everything on the site reads from this file.
export const profile = {
  name: 'Tharusha Fernando',
  shortName: 'TH',
  tagline: 'Tech, lens and bar, done properly.',
  location: 'Rome, Italy',
  phoneDisplay: '+39 324 959 5352',
  // International format, digits only, for wa.me and tel: links
  phoneE164: '393249595352',
  email: 'thfernando@proton.me',
  links: {
    linkedin: 'https://www.linkedin.com/in/tharusha-fernando-626385387/',
    github: 'https://github.com/Tom016',
    instagram: 'https://www.instagram.com/style_creation_photography/',
    facebook: 'https://www.facebook.com/profile.php?id=100084330557439',
  },
  instagramHandle: '@style_creation_photography',
} as const

export type Profile = typeof profile
