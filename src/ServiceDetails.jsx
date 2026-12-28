import { Link, useParams } from "react-router-dom";
import { useEffect } from "react";


import Navbar from "./Navbar";
import Footer from "./Footer";

import {useSite} from "./Content";

import ServiceHero from "./ServiceHero";
import ServiceOverview from "./ServiceOverview";
import ServiceBenefits from "./ServiceBenefits";
import ServiceProcess from "./ServiceProcess";
import ServiceFAQ from "./ServiceFAQ";
import ServiceCTA from "./ServiceCTA";
import ServiceTypes from "./ServiceTypes";


export default function ServiceDetails() {
 const {services}=useSite();
  
  const { slug } = useParams();

  const service = services.find((item) => item.slug === slug);

  useEffect(() => {
  window.scrollTo({
    top: 0,
    behavior: "auto",
  });
}, [slug]);

  // Service Not Found
  if (service?.custom) return <><Navbar/><main className="mx-auto max-w-4xl px-6 py-24">
    <h1 className="text-4xl font-bold text-blue-950">{service.title}</h1>
    <p className="my-6 text-xl">{service.shortDescription}</p>
    {service.image && <img className="w-full rounded-2xl" src={service.image} alt={service.title}/>}
    <p className="my-8 whitespace-pre-line">{service.overview}</p>
    <Link className="text-emerald-700 underline" to={'/contact?service='+encodeURIComponent(service.title)+"#contact-form"}>Request a quote</Link>
  </main><Footer/></>
  if (!service) {
    return (
      <>
        <Navbar />

        <section className="min-h-[70vh] flex items-center justify-center bg-[#f0fdf4]">
          <div className="text-center px-6">

            <h1 className="text-5xl font-black text-[#050865]">
              Service Not Found
            </h1>

            <p className="mt-5 text-gray-600">
              Sorry, the service you are looking for doesn't exist.
            </p>

            <Link
              to="/services"
              className="mt-8 inline-flex rounded-full bg-[#050865] px-8 py-4 text-white transition hover:bg-[#008751]"
            >
              Back To Services
            </Link>

          </div>
        </section>

        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />

      {/* Hero */}
      <ServiceHero service={service} />

      {/* Overview */}
      <ServiceOverview service={service} />

      <ServiceTypes service={service} />

      <ServiceBenefits service={service} />

      <ServiceProcess service={service} />

      <ServiceFAQ service={service} />

      <ServiceCTA service={service} />

      <Footer />
    </>
  );
}
