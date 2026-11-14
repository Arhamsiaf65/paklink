"use client";

import { motion } from "framer-motion";
import { Users, Building2, Shield, Zap, Smartphone, CreditCard, AlertTriangle, MapPin, Bell, Droplet, Globe, CheckCircle2, Upload } from "lucide-react";

const featuresLeft = [
  {
    title: "Anonymous Contact",
    description: "Reach the owner without revealing either phone number.",
    icon: Shield,
  },
  {
    title: "Instant Alerts",
    description: "Notify drivers in seconds through SMS, push notifications, and calls.",
    icon: Zap,
  },
  {
    title: "No App Needed",
    description: "Anyone can scan the QR using their phone camera.",
    icon: Smartphone,
  },
  {
    title: "Vehicle Identity",
    description: "Each Smart Tag is securely linked to its registered owner.",
    icon: CreditCard,
  }
];

const featuresRight = [
  {
    title: "Emergency Mode",
    description: "Quickly notify emergency contacts during an accident.",
    icon: AlertTriangle,
  },
  {
    title: "Fleet & Business Ready",
    description: "Manage hundreds of vehicles from one dashboard.",
    icon: Building2,
  },
  {
    title: "One Tag. Unlimited Use Cases.",
    description: "Parking, emergencies, deliveries, fleet vehicles, and much more.",
    icon: MapPin,
  },
  {
    title: "Works Anywhere",
    description: "No special hardware required—just a QR code and an internet connection.",
    icon: Globe,
  }
];

const LeftConnector = ({ index }: { index: number }) => {
  if (index === 0) return (
    <svg className="absolute left-full top-1/2 w-[120px] h-[160px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 0,0 C 60,0 60,160 120,160" />
      <circle cx="120" cy="160" r="3" fill="#f59e0b" className="shadow-[0_0_10px_#f59e0b]" />
    </svg>
  );
  if (index === 1) return (
    <svg className="absolute left-full top-1/2 w-[120px] h-[60px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 0,0 C 60,0 60,60 120,60" />
      <circle cx="120" cy="60" r="3" fill="#f59e0b" />
    </svg>
  );
  if (index === 2) return (
    <svg className="absolute left-full bottom-1/2 w-[120px] h-[60px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 0,60 C 60,60 60,0 120,0" />
      <circle cx="120" cy="0" r="3" fill="#f59e0b" />
    </svg>
  );
  if (index === 3) return (
    <svg className="absolute left-full bottom-1/2 w-[120px] h-[160px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 0,160 C 60,160 60,0 120,0" />
      <circle cx="120" cy="0" r="3" fill="#f59e0b" />
    </svg>
  );
  return null;
}

const RightConnector = ({ index }: { index: number }) => {
  if (index === 0) return (
    <svg className="absolute right-full top-1/2 w-[120px] h-[160px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 120,0 C 60,0 60,160 0,160" />
      <circle cx="0" cy="160" r="3" fill="#f59e0b" />
    </svg>
  );
  if (index === 1) return (
    <svg className="absolute right-full top-1/2 w-[120px] h-[60px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 120,0 C 60,0 60,60 0,60" />
      <circle cx="0" cy="60" r="3" fill="#f59e0b" />
    </svg>
  );
  if (index === 2) return (
    <svg className="absolute right-full bottom-1/2 w-[120px] h-[60px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 120,60 C 60,60 60,0 0,0" />
      <circle cx="0" cy="0" r="3" fill="#f59e0b" />
    </svg>
  );
  if (index === 3) return (
    <svg className="absolute right-full bottom-1/2 w-[120px] h-[160px] overflow-visible pointer-events-none hidden lg:block" fill="none" stroke="rgba(245,158,11,0.4)" strokeWidth="1.5">
      <path d="M 120,160 C 60,160 60,0 0,0" />
      <circle cx="0" cy="0" r="3" fill="#f59e0b" />
    </svg>
  );
  return null;
}

