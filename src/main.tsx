import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import './game.css'
import './records.css'

// 开发期方便调试：控制台里可以直接 __game.getState().go('hub') 之类
import { useGame } from './store'
if (import.meta.env.DEV) {
  ;(window as unknown as { __game: typeof useGame }).__game = useGame
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
