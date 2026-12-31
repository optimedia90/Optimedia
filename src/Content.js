import { createContext, useContext } from 'react'
import { services } from './MainServices'
import { projects, services as featured } from './servicesData'
import { blogPostsData } from './blogsData'
import hero from './HeroImg.png'
export const Content = createContext({})
export const useSite = () => useContext(Content)
export function compose(items) {
  const out = {}
  for (const [kind, list] of Object.entries(defaults)) {
    const changes = items.filter((i) => i.kind === kind)
    // Prefer admin entries if the same media was already added manually.
    const known = list.filter(base => kind !== 'instagram' ||
      !changes.some(x => x.ref !== base.id && x.data.permalink === base.permalink)
    ).map((base) => {
      const ref = String(base.id),
        saved = changes.find((x) => x.ref === ref)
      const entry = { ...base, ...saved?.data, ref, revision: saved?.revision || 0 }
      if (kind === 'banner' && ref === 'home') {
        // Replace only the original template copy in older saved banners.
        if (['Expect Things', 'Expect Great Things'].includes(entry.title?.trim()) &&
            (!saved?.data?.subtitle || entry.subtitle === 'Digital Marketing')) {
          entry.title = base.title
          entry.subtitle = base.subtitle
        }
        if (entry.description === 'Accelerate your market capture with comprehensive marketing ecosystems built for scale. We design full-funnel strategies that unlock predictable revenue and continuous traction.') {
          entry.description = base.description
        }
      }
      return entry
    })
    const added = changes
      .filter((x) => !known.some((k) => k.ref === x.ref))
      .map((x) => ({
        ...x.data,
        id: x.ref,
        ref: x.ref,
        revision: x.revision,
        custom: true,
      }))
    out[kind] = [...added, ...known]
      .filter((x) => !x.removed)
      .map((x) => {
        if (kind === 'blog') {
          const d = x.published && new Date(x.published + 'T00:00Z')
          return {
            ...x,
            content: x.body.split(/\n+/),
            date: d ? x.published.slice(-2) : x.date,
            monthYear: d
              ? d
                  .toLocaleDateString('en-GB', {
                    month: 'short',
                    year: 'numeric',
                    timeZone: 'UTC',
                  })
                  .toUpperCase()
              : x.monthYear,
          }
        }
        if (kind === 'team')
          return {
            ...x,
            skills: x.expertise
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean),
            socials: x.socials || [],
          }
        if (kind === 'services')
          return { ...x, heroImage: x.image || x.heroImage }
        return x
      })
  }
  return out
}
const teamMembers = [
  {
    id: 1,
    name: 'Aarav Sharma',
    role: 'Web Developer',
    image:
      'https://images.unsplash.com/photo-1568602471122-7832951cc4c5?auto=format&fit=crop&q=80&w=500',
    skills: ['HTML', 'CSS', 'JavaScript', 'React'],
    socials: ['facebook', 'linkedin', 'instagram', 'dribbble'],
  },
  {
    id: 2,
    name: 'Priya Verma',
    role: 'Video Editor',
    image:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=500',
    skills: ['Premiere Pro', 'After Effects', 'DaVinci Resolve'],
    socials: ['facebook', 'linkedin', 'instagram', 'dribbble'],
  },
  {
    id: 3,
    name: 'Rohan Mehta',
    role: 'Digital Marketing Expert',
    image:
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80&w=500',
    skills: ['SEO', 'Google Ads', 'Social Ads'],
    socials: ['facebook', 'linkedin', 'instagram', 'dribbble'],
  },
  {
    id: 4,
    name: 'Kabir Singh',
    role: 'Videographer & Editor',
    image:
      'https://images.unsplash.com/photo-1601412436009-d964bd02edbc?auto=format&fit=crop&q=80&w=500',
    skills: ['Cinematography', 'Lighting', 'Premiere Pro'],
    socials: ['facebook', 'linkedin', 'instagram', 'dribbble'],
  },
  {
    id: 5,
    name: 'Ananya Joshi',
    role: 'Graphic Designer',
    image:
      'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=500',
    skills: ['Photoshop', 'Illustrator', 'Figma'],
    socials: ['facebook', 'linkedin', 'instagram', 'dribbble'],
  },
]
const defaults = {
  banner: [
    {
      id: 'home',
      title: 'Digital Marketing',
      subtitle: 'Agency in Churu',
      image: hero,
      description:
        'We help businesses in Churu reach customers through local SEO, social media and paid ads. We also build websites that make it easy to enquire or buy.',
    },
  ],
  seo: [
    {
      id: 'home',
      title: 'Digital Marketing Agency in Churu | OptiMedia Solutions',
      description:
        'Grow your business with SEO, social media marketing, paid ads, branding and website development from OptiMedia Solutions in Churu, Rajasthan.',
    },
  ],
  team: teamMembers.map((x) => ({ ...x, expertise: x.skills.join(', ') })),
  blog: blogPostsData.map((x) => ({ ...x, body: x.content.join('\n\n') })),
  portfolio: projects,
  featured,
  instagram: [
    { id: 'DYluAlQRiyb', permalink: 'https://www.instagram.com/reel/DYluAlQRiyb/' },
    { id: 'DReGlrAksac', permalink: 'https://www.instagram.com/p/DReGlrAksac/' },
  ],
  services,
}
