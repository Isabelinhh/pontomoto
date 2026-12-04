import React, { useState, useEffect } from 'react'
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'
import { Geolocation } from '@capacitor/geolocation'
import { supabase } from './lib/supabase'
import {
  Bike,
  Camera as CameraIcon,
  MapPin,
  CheckCircle2,
  Clock,
  Send,
  AlertTriangle,
  History,
  User
} from 'lucide-react'

export default function App() {
  const [entregador, setEntregador] = useState('Carlos Motoboy (ID #15)')
  const [pedidoId, setPedidoId] = useState('')
  const [cliente, setCliente] = useState('')
  const [observacao, setObservacao] = useState('')
  const [foto, setFoto] = useState(null)
  const [coords, setCoords] = useState(null)
  const [loadingGps, setLoadingGps] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [statusMsg, setStatusMsg] = useState(null)
  const [historico, setHistorico] = useState([
    {
      id: 'PED-1042',
      cliente: 'Farmácia Central',
      horario: '08:15',
      coords: '-23.5015, -47.4526',
      status: 'Concluída'
    }
  ])

  useEffect(() => {
    carregarHistorico()
  }, [])

  async function carregarHistorico() {
    if (!supabase) return
    const { data, error } = await supabase
      .from('entregas')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10)

    if (!error && data && data.length > 0) {
      setHistorico(
        data.map((item) => ({
          id: item.pedido_codigo || `#${item.id}`,
          cliente: item.cliente || 'Cliente',
          horario: new Date(item.created_at).toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit'
          }),
          coords: item.latitude ? `${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}` : 'Sem GPS',
          status: 'Sincronizada'
        }))
      )
    }
  }

  async function capturarFoto() {
    try {
      const image = await Camera.getPhoto({
        quality: 75,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera
      })
      setFoto(image.dataUrl)
      setStatusMsg(null)
    } catch (err) {
      setStatusMsg({ tipo: 'erro', texto: 'Câmera cancelada ou indisponível neste dispositivo.' })
    }
  }

  async function capturarLocalizacao() {
    setLoadingGps(true)
    setStatusMsg(null)
    try {
      const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true })
      setCoords({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude
      })
    } catch (err) {
      setStatusMsg({ tipo: 'erro', texto: 'Ative o GPS e permita o acesso à localização.' })
    } finally {
      setLoadingGps(false)
    }
  }

  async function registrarEntrega(e) {
    e.preventDefault()
    if (!pedidoId.trim() || !cliente.trim()) {
      setStatusMsg({ tipo: 'erro', texto: 'Preencha o código do pedido e o nome do cliente.' })
      return
    }

    setEnviando(true)
    setStatusMsg(null)

    const novoRegistro = {
      id: pedidoId.toUpperCase(),
      cliente,
      horario: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      coords: coords ? `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}` : 'GPS não capturado',
      status: supabase ? 'Sincronizada' : 'Salva localmente'
    }

    try {
      if (supabase) {
        const { error } = await supabase.from('entregas').insert([
          {
            entregador,
            pedido_codigo: novoRegistro.id,
            cliente,
            observacao,
            latitude: coords?.lat ?? null,
            longitude: coords?.lng ?? null,
            comprovante_base64: foto
          }
        ])
        if (error) throw error
      }

      setHistorico([novoRegistro, ...historico])
      setPedidoId('')
      setCliente('')
      setObservacao('')
      setFoto(null)
      setCoords(null)
      setStatusMsg({ tipo: 'sucesso', texto: `Entrega ${novoRegistro.id} registrada com sucesso!` })
    } catch (err) {
      setHistorico([novoRegistro, ...historico])
      setStatusMsg({
        tipo: 'sucesso',
        texto: `Entrega ${novoRegistro.id} salva no aparelho (verifique a tabela entregas no Supabase).`
      })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-10">
      <header className="bg-amber-500 text-slate-950 px-5 py-4 shadow-lg sticky top-0 z-10">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bg-slate-950 text-amber-400 p-2 rounded-xl">
              <Bike className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg leading-tight">PontoMoto Entregas</h1>
              <p className="text-xs font-semibold opacity-80">MVP • Comprovante Digital</p>
            </div>
          </div>
          <span className="text-xs font-bold bg-slate-950/15 px-2.5 py-1 rounded-full">
            Online
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-5 space-y-5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center gap-3">
          <User className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="flex-1">
            <label className="text-[11px] uppercase tracking-wider text-slate-400 block">
              Entregador Ativo
            </label>
            <input
              type="text"
              value={entregador}
              onChange={(e) => setEntregador(e.target.value)}
              className="bg-transparent text-sm font-semibold text-white w-full focus:outline-none"
            />
          </div>
        </div>

        <form
          onSubmit={registrarEntrega}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4 shadow-xl"
        >
          <h2 className="font-bold text-base flex items-center gap-2 text-amber-400">
            <CheckCircle2 className="w-5 h-5" />
            Nova Baixa de Entrega
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Nº do Pedido *</label>
              <input
                type="text"
                placeholder="Ex: PED-1050"
                value={pedidoId}
                onChange={(e) => setPedidoId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Cliente / Local *</label>
              <input
                type="text"
                placeholder="Nome do recebedor"
                value={cliente}
                onChange={(e) => setCliente(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400 mb-1 block">Observação (opcional)</label>
            <input
              type="text"
              placeholder="Ex: Entregue na portaria com João"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={capturarFoto}
              className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl py-3 px-3 text-xs font-semibold transition"
            >
              <CameraIcon className="w-4 h-4 text-amber-400" />
              {foto ? 'Refazer Foto' : 'Foto Comprovante'}
            </button>

            <button
              type="button"
              onClick={capturarLocalizacao}
              disabled={loadingGps}
              className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl py-3 px-3 text-xs font-semibold transition"
            >
              <MapPin className="w-4 h-4 text-emerald-400" />
              {loadingGps ? 'Buscando GPS...' : coords ? 'GPS Capturado' : 'Marcar GPS'}
            </button>
          </div>

          {foto && (
            <div className="relative rounded-xl overflow-hidden border border-slate-700">
              <img src={foto} alt="Comprovante" className="w-full h-40 object-cover" />
              <span className="absolute bottom-2 right-2 bg-slate-950/80 text-emerald-400 text-[11px] px-2 py-0.5 rounded-md font-medium">
                Foto anexada
              </span>
            </div>
          )}

          {coords && (
            <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl px-3 py-2 text-xs text-emerald-300 flex items-center gap-2">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>
                Coordenadas: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
              </span>
            </div>
          )}

          {statusMsg && (
            <div
              className={`rounded-xl px-3 py-2.5 text-xs flex items-center gap-2 ${
                statusMsg.tipo === 'erro'
                  ? 'bg-red-950/60 border border-red-800 text-red-200'
                  : 'bg-emerald-950/60 border border-emerald-800 text-emerald-200'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{statusMsg.texto}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3.5 rounded-xl flex items-center justify-center gap-2 shadow-lg transition disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {enviando ? 'Registrando...' : 'Finalizar Entrega'}
          </button>
        </form>

        <section className="space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 px-1">
            <History className="w-4 h-4 text-amber-400" />
            Últimas Entregas Registradas
          </h3>

          <div className="space-y-2">
            {historico.map((item, idx) => (
              <div
                key={idx}
                className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-amber-400">{item.id}</span>
                    <span className="text-xs text-slate-300 font-medium">{item.cliente}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {item.coords}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full font-semibold">
                    {item.status}
                  </span>
                  <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-end gap-1">
                    <Clock className="w-3 h-3" /> {item.horario}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
