import { mount } from 'svelte';
import '@fontsource/bebas-neue/latin-400.css';
import '@fontsource/bebas-neue/latin-ext-400.css';
import '@fontsource-variable/instrument-sans/index.css';
import './app.css';
import App from './App.svelte';

export default mount(App, { target: document.getElementById('app')! });
