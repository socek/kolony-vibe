import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { execSync } from 'node:child_process'

// numer builda na ekranie startowym (żeby było widać, czy przeglądarka wczytała nową wersję):
// numer uruchomienia publikacji na GitHubie (GITHUB_RUN_NUMBER), skrót commita i jego czas (czas polski)
function buildLabel () {
  const git = cmd => { try { return execSync(cmd, { env: { ...process.env, TZ: 'Europe/Warsaw' } }).toString().trim() } catch (e) { return '' } }
  const sha = git('git rev-parse --short HEAD'), when = git("git log -1 --format=%cd --date=format-local:'%d.%m %H:%M'")
  return [process.env.GITHUB_RUN_NUMBER ? '#' + process.env.GITHUB_RUN_NUMBER : '', sha, when].filter(Boolean).join(' · ') || 'dev'
}

// build skleja grę w jeden plik dist/index.html, który można otworzyć z dysku
export default defineConfig({
  base: './',
  plugins: [vue(), viteSingleFile()],
  define: { __BUILD__: JSON.stringify(buildLabel()) },
  // npm run dev nasłuchuje na wszystkich interfejsach – grę można otworzyć na telefonie w tej samej sieci (adres „Network”)
  server: { host: true },
  test: {
    environment: 'happy-dom',
    include: ['tests/unit/**/*.test.js', 'tests/components/**/*.test.js']
  }
})
