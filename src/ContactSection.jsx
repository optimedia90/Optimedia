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
  const entries = instagram.map(item => ({
    url: instagramLink(item.permalink),
    title: item.title,
  })).filter(item => item.url)
  if (!entries.length) entries.push({ url: profile })
  return (
    <section className="relative w-full max-w-full overflow-hidden bg-[#F4FBF7] py-14 sm:py-20">
      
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

      <div className="mx-auto mt-9 flex max-w-7xl flex-wrap justify-center gap-6 px-3 sm:px-6">
        {entries.map(({ url, title }) => {
          const isProfile = url === profile
          const type = isProfile ? 'profile' : url.includes('/reel/') ? 'reel' : 'post'
          return (
            <article
              key={url}
              className="flex w-full max-w-[380px] flex-col overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm"
            >
              <iframe
                title={title || 'OptiMedia Instagram ' + type}
                className="w-full border-0"
                height={isProfile ? 470 : type === 'reel' ? 670 : 600}
                loading="lazy"
                src={url + 'embed/'}
                allow="encrypted-media; fullscreen; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
              />
              <a
                className="mt-auto flex items-center justify-center gap-2 border-t border-emerald-900/10 px-4 py-4 text-center text-sm font-bold text-[#00734c] hover:underline"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <InstagramIcon className="shrink-0" />
                <span className="break-words">{title || 'View ' + type + ' on Instagram'} ↗</span>
              </a>
            </article>
          )
        })}
      </div>
    </section>
  )
}
