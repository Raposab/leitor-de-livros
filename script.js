// Variáveis Globais
let LIVRO_PAGINAS = [];
let paginaAtual = 0;
let _textoAtualParaLeitura = '';

// Elementos da Interface
const tituloElemento = document.getElementById('livro-titulo');
const conteudoElemento = document.getElementById('conteudo-pagina');
const numeroPaginaElemento = document.getElementById('numero-pagina');
const btnAnterior = document.getElementById('btn-anterior');
const btnProxima = document.getElementById('btn-proxima');
const btnCarregar = document.getElementById('btn-carregar');
const btnLer = document.getElementById('btn-ler');
const selectTexto = document.getElementById('select-texto');
const inputFile = document.getElementById('input-file');

// Controles de voz (serão populados dinamicamente)
const voiceSelect = document.getElementById('voice-select');
const rateInput = document.getElementById('voice-rate');
const pitchInput = document.getElementById('voice-pitch');
const previewVoiceBtn = document.getElementById('btn-voice-preview');
const rateVal = document.getElementById('voice-rate-val');
const pitchVal = document.getElementById('voice-pitch-val');

function populateVoices(){
    if (!('speechSynthesis' in window) || !voiceSelect) return;
    const voices = window.speechSynthesis.getVoices();
    voiceSelect.innerHTML = '';
    voices.forEach((v,i)=>{
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = `${v.name} (${v.lang})${v.default? ' — default':''}`;
        voiceSelect.appendChild(opt);
    });
    // restore saved
    try{ const saved = localStorage.getItem('selectedVoiceIndex'); if(saved!==null && voiceSelect.options[+saved]) voiceSelect.selectedIndex = +saved; }catch(e){}
}

if ('speechSynthesis' in window){
    populateVoices();
    window.speechSynthesis.onvoiceschanged = populateVoices;
}

// sliders display
if(rateInput && rateVal){ rateVal.innerText = parseFloat(rateInput.value).toFixed(1); rateInput.addEventListener('input', ()=>{ rateVal.innerText = parseFloat(rateInput.value).toFixed(1); }); }
if(pitchInput && pitchVal){ pitchVal.innerText = parseFloat(pitchInput.value).toFixed(1); pitchInput.addEventListener('input', ()=>{ pitchVal.innerText = parseFloat(pitchInput.value).toFixed(1); }); }

// preview
if(previewVoiceBtn){
    previewVoiceBtn.addEventListener('click', ()=>{
        if(!('speechSynthesis' in window)){ alert('Seu navegador não suporta síntese de voz (SpeechSynthesis).'); return; }
        const voices = window.speechSynthesis.getVoices();
        const text = 'Esta é uma pré-visualização de voz.';
        const u = new SpeechSynthesisUtterance(text);
        const sel = voiceSelect && voiceSelect.value !== '' ? voices[voiceSelect.value] : null;
        if(sel) u.voice = sel;
        u.lang = sel ? sel.lang : 'pt-BR';
        u.rate = rateInput ? parseFloat(rateInput.value) : 1.0;
        u.pitch = pitchInput ? parseFloat(pitchInput.value) : 1.0;
        try{ window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); }catch(e){ console.error(e); }
    });
}

// persist preferences
if(voiceSelect){ voiceSelect.addEventListener('change', ()=>{ try{ localStorage.setItem('selectedVoiceIndex', voiceSelect.selectedIndex); }catch(e){} }); }
if(rateInput){ rateInput.addEventListener('change', ()=>{ try{ localStorage.setItem('voiceRate', rateInput.value); }catch(e){} }); try{ const sr = localStorage.getItem('voiceRate'); if(sr!==null) rateInput.value = sr; }catch(e){} }
if(pitchInput){ pitchInput.addEventListener('change', ()=>{ try{ localStorage.setItem('voicePitch', pitchInput.value); }catch(e){} }); try{ const sp = localStorage.getItem('voicePitch'); if(sp!==null) pitchInput.value = sp; }catch(e){} }

