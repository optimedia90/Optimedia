import {updateHead} from "./seo.js";
import {lazy,Suspense,useState,useEffect} from "react";
import {OptOut} from "./OptOut";
import {Content,compose} from "./Content";
import {api} from "./api";
import {useLocation} from "react-router-dom";
const Dashboard=lazy(()=>import('./Dashboard'));
const Admin=lazy(()=>import("./Admin"));
import { Navigate, Routes, Route } from "react-router-dom";

import Home from "./Home";
const About = lazy(() => import("./About"));
const Contact = lazy(() => import("./Contect"));
import ScrollToTop from "./ScrollToTop";
import FloatingActions from "./FloatingActions";
import LoadingScreen from "./LoadingScreen";
const Blog = lazy(() => import("./Blog"));
const BlogDetailPage = lazy(() => import("./BlogDetailPage"));
const Services = lazy(() => import("./Services"));
const ServiceDetails = lazy(() => import("./ServiceDetails"));
const PrivacyPolicy = lazy(() => import("./PrivacyPolicy"));
const TermsOfService = lazy(() => import("./TermsOfService"));

function App() {
  const {pathname,search,hash}=useLocation();
  const [site,set]=useState(null)
  const [defaults]=useState(()=>compose([]))
  useEffect(()=>{
    let current=true
    if (!/^\/(admin|dashboard)/i.test(pathname)) api("site").then(d=>{if(current)set(compose(d.items))}).catch(()=>{})
    return ()=>{current=false}
  },[pathname])
  useEffect(()=>{
    // Keep server-rendered CMS tags while the initial request is pending.
    if (site || !document.head.dataset.origin) updateHead(site || defaults,pathname)
  },[site,defaults,pathname])
  if(pathname.match(/^\/admin\/?$/i)) return <Suspense fallback={<p>Loading dashboard…</p>}><Admin/></Suspense>
  if(/^\/dashboard\/?$/i.test(pathname)) return <Suspense fallback={<p role="status">Loading dashboard…</p>}><Dashboard/></Suspense>
  if(pathname==='/unsubscribe') return <OptOut/>
  return (
    <Content.Provider value={site || defaults}>
      <LoadingScreen />
      <ScrollToTop />

      <Suspense fallback={<div className="min-h-screen grid place-items-center" role="status">Loading…</div>}>
      <Routes>

        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/contect" element={<Navigate replace to={{pathname:"/contact",search,hash}} />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogDetailPage />} />
        <Route path="/services" element={<Services />} />
        <Route path="/services/:slug" element={<ServiceDetails />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/terms-of-service" element={<TermsOfService />} />

        <Route
          path="*"
          element={
            <main className="min-h-screen grid place-items-center bg-emerald-50 px-6 text-center text-[#031660]">
              <div>
                <img src="/loading-logo.png" alt="OptiMedia Solutions" className="mx-auto mb-6 h-16 w-16 object-contain"/>
                <p className="font-bold tracking-widest text-emerald-700">ERROR 404</p>
                <h1 className="my-4 text-4xl font-extrabold">Page not found</h1>
                <p className="mb-8 text-slate-600">This page may have moved. Try the homepage or explore our services.</p>
                <a className="inline-block rounded-full bg-[#031660] px-6 py-3 text-white" href="/">Back to home</a>
                <a className="inline-block px-6 py-3 font-bold text-emerald-700" href="/services">Our services →</a>
              </div>
            </main>
          }
        />
      </Routes>
      </Suspense>

      <FloatingActions />
    </Content.Provider>
  );
}

export default App;
