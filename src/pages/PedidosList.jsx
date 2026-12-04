import { useEffect, useMemo, useRef, useState } from 'react'
import { atualizarStatusPedido, cancelarPedido, listarPedidos, listarPedidosDoMes, listarPedidosPorData } from '../services/pedidoService'
import { ESTADOS_ENTREGA_FINAIS, SITUACOES_PEDIDO, STATUS_ENTREGA, STATUS_PAGAMENTO, STATUS_PRODUCAO } from '../constants/statusPedido'
import Sidebar from '../components/Sidebar'
import PedidoFormModal from '../components/PedidoFormModal'
import ConfirmModal from '../components/ConfirmModal'
import { formatarTelefone } from '../utils/formatadores'

import '../App.css'
import './PedidosList.css'

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

function formatarDataApi(data) {
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

function formatarDataExibicao(dataPedido) {
  if (!dataPedido) return '-'
  const [ano, mes, dia] = dataPedido.slice(0, 10).split('-')
  return `${dia}/${mes}/${ano}`
}

function formatarHora(dataPedido) {
  if (!dataPedido || dataPedido.length < 16) return ''
  return dataPedido.slice(11, 16)
}

function formatarDataCurta(dataPedido) {
  if (!dataPedido) return '-'
  const [ano, mes, dia] = dataPedido.slice(0, 10).split('-')
  return Number(ano) === new Date().getFullYear() ? `${dia}/${mes}` : `${dia}/${mes}/${ano.slice(2)}`
}

function formatarDataHora(dataPedido) {
  const hora = formatarHora(dataPedido)
  return hora ? `${formatarDataExibicao(dataPedido)} às ${hora}` : formatarDataExibicao(dataPedido)
}

function pedidoAtrasado(pedido, agora) {
  if (!pedido?.dataPedido || ESTADOS_ENTREGA_FINAIS.includes(pedido.entrega?.estado)) return false
  const dataEntrega = new Date(pedido.dataPedido)
  return !Number.isNaN(dataEntrega.getTime()) && dataEntrega < agora
}

function formatarValor(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  })
}

function classeProducao(estado = '') {
  const classes = {
    'A fazer': 'a-fazer',
    Fazendo: 'fazendo',
    Feito: 'feito',
  }
  return classes[estado] || 'sem-status'
}

function classePagamento(estado = '') {
  const classes = {
    Pago: 'pago',
    Adiantado: 'adiantado',
    'A pagar': 'nao-pago',
    Pendente: 'nao-pago',
    Cancelado: 'cancelado',
  }
  return classes[estado] || 'nao-pago'
}

function idStatus(status) {
  return status?.id ? String(status.id) : ''
}

function resumirPedidosPorDia(pedidos) {
  return pedidos.reduce((resumo, pedido) => {
    const dia = pedido?.dataPedido?.slice(0, 10)
    if (!dia) return resumo
    const atual = resumo[dia] || { total: 0, emAberto: 0 }
    atual.total += 1
    if (!ESTADOS_ENTREGA_FINAIS.includes(pedido.entrega?.estado)) atual.emAberto += 1
    resumo[dia] = atual
    return resumo
  }, {})
}

function descreverDia(info) {
  if (!info) return 'sem pedidos'
  const total = `${info.total} ${info.total === 1 ? 'pedido' : 'pedidos'}`
  if (info.emAberto === info.total) return total
  if (info.emAberto === 0) return `${total}, todos finalizados`
  return `${total}, ${info.emAberto} em aberto`
}

