export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: { paper:'#faf8f5', surface:'#ffffff', ink:'#1f2328', muted:'#6b7280', line:'#e8e4dd', accent:'#2f5d50' },
    fontFamily: { sans:['-apple-system','BlinkMacSystemFont','"Segoe UI"','Inter','system-ui','sans-serif'], display:['"Iowan Old Style"','"Palatino Linotype"','Georgia','serif'] },
    borderRadius: { xl:'14px' },
  }},
  plugins: [],
}
