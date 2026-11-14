"use client";

import { motion } from "framer-motion";

export function CloudNetwork({ className }: { className?: string }) {
  const nodes = [
    { id: 1, x: 20, y: 20 },
    { id: 2, x: 80, y: 30 },
    { id: 3, x: 50, y: 80 },
    { id: 4, x: 10, y: 90 },
    { id: 5, x: 90, y: 70 },
  ];

  const lines = [
    { source: 1, target: 2 },
    { source: 1, target: 3 },
    { source: 2, target: 3 },
    { source: 3, target: 4 },
    { source: 3, target: 5 },
  ];

  return (
    <div className={`relative w-full h-full min-h-[300px] ${className}`}>
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        {/* Lines */}
        {lines.map((line, i) => {
          const source = nodes.find((n) => n.id === line.source)!;
          const target = nodes.find((n) => n.id === line.target)!;
          return (
            <motion.line
              key={i}
              x1={source.x}
              y1={source.y}
              x2={target.x}
              y2={target.y}
              stroke="rgba(255, 210, 51, 0.3)" // Yellow accent with opacity
              strokeWidth="0.5"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 2, delay: i * 0.2, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
            />
          );
        })}

        {/* Nodes */}
        {nodes.map((node, i) => (
          <motion.circle
            key={node.id}
            cx={node.x}
            cy={node.y}
            r="1.5"
            fill="#000"
            className="dark:fill-white"
            initial={{ scale: 0 }}
            animate={{ scale: [1, 1.5, 1] }}
            transition={{ duration: 2, delay: i * 0.3, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}

        {/* Glowing aura around central node */}
        <motion.circle
          cx={nodes[2]!.x}
          cy={nodes[2]!.y}
          r="4"
          fill="rgba(255, 210, 51, 0.2)"
          initial={{ scale: 1, opacity: 0.8 }}
          animate={{ scale: 2, opacity: 0 }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
        />
      </svg>
    </div>
  );
}
