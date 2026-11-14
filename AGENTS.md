# ParkLink Engineering Standards & Core Rules

As an AI agent working on the ParkLink project, you must **NEVER COMPROMISE** on the following best practices. Treat this as the absolute law for all code generation, refactoring, and architectural decisions.

## 1. Clean Code & Senior-Level Approach
- **No Hacks or Shortcuts**: Always write production-grade code. Never use placeholder code, `any` types in TypeScript (unless absolutely necessary with justification), or lazy `// TODO: fix later` implementations.
- **Readability Over Cleverness**: Code must be self-documenting. Use descriptive variable names, small pure functions, and early returns to avoid deeply nested conditionals (Guard Clauses).
- **Fail Fast, Fail Loud**: Handle errors gracefully but explicitly. Never swallow exceptions in `try/catch` blocks without logging them and presenting a user-friendly error state.

## 2. Architecture & Modular Layers
- **Separation of Concerns (SoC)**: UI components must only handle UI. Business logic, API calls, and state mutation must be extracted into custom hooks, utility functions, or dedicated services.
- **Separate Layers**: 
  - `Components`: Pure, dumb, and reusable.
  - `Hooks`: Smart, managing local state and side effects.
  - `Services / API`: Strictly for network requests and data parsing.
  - `Store`: Global state management.
- **File Structure**: Keep features grouped by domain (e.g., `modules/auth`, `modules/parking`) rather than by technical role, wherever applicable.

## 3. Global Theme & Code Consistency
- **Design System First**: Always respect the established design system (Tailwind tokens, Ant Design theme configurations). Do not introduce arbitrary hex colors, margin sizes, or fonts. Use existing Tailwind classes (e.g., `text-text`, `bg-paper`, `text-amber`).
- **Consistent UI**: Ensure all forms, buttons, and inputs look identical across the application. If you build a new page, cross-reference it with existing pages (like `/sign-in` or `/sign-up`) to ensure identical margins, borders, and interaction states.

## 4. State Management
- **Right Tool for the Job**: 
  - **Server State**: Always use `@tanstack/react-query` for fetching, caching, synchronizing, and updating server data. Do not use `useEffect` for data fetching.
  - **Client Global State**: Use `zustand` for purely client-side global state (e.g., UI toggles, authentication tokens in memory, complex multi-step form state).
  - **Local State**: Use standard React `useState` / `useReducer`.

## 5. Security & Best Practices
- **Token Handling**: Access tokens should be kept in memory (Zustand) and attached via Axios Interceptors. Refresh tokens must be handled as `HttpOnly` cookies by the backend.
- **Sanitization**: Never trust user input. Always validate schemas on both the frontend (using `zod` or Antd rules) and the backend.
- **Environment Variables**: Never hardcode secrets, API URLs, or sensitive keys. Always use `process.env`.

## 6. Component Reusability
- **DRY (Don't Repeat Yourself)**: If you write the same UI block twice, extract it into a reusable component.
- **Props Over Hardcoding**: Design components to be flexible. Use standard prop interfaces (`React.FC`, `React.ReactNode`, `className`) to allow the parent to control layout.

## 7. Performance
- **Debouncing**: Always debounce network calls attached to rapid user inputs (e.g., search bars, username availability checks).
- **Memoization**: Use `useMemo` and `useCallback` when passing props to heavily rendered child components or expensive calculations. 

---
**Agent Instruction:** Read these rules at the start of every session and strictly adhere to them when evaluating user requests. If a user asks for a quick hack, kindly remind them of the engineering standards and propose the correct, scalable approach.
