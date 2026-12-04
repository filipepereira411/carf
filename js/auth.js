/* CARF — autenticação de demonstração (localStorage, sem backend)
   Papéis: "cliente" e "admin".
   NOTA: isto é uma simulação local; não é segurança real. */
(function (global) {
  "use strict";

  var CHAVE_CONTAS = "carf:contas";
  var CHAVE_SESSAO = "carf:sessao";
  var CONVITE_ADMIN = "CARF-ADMIN-2026";
  var ADMIN_PADRAO = {
    nome: "Filipe Pereira",
    email: "filipepereira8708311@hotmail.com",
    password: "admin",
    telefone: "+351920837083"
  };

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
  function id() { return "c_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8); }

  async function hash(texto) {
    var dados = new TextEncoder().encode(String(texto));
    var digest = await crypto.subtle.digest("SHA-256", dados);
    return Array.from(new Uint8Array(digest)).map(function (b) {
      return b.toString(16).padStart(2, "0");
    }).join("");
  }

  function contas() { return ler(CHAVE_CONTAS, []); }
  function guardarContas(lista) { escrever(CHAVE_CONTAS, lista); }
  function sessao() { return ler(CHAVE_SESSAO, null); }
  function guardarSessao(s) { escrever(CHAVE_SESSAO, s); }
  function limparSessao() { localStorage.removeItem(CHAVE_SESSAO); }
  function encontrarPorEmail(email) {
    var e = normalizarEmail(email);
    return contas().find(function (c) { return c.email === e; }) || null;
  }
  function contaPublica(c) { return { id: c.id, nome: c.nome, email: c.email, papel: c.papel, criadoEm: c.criadoEm }; }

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
    guardarSessao({ contaId: conta.id, papel: conta.papel, nome: conta.nome, email: conta.email, em: agora() });
    return contaPublica(conta);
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
    guardarSessao({ contaId: conta.id, papel: conta.papel, nome: conta.nome, email: conta.email, em: agora() });
    return contaPublica(conta);
  }

  function sair() { limparSessao(); }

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
  }

  global.CARFAuth = {
    CONVITE_ADMIN: CONVITE_ADMIN,
    registar: registar,
    entrar: entrar,
    sair: sair,
    atual: atual,
    exigir: exigir,
    listarContas: listarContas,
    removerConta: removerConta
  };
})(window);
