import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function ProtectedRoute({ children, roles = ['admin'] }) {
  const { user, isAdmin, cargando } = useAuth()

  // La sesión se hidrata vía refresh al montar: mientras no se sepa si hay
  // usuario no se decide nada (si no, un admin logueado rebotaría a '/').
  if (cargando) return null

  const permitido =
    roles.includes(user?.rol) || (roles.includes('admin') && isAdmin)

  if (!permitido) {
    const destino = user?.rol === 'empleado' ? '/admin/venta' : '/'
    return <Navigate to={destino} replace />
  }

  return children
}