function PedidosList() {
  const hoje = useMemo(() => new Date(), [])
  const [dataSelecionada, setDataSelecionada] = useState(null)
  const [mesExibido, setMesExibido] = useState(new Date(hoje.getFullYear(), hoje.getMonth(), 1))
  const [pedidos, setPedidos] = useState([])
  const [pedidoSelecionado, setPedidoSelecionado] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [paginaAtual, setPaginaAtual] = useState(0)
  const [totalPaginas, setTotalPaginas] = useState(1)
  const [temPaginacao, setTemPaginacao] = useState(false)
  const [novoPedidoAberto, setNovoPedidoAberto] = useState(false)
  const [pedidoEmEdicao, setPedidoEmEdicao] = useState(null)
  const [mensagemSucesso, setMensagemSucesso] = useState('')
  const [avisoCadastro, setAvisoCadastro] = useState('')
  const [atualizacaoLista, setAtualizacaoLista] = useState(0)
  const [pedidosPorDia, setPedidosPorDia] = useState({})
  const [versaoCalendario, setVersaoCalendario] = useState(0)
  const [filtroSituacao, setFiltroSituacao] = useState('EM_ABERTO')
  const [filtroProducao, setFiltroProducao] = useState('')
  const [filtroPagamento, setFiltroPagamento] = useState('')
  const [confirmacaoCancelamentoAberta, setConfirmacaoCancelamentoAberta] = useState(false)
  const [cancelando, setCancelando] = useState(false)
  const [erroCancelamento, setErroCancelamento] = useState(null)
  const [pagamentoId, setPagamentoId] = useState('')
  const [entregaId, setEntregaId] = useState('')
  const [producaoId, setProducaoId] = useState('')
  const [salvandoStatus, setSalvandoStatus] = useState(false)
  const [erroStatus, setErroStatus] = useState('')
  const requisicaoStatus = useRef(0)

  useEffect(() => {
    let requisicaoAtiva = true

    const filtros = {
      situacao: filtroSituacao,
      producaoId: filtroProducao,
      pagamentoId: filtroPagamento,
    }
    const consulta = dataSelecionada
      ? listarPedidosPorData(dataSelecionada, paginaAtual, undefined, filtros)
      : listarPedidos(paginaAtual, undefined, filtros)

    consulta
      .then((resultado) => {
        if (!requisicaoAtiva) return

        const pedidosExibidos = Array.isArray(resultado?.pedidos) ? resultado.pedidos : []
        const quantidadePorPagina = Number(resultado?.tamanhoPagina ?? resultado?.size ?? 10)
        const totalPaginasResposta = Number(resultado?.totalPaginas ?? resultado?.totalPages ?? 1)
        const totalPaginasValida = Number.isFinite(totalPaginasResposta) && totalPaginasResposta > 0
          ? totalPaginasResposta
          : 1

        setPedidos(pedidosExibidos)
        setTotalPaginas(totalPaginasValida)
        setTemPaginacao(totalPaginasValida > 1 || pedidosExibidos.length >= quantidadePorPagina)
        const primeiroPedido = pedidosExibidos[0] || null
        setPedidoSelecionado(primeiroPedido)
        setPagamentoId(primeiroPedido?.pagamento?.id ? String(primeiroPedido.pagamento.id) : '')
        setEntregaId(primeiroPedido?.entrega?.id ? String(primeiroPedido.entrega.id) : '')
        setProducaoId(idStatus(primeiroPedido?.producao))
        setErroStatus('')
      })
      .catch((error) => {
        if (!requisicaoAtiva) return
        setPedidos([])
        setPedidoSelecionado(null)
        setTemPaginacao(false)
        setErro(error.message)
      })
      .finally(() => {
        if (requisicaoAtiva) setCarregando(false)
      })

    return () => {
      requisicaoAtiva = false
    }
  }, [dataSelecionada, atualizacaoLista, paginaAtual, filtroSituacao, filtroProducao, filtroPagamento])

  useEffect(() => {
    let ativo = true
    listarPedidosDoMes(mesExibido.getFullYear(), mesExibido.getMonth())
      .then((pedidosDoMes) => { if (ativo) setPedidosPorDia(resumirPedidosPorDia(pedidosDoMes)) })
      .catch(() => { if (ativo) setPedidosPorDia({}) })
    return () => { ativo = false }
  }, [mesExibido, atualizacaoLista, versaoCalendario])

  const hojeFormatado = formatarDataApi(hoje)

  const diasDoMes = useMemo(() => {
    const ano = mesExibido.getFullYear()
    const mes = mesExibido.getMonth()
    const primeiroDiaDaSemana = new Date(ano, mes, 1).getDay()
    const quantidadeDias = new Date(ano, mes + 1, 0).getDate()
    const espacos = Array.from({ length: primeiroDiaDaSemana }, () => null)
    const dias = Array.from({ length: quantidadeDias }, (_, indice) => indice + 1)
    return [...espacos, ...dias]
  }, [mesExibido])

  const selecionarData = (dia) => {
    const novaData = new Date(mesExibido.getFullYear(), mesExibido.getMonth(), dia)
    const dataFormatada = formatarDataApi(novaData)
    if (dataFormatada === dataSelecionada) return

    setCarregando(true)
    setErro('')
    setMensagemSucesso('')
    setAvisoCadastro('')
    setPedidoSelecionado(null)
    setPagamentoId('')
    setEntregaId('')
    setProducaoId('')
    setErroStatus('')
    requisicaoStatus.current += 1
    setPaginaAtual(0)
    setTotalPaginas(1)
    setFiltroSituacao('TODOS')
    setDataSelecionada(dataFormatada)
  }

  const mostrarProximosPedidos = () => {
    if (!dataSelecionada) return
    setCarregando(true)
    setErro('')
    setMensagemSucesso('')
    setAvisoCadastro('')
    setPedidoSelecionado(null)
    setPagamentoId('')
    setEntregaId('')
    setProducaoId('')
    setErroStatus('')
    requisicaoStatus.current += 1
    setPaginaAtual(0)
    setTotalPaginas(1)
    setFiltroSituacao('EM_ABERTO')
    setDataSelecionada(null)
  }

  const alterarFiltro = (definirFiltro, valor) => {
    setCarregando(true)
    setErro('')
    setMensagemSucesso('')
    setPedidoSelecionado(null)
    setErroStatus('')
    requisicaoStatus.current += 1
    setPaginaAtual(0)
    setTotalPaginas(1)
    definirFiltro(valor)
  }

  const situacaoPadrao = dataSelecionada ? 'TODOS' : 'EM_ABERTO'
  const filtrosAtivos = filtroSituacao !== situacaoPadrao || filtroProducao !== '' || filtroPagamento !== ''

  const limparFiltros = () => {
    if (!filtrosAtivos) return
    alterarFiltro(setFiltroSituacao, situacaoPadrao)
    setFiltroProducao('')
    setFiltroPagamento('')
  }

  const abrirNovoPedido = () => {
    setAvisoCadastro('')
    setNovoPedidoAberto(true)
  }

  const pedidoCriado = () => {
    setMensagemSucesso('Pedido cadastrado com sucesso.')
    setAtualizacaoLista((valorAtual) => valorAtual + 1)
  }

  const pedidoEditado = () => {
    setPedidoEmEdicao(null)
    setPedidoSelecionado(null)
    setMensagemSucesso('Pedido atualizado com sucesso.')
    setCarregando(true)
    setAtualizacaoLista((valorAtual) => valorAtual + 1)
  }

  const abrirConfirmacaoCancelamento = () => {
    if (salvandoStatus) return
    setErroCancelamento(null)
    setConfirmacaoCancelamentoAberta(true)
  }

  const abrirEdicaoPedido = () => {
    if (!pedidoSelecionado || salvandoStatus) return
    setPedidoEmEdicao(pedidoSelecionado)
    setMensagemSucesso('')
    setErroStatus('')
  }

  const fecharConfirmacaoCancelamento = () => {
    if (cancelando) return
    setConfirmacaoCancelamentoAberta(false)
    setErroCancelamento(null)
  }

  const confirmarCancelamento = async () => {
    if (!pedidoSelecionado?.id || cancelando) return

    setCancelando(true)
    setErroCancelamento(null)

    try {
      await cancelarPedido(pedidoSelecionado.id)
      setConfirmacaoCancelamentoAberta(false)
      setPedidos((pedidosAtuais) => pedidosAtuais.filter((pedido) => pedido.id !== pedidoSelecionado.id))
      setPedidoSelecionado(null)
      setPagamentoId('')
      setEntregaId('')
      setProducaoId('')
      setErroStatus('')
      setMensagemSucesso('Pedido cancelado com sucesso.')
      setCarregando(true)
      setAtualizacaoLista((valorAtual) => valorAtual + 1)
    } catch (error) {
      if (error.status === 404) {
        setConfirmacaoCancelamentoAberta(false)
        setPedidos((pedidosAtuais) => pedidosAtuais.filter((pedido) => pedido.id !== pedidoSelecionado.id))
        setPedidoSelecionado(null)
        setPagamentoId('')
        setEntregaId('')
        setProducaoId('')
        setErroStatus('')
        setAvisoCadastro('O pedido não foi encontrado. A lista foi atualizada.')
        setCarregando(true)
        setAtualizacaoLista((valorAtual) => valorAtual + 1)
      } else {
        setErroCancelamento(error)
      }
    } finally {
      setCancelando(false)
    }
  }

  const selecionarPedido = (pedido) => {
    requisicaoStatus.current += 1
    setPedidoSelecionado(pedido)
    setPagamentoId(pedido.pagamento?.id ? String(pedido.pagamento.id) : '')
    setEntregaId(pedido.entrega?.id ? String(pedido.entrega.id) : '')
    setProducaoId(idStatus(pedido.producao))
    setErroStatus('')
    setMensagemSucesso('')
  }

  const salvarStatus = async () => {
    if (!pedidoSelecionado?.id || !pagamentoId || !entregaId || salvandoStatus || cancelando) return

    const pedidoId = pedidoSelecionado.id
    const requisicaoAtual = requisicaoStatus.current + 1
    requisicaoStatus.current = requisicaoAtual

    setSalvandoStatus(true)
    setErroStatus('')
    setMensagemSucesso('')

    try {
      const pedidoAtualizado = await atualizarStatusPedido(pedidoId, {
        pagamentoId: Number(pagamentoId),
        entregaId: Number(entregaId),
        ...(producaoId ? { producaoId: Number(producaoId) } : {}),
      })

      if (requisicaoAtual !== requisicaoStatus.current) return
      setPedidos((pedidosAtuais) => pedidosAtuais.map((pedido) => (
        pedido.id === pedidoAtualizado.id ? pedidoAtualizado : pedido
      )))
      setPedidoSelecionado(pedidoAtualizado)
      setPagamentoId(String(pedidoAtualizado.pagamento.id))
      setEntregaId(String(pedidoAtualizado.entrega.id))
      setProducaoId(idStatus(pedidoAtualizado.producao))
      setMensagemSucesso('Status do pedido atualizado com sucesso.')
      setVersaoCalendario((valorAtual) => valorAtual + 1)
    } catch (error) {
      if (requisicaoAtual === requisicaoStatus.current) setErroStatus(error.message)
    } finally {
      setSalvandoStatus(false)
    }
  }

  const mudarMes = (quantidade) => {
    setMesExibido((mesAtual) => new Date(
      mesAtual.getFullYear(),
      mesAtual.getMonth() + quantidade,
      1,
    ))
  }

  const mudarPagina = (novaPagina) => {
    if (novaPagina < 0 || novaPagina >= totalPaginas || carregando) return

    setCarregando(true)
    setErro('')
    setPaginaAtual(novaPagina)
  }

  const enderecoSelecionado = pedidoSelecionado?.endereco
  const enderecoFormatado = enderecoSelecionado
    ? `${enderecoSelecionado.logradouro}, ${enderecoSelecionado.numero}${enderecoSelecionado.complemento ? ` - ${enderecoSelecionado.complemento}` : ''}`
    : '-'
  const statusFoiAlterado = pedidoSelecionado && (
    Number(pagamentoId) !== pedidoSelecionado.pagamento?.id
    || Number(entregaId) !== pedidoSelecionado.entrega?.id
    || (producaoId !== '' && Number(producaoId) !== pedidoSelecionado.producao?.id)
  )
  const pedidoFinalizado = ESTADOS_ENTREGA_FINAIS.includes(pedidoSelecionado?.entrega?.estado)
  const entregaEscolhida = STATUS_ENTREGA.find((status) => status.id === Number(entregaId))
  const vaiFinalizar = !pedidoFinalizado && statusFoiAlterado
    && ESTADOS_ENTREGA_FINAIS.includes(entregaEscolhida?.estado)

  return (
    <div className='page-layout pedidos-page'>
      <Sidebar active='pedidos' />

      <main className='pedidos-main'>
        <header className='pedidos-header'>
          <div>
            <h1>Pedidos</h1>
            <p>
              {dataSelecionada
                ? `Pedidos de ${formatarDataExibicao(`${dataSelecionada}T00:00:00`)}`
                : filtroSituacao === 'FINALIZADOS'
                  ? 'Pedidos finalizados, do mais recente ao mais antigo'
                  : filtroSituacao === 'TODOS'
                    ? 'Todos os pedidos por data de entrega'
                    : 'Próximos pedidos por data de entrega'}
            </p>
          </div>

          <div className='pedidos-acoes-cabecalho'>
            <button type='button' className='btn-novo-pedido' onClick={abrirNovoPedido}>
              + Novo pedido
            </button>
            {dataSelecionada && (
              <button type='button' className='btn-proximos-pedidos' onClick={mostrarProximosPedidos}>
                Pedidos mais próximos
              </button>
            )}
          </div>
        </header>

        <div className='pedidos-filtros' role='group' aria-label='Filtros de pedidos'>
          <label>
            Situação
            <select value={filtroSituacao} onChange={(event) => alterarFiltro(setFiltroSituacao, event.target.value)}>
              {SITUACOES_PEDIDO.map((situacao) => (
                <option key={situacao.valor} value={situacao.valor}>{situacao.rotulo}</option>
              ))}
            </select>
          </label>

          <label>
            Pedido
            <select value={filtroProducao} onChange={(event) => alterarFiltro(setFiltroProducao, event.target.value)}>
              <option value=''>Todos</option>
              {STATUS_PRODUCAO.map((status) => (
                <option key={status.id} value={status.id}>{status.estado}</option>
              ))}
            </select>
          </label>

          <label>
            Pagamento
            <select value={filtroPagamento} onChange={(event) => alterarFiltro(setFiltroPagamento, event.target.value)}>
              <option value=''>Todos</option>
              {STATUS_PAGAMENTO.map((status) => (
                <option key={status.id} value={status.id}>{status.estado}</option>
              ))}
            </select>
          </label>

          {filtrosAtivos && (
            <button type='button' className='btn-limpar-filtros' onClick={limparFiltros}>
              Limpar filtros
            </button>
          )}
        </div>

        {mensagemSucesso && <p className='pedidos-sucesso' role='status'>{mensagemSucesso}</p>}
        {avisoCadastro && <p className='pedidos-aviso' role='alert'>{avisoCadastro}</p>}

        <section className='pedidos-tabela-painel' aria-busy={carregando}>
          {carregando && <p className='pedidos-mensagem pedidos-mensagem-loading'>Carregando pedidos...</p>}
          {erro && <p className='pedidos-mensagem erro' role='alert'>{erro}</p>}
          {!carregando && !erro && pedidos.length === 0 && (
            <p className='pedidos-mensagem'>
              {filtrosAtivos ? 'Nenhum pedido encontrado com esses filtros.' : 'Nenhum pedido a ser entregue.'}
            </p>
          )}

          {!carregando && !erro && pedidos.length > 0 && (
            <>
              <div className='pedidos-tabela-container'>
                <table className='pedidos-tabela'>
                  <thead>
                    <tr>
                      <th>Nº</th>
                      <th>Produto</th>
                      <th>Cliente</th>
                      <th>Data de entrega</th>
                      <th>Pedido</th>
                      <th>Pagamento</th>
                      <th>Entrega</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pedidos.map((pedido, indice) => (
                      <tr
                        key={pedido.id || `${pedido.produto}-${pedido.dataPedido}-${indice}`}
                        className={pedidoSelecionado === pedido ? 'selecionado' : ''}
                        onClick={() => selecionarPedido(pedido)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            selecionarPedido(pedido)
                          }
                        }}
                        tabIndex='0'
                        aria-selected={pedidoSelecionado === pedido}
                      >
                        <td className='pedido-numero'>Nº {pedido.id || indice + 1}</td>
                        <td className='pedido-produto' title={pedido.produto}>{pedido.produto}</td>
                        <td className='pedido-cliente' data-rotulo='Cliente' title={pedido.cliente?.nome || ''}>{pedido.cliente?.nome || '-'}</td>
                        <td
                          className={`pedido-data${pedidoAtrasado(pedido, hoje) ? ' atrasado' : ''}`}
                          data-rotulo='Entrega em'
                          title={formatarDataHora(pedido.dataPedido)}
                        >
                          {formatarDataCurta(pedido.dataPedido)}
                          {formatarHora(pedido.dataPedido) && <span className='pedido-hora'> {formatarHora(pedido.dataPedido)}</span>}
                          {pedidoAtrasado(pedido, hoje) && <span className='etiqueta-atrasado'>Atrasado</span>}
                        </td>
                        <td data-rotulo='Pedido'>
                          <span className={`status-pedido ${classeProducao(pedido.producao?.estado)}`}>
                            {pedido.producao?.estado || '-'}
                          </span>
                        </td>
                        <td className='pagamento-celula' data-rotulo='Pagamento'>
                          <span
                            className={`pagamento-ponto ${classePagamento(pedido.pagamento?.estado)}`}
                            title={pedido.pagamento?.estado || '-'}
                          />
                          <span>{pedido.pagamento?.estado || '-'}</span>
                        </td>
                        <td data-rotulo='Entrega'>{pedido.entrega?.estado || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {temPaginacao && (
                <div className='pedidos-paginacao' aria-label='Paginação de pedidos'>
                  <button type='button' onClick={() => mudarPagina(paginaAtual - 1)} disabled={paginaAtual === 0 || carregando}>
                    Anterior
                  </button>
                  <span>
                    Página {paginaAtual + 1} de {totalPaginas}
                  </span>
                  <button
                    type='button'
                    onClick={() => mudarPagina(paginaAtual + 1)}
                    disabled={carregando || paginaAtual >= totalPaginas - 1}
                  >
                    Próxima
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <div className='pedidos-inferior'>
          <section className='calendario-painel'>
            <div className='calendario-cabecalho'>
              <button type='button' onClick={() => mudarMes(-1)} aria-label='Mês anterior'>‹</button>
              <strong>{MESES[mesExibido.getMonth()]} de {mesExibido.getFullYear()}</strong>
              <button type='button' onClick={() => mudarMes(1)} aria-label='Próximo mês'>›</button>
            </div>

            <div className='calendario-semana' aria-hidden='true'>
              <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span>
              <span>Qui</span><span>Sex</span><span>Sáb</span>
            </div>

            <div className='calendario-dias'>
              {diasDoMes.map((dia, indice) => {
                if (!dia) return <span key={`espaco-${indice}`} />
                const dataDia = formatarDataApi(new Date(mesExibido.getFullYear(), mesExibido.getMonth(), dia))
                const info = pedidosPorDia[dataDia]
                const classes = [
                  dataSelecionada === dataDia ? 'selecionado' : '',
                  dataDia === hojeFormatado ? 'hoje' : '',
                  info ? 'tem-pedido' : '',
                ].filter(Boolean).join(' ')
                return (
                  <button
                    type='button'
                    key={dia}
                    className={classes}
                    onClick={() => selecionarData(dia)}
                    aria-pressed={dataSelecionada === dataDia}
                    aria-label={`${dia} de ${MESES[mesExibido.getMonth()]} de ${mesExibido.getFullYear()}, ${descreverDia(info)}`}
                    title={info ? descreverDia(info) : undefined}
                  >
                    {dia}
                    {info && (
                      <span className={`calendario-marcador ${info.emAberto > 0 ? 'aberto' : 'finalizado'}`} aria-hidden='true'>
                        {info.total}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            <div className='calendario-legenda' aria-hidden='true'>
              <span><i className='calendario-marcador aberto legenda-ponto' /> Dia com pedido em aberto</span>
              <span><i className='calendario-marcador finalizado legenda-ponto' /> Dia só com pedidos finalizados</span>
              <span className='calendario-legenda-nota'>O número em cada dia é a quantidade de pedidos.</span>
            </div>
          </section>

          <section className='pedido-detalhes'>
            <div className='pedido-detalhes-cabecalho'>
              <h2>Detalhes do pedido</h2>
              {pedidoSelecionado && (
                <div className='pedido-detalhes-acoes'>
                  <button type='button' className='btn-editar-pedido' onClick={abrirEdicaoPedido} disabled={salvandoStatus}>
                    Editar pedido
                  </button>
                  <button type='button' className='btn-cancelar-pedido' onClick={abrirConfirmacaoCancelamento} disabled={salvandoStatus}>
                    Cancelar pedido
                  </button>
                </div>
              )}
            </div>
            {!pedidoSelecionado ? (
              <p className='detalhes-vazio'>Selecione um pedido para visualizar seus dados.</p>
            ) : (
              <div className='detalhes-grade'>
                <div><span>Produto</span><strong>{pedidoSelecionado.produto}</strong></div>
                <div><span>Valor</span><strong>{formatarValor(pedidoSelecionado.valor)}</strong></div>
                <div><span>Cliente</span><strong>{pedidoSelecionado.cliente?.nome || '-'}</strong></div>
                <div><span>Telefone</span><strong>{pedidoSelecionado.cliente?.telefone ? formatarTelefone(pedidoSelecionado.cliente.telefone) : '-'}</strong></div>
                <div className={`detalhe-largo${pedidoAtrasado(pedidoSelecionado, hoje) ? ' atrasado' : ''}`}>
                  <span>Entrega em</span>
                  <strong>
                    {formatarDataHora(pedidoSelecionado.dataPedido)}
                    {pedidoAtrasado(pedidoSelecionado, hoje) && <span className='etiqueta-atrasado'>Atrasado</span>}
                  </strong>
                </div>
                <div className='detalhe-largo'><span>Descrição</span><strong>{pedidoSelecionado.descricao || '-'}</strong></div>
                <div className='detalhe-largo'><span>Endereço</span><strong>{enderecoFormatado}</strong></div>
              </div>
            )}

            {pedidoSelecionado && pedidoFinalizado && (
              <div className='status-rapido'>
                <p className='status-finalizado' role='status'>
                  <span className='material-symbols-outlined' aria-hidden='true'>lock</span>
                  <span>
                    <strong>Pedido finalizado ({pedidoSelecionado.entrega.estado.toLowerCase()}).</strong>
                    {' '}Só o pagamento ainda pode ser alterado.
                  </span>
                </p>
                <div className='status-rapido-campos somente-pagamento'>
                  <label>
                    Pagamento
                    <select value={pagamentoId} onChange={(event) => setPagamentoId(event.target.value)} disabled={salvandoStatus}>
                      {STATUS_PAGAMENTO.map((status) => (
                        <option key={status.id} value={status.id}>{status.estado}</option>
                      ))}
                    </select>
                  </label>

                  <button type='button' onClick={salvarStatus} disabled={!statusFoiAlterado || salvandoStatus}>
                    {salvandoStatus ? 'Atualizando...' : 'Atualizar pagamento'}
                  </button>
                </div>
                {erroStatus && <p className='status-rapido-erro' role='alert'>{erroStatus}</p>}
              </div>
            )}

            {pedidoSelecionado && !pedidoFinalizado && (
              <div className='status-rapido'>
                <h3>Atualizar status</h3>
                <div className='status-rapido-campos'>
                  <label>
                    Pagamento
                    <select value={pagamentoId} onChange={(event) => setPagamentoId(event.target.value)} disabled={salvandoStatus}>
                      {STATUS_PAGAMENTO.map((status) => (
                        <option key={status.id} value={status.id}>{status.estado}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Pedido
                    <select value={producaoId} onChange={(event) => setProducaoId(event.target.value)} disabled={salvandoStatus}>
                      {producaoId === '' && <option value=''>-</option>}
                      {STATUS_PRODUCAO.map((status) => (
                        <option key={status.id} value={status.id}>{status.estado}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Entrega
                    <select value={entregaId} onChange={(event) => setEntregaId(event.target.value)} disabled={salvandoStatus}>
                      {STATUS_ENTREGA.map((status) => (
                        <option key={status.id} value={status.id}>{status.estado}</option>
                      ))}
                    </select>
                  </label>

                  <button type='button' onClick={salvarStatus} disabled={!statusFoiAlterado || salvandoStatus}>
                    {salvandoStatus ? 'Atualizando...' : vaiFinalizar ? 'Salvar e finalizar' : 'Atualizar status'}
                  </button>
                </div>
                {vaiFinalizar && (
                  <p className='status-aviso-final' role='status'>
                    <span className='material-symbols-outlined' aria-hidden='true'>warning</span>
                    <span>
                      Marcar como <strong>{entregaEscolhida.estado.toLowerCase()}</strong> finaliza o pedido.
                      {' '}O pedido passa para <strong>feito</strong> e, depois de salvo, só o pagamento poderá ser alterado.
                    </span>
                  </p>
                )}
                {erroStatus && <p className='status-rapido-erro' role='alert'>{erroStatus}</p>}
              </div>
            )}
          </section>
        </div>
      </main>

      {novoPedidoAberto && (
        <PedidoFormModal
          dataSelecionada={dataSelecionada}
          onClose={() => setNovoPedidoAberto(false)}
          onSaved={pedidoCriado}
        />
      )}

      {pedidoEmEdicao && (
        <PedidoFormModal
          pedido={pedidoEmEdicao}
          onClose={() => setPedidoEmEdicao(null)}
          onSaved={pedidoEditado}
        />
      )}

      <ConfirmModal
        open={confirmacaoCancelamentoAberta}
        title='Cancelar pedido'
        message={pedidoSelecionado ? `Deseja cancelar o pedido Nº ${pedidoSelecionado.id} - ${pedidoSelecionado.produto}?` : ''}
        onCancel={fecharConfirmacaoCancelamento}
        onConfirm={confirmarCancelamento}
        error={erroCancelamento}
        loading={cancelando}
      />
    </div>
  )
}

export default PedidosList
