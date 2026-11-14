"use client";

import { motion } from "framer-motion";
import { Phone, QrCode, MapPin, Shield, Cloud, MessageSquare, PhoneCall, AlertTriangle, CircleParking, Lock, Flashlight, Bell, Car } from "lucide-react";

export function FloatingIcons({ className }: { className?: string }) {
  const icons = [
    { Icon: Phone, size: 24, delay: 0 },
    { Icon: QrCode, size: 32, delay: 0.5 },
    { Icon: MapPin, size: 20, delay: 1 },
    { Icon: Shield, size: 28, delay: 1.5 },
    { Icon: Cloud, size: 24, delay: 0.2 },
    { Icon: MessageSquare, size: 20, delay: 0.8 },
    { Icon: PhoneCall, size: 24, delay: 1.2 },
    { Icon: AlertTriangle, size: 28, delay: 0.4 },
    { Icon: CircleParking, size: 32, delay: 0.9 },
    { Icon: Lock, size: 20, delay: 1.6 },
    { Icon: Flashlight, size: 24, delay: 0.6 },
    { Icon: Bell, size: 28, delay: 1.1 },
    { Icon: Car, size: 32, delay: 1.4 },
  ];

  return (
    <div className={`relative w-full h-full min-h-[400px] overflow-hidden ${className}`}>
      {icons.map(({ Icon, size, delay }, i) => {
        // Randomize initial positions
        const randomX = Math.random() * 80 + 10; // 10% to 90%
        const randomY = Math.random() * 80 + 10; // 10% to 90%
        
        return (
          <motion.div
            key={i}
            className="absolute text-zinc-300 dark:text-zinc-700 mix-blend-multiply dark:mix-blend-screen"
            style={{ left: `${randomX}%`, top: `${randomY}%` }}
            initial={{ y: 0, opacity: 0.2 }}
            animate={{ 
              y: [0, -20, 0], 
              opacity: [0.2, 0.5, 0.2],
              rotate: [0, 5, -5, 0]
            }}
            transition={{
              duration: 4,
              delay: delay,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          >
            <Icon size={size} strokeWidth={1.5} />
          </motion.div>
        );
      })}
    </div>
  );
}