// Nome do arquivo de texto do livro (padrão)
const NOME_DO_ARQUIVO = 'Alice.txt';
// Mapeamento para nomes de exibição
const DISPLAY_NAMES = {
    'Alice.txt': 'MazeBook',
    'agentecombinamosdenãomorrer.txt': 'Agente combinamos de não morrer',
    'desenredo.txt': 'Desenredo',
    'domcasmurro.txt': 'Dom casmurro',
    'pequenoprincipe.txt': 'O Pequeno Príncipe',
    'acartomante.txt': 'A cartomante',
    'revoluçaodosbixos.txt': 'A revolução dos bixos',
    'ocasodavara.txt': 'O caso da vara',
    'memoriaspostumas.txt': 'Memória Póstumas de Brás Cubas'
};
// Separador que você usa no arquivo TXT para indicar uma nova página
const SEPARADOR_PAGINA = '===PAGINA==='; 

// Detecta linhas que são títulos: linhas em MAIÚSCULAS, com pelo menos uma letra,
// geralmente separadas por linhas em branco. Ajuste as heurísticas se necessário.
function isTitleLine(line, prevLine, nextLine) {
    if (!line) return false;
    const t = line.trim();
    if (t.length === 0) return false;
    // precisa conter ao menos uma letra (inclui acentos)
    const letters = t.match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g);
    if (!letters || letters.length === 0) return false;
    // comparador simples de maiúsculas (considera acentos também)
    if (t !== t.toUpperCase()) return false;
    // heurísticas: título costuma ser uma linha curta ou estar cercada por linhas em branco
    const shortEnough = t.length <= 120 && t.split(/\s+/).length <= 12;
    const prevBlank = !prevLine || prevLine.trim() === '';
    const nextBlank = !nextLine || nextLine.trim() === '';
    return shortEnough || prevBlank || nextBlank;
}

// Divide o texto em páginas usando títulos em MAIÚSCULAS como delimitadores.
// Cada título inicia uma nova página (o título pertence à página seguinte).
function splitTextByTitles(text) {
    const lines = text.split(/\r?\n/);
    const pages = [];
    let buffer = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const prev = i > 0 ? lines[i-1] : '';
        const next = i < lines.length - 1 ? lines[i+1] : '';
        if (isTitleLine(line, prev, next)) {
            // se já tínhamos conteúdo no buffer, fecha como página
            if (buffer.join('\n').trim()) {
                pages.push(buffer.join('\n').trim());
            }
            // inicia novo buffer contendo o título
            buffer = [line];
        } else {
            buffer.push(line);
        }
    }
    if (buffer.join('\n').trim()) pages.push(buffer.join('\n').trim());
    return pages.filter(p => p && p.trim() !== '');
}


