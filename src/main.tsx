/* Main entry point for the application - renders the root React component */
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ICON_F } from '@/lib/branding'
import './main.css'

// Favicon oficial: ícone F do Figaro (a URL bundled do asset substitui a do
// index.html, garantindo o ícone correto na aba em dev e produção).
{
  let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']")
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.href = ICON_F
  link.type = 'image/png'
  const apple = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']")
  if (apple) apple.href = ICON_F
}

// @skip-protected: Do not remove. Required for React rendering.
createRoot(document.getElementById('root')!).render(<App />)
