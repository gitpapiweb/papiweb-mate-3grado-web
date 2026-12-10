const PREGUNTAS_POR_NIVEL = 8;
const PUNTOS_POR_RESPUESTA = 10;
const NIVEL_CHALLENGER = 8;
const FASES_CHALLENGER = [
  "Cálculo rápido",
  "Multiplicación y división",
  "Operaciones combinadas",
  "Reto maestro"
];

const portada = document.getElementById("portada");
const menu = document.getElementById("menu");
const nivelPantalla = document.getElementById("nivel");
const entradaNombre = document.getElementById("entrada-nombre");
const nombreUsuario = document.getElementById("nombre-usuario");
const puntosElemento = document.getElementById("puntos");
const rachaElemento = document.getElementById("racha");
const recordElemento = document.getElementById("record");
const barraPuntos = document.getElementById("barra-puntos");
const tituloNivel = document.getElementById("titulo-nivel");
const dificultadChallenger = document.getElementById("dificultad-challenger");
const enunciado = document.getElementById("enunciado");
const visual = document.getElementById("visual");
const opcionesMultiple = document.getElementById("opciones-multiple");
const entradaRespuesta = document.getElementById("respuesta");
const entradaRespuestaContenedor = entradaRespuesta.closest(".entrada");
const mensaje = document.getElementById("mensaje");
const vidas = document.getElementById("vidas");
const temporizador = document.getElementById("temporizador");
const temporizadorNumero = temporizador.querySelector("span");
const particulas = document.getElementById("particulas");

let estado = cargarEstado();
let nivelActual = 1;
let preguntaActual = 0;
let vidasActuales = 3;
let rachaActual = 0;
let respuestaCorrecta = null;
let temporizadorId = null;
let segundosRestantes = 60;

function cargarEstado() {
  try {
    const guardado = JSON.parse(localStorage.getItem("papiweb-mate-estado"));
    if (guardado) {
      const completados = Array.isArray(guardado.completados) ? guardado.completados : [];
      return {
        nombre: guardado.nombre || "",
        puntos: Number(guardado.puntos) || 0,
        record: Number(guardado.record) || 0,
        desbloqueado: Math.min(
          NIVEL_CHALLENGER,
          Math.max(completados.includes(7) ? NIVEL_CHALLENGER : 1, Number(guardado.desbloqueado) || 1)
        ),
        completados,
        sonido: guardado.sonido !== false
      };
    }
  } catch (error) {
    console.warn("No se pudo leer el progreso guardado.", error);
  }
  return {
    nombre: "",
    puntos: 0,
    record: 0,
    desbloqueado: 1,
    completados: [],
    sonido: true
  };
}

function guardarEstado() {
  try {
    localStorage.setItem("papiweb-mate-estado", JSON.stringify(estado));
  } catch (error) {
    console.warn("No se pudo guardar el progreso.", error);
  }
}

function aleatorio(minimo, maximo) {
  return Math.floor(Math.random() * (maximo - minimo + 1)) + minimo;
}

function mezclar(items) {
  return [...items].sort(() => Math.random() - 0.5);
}

function mostrarPantalla(activa) {
  [portada, menu, nivelPantalla].forEach(pantalla => {
    pantalla.classList.toggle("activa", pantalla === activa);
  });
}

function actualizarInterfaz() {
  nombreUsuario.textContent = estado.nombre || "Jugador";
  puntosElemento.textContent = estado.puntos;
  rachaElemento.textContent = rachaActual;
  recordElemento.textContent = estado.record;
  barraPuntos.style.width = `${Math.min(100, estado.puntos % 100)}%`;

  document.querySelectorAll(".nivel").forEach(boton => {
    const numero = Number(boton.dataset.nivel);
    const bloqueado = numero > estado.desbloqueado;
    boton.dataset.bloqueado = String(bloqueado);
    const indicador = boton.querySelector(".progreso-nivel");
    indicador.textContent = bloqueado ? "🔒" : estado.completados.includes(numero) ? "⭐" : "🟢";
  });

  document.querySelectorAll(".btn-sound").forEach(boton => {
    boton.textContent = estado.sonido ? "🔊 Sonido ON" : "🔇 Sonido OFF";
  });
}

