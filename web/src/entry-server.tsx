import { renderToString } from 'react-dom/server'
import App from './App'
import type { AppProps } from './App'
export function renderHome(props:AppProps){return renderToString(<App {...props}/>)}
