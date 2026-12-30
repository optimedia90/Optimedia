import { validPhone } from "./contactFields";
import { address, directions } from "./office";
import { api } from "./api";
import { Mail, Phone, MapPin, Clock, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useSearchParams } from "react-router-dom";
import { useState } from "react";
export default function ContactFormSection({ pageTitle = false }) {
  const Heading = pageTitle ? "h1" : "h2";
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [searchParams] = useSearchParams();
  const selectedService = (searchParams.get("service") || "").trim().slice(0, 180);

  const sendEmail = async (e) => {
    e.preventDefault();

    if (busy) return;
    const form=e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!data.user_name.trim()) {
      setNotice("Please enter your name.");
      form.elements.namedItem("user_name").focus();
      return;
    }
    if (!validPhone(data.user_phone)) {
      setNotice("Enter a phone number with 7–15 digits, or leave it blank.");
      form.elements.namedItem("user_phone").focus();
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      await api("contact",data);
      form.reset();
      setNotice("Thank you! We received your enquiry.");
    } catch (err) {
      setNotice(err.status===400 ? "Check your name, email and phone number." : err.status===429 ? "Please wait before trying again." : "Unable to save your enquiry. Please check your details or contact us by phone.");
    } finally {setBusy(false)}
  };

  return (
    <section className="py-24 bg-[#f0fdf4]" id="contact-form">
      <style>{`
  #contact-form {
    overflow-x: clip;
    scroll-margin-top: 80px;
    overflow-wrap: anywhere;
  }

  #contact-form .grid > * {
    min-width: 0;
  }

  @media (max-width: 767px) {
    #contact-form {
      padding: 40px 0;
      width: 100%;
    }

    #contact-form > div {
      padding-inline: 16px;
    }

    #contact-form .grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 20px;
    }

    #contact-form .bg-white {
      width: 100%;
      min-width: 0;
      padding: 20px;
      border-radius: 20px;
    }

    #contact-form :is(h1, h2) {
      font-size: 30px;
      line-height: 1.2;
    }

    #contact-form h3 {
      font-size: 21px;
      margin-bottom: 22px;
    }

    #contact-form h4 {
      font-size: 14px;
      overflow-wrap: anywhere;
    }

    #contact-form .flex.gap-5 {
      gap: 12px;
      align-items: center;
    }

    #contact-form .flex.gap-5 > div:last-child {
      min-width: 0;
    }

    #contact-form .w-14 {
      width: 42px;
      height: 42px;
      flex-shrink: 0;
    }

    #contact-form input,
    #contact-form textarea {
      width: 100%;
      min-width: 0;
      box-sizing: border-box;
      padding: 14px;
      font-size: 16px;
    }

    #contact-form button {
      width: 100%;
      justify-content: center;
    }

    #contact-form .mb-16 {
      margin-bottom: 30px;
    }
  }
`}</style>
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
          className="text-center mb-16"
        >
          <span className="uppercase tracking-[3px] text-[#008751] font-bold">
            Contact Us
          </span>

          <Heading className="mt-4 text-5xl font-extrabold text-[#050865]">
            {selectedService
              ? `Let's Talk About ${selectedService}`
              : "Let's Start A Conversation"}
          </Heading>

          <p className="mt-6 max-w-2xl mx-auto text-gray-600 leading-8">
            {selectedService
              ? `Tell us about your ${selectedService} requirements and our experts will contact you within 24 hours.`
              : "Have a project in mind? We'd love to hear about it. Fill out the form and our team will get back to you soon."}
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-5 gap-10">
          {/* LEFT */}
          <motion.div
            initial={{ opacity: 0, x: -60 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="lg:col-span-2 bg-white rounded-[30px] p-10 shadow-xl"
          >
            <h3 className="text-2xl font-bold text-[#050865] mb-8">
              Contact Information
            </h3>

            <div className="space-y-8">
              <div className="flex gap-5">
                <div className="w-14 h-14 shrink-0 rounded-full bg-[#008751]/10 flex items-center justify-center">
                  <Phone className="text-[#008751]" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Phone</p>
                  <h4 className="font-bold text-[#050865]"><a className="hover:underline" href="tel:+919024040691">+91 90240 40691</a></h4>
                </div>
              </div>

              <div className="flex gap-5">
                <div className="w-14 h-14 shrink-0 rounded-full bg-[#008751]/10 flex items-center justify-center">
                  <Mail className="text-[#008751]" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <h4 className="font-bold text-[#050865]"><a className="hover:underline" href="mailto:optimediasolutions90@gmail.com">optimediasolutions90@gmail.com</a></h4>
                </div>
              </div>

              <div className="flex gap-5">
                <div className="w-14 h-14 shrink-0 rounded-full bg-[#008751]/10 flex items-center justify-center">
                  <MapPin className="text-[#008751]" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Office</p>
                  <h4 className="font-bold text-[#050865]"><a className="hover:underline" href={directions} target="_blank" rel="noopener noreferrer">{address}</a></h4>
                </div>
              </div>

              <div className="flex gap-5">
                <div className="w-14 h-14 shrink-0 rounded-full bg-[#008751]/10 flex items-center justify-center">
                  <Clock className="text-[#008751]" />
                </div>
                <div>
                  <p className="text-sm text-gray-500">Working Hours</p>
                  <h4 className="font-bold text-[#050865]">Mon - Sat : 9AM - 7PM</h4>
                </div>
              </div>
            </div>
          </motion.div>

          {/* RIGHT */}
          <motion.div
            initial={{ opacity: 0, x: 60 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8 }}
            className="lg:col-span-3 bg-white rounded-[30px] p-10 shadow-xl"
          >
            <form onSubmit={sendEmail} className="space-y-6">
              <div hidden aria-hidden="true"><input name="website_url" tabIndex={-1} autoComplete="off" /></div>
              <div className="grid md:grid-cols-2 gap-6">
                <input
                  type="text"
                  aria-label="Your Name" placeholder="Your Name"
                  name="user_name" maxLength={100}
                  required
                  className="w-full rounded-xl border border-gray-200 px-5 py-4 outline-none focus:border-[#008751]"
                />

                <input
                  type="email"
                  aria-label="Email Address" placeholder="Email Address"
                  name="user_email" maxLength={254}
                  required
                  className="w-full rounded-xl border border-gray-200 px-5 py-4 outline-none focus:border-[#008751]"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <input
                  type="tel"
                  aria-label="Phone Number" placeholder="Phone Number (optional)"
                  name="user_phone" maxLength={40}
                  className="w-full rounded-xl border border-gray-200 px-5 py-4 outline-none focus:border-[#008751]"
                />

                <input
                  type="text"
                  name="service" maxLength={180}
                  defaultValue={selectedService || ""}
                  aria-label="Interested Service" placeholder="Interested Service"
                  key={selectedService}
                  className="w-full rounded-xl border border-gray-200 px-5 py-4 outline-none focus:border-[#008751]"
                />
              </div>

              <textarea
                rows="6"
                name="message" maxLength={4000}
                aria-label="Tell us about your project..." placeholder="Tell us about your project (optional)"
                className="w-full rounded-xl border border-gray-200 px-5 py-4 outline-none resize-none focus:border-[#008751]"
              />

              <button
                type="submit" disabled={busy}
                className="inline-flex items-center gap-3 rounded-full bg-[#050865] px-8 py-4 font-semibold text-white transition-all hover:bg-[#008751]"
              >
                {busy?"Sending…":"Send Message"}
                <ArrowRight size={18} />
              </button>
            <p role="status" className="text-sm text-[#001147]">{notice}</p></form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
