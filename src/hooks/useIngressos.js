import { useCallback, useEffect, useRef, useState } from 'react'

const BASE = import.meta.env.BASE_URL
export const INGRESSOS_URL = `${BASE}data/ingressos.json`
const VISTO_KEY = 'palmeiras-ingressos-visto'
const ATIVO_KEY = 'palmeiras-ingressos-notificar'
const INTERVALO_MS = 15 * 60 * 1000

export const STATUS_INGRESSOS = {
  aberta: { rotulo: 'Venda geral aberta', tom: 'aberta' },
  anunciada: { rotulo: 'Venda anunciada', tom: 'anunciada' },
  esgotada: { rotulo: 'Ingressos esgotados', tom: 'esgotada' },
  aguardando: { rotulo: 'Aguardando próximo jogo', tom: 'aguardando' },
}

function ler(chave) {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}
function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, valor)
  } catch {
    /* modo privado */
  }
}

export function notificacaoSuportada() {
  return typeof window !== 'undefined' && 'Notification' in window
}

function chaveVenda(d) {
  return [d?.status, d?.jogo, d?.data_jogo, d?.abertura_publico_geral || ''].join('|')
}

async function mostrarNotificacao(titulo, corpo, url) {
  const opcoes = {
    body: corpo,
    icon: `${BASE}pwa-192.png`,
    badge: `${BASE}pwa-192.png`,
    tag: 'palmeiras-ingressos',
    data: { url },
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      if (reg?.showNotification) {
        await reg.showNotification(titulo, opcoes)
        return true
      }
    }
  } catch {
    /* tenta o construtor */
  }
  try {
    // eslint-disable-next-line no-new
    new Notification(titulo, opcoes)
    return true
  } catch {
    return false
  }
}

/**
 * Lê public/data/ingressos.json (atualizado pela rotina diária) e dispara
 * notificação local quando o status muda para "aberta" (venda geral).
 */
export function useIngressos() {
  const [dados, setDados] = useState(null)
  const [erro, setErro] = useState(null)
  const [permissao, setPermissao] = useState(() =>
    notificacaoSuportada() ? Notification.permission : 'indisponivel',
  )
  const [ativo, setAtivo] = useState(() => ler(ATIVO_KEY) === '1')
  const montado = useRef(true)

  const carregar = useCallback(async () => {
    try {
      const res = await fetch(`${INGRESSOS_URL}?t=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const d = await res.json()
      if (!montado.current) return
      setDados(d)
      setErro(null)

      const chave = chaveVenda(d)
      const visto = ler(VISTO_KEY)
      if (
        d.status === 'aberta' &&
        visto !== chave &&
        ler(ATIVO_KEY) === '1' &&
        notificacaoSuportada() &&
        Notification.permission === 'granted'
      ) {
        const jogo = d.jogo ? ` para ${d.jogo}` : ''
        await mostrarNotificacao(
          'Ingressos abertos para o público geral!',
          `A venda geral${jogo} começou. Toque para abrir o ingressospalmeiras.com.br.`,
          d.link_compra || 'https://www.ingressospalmeiras.com.br',
        )
      }
      gravar(VISTO_KEY, chave)
    } catch (e) {
      if (montado.current) setErro(e?.message || 'falha ao ler ingressos')
    }
  }, [])

  useEffect(() => {
    montado.current = true
    carregar()
    const id = setInterval(carregar, INTERVALO_MS)
    const onVis = () => {
      if (document.visibilityState === 'visible') carregar()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      montado.current = false
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [carregar])

  const ativar = useCallback(async () => {
    if (!notificacaoSuportada()) {
      setPermissao('indisponivel')
      return 'indisponivel'
    }
    let p = Notification.permission
    if (p === 'default') {
      try {
        p = await Notification.requestPermission()
      } catch {
        p = Notification.permission
      }
    }
    setPermissao(p)
    if (p === 'granted') {
      gravar(ATIVO_KEY, '1')
      setAtivo(true)
    }
    return p
  }, [])

  const desativar = useCallback(() => {
    gravar(ATIVO_KEY, '0')
    setAtivo(false)
  }, [])

  const testar = useCallback(async () => {
    if (!notificacaoSuportada() || Notification.permission !== 'granted') return false
    return mostrarNotificacao(
      'Teste: Alerta de Ingressos do Palmeiras Hub',
      'Assim que a venda para o público geral abrir, você recebe um aviso como este.',
      dados?.link_compra || 'https://www.ingressospalmeiras.com.br',
    )
  }, [dados])

  return { dados, erro, permissao, ativo, ativar, desativar, testar, recarregar: carregar }
}
