/* CARF — autenticação de demonstração (localStorage, sem backend)
   Papéis: "cliente" e "admin".
   2FA por código (email via EmailJS; SMS em modo demo até configurar backend real).
   NOTA: sem backend, isto é uma simulação. Para 2FA real use servidor. */
(function (global) {
  "use strict";

  var CHAVE_CONTAS = "carf:contas";
  var CHAVE_SESSAO = "carf:sessao";
  var CHAVE_PENDENTE = "carf:2fa-pendente";
  var CONVITE_ADMIN = "CARF-ADMIN-2026";
  var ADMIN_PADRAO = {
    nome: "Filipe Pereira",
    email: "filipepereira8708311@hotmail.com",
    password: "admin",
    telefone: "+351920837083"
  };

  // EmailJS (preencher a public key em EmailJS → Account → Public Key)
  var EMAILJS = {
    serviceId: "service_2ybe3nm",
    templateId: "template_a8tobfq",
    publicKey: "" // TODO: colocar a Public Key do EmailJS
  };

  var VALIDADE_CODIGO = 10 * 60 * 1000; // 10 minutos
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
  function escrever(chave, valor) { localStorage.setItem(chave, JSON.stringify(valor)); }
  function agora() { return new Date().toISOString(); }
  function normalizarEmail(email) { return String(email || "").trim().toLowerCase(); }
  function emailDeLogin(valor) {
    var v = normalizarEmail(valor);
    if (v === "admin" || v === "administrador") return ADMIN_PADRAO.email;
    return v;
  }
  function normalizarTelefone(t) {
    var d = String(t || "").replace(/[^\d+]/g, "");
    if (!d) return "";
    if (d.indexOf("+") === 0) return d;
    if (d.length === 9) return "+351" + d;
    if (d.length === 12 && d.indexOf("351") === 0) return "+" + d;
    return "+" + d;
  }
  function mascararEmail(email) {
    var e = String(email || "");
    var partes = e.split("@");
    if (partes.length !== 2) return e;
    var nome = partes[0];
    var visivel = nome.slice(0, 2);
    return visivel + "***@" + partes[1];
  }
  function mascararTelefone(t) {
    var d = String(t || "");
    if (d.length < 6) return d;
    return d.slice(0, 4) + "****" + d.slice(-2);
  }
  function id() { return "c_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8); }

  async function hash(texto) {
    var dados = new TextEncoder().encode(String(texto));
    var digest = await crypto.subtle.digest("SHA-256", dados);
    return Array.from(new Uint8Array(digest)).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
  }

  function codigoAleatorio() {
    var n = Math.floor(100000 + Math.random() * 900000);
    return String(n);
  }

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

  async function enviarCodigoEmail(conta, codigo) {
    if (!EMAILJS.publicKey) {
      return { enviado: false, motivo: "EmailJS sem Public Key configurada." };
    }
    var payload = {
      service_id: EMAILJS.serviceId,
      template_id: EMAILJS.templateId,
      user_id: EMAILJS.publicKey,
      template_params: {
        to_email: conta.email,
        to_name: conta.nome || "Cliente CARF",
        email: conta.email,
        name: conta.nome || "Cliente CARF",
        reply_to: ADMIN_PADRAO.email,
        code: codigo,
        otp: codigo,
        message: "O teu código de verificação CARF é: " + codigo + " (válido por 10 minutos)."
      }
    };
    var resp = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) {
      var txt = "";
      try { txt = await resp.text(); } catch (e) {}
      return { enviado: false, motivo: "Falha ao enviar email (" + resp.status + "). " + txt };
    }
    return { enviado: true };
  }

  async function enviarCodigoSms(conta, codigo) {
    // SMS real exigiria backend/Twilio. Sem backend, fica em modo demo.
    return { enviado: false, motivo: "SMS real não configurado (falta backend/Twilio)." };
  }

  async function criarPendente(conta, canal) {
    var codigo = codigoAleatorio();
    var sal = id();
    var canalFinal = canal === "sms" ? "sms" : "email";
    var envio = canalFinal === "sms"
      ? await enviarCodigoSms(conta, codigo)
      : await enviarCodigoEmail(conta, codigo);

    var pendente = {
      contaId: conta.id,
      papel: conta.papel,
      canal: canalFinal,
      destino: canalFinal === "sms" ? (conta.telefone || ADMIN_PADRAO.telefone) : conta.email,
      hash: await hash(sal + ":" + codigo),
      sal: sal,
      exp: Date.now() + VALIDADE_CODIGO,
      tentativas: 0,
      enviado: !!envio.enviado,
      motivo: envio.motivo || null,
      codigoDemo: envio.enviado ? null : codigo
    };
    escrever(CHAVE_PENDENTE, pendente);

    return { canal: canalFinal, envio: envio, codigoDemo: envio.enviado ? null : codigo };
  }

  function lerPendente() {
    var p = ler(CHAVE_PENDENTE, null);
    if (!p) return null;
    if (p.exp < Date.now()) { limparPendente(); return null; }
    var conta = contas().find(function (c) { return c.id === p.contaId; });
    if (!conta) { limparPendente(); return null; }
    return { pendente: p, conta: conta };
  }

  async function registar(dados) {
    var nome = String(dados.nome || "").trim();
    var email = normalizarEmail(dados.email);
    var password = String(dados.password || "");
    var telefone = normalizarTelefone(dados.telefone || "");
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
      telefone: telefone || (papel === "admin" ? ADMIN_PADRAO.telefone : ""),
      papel: papel,
      passwordHash: await hash(password),
      criadoEm: agora()
    };
    var lista = contas();
    lista.push(conta);
    guardarContas(lista);
    limparSessao();
    var envio = await criarPendente(conta, "email");
    return { estado: "2fa", destino: PAGINA_2FA, canal: envio.canal, enviado: envio.envio.enviado, motivo: envio.envio.motivo || null, codigoDemo: envio.codigoDemo || null };
  }

  async function entrar(dados) {
    var email = emailDeLogin(dados.email);
    var password = String(dados.password || "");
    var papelEsperado = dados.papel === "admin" ? "admin" : "cliente";
    var conta = encontrarPorEmail(email);

    if (!conta && papelEsperado === "admin" && email === ADMIN_PADRAO.email && password === ADMIN_PADRAO.password) {
      conta = {
        id: id(),
        nome: ADMIN_PADRAO.nome,
        email: ADMIN_PADRAO.email,
        telefone: ADMIN_PADRAO.telefone,
        papel: "admin",
        passwordHash: await hash(ADMIN_PADRAO.password),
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

    limparSessao();
    var canal = dados.canal === "sms" ? "sms" : "email";
    var envio = await criarPendente(conta, canal);
    return { estado: "2fa", destino: PAGINA_2FA, canal: envio.canal, enviado: envio.envio.enviado, motivo: envio.envio.motivo || null, codigoDemo: envio.codigoDemo || null };
  }

  function pendenteInfo() {
    var p = lerPendente();
    if (!p) return null;
    var destino = p.pendente.canal === "sms"
      ? mascararTelefone(p.pendente.destino || p.conta.telefone || ADMIN_PADRAO.telefone)
      : mascararEmail(p.pendente.destino || p.conta.email);
    return {
      modo: "codigo",
      canal: p.pendente.canal || "email",
      nome: p.conta.nome,
      email: p.conta.email,
      papel: p.conta.papel,
      destinoMascarado: destino,
      podeSms: !!(p.conta.telefone || ADMIN_PADRAO.telefone),
      emailjsConfigurado: !!EMAILJS.publicKey,
      enviado: !!p.pendente.enviado,
      motivo: p.pendente.motivo || null,
      codigoDemo: p.pendente.codigoDemo || null
    };
  }

  async function reenviarCodigo(canal) {
    var p = lerPendente();
    if (!p) throw new Error("A verificação expirou. Entra outra vez.");
    var envio = await criarPendente(p.conta, canal || p.pendente.canal || "email");
    return { ok: true, canal: envio.canal, enviado: envio.envio.enviado, motivo: envio.envio.motivo || null, codigoDemo: envio.codigoDemo };
  }

  async function confirmar2fa(codigo) {
    var p = lerPendente();
    if (!p) throw new Error("A verificação expirou. Entra outra vez.");
    var alvo = String(codigo || "").replace(/\s+/g, "");
    if (!/^\d{6}$/.test(alvo)) throw new Error("Introduz os 6 dígitos do código.");

    p.pendente.tentativas = (p.pendente.tentativas || 0) + 1;
    if (p.pendente.tentativas > 8) {
      limparPendente();
      throw new Error("Demasiadas tentativas. Entra outra vez.");
    }
    escrever(CHAVE_PENDENTE, p.pendente);

    var valido = await hash(p.pendente.sal + ":" + alvo) === p.pendente.hash;
    if (!valido) throw new Error("Código inválido ou expirado. Tenta novamente.");

    iniciarSessao(p.conta);
    limparPendente();
    return { destino: p.conta.papel === "admin" ? DESTINO_ADMIN : DESTINO_CLIENTE, conta: contaPublica(p.conta) };
  }

  function cancelar2fa() { limparPendente(); }
  function sair() { limparSessao(); limparPendente(); }
  function contaPublica(c) { return { id: c.id, nome: c.nome, email: c.email, papel: c.papel, criadoEm: c.criadoEm }; }

  function atual() {
    var s = sessao();
    if (!s) return null;
    var c = contas().find(function (x) { return x.id === s.contaId; });
    if (!c) { limparSessao(); return null; }
    return contaPublica(c);
  }

  function exigir(papel, destino) {
    var c = atual();
    if (!c || c.papel !== papel) { window.location.replace(destino); return null; }
    return c;
  }

  function listarContas() {
    return contas().map(contaPublica).sort(function (a, b) { return (b.criadoEm || "").localeCompare(a.criadoEm || ""); });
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
    reenviarCodigo: reenviarCodigo,
    sair: sair,
    atual: atual,
    exigir: exigir,
    listarContas: listarContas,
    removerConta: removerConta
  };
})(window);
