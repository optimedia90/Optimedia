import {lazy,Suspense,useState,useEffect} from "react";
import {OptOut} from "./OptOut";
import {Content,compose} from "./Content";
import {api} from "./api";
import {useLocation} from "react-router-dom";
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
  const [site,set]=useState(()=>compose([]))
  useEffect(()=>{
    let current=true
    if (!/^\/admin/i.test(pathname)) api("site").then(d=>{if(current)set(compose(d.items))}).catch(()=>{})
    return ()=>{current=false}
  },[pathname])
  useEffect(()=>{
    const blog=site.blog.find(x=>'/blog/'+x.slug===pathname)
    const service=site.services.find(x=>'/services/'+x.slug===pathname)
    const entry=blog||service||site.seo[0]
    document.title=entry.title
    let meta=document.querySelector('meta[name="description"]')
    if(!meta){meta=document.createElement("meta");meta.name="description";document.head.append(meta)}
    meta.content=entry.description||entry.shortDescription
  },[site,pathname])
  if(pathname.match(/^\/admin\/?$/i)) return <Suspense fallback={<p>Loading dashboard…</p>}><Admin/></Suspense>
  if(pathname==='/unsubscribe') return <OptOut/>
  return (
    <Content.Provider value={site}>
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
            <div
              style={{
                minHeight: "70vh",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
                fontFamily: "Arial, sans-serif",
                textAlign: "center",
                padding: "24px",
              }}
            >
              <h1>404 - Page Not Found</h1>
              <p>The page you are looking for does not exist.</p>
              <a href="/" style={{ color: "#2563eb" }}>
                Back to Home
              </a>
            </div>
          }
        />
      </Routes>
      </Suspense>

      <FloatingActions />
    </Content.Provider>
  );
}

export default App;
