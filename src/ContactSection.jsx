import { useEffect, useState, useRef } from 'react'
import { api } from './api'

import './instagramStrip.css'
import { useSite } from './Content'
import { handle, profile, instagramLink } from './instagram'

// Custom Instagram Vector Icon Fallback
const InstagramIcon = ({ size = 18, className = "" }) => (
  <svg 
    viewBox="0 0 24 24" 
    width={size} 
    height={size} 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2.5" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

export default function ContactSection() {
  const { instagram } = useSite()
  const section = useRef(null)
  const [feed, setFeed] = useState([])
  const [covers, setCovers] = useState({})
  useEffect(() => {
    let active = true
    function loadFeed() {
      api('instagram').then(data => {
        if (active && Array.isArray(data)) setFeed(data)
      }).catch(() => {})
      import('./instagramCovers').then(module => {
        if (active) setCovers(module.default)
      }).catch(() => {})
    }
    if (!window.IntersectionObserver) {
      loadFeed()
      return () => { active = false }
    }
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      observer.disconnect()
      loadFeed()
    }, { rootMargin: '1400px' })
    observer.observe(section.current)
    return () => { active = false; observer.disconnect() }
  }, [])
  const cards = new Map()
  for (const item of [...feed, ...instagram]) {
    const url = instagramLink(item.permalink)
    if (!url) continue
    const id = url.split('/')[4]
    const image = item.image || covers[id]
    if (image && !cards.has(id)) cards.set(id, { id, url, image, title: item.title })
  }
  for (const path of ["p/DVaiDleknmN","p/DTCbmNpEmlS","reel/DUDa3IFkrYR","p/DaFoFXKmr1n","p/DauP9piGm4b","p/DcLf_14moA1"]) {
    const url = 'https://www.instagram.com/' + path + '/'
    const id = path.split('/')[1]
    if (!cards.has(id)) cards.set(id, { id, url, image: covers[id], title: 'OptiMedia Instagram ' + (path.startsWith('reel/') ? 'reel' : 'post') })
  }
  const entries = [...cards.values()].filter(
  item => Boolean(item.image)
)
  const repeats = entries.length ? Math.ceil(12 / entries.length) : 0
  return (
    <section ref={section} className="relative w-full max-w-full overflow-hidden bg-[#F4FBF7] py-14 sm:py-20">
      
      {/* Decorative Vector Lines and Grid dots from reference image */}
      <div className="absolute top-12 left-10 grid grid-cols-4 gap-1.5 opacity-20 select-none">
        {[...Array(16)].map((_, i) => <div key={i} className="w-1.5 h-1.5 rounded-full bg-slate-400" />)}
      </div>
      <div className="absolute top-20 right-16 grid grid-cols-4 gap-1.5 opacity-20 select-none">
        {[...Array(16)].map((_, i) => <div key={i} className="w-1.5 h-1.5 rounded-full bg-slate-400" />)}
      </div>

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        
        {/* Upper Heading Meta Block */}
        <div className="text-center flex flex-col items-center">
          <a
            href={profile}
            target="_blank"
            rel="noopener noreferrer"
            className="mb-3 inline-flex max-w-full items-center justify-center gap-2 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#008751] transition-opacity hover:opacity-80 sm:text-xs sm:tracking-[0.2em]"
          >
            <div className="w-4 h-4 rounded-full bg-[#E6F3FA] flex items-center justify-center text-[#008751]">
              <InstagramIcon size={10} />
            </div>
            Follow Us On Instagram
          </a>
          
          <a
            href={profile}
            target="_blank"
            rel="noopener noreferrer"
            className="block w-full max-w-full break-words px-1 text-center text-[clamp(1.35rem,5.7vw,3rem)] font-black leading-[1.12] tracking-[-0.035em] text-[#001147] transition-colors hover:text-[#008751] sm:px-0"
          >
            @{handle}
          </a>
          
          {/* Decorative green accent dash line */}
          <div className="flex items-center gap-1.5 mt-4">
            <div className="w-6 h-[2px] bg-[#008751]" />
            <div className="w-1.5 h-1.5 rounded-full bg-[#008751]" />
            <div className="w-6 h-[2px] bg-[#008751]" />
          </div>
        </div>

      </div>

      {entries.length === 0 ? <div aria-hidden="true" className="mt-10 h-[292px] sm:mt-14 sm:h-[352px]" /> : (
        <div className="ig-window relative mt-10 w-full select-none overflow-hidden py-4 sm:mt-14">
          <div className="ig-track flex w-max">
            {Array.from({ length: repeats * 2 }, (_, copy) => (
              <div key={copy} aria-hidden={copy > 0} className="ig-set flex gap-4 pr-4 sm:gap-6 sm:pr-6">
                {entries.map(({ id, image, title, url }) => (
                  <a key={id} href={url} target="_blank" rel="noopener noreferrer"
                    tabIndex={copy ? -1 : 0}
                    className="relative block h-[260px] w-[72vw] max-w-[260px] flex-shrink-0 cursor-pointer overflow-hidden rounded-[26px] border border-slate-100 bg-white shadow-sm group sm:h-[320px] sm:w-[240px] sm:max-w-none sm:rounded-[32px]">
                    {image ? <img loading="lazy" decoding="async" src={image} alt={title || 'OptiMedia Instagram ' + (url.includes('/reel/') ? 'reel' : 'post')}
                      referrerPolicy="no-referrer"
                      onError={event => {
                        const img = event.currentTarget
                        if (covers[id] && img.src !== covers[id]) img.src = covers[id]
                        else { img.closest("a").hidden = true }
                      }}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : null }
                    <span className="absolute bottom-4 right-4 w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                      <InstagramIcon size={14} className="text-pink-600" />
                    </span>
                  </a>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
