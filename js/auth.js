/* CARF — autenticação de demonstração (localStorage, sem backend)
   Papéis: "cliente" e "admin".
   Inclui 2FA TOTP (app autenticadora), com segredo guardado localmente.
   NOTA: isto é uma simulação local; não é segurança real. */
(function (global) {
  "use strict";

  var CHAVE_CONTAS = "carf:contas";
  var CHAVE_SESSAO = "carf:sessao";
  var CHAVE_PENDENTE = "carf:2fa-pendente";
  var CONVITE_ADMIN = "CARF-ADMIN-2026"; // código/link de convite base
  var ADMIN_PADRAO = {
    nome: "Filipe Pereira",
    email: "filipepereira8708311@hotmail.com",
    password: "admin"
  };
  var PERIODO_TOTP = 30 * 1000; // 30 segundos
  var VALIDADE_PENDENTE = 10 * 60 * 1000; // 10 minutos
  var DESTINO_CLIENTE = "/conta.html";
  var DESTINO_ADMIN = "/admin/index.html";
  var PAGINA_2FA = "/2fa.html";

  function ler(chave, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(chave));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function escrever(chave, valor) {
    localStorage.setItem(chave, JSON.stringify(valor));
  }

  function agora() { return new Date().toISOString(); }

  function normalizarEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function emailDeLogin(valor) {
    var v = normalizarEmail(valor);
    if (v === "admin" || v === "administrador") return ADMIN_PADRAO.email;
    return v;
  }

  function id() {
    return "c_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  async function hash(texto) {
    var dados = new TextEncoder().encode(String(texto));
    var digest = await crypto.subtle.digest("SHA-256", dados);
    return Array.from(new Uint8Array(digest)).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
  }

  /* ---------- TOTP (RFC 6238, SHA-1, 6 dígitos, 30 s) ---------- */

  var ALFABETO_BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

  function base32Codificar(bytes) {
    var bits = 0;
    var valor = 0;
    var saida = "";
    for (var i = 0; i < bytes.length; i++) {
      valor = (valor << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        saida += ALFABETO_BASE32[(valor >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) saida += ALFABETO_BASE32[(valor << (5 - bits)) & 31];
    return saida;
  }

  function base32Descodificar(texto) {
    var limpo = String(texto || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
    var bits = 0;
    var valor = 0;
    var saida = [];
    for (var i = 0; i < limpo.length; i++) {
      var indice = ALFABETO_BASE32.indexOf(limpo[i]);
      if (indice < 0) continue;
      valor = (valor << 5) | indice;
      bits += 5;
      if (bits >= 8) {
        saida.push((valor >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    return new Uint8Array(saida);
  }

  function gerarSegredoTotp() {
    var bytes = new Uint8Array(20);
    crypto.getRandomValues(bytes);
    return base32Codificar(bytes);
  }

  function urlOtpauth(email, segredo) {
    return "otpauth://totp/" + encodeURIComponent("CARF:" + email) +
      "?secret=" + encodeURIComponent(segredo) +
      "&issuer=CARF&algorithm=SHA1&digits=6&period=30";
  }

  async function codigoTotp(segredo, instante) {
    var chave = await crypto.subtle.importKey(
      "raw",
      base32Descodificar(segredo),
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"]
    );
    var contador = Math.floor((instante || Date.now()) / PERIODO_TOTP);
    var buffer = new ArrayBuffer(8);
    var vista = new DataView(buffer);
    vista.setUint32(0, Math.floor(contador / 4294967296));
    vista.setUint32(4, contador >>> 0);
    var assinatura = new Uint8Array(await crypto.subtle.sign("HMAC", chave, buffer));
    var deslocamento = assinatura[assinatura.length - 1] & 0x0f;
    var binario =
      ((assinatura[deslocamento] & 0x7f) << 24) |
      ((assinatura[deslocamento + 1] & 0xff) << 16) |
      ((assinatura[deslocamento + 2] & 0xff) << 8) |
      (assinatura[deslocamento + 3] & 0xff);
    return String(binario % 1000000).padStart(6, "0");
  }

  async function verificarTotp(segredo, codigo) {
    var alvo = String(codigo || "").replace(/\s+/g, "");
    if (!/^\d{6}$/.test(alvo)) return false;
    for (var desvio = -1; desvio <= 1; desvio++) {
      var esperado = await codigoTotp(segredo, Date.now() + desvio * PERIODO_TOTP);
      if (esperado === alvo) return true;
    }
    return false;
  }

  /* ---------- Contas / sessão ---------- */

  function contas() { return ler(CHAVE_CONTAS, []); }
  function guardarContas(lista) { escrever(CHAVE_CONTAS, lista); }

  function sessao() { return ler(CHAVE_SESSAO, null); }
  function guardarSessao(s) { escrever(CHAVE_SESSAO, s); }
  function limparSessao() { localStorage.removeItem(CHAVE_SESSAO); }
  function limparPendente() { localStorage.removeItem(CHAVE_PENDENTE); }

  function encontrarPorEmail(email) {
    var e = normalizarEmail(email);
    return contas().find(function (c) { return c.email === e; }) || null;
  }

  function iniciarSessao(conta) {
    guardarSessao({ contaId: conta.id, papel: conta.papel, nome: conta.nome, email: conta.email, em: agora() });
  }

  function criarPendente(conta, modo) {
    escrever(CHAVE_PENDENTE, {
      contaId: conta.id,
      papel: conta.papel,
      modo: modo,
      exp: Date.now() + VALIDADE_PENDENTE
    });
  }

  function lerPendente() {
    var p = ler(CHAVE_PENDENTE, null);
    if (!p) return null;
    if (p.exp < Date.now()) { limparPendente(); return null; }
    var conta = contas().find(function (c) { return c.id === p.contaId; });
    if (!conta) { limparPendente(); return null; }
    return { conta: conta, modo: p.modo };
  }

  async function registar(dados) {
    var nome = String(dados.nome || "").trim();
    var email = normalizarEmail(dados.email);
    var password = String(dados.password || "");
    var papel = dados.papel === "admin" ? "admin" : "cliente";

    if (nome.length < 2) throw new Error("Indica o teu nome.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email inválido.");
    if (password.length < 8) throw new Error("A palavra-passe deve ter pelo menos 8 caracteres.");
    if (email === ADMIN_PADRAO.email) throw new Error("Este email está reservado para o administrador principal.");
    if (encontrarPorEmail(email)) throw new Error("Já existe uma conta com este email.");

    if (papel === "admin") {
      var convite = String(dados.convite || "").trim();
      if (convite !== CONVITE_ADMIN) {
        throw new Error("Convite de administrador inválido. Pede o link ao fundador.");
      }
    }

    var conta = {
      id: id(),
      nome: nome,
      email: email,
      papel: papel,
      passwordHash: await hash(password),
      totpSegredo: gerarSegredoTotp(),
      totpAtivo: false,
      criadoEm: agora()
    };
    var lista = contas();
    lista.push(conta);
    guardarContas(lista);

    limparSessao();
    criarPendente(conta, "configurar");
    return { estado: "2fa", modo: "configurar", destino: PAGINA_2FA };
  }

  async function entrar(dados) {
    var email = emailDeLogin(dados.email);
    var password = String(dados.password || "");
    var papelEsperado = dados.papel === "admin" ? "admin" : "cliente";
    var conta = encontrarPorEmail(email);

    // Conta de administração principal (demo): admin / admin
    if (!conta && papelEsperado === "admin" &&
        email === ADMIN_PADRAO.email && password === ADMIN_PADRAO.password) {
      conta = {
        id: id(),
        nome: ADMIN_PADRAO.nome,
        email: ADMIN_PADRAO.email,
        papel: "admin",
        passwordHash: await hash(ADMIN_PADRAO.password),
        totpSegredo: gerarSegredoTotp(),
        totpAtivo: false,
        criadoEm: agora(),
        principal: true
      };
      var lista = contas();
      lista.push(conta);
      guardarContas(lista);
    }

    if (!conta) throw new Error("Conta não encontrada.");
    if (conta.papel !== papelEsperado) {
      throw new Error(papelEsperado === "admin"
        ? "Esta conta não é de administrador. Usa o login de cliente."
        : "Esta conta é de administrador. Usa o login de administração.");
    }
    var h = await hash(password);
    if (h !== conta.passwordHash) throw new Error("Palavra-passe incorreta.");

    // Contas antigas (criadas antes do 2FA) recebem um segredo novo.
    if (!conta.totpSegredo) {
      conta.totpSegredo = gerarSegredoTotp();
      conta.totpAtivo = false;
      guardarContas(contas().map(function (c) { return c.id === conta.id ? conta : c; }));
    }

    limparSessao();
    var modo = conta.totpAtivo ? "verificar" : "configurar";
    criarPendente(conta, modo);
    return { estado: "2fa", modo: modo, destino: PAGINA_2FA };
  }

  function pendenteInfo() {
    var p = lerPendente();
    if (!p) return null;
    return {
      modo: p.modo,
      nome: p.conta.nome,
      email: p.conta.email,
      papel: p.conta.papel,
      segredo: p.conta.totpSegredo,
      otpauth: urlOtpauth(p.conta.email, p.conta.totpSegredo)
    };
  }

  async function confirmar2fa(codigo) {
    var p = lerPendente();
    if (!p) throw new Error("A verificação expirou. Entra outra vez.");
    var valido = await verificarTotp(p.conta.totpSegredo, codigo);
    if (!valido) throw new Error("Código inválido ou expirado. Tenta novamente.");

    if (!p.conta.totpAtivo) {
      p.conta.totpAtivo = true;
      guardarContas(contas().map(function (c) { return c.id === p.conta.id ? p.conta : c; }));
    }
    iniciarSessao(p.conta);
    limparPendente();
    return {
      destino: p.conta.papel === "admin" ? DESTINO_ADMIN : DESTINO_CLIENTE,
      conta: contaPublica(p.conta)
    };
  }

  function cancelar2fa() { limparPendente(); }

  function sair() {
    limparSessao();
    limparPendente();
  }

  function contaPublica(c) {
    return { id: c.id, nome: c.nome, email: c.email, papel: c.papel, criadoEm: c.criadoEm };
  }

  function atual() {
    var s = sessao();
    if (!s) return null;
    var c = contas().find(function (x) { return x.id === s.contaId; });
    if (!c) { limparSessao(); return null; }
    return contaPublica(c);
  }

  function exigir(papel, destino) {
    var c = atual();
    if (!c || c.papel !== papel) {
      window.location.replace(destino);
      return null;
    }
    return c;
  }

  function listarContas() {
    return contas().map(contaPublica).sort(function (a, b) {
      return (b.criadoEm || "").localeCompare(a.criadoEm || "");
    });
  }

  function removerConta(idConta) {
    var lista = contas().filter(function (c) { return c.id !== idConta; });
    guardarContas(lista);
    var s = sessao();
    if (s && s.contaId === idConta) limparSessao();
    var p = lerPendente();
    if (p && p.conta.id === idConta) limparPendente();
  }

  global.CARFAuth = {
    CONVITE_ADMIN: CONVITE_ADMIN,
    registar: registar,
    entrar: entrar,
    confirmar2fa: confirmar2fa,
    cancelar2fa: cancelar2fa,
    pendenteInfo: pendenteInfo,
    sair: sair,
    atual: atual,
    exigir: exigir,
    listarContas: listarContas,
    removerConta: removerConta
  };
})(window);
