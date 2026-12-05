import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import TrocaSenha from './pages/TrocaSenha'
import ClientesList from './pages/ClientesList'
import PedidosList from './pages/PedidosList'
import Dashboard from './pages/Dashboard'
import RotaProtegida from './components/RotaProtegida'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/trocar-senha" element={<RotaProtegida permitirTrocaSenha><TrocaSenha /></RotaProtegida>} />
        <Route path="/senha" element={<RotaProtegida><TrocaSenha modo='configuracao' /></RotaProtegida>} />
        <Route path="/clientes" element={<RotaProtegida><ClientesList /></RotaProtegida>} />
        <Route path="/pedidos" element={<RotaProtegida><PedidosList /></RotaProtegida>} />
        <Route path="/dashboard" element={<RotaProtegida><Dashboard /></RotaProtegida>} />
        <Route path="*" element={<Navigate to="/pedidos" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
