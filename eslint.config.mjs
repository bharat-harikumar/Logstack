import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

export default [
  ...nextVitals,
  ...nextTs,
  // setState-in-effect is used on purpose to load saved settings and async data into forms
  { rules: { 'react-hooks/set-state-in-effect': 'warn' } },
  { ignores: ['.next/**', 'node_modules/**', 'scripts/**', '.superpowers/**'] },
]