function iniciarSonido(frecuencia, duracion = 0.12) {
  if (!estado.sonido) return;
  try {
    const contexto = new (window.AudioContext || window.webkitAudioContext)();
    const oscilador = contexto.createOscillator();
    const ganancia = contexto.createGain();
    oscilador.frequency.value = frecuencia;
    ganancia.gain.setValueAtTime(0.08, contexto.currentTime);
    ganancia.gain.exponentialRampToValueAtTime(0.001, contexto.currentTime + duracion);
    oscilador.connect(ganancia);
    ganancia.connect(contexto.destination);
    oscilador.start();
    oscilador.stop(contexto.currentTime + duracion);
  } catch (error) {
    console.warn("El sonido no está disponible.", error);
  }
}

function crearOpciones(correcta, generarDistractor) {
  const opciones = new Set([String(correcta)]);
  let intentos = 0;
  while (opciones.size < 4 && intentos < 30) {
    opciones.add(String(generarDistractor(correcta)));
    intentos += 1;
  }
  return mezclar([...opciones]);
}

function generarPregunta(numeroNivel) {
  let tipoEntrada = "numero";

  switch (numeroNivel) {
    case 1: {
      const sumar = Math.random() > 0.5;
      let resultado;
      let texto;
      if (sumar) {
        const a = aleatorio(38, 89);
        const b = aleatorio(12, 99 - a);
        resultado = a + b;
        texto = `${a} + ${b} = ?`;
      } else {
        const a = aleatorio(50, 99);
        const b = aleatorio(11, a);
        resultado = a - b;
        texto = `${a} − ${b} = ?`;
      }
      return { texto, respuesta: resultado, generador: valor => aleatorio(Math.max(0, valor - 12), valor + 12) };
    }
    case 2: {
      const a = aleatorio(2, 10);
      const b = aleatorio(2, 10);
      return { texto: `${a} × ${b} = ?`, respuesta: a * b, generador: valor => aleatorio(Math.max(1, valor - 15), valor + 15) };
    }
    case 3: {
      tipoEntrada = "opciones";
      const divisor = aleatorio(2, 10);
      const cociente = aleatorio(2, 12);
      const dividendo = divisor * cociente;
      return {
        texto: `Reparte ${dividendo} objetos entre ${divisor} grupos`,
        respuesta: cociente,
        tipoEntrada,
        generador: valor => aleatorio(Math.max(1, valor - 4), valor + 4)
      };
    }
    case 4: {
      tipoEntrada = "opciones";
      const denominador = aleatorio(4, 8);
      const numerador = aleatorio(1, denominador - 1);
      return {
        texto: `¿Qué fracción representa la parte coloreada?`,
        respuesta: `${numerador}/${denominador}`,
        tipoEntrada,
        generador: () => {
          const d = aleatorio(4, 8);
          const n = aleatorio(1, d - 1);
          return `${n}/${d}`;
        },
        visualFraccion: { numerador, denominador }
      };
    }
    case 5: {
      tipoEntrada = "opciones";
      const figuras = [
        { nombre: "cuadrado", lados: 4, texto: "¿Cuál figura tiene 4 lados iguales?" },
        { nombre: "triángulo", lados: 3, texto: "¿Cuál figura tiene 3 lados?" },
        { nombre: "rectángulo", lados: 4, texto: "¿Cuál figura tiene 4 lados y lados opuestos iguales?" }
      ];
      const figura = figuras[aleatorio(0, figuras.length - 1)];
      return {
        texto: figura.texto,
        respuesta: figura.nombre,
        tipoEntrada,
        opciones: figuras.map(item => item.nombre),
        generador: () => figuras[aleatorio(0, figuras.length - 1)].nombre
      };
    }
    case 6: {
      tipoEntrada = "opciones";
      const pesos = [50, 100, 200];
      const cantidad = aleatorio(1, 5);
      const moneda = pesos[aleatorio(0, pesos.length - 1)];
      const totalCentavos = cantidad * moneda;
      const totalPesos = totalCentavos / 100;
      return {
        texto: `¿Cuánto dinero hay en ${cantidad} moneda${cantidad === 1 ? "" : "s"} de $${(moneda / 100).toFixed(2)}?`,
        respuesta: totalPesos,
        tipoEntrada,
        generador: valor => Number((Math.max(0.5, valor + aleatorio(-2, 2) * 0.5)).toFixed(2)),
        opciones: [totalPesos, totalPesos + 0.5, Math.max(0.5, totalPesos - 0.5), totalPesos + 1].map(valor => valor.toFixed(2))
      };
    }
    case 7: {
      const tipo = aleatorio(1, 4);
      if (tipo === 1) {
        const a = aleatorio(35, 90);
        const b = aleatorio(10, 40);
        return { texto: `${a} + ${b} = ?`, respuesta: a + b, generador: valor => aleatorio(valor - 10, valor + 10) };
      }
      if (tipo === 2) {
        const a = aleatorio(2, 12);
        const b = aleatorio(2, 12);
        return { texto: `${a} × ${b} = ?`, respuesta: a * b, generador: valor => aleatorio(Math.max(1, valor - 12), valor + 12) };
      }
      if (tipo === 3) {
        const divisor = aleatorio(2, 9);
        const cociente = aleatorio(2, 10);
        return { texto: `${divisor * cociente} ÷ ${divisor} = ?`, respuesta: cociente, generador: valor => aleatorio(Math.max(1, valor - 5), valor + 5) };
      }
      const a = aleatorio(40, 100);
      const b = aleatorio(15, a - 10);
      return { texto: `${a} − ${b} = ?`, respuesta: a - b, generador: valor => aleatorio(Math.max(0, valor - 10), valor + 10) };
    }
    case NIVEL_CHALLENGER: {
      const fase = Math.floor(preguntaActual / 2);
      const generador = valor => Math.max(0, valor + aleatorio(-20, 20));

      if (fase === 0 && preguntaActual % 2 === 0) {
        const a = aleatorio(35, 90);
        const b = aleatorio(10, 40);
        return { texto: `${a} + ${b} = ?`, respuesta: a + b, generador };
      }
      if (fase === 0) {
        const a = aleatorio(120, 250);
        const b = aleatorio(20, a - 10);
        return { texto: `${a} − ${b} = ?`, respuesta: a - b, generador };
      }
      if (fase === 1 && preguntaActual % 2 === 0) {
        const a = aleatorio(4, 12);
        const b = aleatorio(3, 12);
        return { texto: `${a} × ${b} = ?`, respuesta: a * b, generador };
      }
      if (fase === 1) {
        const divisor = aleatorio(3, 12);
        const cociente = aleatorio(4, 15);
        return {
          texto: `${divisor * cociente} ÷ ${divisor} = ?`,
          respuesta: cociente,
          generador
        };
      }
      if (fase === 2) {
        const a = aleatorio(4, 12);
        const b = aleatorio(4, 12);
        const producto = a * b;
        if (preguntaActual % 2 === 0) {
          const sumando = aleatorio(10, 60);
          return {
            texto: `${a} × ${b} + ${sumando} = ?`,
            respuesta: producto + sumando,
            generador
          };
        }
        const sustraendo = aleatorio(1, Math.min(60, producto - 1));
        return {
          texto: `${a} × ${b} − ${sustraendo} = ?`,
          respuesta: producto - sustraendo,
          generador
        };
      }

      const a = aleatorio(preguntaActual % 2 === 0 ? 4 : 8, 12);
      const b = aleatorio(preguntaActual % 2 === 0 ? 4 : 8, 12);
      const c = aleatorio(2, preguntaActual % 2 === 0 ? 7 : 5);
      const d = aleatorio(2, preguntaActual % 2 === 0 ? 7 : 5);
      const primerProducto = a * b;
      const segundoProducto = c * d;
      const sumar = preguntaActual % 2 === 0;
      return {
        texto: `(${a} × ${b}) ${sumar ? "+" : "−"} (${c} × ${d}) = ?`,
        respuesta: sumar ? primerProducto + segundoProducto : primerProducto - segundoProducto,
        generador
      };
    }
    default:
      return { texto: "1 + 1 = ?", respuesta: 2, generador: valor => valor + aleatorio(-2, 2) };
  }
}