// FUNÇÃO PRINCIPAL: Carrega o Livro e Inicia o Aplicativo
// carregarLivro: aceita opcionalmente um source (nome do arquivo string ou um File)
async function carregarLivro(source) {
    const origem = source || (selectTexto ? selectTexto.value : NOME_DO_ARQUIVO);

    try {
        // Desabilita o botão enquanto carrega e mostra feedback
        if (btnCarregar) btnCarregar.disabled = true;
        tituloElemento.innerText = "Carregando...";
        conteudoElemento.innerText = "Aguarde, o conteúdo está sendo carregado...";

        let textoCompleto = '';

        // Se for um File (upload local)
        if (origem instanceof File) {
            textoCompleto = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = () => reject(reader.error);
                reader.readAsText(origem, 'UTF-8');
            });
        } else if (origem === 'local') {
            // Se selecionaram 'local' mas não forneceram um File, apenas mostra instruções
            conteudoElemento.innerText = 'Selecione um arquivo .txt utilizando o botão ao lado.';
            tituloElemento.innerText = 'Arquivo Local';
            return;
        } else {
            // origem é o nome do arquivo — usa fetch
            const resposta = await fetch(origem);
            if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
            textoCompleto = await resposta.text();
        }

        // 2. Primeiro tenta dividir o texto usando títulos em MAIÚSCULAS como delimitador
        let byTitles = splitTextByTitles(textoCompleto);
        if (byTitles && byTitles.length > 1) {
            LIVRO_PAGINAS = byTitles;
        } else {
            // senao, tenta separar por separador explícito ===PAGINA===
            LIVRO_PAGINAS = textoCompleto.split(SEPARADOR_PAGINA).map(p => p.trim());

            // Se não houver separadores (apenas uma página), aplicamos uma paginação automática
            // para que o leitor possa virar páginas mesmo sem inserir ===PAGINA=== nos arquivos.
            if (LIVRO_PAGINAS.length === 1) {
                const single = LIVRO_PAGINAS[0] || '';
                const AUTO_CHARS_PER_PAGE = 2000; // ajuste esse valor se quiser páginas maiores/menores
                if (single.length > AUTO_CHARS_PER_PAGE) {
                    const pages = [];
                    let pos = 0;
                    const text = single;
                    while (pos < text.length) {
                        // tenta pegar um bloco de tamanho aproximado
                        let end = Math.min(pos + AUTO_CHARS_PER_PAGE, text.length);
                        // se não for o fim do texto, tenta quebrar num limite sensato (nova linha, ponto+espaço ou espaço)
                        if (end < text.length) {
                            const slice = text.slice(pos, end);
                            const lastNl = slice.lastIndexOf('\n');
                            const lastDot = slice.lastIndexOf('. ');
                            const lastSpace = slice.lastIndexOf(' ');
                            const best = Math.max(lastNl, lastDot, lastSpace);
                            if (best > Math.floor(AUTO_CHARS_PER_PAGE * 0.6)) {
                                end = pos + best + 1; // quebra em posição amigável
                            }
                        }
                        pages.push(text.slice(pos, end).trim());
                        if (end === pos) break; // evita loop infinito
                        pos = end;
                    }
                    LIVRO_PAGINAS = pages;
                }
            }
        }

        if (LIVRO_PAGINAS.length === 0 || (LIVRO_PAGINAS.length === 1 && LIVRO_PAGINAS[0] === '')) {
             conteudoElemento.innerText = "Erro: O arquivo está vazio ou não pôde ser lido.";
             tituloElemento.innerText = "Erro de Leitura";
             return;
        }

    tituloElemento.innerText = origem === 'local' ? 'Arquivo Local' : (DISPLAY_NAMES[origem] || 'Meu Livro Simples');
        paginaAtual = 0; // Começa na primeira página
        exibirPagina();
        atualizarControles();

    } catch (erro) {
        console.error("Ocorreu um erro ao carregar o livro:", erro);
        tituloElemento.innerText = "Erro ao Carregar";
        conteudoElemento.innerText = `Não foi possível carregar o arquivo. (${erro.message})`;
    } finally {
        if (btnCarregar) btnCarregar.disabled = false;
    }
}

// FUNÇÃO: Exibe o conteúdo da página atual na tela
function exibirPagina() {
    const totalPaginas = LIVRO_PAGINAS.length;
    
    if (paginaAtual >= 0 && paginaAtual < totalPaginas) {
        // Ao exibir uma nova página, interrompe qualquer leitura em andamento
        if (window.speechSynthesis && window.speechSynthesis.speaking) {
            window.speechSynthesis.cancel();
            if (btnLer) btnLer.innerText = 'Ler';
        }

        // atualiza texto atual para leitura e limpa qualquer destaque
        _textoAtualParaLeitura = LIVRO_PAGINAS[paginaAtual];
        conteudoElemento.textContent = _textoAtualParaLeitura;
        numeroPaginaElemento.innerText = `Página ${paginaAtual + 1} de ${totalPaginas}`;
    }
}

// FUNÇÃO: Habilita/Desabilita os botões de navegação
function atualizarControles() {
    btnAnterior.disabled = (paginaAtual === 0);
    btnProxima.disabled = (paginaAtual === LIVRO_PAGINAS.length - 1);
    if (btnLer) btnLer.disabled = (LIVRO_PAGINAS.length === 0);
}

