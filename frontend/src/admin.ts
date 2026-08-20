import { mount } from 'svelte'
import './app.css'
import AdminApp from './AdminApp.svelte'

const app = mount(AdminApp, {
  target: document.getElementById('app')!,
})

export default app
