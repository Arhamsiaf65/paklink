"use client";

import { motion } from "framer-motion";
import {
  ArrowRight, Phone, ShieldCheck, Building2, Users, Bell, 
  PartyPopper, Building, ShoppingBag, Briefcase, Plus, Plane
} from "lucide-react";
import Image from "next/image";

export function BusinessSection() {
  const industries = [
    {
      title: "Events & Venues",
      description: "Seamless parking for guests. Log entries, notify owners, and manage large events effortlessly.",
      icon: PartyPopper,
      image: "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&q=80&w=600&h=400"
    },
    {
      title: "Residential Societies",
      description: "Control visitor parking, improve security and ensure smooth vehicle movement in your community.",
      icon: Building,
      image: "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&q=80&w=600&h=400"
    },
    {
      title: "Shopping Malls",
      description: "Reduce congestion, manage parking zones and quickly resolve vehicle blocking issues.",
      icon: ShoppingBag,
      image: "https://images.unsplash.com/photo-1519567281799-971525526b0f?auto=format&fit=crop&q=80&w=600&h=400"
    },
    {
      title: "Corporate Offices",
      description: "Manage employee parking, visitors and company fleets with complete visibility and control.",
      icon: Briefcase,
      image: "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&q=80&w=600&h=400"
    },
    {
      title: "Hospitals",
      description: "Ensure quick access for emergency vehicles and manage staff & visitor parking efficiently.",
      icon: Plus,
      image: "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&q=80&w=600&h=400"
    },
    {
      title: "Airports & Transport",
      description: "Streamline vehicle flow, manage pick & drop zones and communicate with drivers instantly.",
      icon: Plane,
      image: "https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&q=80&w=600&h=400"
    }
  ];

  return (
    <section className="w-full bg-white dark:bg-[#0a0a0a] py-24 overflow-hidden relative font-sans transition-colors duration-300">
      <div className="max-w-[1400px] mx-auto px-4 md:px-8 relative z-10 flex flex-col lg:flex-row gap-16 lg:gap-12 xl:gap-20">
        
        {/* Left Column: Text & Features */}
        <div className="w-full lg:w-[400px] xl:w-[450px] shrink-0 flex flex-col lg:sticky lg:top-32 h-fit">
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex items-center gap-2 text-amber-500 font-bold text-xs tracking-widest uppercase mb-6"
          >
            <span className="w-2 h-2 bg-amber-500 rounded-full"></span> FOR BUSINESSES
          </motion.div>

          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-4xl md:text-5xl font-display font-bold text-gray-900 dark:text-white mb-6 leading-[1.1] tracking-tight"
          >
            Smart Vehicle Management <br />for <span className="text-amber-500">Every Business.</span>
          </motion.h2>

          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-gray-600 dark:text-gray-400 text-base leading-relaxed mb-10"
          >
            One smart tag. Endless possibilities. Simplify parking, communication, and security across your operations.
          </motion.p>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.7 }}
            className="flex flex-col sm:flex-row gap-4 mb-8"
          >
            <button className="h-12 px-6 rounded-lg bg-amber-500 text-white dark:text-[#111] font-bold flex items-center justify-center gap-2 hover:bg-amber-600 transition-colors shadow-sm">
              Request a Demo <ArrowRight className="w-4 h-4" />
            </button>
            <button className="h-12 px-6 rounded-lg bg-white dark:bg-[#14171E] border border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 font-bold flex items-center justify-center gap-2 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors shadow-sm">
              <Phone className="w-4 h-4" /> Contact Sales
            </button>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.8 }}
            className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-sm font-medium"
          >
            <ShieldCheck className="w-4 h-4 text-gray-400" />
            Trusted by businesses across industries
          </motion.div>

        </div>

        {/* Right Column: Industry Grid */}
        <div className="flex-1 flex flex-col">
          
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <div className="flex items-center justify-center gap-4 mb-3">
              <div className="h-[1px] w-12 bg-gradient-to-r from-transparent to-gray-200 dark:to-gray-800"></div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Perfect for Any Industry</h3>
              <div className="h-[1px] w-12 bg-gradient-to-l from-transparent to-gray-200 dark:to-gray-800"></div>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400">One solution for all your parking and vehicle communication needs.</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-10">
            {industries.map((industry, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 + (i * 0.1) }}
                className="group flex flex-col bg-white dark:bg-[#14171E] rounded-[24px] p-2 border border-gray-100 dark:border-white/5 shadow-sm hover:shadow-[0_20px_40px_rgba(0,0,0,0.06)] dark:hover:shadow-[0_20px_40px_rgba(0,0,0,0.4)] transition-all duration-500 hover:-translate-y-1"
              >
                {/* Image Card */}
                <div className="relative w-full aspect-[3/2] rounded-[18px] overflow-hidden mb-5 bg-gray-100 dark:bg-gray-900 shadow-inner">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
                  <img 
                    src={industry.image} 
                    alt={industry.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  {/* Floating Icon */}
                  <div className="absolute bottom-4 left-4 w-12 h-12 bg-white/90 backdrop-blur-md dark:bg-black/60 dark:backdrop-blur-xl rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.12)] border border-white/20 flex items-center justify-center z-20 group-hover:bg-amber-500 group-hover:border-amber-400 transition-colors duration-300">
                    <industry.icon className="w-5 h-5 text-gray-900 dark:text-white group-hover:text-white transition-colors" />
                  </div>
                </div>

                {/* Text Content */}
                <div className="flex flex-col px-3 pb-3">
                  <h4 className="text-[17px] font-bold text-gray-900 dark:text-white mb-2 tracking-tight group-hover:text-amber-500 transition-colors">{industry.title}</h4>
                  <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-relaxed font-medium">
                    {industry.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>

        </div>

      </div>
    </section>
  );
}