// FUNÇÃO: Avança para a próxima página (chamada pelo botão)
function proximaPagina() {
    if (paginaAtual < LIVRO_PAGINAS.length - 1) {
        paginaAtual++;
        exibirPagina();
        atualizarControles();
    }
}

// FUNÇÃO: Volta para a página anterior (chamada pelo botão)
function paginaAnterior() {
    if (paginaAtual > 0) {
        paginaAtual--;
        exibirPagina();
        atualizarControles();
    }
}

// FUNÇÃO: Lê o texto da página atual usando Web Speech API (SpeechSynthesis)
function lerTexto() {
    if (!('speechSynthesis' in window)) {
        alert('Seu navegador não suporta síntese de voz (SpeechSynthesis). Tente usar Chrome, Edge ou Firefox mais recente.');
        return;
    }

    // Se já estiver falando, pare (comportamento toggle)
    if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        if (btnLer) btnLer.innerText = 'Ler';
        return;
    }

    const texto = _textoAtualParaLeitura || conteudoElemento.innerText || '';
    if (!texto.trim()) return;
    const utter = new SpeechSynthesisUtterance(texto);
    // apply selected voice/rate/pitch if available
    const voices = ('speechSynthesis' in window) ? window.speechSynthesis.getVoices() : [];
    if(voiceSelect && voiceSelect.value !== '' && voices[voiceSelect.value]){
        utter.voice = voices[voiceSelect.value];
        utter.lang = voices[voiceSelect.value].lang || 'pt-BR';
    } else {
        utter.lang = 'pt-BR';
    }
    utter.rate = rateInput ? parseFloat(rateInput.value) : 1.0;
    utter.pitch = pitchInput ? parseFloat(pitchInput.value) : 1.0;
    // Funções de destaque
    function clearHighlight() {
        // restaura o texto original sem marcação
        conteudoElemento.textContent = texto;
    }

    function renderHighlight(start, end) {
        // usa spans com textContent para preservar espaços/quebras (pre-wrap)
        const before = document.createElement('span');
        const mid = document.createElement('span');
        const after = document.createElement('span');
        before.textContent = texto.slice(0, start);
        mid.textContent = texto.slice(start, end);
        mid.className = 'highlight';
        after.textContent = texto.slice(end);
        // limpa e adiciona
        conteudoElemento.innerHTML = '';
        conteudoElemento.appendChild(before);
        conteudoElemento.appendChild(mid);
        conteudoElemento.appendChild(after);
    }

    // onboundary disponível na maioria dos navegadores modernos (fornece charIndex)
    let usedBoundary = false;
    utter.onboundary = (evt) => {
        usedBoundary = true;
        try {
            const start = evt.charIndex || 0;
            // tenta usar evt.charLength quando disponível (alguns implementam)
            const length = evt.charLength || 1;
            renderHighlight(start, start + length);
        } catch (e) {
            // ignore
        }
    };

    utter.onend = () => {
        clearHighlight();
        if (btnLer) btnLer.innerText = 'Ler';
    };
    utter.onerror = (e) => {
        console.error('Erro na síntese de voz:', e);
        clearHighlight();
        if (btnLer) btnLer.innerText = 'Ler';
    };

    // Fallback: caso onboundary não funcione, usamos quebra por sentenças e falamos sequencialmente
    // Detecta suporte real após um curto timeout: se nenhum onboundary ocorrer nos primeiros 200ms, assume fallback
    let boundaryReceived = false;
    const boundaryWatcher = setTimeout(() => {
        if (!usedBoundary) {
            // fallback: cancelar a utter atual e falar por sentenças
            window.speechSynthesis.cancel();
            // criar array de sentenças
            const sentences = texto.match(/[^.!?\n]+[.!?\n]?\s*/g) || [texto];
            let index = 0;
            let cumulative = 0;
            function speakNext() {
                if (index >= sentences.length) {
                    clearHighlight();
                    if (btnLer) btnLer.innerText = 'Ler';
                    return;
                }
                const s = sentences[index];
                const start = cumulative;
                const end = start + s.length;
                cumulative = end;
                // destaca a sentença atual
                renderHighlight(start, end);
                const u = new SpeechSynthesisUtterance(s);
                if(voiceSelect && voiceSelect.value !== '' && voices[voiceSelect.value]){ u.voice = voices[voiceSelect.value]; u.lang = voices[voiceSelect.value].lang || 'pt-BR'; } else { u.lang = 'pt-BR'; }
                u.rate = utter.rate;
                u.pitch = utter.pitch;
                u.onend = () => {
                    index++;
                    speakNext();
                };
                u.onerror = (e) => {
                    console.error('Erro na síntese de voz (fallback):', e);
                    clearHighlight();
                    if (btnLer) btnLer.innerText = 'Ler';
                };
                window.speechSynthesis.speak(u);
            }
            speakNext();
        }
    }, 200);

    if (btnLer) btnLer.innerText = 'Parar';
    window.speechSynthesis.speak(utter);
}