function representarVisual(pregunta) {
  visual.innerHTML = "";
  if (pregunta.visualFraccion) {
    const contenedor = document.createElement("div");
    contenedor.className = "fracciones";
    contenedor.style.gridTemplateColumns = `repeat(${pregunta.visualFraccion.denominador}, 48px)`;
    for (let i = 0; i < pregunta.visualFraccion.denominador; i += 1) {
      const parte = document.createElement("span");
      if (i < pregunta.visualFraccion.numerador) parte.className = "relleno";
      contenedor.appendChild(parte);
    }
    visual.appendChild(contenedor);
  } else if (nivelActual === 5) {
    const figuras = [
      '<div class="figura cuadrado">Cuadrado</div>',
      '<div class="figura rectangulo">Rectángulo</div>',
      '<div class="figura triangulo"></div>'
    ];
    visual.innerHTML = figuras.join("");
  }
}

function renderizarPregunta() {
  detenerTemporizador();
  const pregunta = generarPregunta(nivelActual);
  respuestaCorrecta = pregunta.respuesta;
  tituloNivel.textContent = nivelActual === NIVEL_CHALLENGER
    ? `Challenger · Ronda ${preguntaActual + 1}/${PREGUNTAS_POR_NIVEL}`
    : `Nivel ${nivelActual} · Pregunta ${preguntaActual + 1}/${PREGUNTAS_POR_NIVEL}`;
  dificultadChallenger.hidden = nivelActual !== NIVEL_CHALLENGER;
  if (nivelActual === NIVEL_CHALLENGER) {
    const fase = Math.floor(preguntaActual / 2);
    dificultadChallenger.textContent = `Fase ${fase + 1}/4 · ${FASES_CHALLENGER[fase]}`;
  }
  enunciado.textContent = pregunta.texto;
  mensaje.textContent = "";
  mensaje.className = "mensaje";
  entradaRespuesta.value = "";
  entradaRespuesta.focus();
  representarVisual(pregunta);

  if (pregunta.tipoEntrada === "opciones") {
    entradaRespuestaContenedor.style.display = "none";
    opcionesMultiple.style.display = "grid";
    opcionesMultiple.innerHTML = "";

    let opciones;
    if (pregunta.opciones) {
      opciones = mezclar(pregunta.opciones);
    } else {
      opciones = crearOpciones(pregunta.respuesta, pregunta.generador);
    }

    opciones.forEach(opcion => {
      const boton = document.createElement("button");
      boton.className = "opcion";
      boton.type = "button";
      boton.textContent = typeof opcion === "string" && opcion.includes("/") ? opcion : opcion;
      boton.addEventListener("click", () => verificarRespuesta(opcion));
      opcionesMultiple.appendChild(boton);
    });
  } else {
    entradaRespuestaContenedor.style.display = "flex";
    opcionesMultiple.style.display = "none";
  }

  if (nivelActual === 7 || nivelActual === NIVEL_CHALLENGER) iniciarTemporizador();
}

