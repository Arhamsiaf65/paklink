"use client";

import { motion } from "framer-motion";
import { Camera, Smartphone, Bell } from "lucide-react";

const steps = [
  {
    num: "01",
    title: "Point your\ncamera at the tag",
    desc: "Open your phone camera and scan the Smart Tag on the windshield. No app needed.",
    icon: <Camera className="w-8 h-8 text-gray-800 dark:text-white" />
  },
  {
    num: "02",
    title: "Choose\nwhat's wrong",
    desc: "Select the issue and add a quick note if needed. It's fast and simple.",
    customElement: (
      <div className="w-[120px] h-[210px] rounded-[20px] border-[3px] border-gray-300 dark:border-[#333] bg-gray-200 dark:bg-[#0a0a0a] overflow-hidden flex flex-col shadow-[0_0_30px_rgba(245,158,11,0.15)] relative mt-[-60px]">
        {/* Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-3.5 bg-gray-300 dark:bg-[#333] rounded-b-[6px] z-10 flex justify-center items-end pb-1">
          <div className="w-3 h-0.5 bg-gray-400 dark:bg-[#111] rounded-full"></div>
        </div>
        
        {/* Screen Content */}
        <div className="flex flex-col h-full bg-white dark:bg-[#111] p-2.5 pt-6 relative">
          <h4 className="font-bold text-[9px] mb-2 text-gray-900 dark:text-white/90">What's wrong?</h4>
          <div className="space-y-1.5 flex-1">
            {["Blocked Driveway", "Dead Headlights", "Other Issue"].map((issue, i) => (
              <div key={i} className={`p-1.5 rounded-[6px] border flex items-center gap-1.5 text-[6.5px] font-medium ${i === 0 ? 'border-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-500' : 'border-gray-200 dark:border-[#333] text-gray-500 dark:text-gray-400'}`}>
                <div className={`w-2.5 h-2.5 rounded-full flex items-center justify-center shrink-0 ${i === 0 ? 'bg-amber-500' : 'border border-gray-300 dark:border-[#444]'}`}>
                  {i === 0 && <div className="w-[3px] h-[3px] bg-white dark:bg-[#111] rounded-full"></div>}
                </div>
                <span className="truncate leading-tight">{issue}</span>
              </div>
            ))}
          </div>
          <div className="mt-auto pt-2">
            <div className="w-full h-6 bg-amber-500 rounded-[6px] flex items-center justify-center text-white dark:text-[#111] font-bold text-[7.5px] shadow-sm">
              Send Alert
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    num: "03",
    title: "Owner is\nnotified instantly",
    desc: "The owner gets your message right away — privately and anonymously.",
    icon: <Bell className="w-8 h-8 text-gray-800 dark:text-white" />
  }
];

export function HowItWorksTimeline() {
  return (
    <div className="w-full bg-white dark:bg-[#0a0a0a] py-24 relative overflow-hidden mt-8 md:mt-24 transition-colors duration-300">
      
      {/* Eyebrow Header */}
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        className="text-center mb-16 relative z-10"
      >
        <span className="inline-flex items-center gap-4 text-[13px] tracking-[0.25em] text-gray-900 dark:text-white font-bold uppercase">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(255,178,56,0.8)]"></span>
          How it works
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_8px_rgba(255,178,56,0.8)]"></span>
        </span>
      </motion.div>

      <div className="max-w-5xl mx-auto px-4 relative z-10">
        
        {/* SVG Dashed Line Background */}
        <div className="absolute top-[85px] left-0 right-0 h-[120px] -z-10 hidden md:block">
          <svg viewBox="0 0 1000 120" preserveAspectRatio="none" className="w-full h-full opacity-70">
            <defs>
              <filter id="glow">
                <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                <feMerge>
                  <feMergeNode in="coloredBlur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>
            {/* The path goes through the nodes positioned implicitly by the 3-col grid. */}
            <path 
              d="M -50,20 Q 50,20 166,20 C 250,20 250,100 333,100 C 416,100 416,20 500,20 C 583,20 583,100 666,100 C 750,100 750,20 833,20 Q 950,20 1050,20" 
              fill="none" 
              stroke="#FFB238" 
              strokeWidth="1.5" 
              strokeDasharray="6 8"
              filter="url(#glow)"
            />
          </svg>
        </div>

        {/* Steps */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-16 md:gap-0">
          {steps.map((step, idx) => (
            <motion.div 
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.2 }}
              key={idx} 
              className="flex flex-col items-center text-center relative group"
            >
              
              {/* Number */}
              <div className="text-amber-500 font-mono text-[16px] font-semibold mb-6 tracking-wider drop-shadow-[0_0_8px_rgba(255,178,56,0.5)]">
                {step.num}
              </div>
              
              {/* Icon Circle */}
              <div className="relative mb-8 transition-transform duration-500 group-hover:scale-105 h-[100px] flex items-end justify-center">
                {step.customElement ? (
                  step.customElement
                ) : (
                  <div className="w-[100px] h-[100px] rounded-full border-[1.5px] border-amber-500/50 dark:border-amber-500/80 flex items-center justify-center shadow-[0_0_30px_rgba(245,158,11,0.15)] bg-gray-50/80 dark:bg-[#0a0a0a]/80 backdrop-blur-sm">
                    {step.icon}
                  </div>
                )}
                {/* Glowing dot underneath the circle */}
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-[14px] h-[14px] rounded-full bg-[#FFE6A5] shadow-[0_0_16px_rgba(255,178,56,1),_inset_0_0_4px_#FFB238] border-[3px] border-white dark:border-[#0a0a0a]"></div>
                
                {/* Mobile line connecting vertically */}
                {idx < steps.length - 1 && (
                  <div className="md:hidden absolute -bottom-24 left-1/2 -translate-x-1/2 w-[1.5px] h-20 border-l-[1.5px] border-dashed border-amber-500/50"></div>
                )}
              </div>
              
              {/* Text */}
              <h3 className="text-gray-900 dark:text-white font-display font-semibold text-[22px] mb-3 leading-[1.3] whitespace-pre-line drop-shadow-sm dark:drop-shadow-md">
                {step.title}
              </h3>
              <p className="text-gray-600 dark:text-gray-400 text-[14.5px] leading-relaxed max-w-[240px] mx-auto">
                {step.desc}
              </p>
              
            </motion.div>
          ))}
        </div>

      </div>
    </div>
  );
}