// Inicializa o carregamento do livro quando o script é executado
// Configura eventos do select e input file
if (selectTexto) {
    selectTexto.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'local') {
            // mostra o seletor de arquivo
            if (inputFile) {
                inputFile.style.display = 'inline-block';
                inputFile.value = null;
            }
            // não carrega automaticamente — aguarda o usuário selecionar arquivo
            if (btnCarregar) btnCarregar.disabled = true;
        } else {
            // esconde o input-file
            if (inputFile) inputFile.style.display = 'none';
            // carrega automaticamente o arquivo escolhido
            carregarLivro(val);
        }
    });
}

if (inputFile) {
    inputFile.addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (f) {
            // carrega o arquivo local selecionado
            carregarLivro(f);
        }
    });
}

// Carrega por padrão o primeiro item ou o parâmetro 'file' da URL
const params = new URLSearchParams(window.location.search);
const fileParam = params.get('file');
if (fileParam) {
    if (selectTexto) selectTexto.value = fileParam;
    carregarLivro(fileParam);
} else {
    carregarLivro(NOME_DO_ARQUIVO);
}

// -----------------------------
// Cronômetro (elapsed timer) — mostra tempo decorrido HH:MM:SS
// -----------------------------
const elapsedDisplay = document.getElementById('elapsed-display');
const elapsedStartBtn = document.getElementById('elapsed-start');
const elapsedPauseBtn = document.getElementById('elapsed-pause');
const elapsedResetBtn = document.getElementById('elapsed-reset');

let elapsedInterval = null;
let elapsedSeconds = 0;

function formatHMS(sec){
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return String(h).padStart(2,'0') + ':' + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
}

function updateElapsedDisplay(){
    if(!elapsedDisplay) return;
    elapsedDisplay.innerText = formatHMS(elapsedSeconds);
}

function startElapsedTimer(){
    if (elapsedInterval) return; // já rodando
    elapsedInterval = setInterval(()=>{
        elapsedSeconds += 1;
        updateElapsedDisplay();
    }, 1000);
    // atualiza botão
    if(elapsedStartBtn) elapsedStartBtn.disabled = true;
    if(elapsedPauseBtn) elapsedPauseBtn.disabled = false;
}

function pauseElapsedTimer(){
    if(!elapsedInterval) return;
    clearInterval(elapsedInterval);
    elapsedInterval = null;
    if(elapsedStartBtn) elapsedStartBtn.disabled = false;
    if(elapsedPauseBtn) elapsedPauseBtn.disabled = true;
}

function resetElapsedTimer(){
    pauseElapsedTimer();
    elapsedSeconds = 0;
    updateElapsedDisplay();
}

// attach listeners if elements are present
if(elapsedStartBtn) elapsedStartBtn.addEventListener('click', ()=>{ startElapsedTimer(); });
if(elapsedPauseBtn) elapsedPauseBtn.addEventListener('click', ()=>{ pauseElapsedTimer(); });
if(elapsedResetBtn) elapsedResetBtn.addEventListener('click', ()=>{ resetElapsedTimer(); });

// initialize UI state
updateElapsedDisplay();
if(elapsedPauseBtn) elapsedPauseBtn.disabled = true;