import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode }) => {
  // a deploy without these would quietly ship the offline sandbox, with no login
  // the empty prefix includes Vercel's own VERCEL flag
  const env = loadEnv(mode, '.', '')
  if (command === 'build' && env.VERCEL) {
    if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
      throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in the Vercel project settings')
    }
  }
  return {
    plugins: [react(), tailwindcss()],
    // libraries get their own chunk: each file stays under 500 kB and caches across game updates
    build: {
      rolldownOptions: {
        output: { codeSplitting: { groups: [{ name: 'vendor', test: /node_modules/ }] } },
      },
    },
  }
})
