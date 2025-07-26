// postcss.config.cjs
module.exports = {
  plugins: {
    // <-- use the new package here:
    '@tailwindcss/postcss': {},
    // vendor prefixes (you can omit if your framework handles this)
    autoprefixer: {},
  },
}
