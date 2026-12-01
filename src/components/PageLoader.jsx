import { RefreshCw } from 'lucide-react'

export default function PageLoader({ className = '', size = 38, color = 'var(--accent, #FA7F19)' }) {
  return (
    <div className={`wrap cot-pagina pagina-loader ${className}`.trim()}>
      <style>{`
        @keyframes apolo-page-spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
      <RefreshCw
        size={size}
        color={color}
        strokeWidth={2.5}
        style={{ animation: 'apolo-page-spin 1s linear infinite' }}
      />
    </div>
  )
}
