#!/usr/bin/env node
/**
 * Ingressos do Palmeiras Hub.
 *
 * Arquivo de dados lido pelo app: public/data/ingressos.json
 * (publicado em https://guilh-abc.github.io/palmeiras-hub/data/ingressos.json)
 *
 * Uso:
 *   node scripts/ingressos.mjs coletar
 *     Lê a página oficial https://www.palmeiras.com.br/ingressos/ e lista os
 *     próximos jogos (mandante e visitante), com data, horário e estádio como
 *     publicados, além do cronograma de pré-venda Avanti que estiver na página.
 *     Não altera o JSON: serve de apoio para a rotina diária decidir.
 *
 *   node scripts/ingressos.mjs validar
 *     Confere se public/data/ingressos.json está completo e coerente.
 *
 *   node scripts/ingressos.mjs status <aberta|anunciada|esgotada|aguardando> [--resumo "texto"]
 *     Troca o status (e opcionalmente o resumo) e atualiza "atualizado_em".
 *     Use só com base em publicação oficial.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ARQUIVO = path.join(raiz, 'public', 'data', 'ingressos.json')
const STATUS = ['aberta', 'anunciada', 'esgotada', 'aguardando']
const UA = 'Mozilla/5.0 (Palmeiras Hub; rotina de ingressos)'

function agoraSP() {
  const d = new Date()
  const partes = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(d).replace(' ', 'T')
  return partes + '-03:00'
}

const limpar = (s) =>
  String(s || '')
    .replace(/<br\s*\/?>/g, '; ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#8211;|&ndash;|[\u2013\u2014]/g, ':')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

async function coletar() {
  const res = await fetch('https://www.palmeiras.com.br/ingressos/', { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error('Página de ingressos respondeu HTTP ' + res.status)
  const html = await res.text()
  const jogos = []
  const re = /<div id='dvJogo_(\d+)' class='bloco-ingressos' title='([^']*)'([\s\S]*?)(?=<div id='dvJogo_|id="owl-carousel-template")/g
  let m
  while ((m = re.exec(html))) {
    const bloco = m[3]
    const pega = (cls) => {
      const x = bloco.match(new RegExp("bloco-ingressos-" + cls + "'>([^<]*)<"))
      return x ? limpar(x[1]) : null
    }
    const titulo = limpar(m[2])
    const [casa, fora] = titulo.split(/\s+X\s+/)
    const dataHora = pega('data')
    const [data, hora] = (dataHora || '').split('|').map((v) => v.trim())
    const local = pega('local')
    const indefinido = (v) => !v || /^a definir$/i.test(v)
    jogos.push({
      id_jogo_site: m[1],
      jogo: titulo,
      mandante_palmeiras: /^palmeiras$/i.test(casa || ''),
      adversario: /^palmeiras$/i.test(casa || '') ? fora : casa,
      competicao: pega('campeonato'),
      data: data || null,
      horario: indefinido(hora) ? null : hora,
      estadio: indefinido(local) ? null : local,
    })
  }
  const ano = (html.match(/<span>(\d{2}\/\d{2}\/(\d{4}))<\/span>/) || [])[2] || null
  // O cronograma da pré-venda fica no conteúdo da página (API pública do WordPress, página 663)
  const prevenda = []
  try {
    const rp = await fetch('https://palmeiras.com.br/wp-json/wp/v2/pages/663?_fields=content,modified', { headers: { 'User-Agent': UA } })
    if (rp.ok) {
      const pagina = await rp.json()
      const conteudo = pagina?.content?.rendered || ''
      const re2 = /<b>(\d+ª Pré-venda)[\s\S]*?Início:\s*([^<]+)<br\s*\/?>([\s\S]*?)<\/p>/g
      let m2
      while ((m2 = re2.exec(conteudo))) {
        prevenda.push({
          etapa: m2[1],
          inicio: limpar(m2[2]),
          publico: limpar(m2[3]).replace(/^[:;\s]+/, '').replace(/(?:[:;]\s*)+/g, '; ').replace(/[;\s]+$/, ''),
        })
      }
      var paginaModificada = pagina?.modified || null
    }
  } catch {
    /* segue sem cronograma */
  }
  const proximoMandante = jogos.find((j) => j.mandante_palmeiras) || null
  console.log(JSON.stringify({
    fonte: 'https://www.palmeiras.com.br/ingressos/',
    coletado_em: agoraSP(),
    ano_referencia_cabecalho: ano,
    pagina_ingressos_modificada_em: typeof paginaModificada !== 'undefined' ? paginaModificada : null,
    proximo_mandante_listado: proximoMandante,
    jogos,
    prevenda_avanti_na_pagina: prevenda,
    observacao: 'Confira se o cronograma da página é do próximo jogo ou de um jogo passado antes de atualizar o JSON. Status de venda, abertura geral e valores saem das notícias oficiais de ingressos.',
  }, null, 2))
}

async function lerJson() {
  return JSON.parse(await readFile(ARQUIVO, 'utf8'))
}

async function validar() {
  const d = await lerJson()
  const erros = []
  for (const c of ['status', 'jogo', 'competicao', 'data_jogo', 'link_compra', 'resumo', 'atualizado_em']) {
    if (!(c in d)) erros.push('campo ausente: ' + c)
  }
  if (!STATUS.includes(d.status)) erros.push('status inválido: ' + d.status)
  if (d.status === 'aberta' && !d.link_compra) erros.push('status aberta sem link_compra')
  if (!d.cronograma || typeof d.cronograma.publicado !== 'boolean') erros.push('cronograma.publicado ausente')
  if (!d.setores_valores || !Array.isArray(d.setores_valores.itens)) erros.push('setores_valores.itens ausente')
  if (d.setores_valores && !d.setores_valores.divulgados && d.setores_valores.itens.length) {
    erros.push('setores marcados como não divulgados, mas há itens')
  }
  if (!Array.isArray(d.regras)) erros.push('regras ausente')
  const bruto = await readFile(ARQUIVO, 'utf8')
  if (/[\u2014\u2013]/.test(bruto)) erros.push('há travessão no arquivo')
  if (erros.length) {
    erros.forEach((e) => console.error('ERRO:', e))
    process.exitCode = 1
  } else {
    console.log('OK: public/data/ingressos.json válido. Status atual:', d.status)
  }
}

async function mudarStatus(novo, args) {
  if (!STATUS.includes(novo)) throw new Error('status deve ser um de: ' + STATUS.join(', '))
  const d = await lerJson()
  d.status = novo
  const i = args.indexOf('--resumo')
  if (i >= 0 && args[i + 1]) d.resumo = args[i + 1]
  d.atualizado_em = agoraSP()
  await writeFile(ARQUIVO, JSON.stringify(d, null, 2) + '\n')
  console.log('Status gravado:', novo, '| atualizado_em:', d.atualizado_em)
}

const [cmd, ...args] = process.argv.slice(2)
try {
  if (cmd === 'coletar') await coletar()
  else if (cmd === 'validar') await validar()
  else if (cmd === 'status') await mudarStatus(args[0], args)
  else {
    console.log('Uso: node scripts/ingressos.mjs <coletar|validar|status>')
    process.exitCode = 1
  }
} catch (e) {
  console.error('Falha:', e.message)
  process.exitCode = 1
}
