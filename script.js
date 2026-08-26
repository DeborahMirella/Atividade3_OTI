// Lógica do chatbot.
// Este arquivo não contém os dados do tesauro: ele apenas consulta TESAURO,
// identifica a intenção da pergunta e monta a resposta/comprovação.

function normaliza(s) {
      return String(s)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    }

    // Índice: termos preferidos e termos não preferidos apontam para o conceito correto.
    const INDICE = [];

    for (const key in TESAURO) {
      const t = TESAURO[key];

      INDICE.push({
        palavra: normaliza(t.termo),
        original: t.termo,
        key,
        tipo: 'preferido'
      });

      t.use.forEach(u => {
        INDICE.push({
          palavra: normaliza(u),
          original: u,
          key,
          tipo: 'nao_preferido'
        });
      });
    }

    // Termos mais longos vêm primeiro para evitar que "romance" seja
    // encontrado antes de "romance suspense", por exemplo.
    INDICE.sort((a, b) => b.palavra.length - a.palavra.length);

    function contemTermo(textoNormalizado, termoNormalizado) {
      const texto = ` ${textoNormalizado} `;
      const termo = ` ${termoNormalizado} `;
      return texto.includes(termo);
    }

    function localizarTermo(pergunta) {
      const p = normaliza(pergunta);

      for (const item of INDICE) {
        if (item.palavra.length >= 3 && contemTermo(p, item.palavra)) {
          return item;
        }
      }

      return null;
    }

    function detectarIntencao(pergunta) {
      const p = normaliza(pergunta);

      if (/\b(tg|termo geral|mais geral|categoria geral)\b/.test(p)) return 'tg';
      if (/\b(te|termo especifico|termos especificos|mais especifico|subcategoria|subcategorias)\b/.test(p)) return 'te';
      if (/\b(tr|termo relacionado|termos relacionados|relacionado|relacionados)\b/.test(p)) return 'tr';
      if (/\b(use|termo nao preferido|termos nao preferidos|sinonimo|sinonimos|tambem chamado|outra forma)\b/.test(p)) return 'equivalencia';
      return 'definicao';
    }

    function montarResposta(t, item, intencao) {
      const prefixoEquivalencia = item.tipo === 'nao_preferido'
        ? `No tesauro, “${item.original}” é um termo não preferido. USE “${t.termo}”.\n\n`
        : '';

      switch (intencao) {
        case 'tg':
          return prefixoEquivalencia + (
            t.tg
              ? `O termo geral (TG) de “${t.termo}” é “${t.tg}”.`
              : `“${t.termo}” é um termo de topo e não possui TG cadastrado.`
          );

        case 'te':
          return prefixoEquivalencia + (
            t.te.length
              ? `Os termos específicos (TE) de “${t.termo}” são: ${t.te.join(', ')}.`
              : `“${t.termo}” não possui termos específicos (TE) cadastrados.`
          );

        case 'tr':
          return prefixoEquivalencia + (
            t.tr.length
              ? `Os termos relacionados (TR) de “${t.termo}” são: ${t.tr.join(', ')}.`
              : `“${t.termo}” não possui termos relacionados (TR) cadastrados.`
          );

        case 'equivalencia':
          if (item.tipo === 'nao_preferido') {
            return `“${item.original}” é um termo não preferido. No vocabulário, deve-se usar o termo preferido “${t.termo}”.`;
          }

          return t.use.length
            ? `Para o termo preferido “${t.termo}”, o vocabulário registra como formas não preferidas: ${t.use.join(', ')}.`
            : `“${t.termo}” não possui formas não preferidas cadastradas.`;

        default:
          return prefixoEquivalencia + t.def;
      }
    }

    function montaProva(t, item) {
      const linhas = [];

      if (item.tipo === 'nao_preferido') {
        linhas.push(`Termo consultado: “${item.original}” — NÃO PREFERIDO`);
        linhas.push(`USE: “${t.termo}”`);
      } else {
        linhas.push(`Termo preferido (THESA): “${t.termo}” (código ${t.codigo})`);
      }

      linhas.push(`TG (termo geral): ${t.tg || '— termo de topo'}`);
      linhas.push(`TE (termo(s) específico(s)): ${t.te.length ? t.te.join(', ') : '— nenhum cadastrado'}`);
      linhas.push(`TR (termo(s) relacionado(s)): ${t.tr.length ? t.tr.join(', ') : '— nenhum cadastrado'}`);

      // Nesta estrutura, t.use contém formas não preferidas que remetem ao termo preferido.
      linhas.push(`Termos não preferidos (UP/UF): ${t.use.length ? t.use.join(', ') : '— nenhum cadastrado'}`);

      return linhas.join('\n');
    }

    function responder(pergunta) {
      const item = localizarTermo(pergunta);

      if (!item) {
        return {
          resposta:
            `Não encontrei esse conceito no Tesauro de Literatura – Beabah!. ` +
            `A base contém ${Object.keys(TESAURO).length} termos. ` +
            `Tente perguntar usando um gênero, subgênero, literatura afirmativa, ` +
            `literatura por nacionalidade ou uma forma não preferida cadastrada.`,
          prova: null
        };
      }

      const t = TESAURO[item.key];
      const intencao = detectarIntencao(pergunta);

      return {
        resposta: montarResposta(t, item, intencao),
        prova: montaProva(t, item)
      };
    }

    function addMsg(text, cls, prova = null) {
      const chat = document.getElementById('chat');
      const div = document.createElement('div');
      div.className = `msg ${cls}`;

      // textContent evita que conteúdo digitado pelo usuário seja interpretado como HTML.
      const texto = document.createElement('div');
      texto.textContent = text;
      div.appendChild(texto);

      if (prova) {
        const span = document.createElement('span');
        span.className = 'prova';
        span.textContent = prova;
        div.appendChild(span);
      }

      chat.appendChild(div);
      chat.scrollTop = chat.scrollHeight;
    }

    function ask(text) {
      const input = document.getElementById('q');
      input.value = text;
      document.getElementById('f').requestSubmit();
    }

    document.querySelectorAll('.example').forEach(button => {
      button.addEventListener('click', () => ask(button.dataset.question));
    });

    document.getElementById('f').addEventListener('submit', function (e) {
      e.preventDefault();

      const input = document.getElementById('q');
      const pergunta = input.value.trim();

      if (!pergunta) return;

      addMsg(pergunta, 'user');

      const r = responder(pergunta);
      addMsg(r.resposta, 'bot', r.prova);

      input.value = '';
      input.focus();
    });

    document.getElementById('count').textContent =
      `Base de conhecimento: ${Object.keys(TESAURO).length} termos do Tesauro de Literatura – Beabah!`;

    addMsg(
      `Olá! Sou um chatbot sobre Literatura baseado no Tesauro Beabah! (THESA/UFRGS), ` +
      `com ${Object.keys(TESAURO).length} termos cadastrados. ` +
      `Pergunte sobre definições, TG, TE, TR ou termos não preferidos.`,
      'bot'
    );
