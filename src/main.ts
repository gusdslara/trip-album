import { mount } from 'svelte';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource-variable/fraunces/index.css';
import './app.css';
import App from './App.svelte';

export default mount(App, { target: document.getElementById('app')! });
