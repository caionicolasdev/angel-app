'use strict';
// Executor do Angel Nuvem: roda, num Web Worker isolado, o código que o Caio aprovou. Não recebe a sessão do Angel.
// Python via Pyodide (CPython em WebAssembly) e JavaScript como módulo. Arquivos em ./outputs/ voltam para a página.
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const PIP = { docx: 'python-docx', pptx: 'python-pptx', openpyxl: 'openpyxl', reportlab: 'reportlab', pypdf: 'pypdf', xlsxwriter: 'xlsxwriter', fpdf: 'fpdf2', markdown: 'markdown', docxtpl: 'docxtpl' };
const MAX_FILE = 50 * 1024 * 1024, MAX_TOTAL = 200 * 1024 * 1024;
const progress = (text) => postMessage({ type: 'progress', text });
const MIME = { docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', csv: 'text/csv', txt: 'text/plain', md: 'text/markdown', html: 'text/html', json: 'application/json', mp4: 'video/mp4', zip: 'application/zip' };
const mime = (p) => MIME[p.split('.').pop().toLowerCase()] || 'application/octet-stream';

async function skillFiles(code, base) {
  const ids = [...new Set([...code.matchAll(/skills\/([a-z0-9][a-z0-9._-]{0,63})\//g)].map((m) => m[1]))];
  if (!ids.length) return [];
  const index = await (await fetch(base + 'skills/index.json')).json();
  const out = [];
  for (const id of ids) {
    for (const rel of index[id] || []) {
      const r = await fetch(base + 'skills/' + id + '/' + rel.split('/').map(encodeURIComponent).join('/'));
      if (!r.ok) continue;
      const data = new Uint8Array(await r.arrayBuffer());
      if (data.byteLength <= 8 * 1024 * 1024) out.push({ path: 'skills/' + id + '/' + rel, data });
    }
  }
  return out;
}

function checkOutputs(files) {
  let total = 0;
  for (const f of files) {
    if (f.data.byteLength > MAX_FILE) throw new Error(`${f.path} passa de 50 MB.`);
    total += f.data.byteLength;
  }
  if (total > MAX_TOTAL) throw new Error('Os arquivos gerados passam de 200 MB.');
  return files;
}

let py = null;
async function runPython(code, base, out, err) {
  if (!py) {
    progress('Preparando o Python neste aparelho (na primeira vez demora um pouco)…');
    importScripts(PYODIDE + 'pyodide.js');
    py = await loadPyodide({ indexURL: PYODIDE });
  }
  py.setStdout({ batched: (s) => out.push(s) });
  py.setStderr({ batched: (s) => err.push(s) });
  py.FS.mkdirTree('/run/outputs');
  for (const f of await skillFiles(code, base)) {
    py.FS.mkdirTree('/run/' + f.path.split('/').slice(0, -1).join('/'));
    py.FS.writeFile('/run/' + f.path, f.data);
  }
  py.runPython("import os, sys\nos.chdir('/run')\nsys.path.insert(0, '/run')");
  await py.loadPackagesFromImports(code);
  const wanted = [...new Set([...code.matchAll(/^\s*(?:from|import)\s+([A-Za-z_]\w*)/gm)].map((m) => m[1]))].filter((n) => PIP[n]);
  if (wanted.length) {
    progress('Instalando ' + wanted.map((n) => PIP[n]).join(', ') + '…');
    await py.loadPackage('micropip');
    const micropip = py.pyimport('micropip');
    for (const n of wanted) {
      try { await micropip.install(PIP[n]); } catch (e) { err.push(`Não foi possível instalar ${PIP[n]} no navegador: ${e.message || e}`); }
    }
  }
  progress('Executando…');
  await py.runPythonAsync(code);
  const files = [];
  const walk = (dir, rel) => {
    for (const name of py.FS.readdir(dir)) {
      if (name === '.' || name === '..') continue;
      const full = dir + '/' + name, st = py.FS.stat(full);
      if (py.FS.isDir(st.mode)) walk(full, rel + name + '/');
      else files.push({ path: 'outputs/' + rel + name, data: py.FS.readFile(full), type: mime(name) });
    }
  };
  walk('/run/outputs', '');
  return files;
}

async function runJavaScript(code, base, out, err) {
  const files = new Map();
  const skills = new Map((await skillFiles(code, base)).map((f) => [f.path, f.data]));
  const fmt = (args) => args.map((a) => (typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(' ');
  console.log = console.info = (...a) => out.push(fmt(a));
  console.warn = console.error = (...a) => err.push(fmt(a));
  self.angel = {
    async writeFile(path, content) {
      if (typeof path !== 'string' || !path.startsWith('outputs/') || path.includes('..')) throw new Error('Salve em outputs/<nome>.');
      let data;
      if (typeof content === 'string') data = new TextEncoder().encode(content);
      else if (content instanceof Blob) data = new Uint8Array(await content.arrayBuffer());
      else if (content instanceof ArrayBuffer) data = new Uint8Array(content);
      else if (ArrayBuffer.isView(content)) data = new Uint8Array(content.buffer, content.byteOffset, content.byteLength);
      else throw new Error('Conteúdo inválido para writeFile.');
      files.set(path, { path, data, type: mime(path) });
    },
    readFile(path) { return skills.get(path.replace(/^\.\//, '')) || null; },
    readText(path) { const d = skills.get(path.replace(/^\.\//, '')); return d ? new TextDecoder().decode(d) : null; },
  };
  progress('Executando…');
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
  try { await import(url); } finally { URL.revokeObjectURL(url); }
  return [...files.values()];
}

self.onmessage = async (e) => {
  const { lang, code, base } = e.data || {};
  const out = [], err = [];
  let files = [], status = 'ok';
  try {
    if (typeof code !== 'string' || !code.trim()) throw new Error('Código vazio.');
    files = checkOutputs(lang === 'python' ? await runPython(code, base, out, err) : lang === 'javascript' ? await runJavaScript(code, base, out, err) : (() => { throw new Error('Linguagem não suportada no navegador.'); })());
  } catch (x) {
    status = 'error';
    err.push(String(x && (x.message || x)).slice(-20000));
  }
  const result = { status, stdout: out.join('\n'), stderr: err.join('\n'), files };
  postMessage({ type: 'done', result }, files.map((f) => f.data.buffer).filter((b, i, a) => a.indexOf(b) === i));
};
