import {
  Check,
  BadgePercent,
  DollarSign,
  BarChart3,
  ArrowUpRight,
} from "lucide-react";

import AboutImg from "./AboutImg.png";
import { useState, useRef } from "react";

export default function AboutSection({ pageTitle = false }) {
  const Heading = pageTitle ? "h1" : "h2";
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const imageAreaRef = useRef(null);

  const handleImageMouseMove = (event) => {
    if (!imageAreaRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = imageAreaRef.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setPointer({ x, y });
  };

  const resetPointer = () => setPointer({ x: 0, y: 0 });

  const iconMotion = (strength) => ({
    transform: `translate3d(${pointer.x * strength}px, ${pointer.y * strength}px, 0)`,
    transition: "transform 180ms ease-out",
    willChange: "transform",
  });

  return (
    <section className="py-24 bg-[#f0fdf4] overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-20 items-center">
          {/* Image with cursor-responsive floating decorative icons */}
          <div
            ref={imageAreaRef}
            onMouseMove={handleImageMouseMove}
            onMouseLeave={resetPointer}
            className="relative flex justify-center"
          >
            <div className="absolute w-[520px] h-[520px] bg-[#FCEAE4] rounded-full -z-10" />

            <img loading="lazy" decoding="async"
              src={AboutImg}
              alt="About"
              className="w-full max-w-[600px]"
            />

            <div
              style={iconMotion(-26)}
              className="absolute top-6 left-4 w-20 h-20 rounded-full bg-[#D7EEFF] border-2 border-[#1F2937] flex items-center justify-center shadow-lg"
            >
              <BadgePercent size={42} className="text-[#1F2937]" />
            </div>

            <div
              style={iconMotion(34)}
              className="absolute top-16 right-12 w-16 h-16 rounded-full bg-[#FFD89B] border-2 border-[#1F2937] flex items-center justify-center shadow-lg"
            >
              <DollarSign size={32} className="text-[#1F2937]" />
            </div>

            <div
              style={iconMotion(-42)}
              className="absolute bottom-32 right-16 text-orange-400 drop-shadow-sm"
              aria-hidden="true"
            >
              <ArrowUpRight size={62} strokeWidth={2.5} />
            </div>

            <div className="absolute bottom-0 left-0 bg-white rounded-2xl shadow-xl px-5 py-4 flex gap-4 items-center">
              <div className="w-12 h-12 rounded-lg bg-orange-100 flex items-center justify-center">
                <BarChart3 className="text-[#04704f]" />
              </div>
              <div>
                <p className="text-gray-600 text-sm">Based in Rajasthan</p>
                <p className="text-3xl font-bold text-[#111827]">Churu</p>
              </div>
            </div>
          </div>

          {/* About copy */}
          <div>
            <span className="text-[#04704f] font-semibold uppercase tracking-wide">
              About OptiMedia Solutions
            </span>

            <Heading className="mt-4 text-5xl lg:text-5xl font-extrabold leading-tight text-[#091A46]">
              How We Help Local Businesses
            </Heading>

            <p className="mt-8 text-lg leading-9 text-gray-600">
              We start with what your customers need. For a local shop, that might mean appearing in nearby searches. For an online store, it could mean better product photos and a simpler path to checkout.
            </p>

            <div className="mt-12 grid md:grid-cols-2 gap-10">
              <div>
                <h3 className="text-4xl font-bold text-[#091A46] leading-tight">Our Services</h3>
              </div>

              <div className="space-y-6">
                {[
                  "Website Development",
                  "Local SEO",
                  "Social Media Marketing",
                  "Product Photography",
                ].map((item, index) => (
                  <div key={index} className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-full bg-[#FFE3DB] flex items-center justify-center">
                      <Check size={18} className="text-[#04704f]" />
                    </div>
                    <span className="text-xl font-semibold text-[#111827]">
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
