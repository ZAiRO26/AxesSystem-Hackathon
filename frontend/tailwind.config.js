/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            colors: {
                cyber: {
                    bg: '#0B1120', // Very dark slate
                    card: '#151E32', // Dark slate
                    cyan: '#06b6d4', // Neon Cyan
                    purple: '#d946ef', // Neon Purple
                    green: '#22c55e', // Neon Green
                    red: '#ef4444', // Neon Red
                    msg: '#94a3b8', // Slate 400
                }
            },
            fontFamily: {
                sans: ['Inter', 'sans-serif'],
                mono: ['Fira Code', 'monospace'],
            }
        },
    },
    plugins: [],
}
