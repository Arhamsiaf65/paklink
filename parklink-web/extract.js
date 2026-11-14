const fs = require('fs');
const html = fs.readFileSync('src/design.html', 'utf8');
const styleMatch = html.match(/<style>([\s\S]*?)<\/style>/);
if (styleMatch) {
  let css = styleMatch[1];
  
  // Create the dark mode variables
  const rootMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
  if (rootMatch) {
    const rootVars = rootMatch[1];
    
    // Create an inverted .dark block
    const darkVars = rootVars
      .replace(/--ink:\s*#12151A;/g, '--ink: #ECEEEC;') // ink becomes paper
      .replace(/--ink-soft:\s*#1B2028;/g, '--ink-soft: #E1E4E1;')
      .replace(/--ink-line:\s*#2A3038;/g, '--ink-line: rgba(18, 21, 26, 0.10);')
      .replace(/--paper:\s*#ECEEEC;/g, '--paper: #12151A;') // paper becomes ink
      .replace(/--paper-dim:\s*#E1E4E1;/g, '--paper-dim: #1B2028;')
      .replace(/--card:\s*#FFFFFF;/g, '--card: #1B2028;') // card becomes dark
      .replace(/--line:\s*rgba\(18,\s*21,\s*26,\s*0\.10\);/g, '--line: rgba(255, 255, 255, 0.10);')
      .replace(/--line-soft:\s*rgba\(18,\s*21,\s*26,\s*0\.06\);/g, '--line-soft: rgba(255, 255, 255, 0.06);')
      .replace(/--text:\s*#12151A;/g, '--text: #F3F4F2;')
      .replace(/--text-dim:\s*#565D68;/g, '--text-dim: #9BA3AE;')
      .replace(/--text-faint:\s*#8991A0;/g, '--text-faint: #565D68;')
      .replace(/--on-ink:\s*#F3F4F2;/g, '--on-ink: #12151A;')
      .replace(/--on-ink-dim:\s*#9BA3AE;/g, '--on-ink-dim: #565D68;');
      
    // Reconstruct the base styles and the dark mode
    css = css.replace(rootMatch[0], `:root { \n${rootVars}\n}\n\n.dark {\n${darkVars}\n}`);
    
    // We remove the default body rule so tailwind's @apply handles it, or keep it inside @layer components.
    // Actually, it's safer to keep it inside @layer components.
    const finalCss = `
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html { scroll-behavior: smooth; }
  :focus-visible { @apply outline-none ring-2 ring-amber-deep ring-offset-2 ring-offset-paper; }
}

@layer components {
${css}
}
`;
    fs.writeFileSync('src/app/globals.css', finalCss);
    console.log('Successfully extracted CSS and updated globals.css with Dark mode support!');
  } else {
    console.log('Could not find :root in CSS');
  }
} else {
  console.log('Could not find <style> tag');
}
