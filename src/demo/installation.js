// Version de démonstration : l'application tourne seule dans le navigateur,
// sans serveur. Chaque appel à Supabase est intercepté et reçoit la réponse
// du faux Supabase des tests (e2e/faux-supabase-coeur.mjs), avec ses
// données fictives.
//
// Ce module n'entre que dans `npm run build:demo` : la version normale
// importe ./inactive.js à sa place (voir vite.config.js). Il doit être
// importé avant tout le reste, puisque le client Supabase retient `fetch`
// dès sa création.
import { creerFauxSupabase } from '../../e2e/faux-supabase-coeur.mjs'

const ORIGINE = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')

// Miniatures : un dégradé par sport, dessiné ici plutôt que téléchargé.
const TEINTES = { foot: '#1F7A4D', basket: '#C2571A', tennis: '#8BA21C', rugby: '#7A2E3A', nat: '#1C6FA3' }
const ICONES = { foot: '⚽', basket: '🏀', tennis: '🎾', rugby: '🏉', nat: '🏊' }
const miniature = (i, sport) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640" viewBox="0 0 360 640">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="${TEINTES[sport] || '#16213A'}"/><stop offset="1" stop-color="#080F20"/>
    </linearGradient></defs>
    <rect width="360" height="640" fill="url(#g)"/>
    <text x="180" y="330" font-size="120" text-anchor="middle">${ICONES[sport] || '🏅'}</text>
    <text x="180" y="420" font-size="22" font-family="Arial, sans-serif" font-weight="700"
      fill="rgba(255,255,255,0.55)" text-anchor="middle" letter-spacing="3">VIDÉO DE DÉMO ${i + 1}</text>
  </svg>`)
// Cinq courtes vidéos, publiées à côté de la page, servent tour à tour.
const video = (i) => new URL(`media/clip-${i % 5}.mp4`, document.baseURI).href

const faux = creerFauxSupabase({ origine: ORIGINE, video, miniature })

// Déjà connecté : la démonstration s'ouvre sur le fil. « Se déconnecter »
// ramène à l'accueil, et n'importe quel e-mail et mot de passe reconnectent.
try {
  const cle = `sb-${new URL(ORIGINE).hostname.split('.')[0]}-auth-token`
  if (!localStorage.getItem(cle)) localStorage.setItem(cle, JSON.stringify(faux.session))
} catch { /* stockage indisponible : on passera par l'écran de connexion */ }

const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const fetchOriginal = window.fetch.bind(window)

window.fetch = async (entree, init = {}) => {
  const url = typeof entree === 'string' ? entree : (entree?.url ?? String(entree))
  if (!ORIGINE || !url.startsWith(ORIGINE)) return fetchOriginal(entree, init)
  const u = new URL(url)
  const methode = (init.method || entree?.method || 'GET').toUpperCase()
  const corps = typeof init.body === 'string' ? init.body : ''
  await pause(90) // une latence réaliste, sinon les états de chargement clignotent

  // Envoi de fichiers (vidéo, miniature, avatar) : accepté, rien n'est gardé.
  if (u.pathname.startsWith('/storage/v1/')) {
    return new Response(JSON.stringify({ Key: 'videos/demo', Id: 'demo' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
  const r = faux.repondre(methode, u, corps)
  if (r.brut !== undefined) return new Response(r.brut, { status: r.code, headers: { 'Content-Type': r.type } })
  const total = Array.isArray(r.data) ? r.data.length : 0
  const entetes = { 'Content-Type': 'application/json', 'Content-Range': `0-${Math.max(total - 1, 0)}/${total}` }
  if (methode === 'HEAD' || r.code === 204) return new Response(null, { status: r.code === 204 ? 204 : r.code, headers: entetes })
  return new Response(JSON.stringify(r.data), { status: r.code, headers: entetes })
}

// Le temps réel (WebSocket) n'a pas de serveur en démonstration : la
// connexion reste en attente, sans erreur ni tentatives répétées.
const WebSocketOriginal = window.WebSocket
const hoteDemo = ORIGINE ? new URL(ORIGINE).host : null
window.WebSocket = function (url, protocoles) {
  if (hoteDemo && String(url).includes(hoteDemo)) {
    return { readyState: 0, url: String(url), protocol: '', binaryType: 'blob', bufferedAmount: 0,
      send() {}, close() {}, addEventListener() {}, removeEventListener() {} }
  }
  return new WebSocketOriginal(url, protocoles)
}
Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })

// Un bandeau discret rappelle que les données sont fictives.
const poserBandeau = () => {
  const b = document.createElement('div')
  b.textContent = 'Démo · données fictives'
  b.setAttribute('aria-hidden', 'true')
  Object.assign(b.style, {
    position: 'fixed', left: '50%', transform: 'translateX(-50%)',
    bottom: 'calc(env(safe-area-inset-bottom, 0px) + 74px)', zIndex: '9999', pointerEvents: 'none',
    font: '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    letterSpacing: '0.04em', color: '#080F20', background: 'rgba(255,184,0,0.92)',
    padding: '4px 10px', borderRadius: '999px',
  })
  document.body.appendChild(b)
}
if (document.body) poserBandeau()
else document.addEventListener('DOMContentLoaded', poserBandeau)