function iniciarTemporizador() {
  segundosRestantes = 60;
  temporizadorNumero.textContent = segundosRestantes;
  temporizador.classList.remove("oculto");
  temporizadorId = window.setInterval(() => {
    segundosRestantes -= 1;
    temporizadorNumero.textContent = segundosRestantes;
    if (segundosRestantes <= 0) {
      detenerTemporizador();
      finalizarNivel(false);
    }
  }, 1000);
}

function detenerTemporizador() {
  if (temporizadorId !== null) {
    window.clearInterval(temporizadorId);
    temporizadorId = null;
  }
  if (nivelActual !== 7 && nivelActual !== NIVEL_CHALLENGER) temporizador.classList.add("oculto");
}

function normalizarRespuesta(valor) {
  if (typeof respuestaCorrecta === "string") return String(valor).trim().toLowerCase();
  const numero = Number(String(valor).replace(",", "."));
  return Number.isFinite(numero) ? numero : null;
}

function verificarRespuesta(valor = entradaRespuesta.value) {
  if (mensaje.textContent && mensaje.classList.contains("correcto")) return;

  const respuestaUsuario = normalizarRespuesta(valor);
  const correcta = normalizarRespuesta(respuestaCorrecta);
  const esCorrecta = respuestaUsuario !== null && respuestaUsuario === correcta;

  if (esCorrecta) {
    rachaActual += 1;
    estado.puntos += PUNTOS_POR_RESPUESTA + Math.min(20, rachaActual * 2);
    estado.record = Math.max(estado.record, estado.puntos);
    mensaje.textContent = rachaActual >= 3 ? `¡Excelente! Racha de ${rachaActual}` : "¡Muy bien!";
    mensaje.className = "mensaje correcto";
    iniciarSonido(660);
    crearParticulas();
    guardarEstado();
    actualizarInterfaz();

    window.setTimeout(() => {
      preguntaActual += 1;
      if (preguntaActual >= PREGUNTAS_POR_NIVEL) {
        finalizarNivel(true);
      } else {
        renderizarPregunta();
      }
    }, 650);
  } else {
    vidasActuales -= 1;
    rachaActual = 0;
    mensaje.textContent = "Casi. ¡Intenta otra vez!";
    mensaje.className = "mensaje incorrecto";
    iniciarSonido(180, 0.18);
    actualizarVidas();
    actualizarInterfaz();

    if (vidasActuales <= 0) {
      window.setTimeout(() => finalizarNivel(false), 500);
    }
  }
}

