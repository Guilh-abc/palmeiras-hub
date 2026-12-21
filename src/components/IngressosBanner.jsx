/** Banner no topo do app, só quando a venda para o público geral está aberta. */
export default function IngressosBanner({ dados }) {
  if (!dados || dados.status !== 'aberta') return null
  const detalhes = [dados.jogo, dados.data_jogo].filter(Boolean).join(' · ')
  return (
    <div className="ingressos-banner" role="alert">
      <span className="ingressos-banner__icone" aria-hidden="true">🎟️</span>
      <div className="ingressos-banner__texto">
        <strong>Ingressos abertos para o público geral!</strong>
        {detalhes && <span>{detalhes}</span>}
      </div>
      <a
        className="ingressos-banner__btn"
        href={dados.link_compra || 'https://www.ingressospalmeiras.com.br'}
        target="_blank"
        rel="noopener noreferrer"
      >
        Comprar
      </a>
    </div>
  )
}
