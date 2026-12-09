// Add a highlight: drop a .webp into public/images/highlights/ and add an entry below.
// Paths have no leading slash so they work on localhost, GitHub Pages and a custom domain.
export type HighlightCategory = 'Event' | 'Portrait' | 'Night' | 'Commercial' | 'Street'

export interface Highlight {
  image: string
  thumb: string
  width: number
  height: number
  title: string
  caption: string
  category: HighlightCategory
  postUrl: string
}

export const photographyHighlights: Highlight[] = [
  {
    image: 'images/highlights/shot-1.webp',
    thumb: 'images/highlights/shot-1-sm.webp',
    width: 1313,
    height: 1726,
    title: 'Blue hour on the river',
    caption: 'Shot in the last minutes of light, so the city glow falls into soft bokeh behind a red-and-black look.',
    category: 'Portrait',
    postUrl: 'https://www.instagram.com/style_creation_photography/p/DYz8O7cIvaa/',
  },
  {
    image: 'images/highlights/shot-2.webp',
    thumb: 'images/highlights/shot-2-sm.webp',
    width: 1440,
    height: 1920,
    title: 'Garden lights',
    caption: 'Warm practical lights through the palms, with a gentle key on the face so the velvet keeps its colour.',
    category: 'Night',
    postUrl: 'https://www.instagram.com/style_creation_photography/p/DVKBJ8OCGIk/',
  },
  {
    image: 'images/highlights/shot-3.webp',
    thumb: 'images/highlights/shot-3-sm.webp',
    width: 1440,
    height: 1919,
    title: 'Strings on the steps',
    caption: 'A low angle and an overcast sky as a giant softbox, giving an urban backdrop a storybook feel.',
    category: 'Portrait',
    postUrl: 'https://www.instagram.com/style_creation_photography/p/DSD3H-vCGSC/',
  },
]