function actualizarVidas() {
  vidas.innerHTML = "";
  for (let i = 0; i < 3; i += 1) {
    const corazon = document.createElement("span");
    corazon.className = "corazon";
    corazon.textContent = i < vidasActuales ? "❤️" : "🤍";
    vidas.appendChild(corazon);
  }
}

function crearParticulas() {
  const simbolos = nivelActual === NIVEL_CHALLENGER
    ? ["⚡", "✨", "💫", "🌟"]
    : ["⭐", "🎉", "✨", "🌟"];
  for (let i = 0; i < 12; i += 1) {
    const particula = document.createElement("span");
    particula.className = nivelActual === NIVEL_CHALLENGER
      ? "particula particula-challenger"
      : "particula";
    particula.textContent = simbolos[aleatorio(0, simbolos.length - 1)];
    particula.style.left = `${aleatorio(5, 95)}%`;
    particula.style.top = `${aleatorio(-5, 10)}%`;
    particula.style.animationDelay = `${(i % 4) * 0.08}s`;
    particulas.appendChild(particula);
    window.setTimeout(() => particula.remove(), 1600);
  }
}

function finalizarNivel(completado) {
  detenerTemporizador();
  if (completado) {
    if (!estado.completados.includes(nivelActual)) {
      estado.completados.push(nivelActual);
    }
    if (nivelActual < NIVEL_CHALLENGER) {
      estado.desbloqueado = Math.max(estado.desbloqueado, nivelActual + 1);
    }
    guardarEstado();
    actualizarInterfaz();
    alert(nivelActual === NIVEL_CHALLENGER
      ? "¡Completaste el modo Challenger!"
      : `¡Nivel ${nivelActual} completado! Se desbloqueó el siguiente nivel.`);
  } else {
    alert("Necesitas practicar un poco más. Puedes volver a intentarlo.");
  }
  mostrarPantalla(menu);
  rachaActual = 0;
  actualizarInterfaz();
}

document.getElementById("btn-jugar").addEventListener("click", () => {
  const nombre = entradaNombre.value.trim();
  if (!nombre) {
    entradaNombre.focus();
    entradaNombre.placeholder = "Escribe tu nombre";
    return;
  }
  estado.nombre = nombre;
  guardarEstado();
  rachaActual = 0;
  actualizarInterfaz();
  mostrarPantalla(menu);
});

entradaNombre.addEventListener("keydown", evento => {
  if (evento.key === "Enter") document.getElementById("btn-jugar").click();
});

document.querySelectorAll(".nivel").forEach(boton => {
  boton.addEventListener("click", () => {
    const numero = Number(boton.dataset.nivel);
    if (numero > estado.desbloqueado) {
      alert("Completa el nivel anterior para desbloquearlo.");
      return;
    }
    nivelActual = numero;
    nivelPantalla.classList.toggle("modo-challenger", numero === NIVEL_CHALLENGER);
    preguntaActual = 0;
    vidasActuales = 3;
    rachaActual = 0;
    actualizarVidas();
    actualizarInterfaz();
    mostrarPantalla(nivelPantalla);
    renderizarPregunta();
  });
});

document.getElementById("btn-verificar").addEventListener("click", () => verificarRespuesta());
entradaRespuesta.addEventListener("keydown", evento => {
  if (evento.key === "Enter") verificarRespuesta();
});

document.getElementById("btn-volver-nivel").addEventListener("click", () => {
  detenerTemporizador();
  rachaActual = 0;
  actualizarInterfaz();
  mostrarPantalla(menu);
});

document.getElementById("btn-volver-menu").addEventListener("click", () => mostrarPantalla(portada));

document.querySelectorAll(".btn-sound").forEach(boton => {
  boton.addEventListener("click", () => {
    estado.sonido = !estado.sonido;
    guardarEstado();
    actualizarInterfaz();
  });
});

entradaNombre.value = estado.nombre;
actualizarVidas();
actualizarInterfaz();