export function FeaturesHub() {
  return (
    <section className="w-full bg-white dark:bg-[#0B0D11] py-24 overflow-hidden relative font-sans transition-colors duration-300">
      
      {/* Background Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-amber-500/5 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="max-w-[1200px] mx-auto px-4 md:px-8 relative z-10">

        {/* Top Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-24 relative z-20 gap-10 md:gap-0">
           {/* Toggle Mockup */}
           <motion.div 
             initial={{ opacity: 0, x: -30 }}
             whileInView={{ opacity: 1, x: 0 }}
             viewport={{ once: true }}
             className="flex flex-col gap-2 bg-gray-50 dark:bg-[#14171E] border border-gray-200 dark:border-white/10 rounded-2xl p-2 w-[220px] shadow-2xl relative z-30"
           >
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30">
                 <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500 font-semibold text-sm">
                   <Users className="w-4 h-4" /> Car Owner
                 </div>
                 <div className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b]"></div>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-xl opacity-50">
                 <div className="flex items-center gap-2 text-gray-900 dark:text-white font-semibold text-sm">
                   <Building2 className="w-4 h-4" /> Business
                 </div>
              </div>
           </motion.div>

           {/* Title Area */}
           <motion.div 
             initial={{ opacity: 0, y: 50, scale: 0.9 }}
             whileInView={{ opacity: 1, y: 0, scale: 1 }}
             viewport={{ once: true }}
             transition={{ type: "spring", stiffness: 100, damping: 20 }}
             className="flex flex-col items-center md:items-center text-center flex-1"
           >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-amber-500/30 text-amber-600 dark:text-amber-500 text-[11px] font-bold tracking-widest uppercase mb-6 bg-amber-500/5">
                Everything Your Smart Tag Can Do
              </div>
              <h2 className="text-4xl md:text-[52px] font-display font-bold text-gray-900 dark:text-white mb-6 leading-[1.1]">
                Powerful Features.<br/>
                <span className="text-amber-500">All in One Smart Tag.</span>
              </h2>
              <p className="text-gray-600 dark:text-gray-400 max-w-[500px] text-[15px] leading-relaxed mx-auto">
                PakLink gives you everything you need to stay connected, protected and in control.
              </p>
           </motion.div>
           
           {/* Spacer to balance the toggle */}
           <div className="w-[220px] hidden md:block"></div>
        </div>

        {/* Radial Hub Layout */}
        <div className="relative w-full flex flex-col lg:flex-row items-center justify-between min-h-[700px] gap-8 lg:gap-0">
          
          {/* Center Glowing Tag (Absolute in center on desktop, normal flow on mobile) */}
          <div className="lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 z-20 flex items-center justify-center order-first lg:order-none mb-10 lg:mb-0">
            <motion.div 
              initial={{ opacity: 0, scale: 0, rotate: -45 }}
              whileInView={{ opacity: 1, scale: 1, rotate: 0 }}
              viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 150, damping: 15, delay: 0.2 }}
              className="relative w-[280px] h-[280px] rounded-full p-1 bg-gradient-to-b from-gray-200 to-gray-50 dark:from-white/20 dark:to-white/5 backdrop-blur-md shadow-[0_0_80px_rgba(245,158,11,0.15)] dark:shadow-[0_0_80px_rgba(245,158,11,0.25)]"
            >
              <div className="w-full h-full rounded-full bg-white dark:bg-[#0a0a0a] flex flex-col items-center justify-center border border-gray-200 dark:border-white/10 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-amber-500/10 to-transparent"></div>
                <h3 className="font-display text-gray-900 dark:text-white font-bold text-2xl italic tracking-wider mb-4 relative z-10 drop-shadow-sm dark:drop-shadow-md">PakLink</h3>
                
                {/* QR Code Mockup */}
                <div className="w-[120px] h-[120px] bg-white rounded-lg p-2 relative z-10 shadow-[0_0_30px_rgba(0,0,0,0.05)] dark:shadow-[0_0_30px_rgba(255,255,255,0.1)]">
                   <div className="w-full h-full border-4 border-black border-dashed flex items-center justify-center opacity-80">
                      <div className="w-8 h-8 bg-amber-500 text-black font-bold flex items-center justify-center rounded">P</div>
                   </div>
                </div>

                <div className="mt-4 flex flex-col items-center relative z-10">
                  <span className="text-gray-600 dark:text-white/80 text-[11px] uppercase tracking-widest mb-1">Scan to Connect</span>
                  <div className="flex gap-1">
                    <span className="w-1 h-1 rounded-full bg-amber-500 animate-pulse"></span>
                    <span className="w-1 h-1 rounded-full bg-amber-500 animate-pulse delay-75"></span>
                    <span className="w-1 h-1 rounded-full bg-amber-500 animate-pulse delay-150"></span>
                  </div>
                </div>
              </div>

              {/* Glowing ring edge */}
              <div className="absolute -inset-1 rounded-full border border-amber-500/20 dark:border-amber-500/30 -z-10 animate-[spin_10s_linear_infinite]"></div>
              <div className="absolute -inset-2 rounded-full border border-amber-500/10 -z-10 animate-[spin_15s_linear_infinite_reverse]"></div>
            </motion.div>
          </div>

          {/* Left Column */}
          <div className="w-full lg:w-[350px] flex flex-col gap-8 z-10 relative order-2 lg:order-none">
            {featuresLeft.map((f, i) => (
              <motion.div 
                initial={{ opacity: 0, x: -100, scale: 0.8, rotateY: 20 }}
                whileInView={{ opacity: 1, x: 0, scale: 1, rotateY: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.15, type: "spring", stiffness: 120, damping: 15 }}
                key={i} 
                className="relative flex items-center w-full bg-white dark:bg-[#14171E] border border-gray-100 dark:border-white/5 rounded-[20px] p-5 hover:border-gray-200 dark:hover:border-white/10 transition-colors z-20 shadow-xl dark:shadow-[0_0_30px_rgba(0,0,0,0.5)] group hover:-translate-y-1 hover:scale-105 duration-300"
              >
                {/* Icon */}
                <div className="w-[52px] h-[52px] rounded-full border border-amber-500/30 flex items-center justify-center bg-gray-50 dark:bg-[#0a0a0a] shrink-0 mr-4 shadow-[0_0_15px_rgba(245,158,11,0.1)] group-hover:shadow-[0_0_20px_rgba(245,158,11,0.2)] transition-shadow relative z-20">
                  <f.icon className="w-6 h-6 text-amber-500" />
                </div>
                {/* Text */}
                <div className="flex flex-col relative z-20">
                  <h4 className="text-gray-900 dark:text-white font-bold text-[15px] mb-1.5">{f.title}</h4>
                  <p className="text-gray-600 dark:text-gray-400 text-[12px] leading-relaxed">{f.description}</p>
                </div>
                {/* Connector */}
                <LeftConnector index={i} />
                {/* Glow Dot on edge */}
                <div className="absolute top-1/2 -translate-y-1/2 -right-1 w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b] hidden lg:block z-20"></div>
              </motion.div>
            ))}
          </div>

          {/* Right Column */}
          <div className="w-full lg:w-[350px] flex flex-col gap-8 z-10 relative order-3 lg:order-none">
            {featuresRight.map((f, i) => (
              <motion.div 
                initial={{ opacity: 0, x: 100, scale: 0.8, rotateY: -20 }}
                whileInView={{ opacity: 1, x: 0, scale: 1, rotateY: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.15, type: "spring", stiffness: 120, damping: 15 }}
                key={i} 
                className="relative flex items-center w-full bg-white dark:bg-[#14171E] border border-gray-100 dark:border-white/5 rounded-[20px] p-5 hover:border-gray-200 dark:hover:border-white/10 transition-colors z-20 shadow-xl dark:shadow-[0_0_30px_rgba(0,0,0,0.5)] group hover:-translate-y-1 hover:scale-105 duration-300"
              >
                {/* Glow Dot on edge */}
                <div className="absolute top-1/2 -translate-y-1/2 -left-1 w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_8px_#f59e0b] hidden lg:block z-20"></div>
                {/* Connector */}
                <RightConnector index={i} />
                {/* Icon */}
                <div className="w-[52px] h-[52px] rounded-full border border-amber-500/30 flex items-center justify-center bg-gray-50 dark:bg-[#0a0a0a] shrink-0 mr-4 shadow-[0_0_15px_rgba(245,158,11,0.1)] group-hover:shadow-[0_0_20px_rgba(245,158,11,0.2)] transition-shadow relative z-20">
                  <f.icon className="w-6 h-6 text-amber-500" />
                </div>
                {/* Text */}
                <div className="flex flex-col relative z-20">
                  <h4 className="text-gray-900 dark:text-white font-bold text-[15px] mb-1.5">{f.title}</h4>
                  <p className="text-gray-600 dark:text-gray-400 text-[12px] leading-relaxed">{f.description}</p>
                </div>
              </motion.div>
            ))}
          </div>

        </div>

        {/* Bottom Highlights Bar */}
        <motion.div 
          initial={{ opacity: 0, y: 100, scale: 0.9, rotateX: -15 }}
          whileInView={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.8, type: "spring", stiffness: 100, damping: 20 }}
          className="mt-24 relative z-20 w-full bg-white dark:bg-[#14171E] border border-gray-100 dark:border-white/5 rounded-[32px] lg:rounded-full px-6 py-6 lg:px-10 flex flex-col lg:flex-row flex-wrap items-center justify-between gap-6 lg:gap-4 shadow-2xl dark:shadow-[0_0_40px_rgba(0,0,0,0.5)] hover:shadow-amber-500/10 transition-shadow duration-500"
        >
           <div className="flex items-center gap-4 w-full lg:w-auto justify-center lg:justify-start">
             <span className="text-gray-900 dark:text-white font-bold text-2xl tracking-tighter">Edit</span>
           </div>
           
           <div className="flex flex-col sm:flex-row items-center gap-6 lg:gap-8 flex-1 justify-center">
             <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full border border-amber-500/20 bg-gray-50 dark:bg-black/50 flex items-center justify-center shrink-0">
                 <Shield className="w-4 h-4 text-amber-500" />
               </div>
               <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
                 <span className="text-gray-900 dark:text-white font-bold text-[13px] mb-0.5">100% Private</span>
                 <span className="text-gray-600 dark:text-gray-400 text-[11px] whitespace-nowrap">Your data stays safe.</span>
               </div>
             </div>

             <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full border border-amber-500/20 bg-gray-50 dark:bg-black/50 flex items-center justify-center shrink-0">
                 <Zap className="w-4 h-4 text-amber-500" />
               </div>
               <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
                 <span className="text-gray-900 dark:text-white font-bold text-[13px] mb-0.5">Works Anywhere</span>
                 <span className="text-gray-600 dark:text-gray-400 text-[11px] whitespace-nowrap">Just scan & connect.</span>
               </div>
             </div>

             <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full border border-amber-500/20 bg-gray-50 dark:bg-black/50 flex items-center justify-center shrink-0">
                 <CheckCircle2 className="w-4 h-4 text-amber-500" />
               </div>
               <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
                 <span className="text-gray-900 dark:text-white font-bold text-[13px] mb-0.5">No Monthly Fees</span>
                 <span className="text-gray-600 dark:text-gray-400 text-[11px] whitespace-nowrap">Pay once and use forever.</span>
               </div>
             </div>

             <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full border border-amber-500/20 bg-gray-50 dark:bg-black/50 flex items-center justify-center shrink-0">
                 <Globe className="w-4 h-4 text-amber-500" />
               </div>
               <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
                 <span className="text-gray-900 dark:text-white font-bold text-[13px] mb-0.5">For Everyone</span>
                 <span className="text-gray-600 dark:text-gray-400 text-[11px] whitespace-nowrap">Perfect for all vehicles.</span>
               </div>
             </div>
           </div>

           <div className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/5 cursor-pointer transition-colors shrink-0 mx-auto lg:mx-0 border border-gray-200 dark:border-transparent">
             <Upload className="w-5 h-5 text-gray-900 dark:text-white" />
           </div>
        </motion.div>

      </div>
    </section>
  );
}
