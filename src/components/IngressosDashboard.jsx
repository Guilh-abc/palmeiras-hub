import { useState } from 'react'
import { STATUS_INGRESSOS } from '../hooks/useIngressos'

const LINK_COMPRA = 'https://www.ingressospalmeiras.com.br'
const LINK_OFICIAL = 'https://www.palmeiras.com.br/ingressos/'

function ou(valor, vazio = 'A definir') {
  return valor == null || valor === '' ? vazio : valor
}

function formatarAtualizado(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function moeda(v) {
  if (v == null || v === '') return 'A definir'
  if (typeof v === 'number') return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
  return String(v)
}

export default function IngressosDashboard({ ingressos }) {
  const { dados, erro, permissao, ativo, ativar, desativar, testar } = ingressos || {}
  const [aviso, setAviso] = useState('')
  const [verUltimo, setVerUltimo] = useState(false)

  if (!dados) {
    if (!erro) return null
    return (
      <section className="card ingressos-card" id="alerta-ingressos" aria-label="Alerta de Ingressos">
        <h3 className="ingressos-card__titulo">🎟️ Alerta de Ingressos</h3>
        <p className="ingressos-vazio">
          Não consegui carregar os dados de ingressos agora. Confira direto no{' '}
          <a href={LINK_COMPRA} target="_blank" rel="noopener noreferrer">ingressospalmeiras.com.br</a>.
        </p>
      </section>
    )
  }

  const st = STATUS_INGRESSOS[dados.status] || STATUS_INGRESSOS.aguardando
  const cron = dados.cronograma || {}
  const setores = dados.setores_valores || {}
  const regras = Array.isArray(dados.regras) ? dados.regras : []
  const proximos = Array.isArray(dados.proximos_mandante) ? dados.proximos_mandante : []
  const ultimo = cron.ultimo_cronograma_publicado
  const atualizado = formatarAtualizado(dados.atualizado_em)
  const notifAtiva = ativo && permissao === 'granted'

  const aoAtivar = async () => {
    const p = await ativar()
    if (p === 'granted') setAviso('Alertas ativados neste aparelho.')
    else if (p === 'denied') setAviso('As notificações estão bloqueadas nas configurações do navegador.')
    else if (p === 'indisponivel') setAviso('Este aparelho ou navegador não permite notificações do site. No iPhone, instale o app na Tela de Início.')
    else setAviso('Permissão não concedida.')
  }
  const aoTestar = async () => {
    const ok = await testar()
    setAviso(ok ? 'Notificação de teste enviada.' : 'Ative os alertas antes de testar.')
  }

  return (
    <section
      className={`card ingressos-card ingressos-card--${st.tom}`}
      id="alerta-ingressos"
      aria-label="Alerta de Ingressos"
    >
      <header className="ingressos-card__head">
        <div>
          <p className="ingressos-card__eyebrow">Venda geral · site oficial</p>
          <h3 className="ingressos-card__titulo">🎟️ Alerta de Ingressos</h3>
        </div>
        <span className={`ingressos-status ingressos-status--${st.tom}`}>
          <span className="ingressos-status__ponto" aria-hidden="true" />
          {st.rotulo}
        </span>
      </header>

      {dados.resumo && <p className="ingressos-card__resumo">{dados.resumo}</p>}

      <div className="ingressos-jogo">
        <p className="ingressos-jogo__rotulo">Próximo jogo como mandante</p>
        <p className="ingressos-jogo__nome">{ou(dados.jogo, 'Aguardando definição')}</p>
        <dl className="ingressos-meta">
          <div><dt>Competição</dt><dd>{ou(dados.competicao)}</dd></div>
          <div><dt>Data</dt><dd>{ou(dados.data_jogo)}</dd></div>
          <div><dt>Horário</dt><dd>{ou(dados.horario_jogo)}</dd></div>
          <div><dt>Estádio</dt><dd>{ou(dados.estadio)}</dd></div>
          <div className="ingressos-meta__largo">
            <dt>Abertura para o público geral</dt>
            <dd>{ou(dados.abertura_publico_geral, 'Ainda não divulgada')}</dd>
          </div>
        </dl>
      </div>

      <div className="ingressos-bloco">
        <h4 className="ingressos-bloco__titulo">Cronograma de vendas</h4>
        {cron.publicado ? (
          <ol className="ingressos-cron">
            {(cron.pre_venda_avanti || []).map((e, i) => (
              <li key={`pv-${i}`}>
                <span className="ingressos-cron__etapa">{e.etapa}</span>
                <span className="ingressos-cron__quando">{ou(e.inicio)}</span>
                {e.publico && <span className="ingressos-cron__publico">{e.publico}</span>}
              </li>
            ))}
            <li className="ingressos-cron__geral">
              <span className="ingressos-cron__etapa">Venda para o público geral</span>
              <span className="ingressos-cron__quando">{ou(cron.venda_publico_geral, 'Ainda não divulgada')}</span>
            </li>
          </ol>
        ) : (
          <p className="ingressos-vazio">
            {cron.observacao || 'Cronograma ainda não divulgado pelo Palmeiras.'}
          </p>
        )}
        {!cron.publicado && ultimo?.etapas?.length > 0 && (
          <details className="ingressos-details" open={verUltimo} onToggle={(e) => setVerUltimo(e.currentTarget.open)}>
            <summary>Ver último cronograma publicado ({ultimo.referencia})</summary>
            <ol className="ingressos-cron ingressos-cron--historico">
              {ultimo.etapas.map((e, i) => (
                <li key={`ult-${i}`}>
                  <span className="ingressos-cron__etapa">{e.etapa}</span>
                  <span className="ingressos-cron__quando">{ou(e.inicio)}</span>
                  {e.publico && <span className="ingressos-cron__publico">{e.publico}</span>}
                </li>
              ))}
              {ultimo.venda_publico_geral && (
                <li className="ingressos-cron__geral">
                  <span className="ingressos-cron__etapa">Venda para o público geral</span>
                  <span className="ingressos-cron__quando">{ultimo.venda_publico_geral}</span>
                </li>
              )}
            </ol>
          </details>
        )}
      </div>

      <div className="ingressos-bloco">
        <h4 className="ingressos-bloco__titulo">Setores e valores</h4>
        {setores.divulgados && setores.itens?.length > 0 ? (
          <div className="ingressos-tabela-wrap">
            <table className="ingressos-tabela">
              <thead>
                <tr><th>Setor</th><th>Inteira</th><th>Meia-entrada</th></tr>
              </thead>
              <tbody>
                {setores.itens.map((s, i) => (
                  <tr key={`setor-${i}`}>
                    <td>{s.setor}</td>
                    <td>{moeda(s.inteira)}</td>
                    <td>{moeda(s.meia)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="ingressos-vazio">
            {setores.mensagem || 'Aguardando divulgação de setores e valores pelo Palmeiras'}
          </p>
        )}
      </div>

      {regras.length > 0 && (
        <div className="ingressos-bloco">
          <h4 className="ingressos-bloco__titulo">Regras e orientações oficiais</h4>
          <ul className="ingressos-regras">
            {regras.map((r, i) => (
              <li key={`regra-${i}`}>
                <strong>{r.titulo}</strong>
                <span>{r.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {proximos.length > 1 && (
        <div className="ingressos-bloco">
          <h4 className="ingressos-bloco__titulo">Próximos jogos como mandante</h4>
          <ul className="ingressos-proximos">
            {proximos.map((p, i) => (
              <li key={`prox-${i}`}>
                <span className="ingressos-proximos__data">{p.data}</span>
                <span className="ingressos-proximos__jogo">
                  {p.jogo}
                  <small>{[p.competicao, p.horario || 'horário a definir', p.estadio || 'estádio a definir'].filter(Boolean).join(' · ')}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="ingressos-bloco ingressos-notif">
        <h4 className="ingressos-bloco__titulo">🔔 Aviso quando a venda geral abrir</h4>
        <p className="ingressos-notif__texto">
          {permissao === 'indisponivel'
            ? 'Este navegador não oferece notificações de site. O alerta continua aparecendo aqui no app.'
            : notifAtiva
              ? 'Alertas ativados. Quando o app detectar a venda geral aberta, você recebe uma notificação.'
              : 'Ative para receber uma notificação neste aparelho quando o app detectar a venda geral aberta.'}
        </p>
        <div className="ingressos-acoes">
          {permissao !== 'indisponivel' && !notifAtiva && (
            <button type="button" className="btn primary touch" onClick={aoAtivar}>
              Ativar alertas de ingressos
            </button>
          )}
          {notifAtiva && (
            <>
              <button type="button" className="btn touch ingressos-btn-sec" onClick={aoTestar}>
                Testar notificação
              </button>
              <button type="button" className="btn ghost touch" onClick={desativar}>
                Desativar
              </button>
            </>
          )}
        </div>
        {aviso && <p className="ingressos-notif__aviso" role="status">{aviso}</p>}
      </div>

      <div className="ingressos-acoes ingressos-acoes--links">
        <a className="btn primary touch" href={dados.link_compra || LINK_COMPRA} target="_blank" rel="noopener noreferrer">
          Comprar em ingressospalmeiras.com.br
        </a>
        <a className="btn touch ingressos-btn-sec" href={dados.link_oficial || LINK_OFICIAL} target="_blank" rel="noopener noreferrer">
          Página oficial de ingressos
        </a>
      </div>

      <footer className="ingressos-rodape">
        {atualizado && <span>Atualizado em {atualizado} (horário de Brasília)</span>}
        {Array.isArray(dados.fontes) && dados.fontes.length > 0 && (
          <span>
            Fonte:{' '}
            {dados.fontes.map((f, i) => (
              <span key={`fonte-${i}`}>
                {i > 0 && ', '}
                <a href={f.url} target="_blank" rel="noopener noreferrer">{f.titulo}</a>
              </span>
            ))}
          </span>
        )}
      </footer>
    </section>
  )
}
