// Variables de Estado
let participantes = [];
let audioCtx = null;
let isMuted = false;
let soundTimer = null;
let isDrawing = false;
let currentWinner = "";

// Canvas de Confeti
const canvas = document.getElementById('confetti-canvas');
const ctx = canvas.getContext('2d');
let confettiParticles = [];
let confettiActive = false;
let confettiAnimationId = null;

// Elementos DOM
const nombresInput = document.getElementById('nombresInput');
const nombreIndividual = document.getElementById('nombreIndividual');
const btnAddIndividual = document.getElementById('btnAddIndividual');
const participantesCount = document.getElementById('participantesCount');
const participantsList = document.getElementById('participantsList');
const btnIrAlSorteo = document.getElementById('btnIrAlSorteo');

const screenCarga = document.getElementById('screenCarga');
const screenSorteo = document.getElementById('screenSorteo');
const screenGanador = document.getElementById('screenGanador');
const brandHeader = document.getElementById('brandHeader');
const appWrapper = document.getElementById('appWrapper');

const slotNamesContainer = document.getElementById('slotNamesContainer');
const btnSortear = document.getElementById('btnSortear');
const btnMute = document.getElementById('btnMute');
const btnFullscreen = document.getElementById('btnFullscreen');
const btnVolverCarga = document.getElementById('btnVolverCarga');

const winnerNameDisplay = document.getElementById('winnerNameDisplay');
const btnResortear = document.getElementById('btnResortear');
const btnDescargarPNG = document.getElementById('btnDescargarPNG');
const btnNuevoSorteo = document.getElementById('btnNuevoSorteo');
const btnHideControls = document.getElementById('btnHideControls');
const chkRemoveWinner = document.getElementById('chkRemoveWinner');
const winnerActionsPanel = document.getElementById('winnerActionsPanel');
const hiddenControlsTip = document.getElementById('hiddenControlsTip');
const winnerCaptureArea = document.getElementById('winnerCaptureArea');

// --- 1. CONFIGURACIÓN Y NAVEGACIÓN ---

// Inicializar Audio Context con interacción del usuario
function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// Cambiar de Pantalla
function showScreen(screenToShow) {
  [screenCarga, screenSorteo, screenGanador].forEach(screen => {
    screen.classList.remove('active');
  });
  
  // Mostrar u ocultar el header principal
  if (screenToShow === screenGanador) {
    brandHeader.style.display = 'none';
  } else {
    brandHeader.style.display = 'flex';
  }
  
  screenToShow.classList.add('active');
  
  // Detener confeti si salimos de la pantalla de ganador
  if (screenToShow !== screenGanador) {
    stopConfetti();
  }
}

// --- 2. GESTIÓN DE PARTICIPANTES ---

// Actualizar la interfaz con los participantes cargados
function updateParticipantsUI() {
  // Limpiar lista
  participantsList.innerHTML = '';
  
  // Añadir tags
  participantes.forEach((nombre, index) => {
    const li = document.createElement('li');
    li.className = 'participant-tag';
    li.innerHTML = `
      @${nombre}
      <button class="remove-btn" onclick="removeParticipant(${index})" aria-label="Eliminar a ${nombre}">&times;</button>
    `;
    participantsList.appendChild(li);
  });
  
  // Actualizar contador
  participantesCount.textContent = participantes.length;
  
  // Habilitar/deshabilitar botón de sorteo
  btnIrAlSorteo.disabled = participantes.length < 2;
}

// Analizar nombres del textarea
function parseTextareaNombres() {
  const lineas = nombresInput.value.split(/[\n,]+/);
  lineas.forEach(linea => {
    const limpio = cleanUsername(linea);
    if (limpio && !participantes.includes(limpio)) {
      participantes.push(limpio);
    }
  });
  nombresInput.value = '';
  updateParticipantsUI();
}

// Limpiar nombre de usuario (quitar @ y espacios)
function cleanUsername(str) {
  return str.replace(/[@]/g, '').trim();
}

// Agregar participante individual
function addIndividualParticipant() {
  const nombre = cleanUsername(nombreIndividual.value);
  if (nombre) {
    if (!participantes.includes(nombre)) {
      participantes.push(nombre);
      updateParticipantsUI();
      // Auto scroll al final de la lista visual
      const container = document.querySelector('.participants-list-container');
      container.scrollTop = container.scrollHeight;
    }
    nombreIndividual.value = '';
    nombreIndividual.focus();
  }
}

// Eliminar participante (expuesto globalmente para el onclick del tag HTML)
window.removeParticipant = function(index) {
  participantes.splice(index, 1);
  updateParticipantsUI();
};

// Escuchas de Eventos de Carga
nombresInput.addEventListener('blur', parseTextareaNombres);
nombresInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    parseTextareaNombres();
  }
});

btnAddIndividual.addEventListener('click', addIndividualParticipant);
nombreIndividual.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    addIndividualParticipant();
  }
});

btnIrAlSorteo.addEventListener('click', () => {
  getAudioContext();
  showScreen(screenSorteo);
  initSlotMachine();
});

btnVolverCarga.addEventListener('click', () => {
  showScreen(screenCarga);
});

// --- 3. AUDIOS SINTETIZADOS CON WEB AUDIO API ---

// Tock de tambor
function playTick(freqStart = 350, freqEnd = 80, duration = 0.05) {
  if (isMuted) return;
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + duration);
    
    gain.gain.setValueAtTime(0.4, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch (e) {
    console.error(e);
  }
}

// Fanfarria / Sonido de Victoria
function playWinSound() {
  if (isMuted) return;
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    
    // Acorde Mayor de Victoria C4 -> E4 -> G4 -> C5 -> E5 -> G5 -> C6
    const arpeggio = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
    arpeggio.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      
      gain.gain.setValueAtTime(0, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.6);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.65);
    });
    
    // Nota de bajo sostenida
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(130.81, now + 0.3); // C3
    subGain.gain.setValueAtTime(0, now + 0.3);
    subGain.gain.linearRampToValueAtTime(0.25, now + 0.4);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
    subOsc.connect(subGain);
    subGain.connect(ctx.destination);
    subOsc.start(now + 0.3);
    subOsc.stop(now + 1.8);
  } catch (e) {
    console.error(e);
  }
}

// Mute/Unmute
btnMute.addEventListener('click', () => {
  isMuted = !isMuted;
  btnMute.textContent = isMuted ? '❌🔇' : '🔊';
});

// --- 4. MOTOR DE LA SLOT MACHINE (RULETA) ---

const ITEM_HEIGHT = 48; // Altura de cada elemento de nombre en style.css

function initSlotMachine() {
  slotNamesContainer.innerHTML = '';
  slotNamesContainer.style.transition = 'none';
  slotNamesContainer.style.transform = 'translateY(0)';
  
  if (participantes.length === 0) return;
  
  // Para hacer un loop visual, cargamos los nombres repetidas veces.
  // Al menos 15 repeticiones para que haya suficiente recorrido en 4 segundos
  const repeticiones = Math.max(15, Math.ceil(80 / participantes.length));
  
  let html = '';
  for (let i = 0; i < repeticiones; i++) {
    participantes.forEach(nombre => {
      html += `<div class="slot-name-item">@${nombre}</div>`;
    });
  }
  
  slotNamesContainer.innerHTML = html;
}

function runDraw() {
  if (isDrawing || participantes.length < 2) return;
  isDrawing = true;
  btnSortear.disabled = true;
  btnVolverCarga.disabled = true;
  getAudioContext();

  // 1. Elegir ganador
  const winnerIndex = Math.floor(Math.random() * participantes.length);
  currentWinner = participantes[winnerIndex];
  
  // 2. Calcular posición final en el slot-machine-box
  // Queremos que termine en la penúltima repetición para que dé muchas vueltas
  const totalRepetitions = Math.max(15, Math.ceil(80 / participantes.length));
  const targetRepetition = totalRepetitions - 3; 
  const targetItemIndex = (targetRepetition * participantes.length) + winnerIndex;
  
  // Distancia a recorrer en pixeles. Restamos el offset para centrar en el visor de 120px de alto.
  // El elemento del centro del visor de 120px queda a 36px del borde superior (120px visor - 48px item = 72px / 2 = 36px)
  const targetY = (targetItemIndex * ITEM_HEIGHT) - 36;
  
  // Reset previo rápido sin transition
  slotNamesContainer.style.transition = 'none';
  slotNamesContainer.style.transform = 'translateY(0)';
  
  // Forzar reflow para que el navegador procese el reset antes de la animación
  slotNamesContainer.offsetHeight;
  
  // 3. Lanzar la transición CSS (Cubic Bezier personalizado para desaceleración dramática)
  const animDuration = 4000; // 4 segundos de emoción
  slotNamesContainer.style.transition = `transform ${animDuration}ms cubic-bezier(0.12, 0.8, 0.15, 1)`;
  slotNamesContainer.style.transform = `translateY(-${targetY}px)`;
  
  // 4. Sincronizar el redoble de tambor/efectos de sonido acelerando y frenando
  let startTimestamp = null;
  
  function scheduleTicks(nowTimestamp) {
    if (!startTimestamp) startTimestamp = nowTimestamp;
    const elapsed = nowTimestamp - startTimestamp;
    
    if (elapsed < animDuration - 150) {
      playTick(350 - (elapsed / animDuration) * 150, 80, 0.04);
      
      const progress = elapsed / animDuration;
      // Incremento exponencial del tiempo entre ticks (frenado)
      const nextDelay = 45 + Math.pow(progress, 3.5) * 550;
      
      soundTimer = setTimeout(() => {
        requestAnimationFrame(scheduleTicks);
      }, nextDelay);
    }
  }
  
  requestAnimationFrame(scheduleTicks);

  // Destacar el ganador al final de la transición en el slot machine
  setTimeout(() => {
    const items = slotNamesContainer.querySelectorAll('.slot-name-item');
    const winnerItem = items[targetItemIndex];
    if (winnerItem) {
      winnerItem.classList.add('winner-highlight');
    }
  }, animDuration - 200);

  // 5. Finalizar sorteo, reproducir victoria e ir a la pantalla del ganador
  setTimeout(() => {
    isDrawing = false;
    btnSortear.disabled = false;
    btnVolverCarga.disabled = false;
    
    // Sonido triunfal
    playWinSound();
    
    // Mostrar ganador
    winnerNameDisplay.textContent = `@${currentWinner}`;
    showScreen(screenGanador);
    
    // Lanzar confeti
    startConfetti();
  }, animDuration + 600);
}

btnSortear.addEventListener('click', runDraw);

// --- 5. ANIMACIÓN DE CONFETI EN CANVAS (Celeste, Blanco y Dorado) ---

function resizeConfettiCanvas() {
  canvas.width = appWrapper.clientWidth;
  canvas.height = appWrapper.clientHeight;
}

window.addEventListener('resize', resizeConfettiCanvas);

class ConfettiPiece {
  constructor() {
    this.x = Math.random() * canvas.width;
    this.y = Math.random() * -100 - 10;
    this.size = Math.random() * 8 + 6;
    this.speedY = Math.random() * 3 + 2;
    this.speedX = Math.random() * 2 - 1;
    this.rotation = Math.random() * 360;
    this.rotationSpeed = Math.random() * 4 - 2;
    
    // Paleta AB Burgers Mundialista
    const colors = [
      '#74ACDF', // Celeste
      '#FFFFFF', // Blanco
      '#FFC72C', // Dorado
      '#4B8DC5'  // Celeste Oscuro
    ];
    this.color = colors[Math.floor(Math.random() * colors.length)];
  }
  
  update() {
    this.y += this.speedY;
    this.x += this.speedX;
    this.rotation += this.rotationSpeed;
    
    // Viento sutil oscilante
    this.speedX += Math.sin(this.y / 30) * 0.05;
  }
  
  draw() {
    ctx.save();
    ctx.translate(this.x + this.size / 2, this.y + this.size / 2);
    ctx.rotate((this.rotation * Math.PI) / 180);
    ctx.fillStyle = this.color;
    // Efecto neo-brutalista: borde negro sutil para que resalte
    ctx.strokeStyle = '#121212';
    ctx.lineWidth = 1;
    ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    ctx.strokeRect(-this.size / 2, -this.size / 2, this.size, this.size);
    ctx.restore();
  }
}

function animateConfetti() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // Añadir nuevas partículas
  if (confettiActive && confettiParticles.length < 100) {
    confettiParticles.push(new ConfettiPiece());
  }
  
  confettiParticles.forEach((particle, idx) => {
    particle.update();
    particle.draw();
    
    // Eliminar partículas que caen de la pantalla
    if (particle.y > canvas.height) {
      if (confettiActive) {
        confettiParticles[idx] = new ConfettiPiece();
      } else {
        confettiParticles.splice(idx, 1);
      }
    }
  });
  
  if (confettiActive || confettiParticles.length > 0) {
    confettiAnimationId = requestAnimationFrame(animateConfetti);
  }
}

function startConfetti() {
  resizeConfettiCanvas();
  confettiActive = true;
  confettiParticles = [];
  if (confettiAnimationId) cancelAnimationFrame(confettiAnimationId);
  animateConfetti();
}

function stopConfetti() {
  confettiActive = false;
  // Dejamos que las partículas restantes caigan y terminen solas
}

// --- 6. PANTALLA GANADOR Y EXPORTACIÓN ---

// Resortear (mantiene lista, opcionalmente borra al ganador)
btnResortear.addEventListener('click', () => {
  if (chkRemoveWinner.checked && currentWinner) {
    const idx = participantes.indexOf(currentWinner);
    if (idx > -1) {
      participantes.splice(idx, 1);
      updateParticipantsUI();
    }
  }
  
  if (participantes.length < 2) {
    alert("¡Se necesitan al menos 2 participantes para sortear de nuevo!");
    showScreen(screenCarga);
  } else {
    showScreen(screenSorteo);
    initSlotMachine();
  }
});

// Guardar como PNG limpia del ganador para Instagram Stories (1080x1920)
btnDescargarPNG.addEventListener('click', () => {
  // Aseguramos que se vea perfecto ocultando los controles momentáneamente
  const origActionsDisplay = winnerActionsPanel.style.display;
  winnerActionsPanel.style.display = 'none';

  // Usamos html2canvas sobre el contenedor completo
  // Opciones específicas para máxima calidad en formato Stories
  html2canvas(appWrapper, {
    scale: 2, // Doble resolución para verse nítido
    backgroundColor: null, // Conservar transparencia si hubiera, o usar el fondo renderizado
    useCORS: true
  }).then(canvasImage => {
    winnerActionsPanel.style.display = origActionsDisplay;

    // Crear link de descarga
    const link = document.createElement('a');
    link.download = `Ganador_ABBurgers_${currentWinner}.png`;
    link.href = canvasImage.toDataURL('image/png');
    link.click();
  }).catch(err => {
    console.error("Error al exportar a imagen:", err);
    winnerActionsPanel.style.display = origActionsDisplay;
    alert("No se pudo generar el archivo de imagen automáticamente. ¡Podés sacarle una captura!");
  });
});

// Ocultar controles temporalmente para que graben la pantalla limpia
btnHideControls.addEventListener('click', (e) => {
  e.stopPropagation(); // Evitar que el clic en el botón active el restaurador
  winnerActionsPanel.classList.add('hidden');
  hiddenControlsTip.classList.add('visible');
  
  // Auto-ocultar tip después de 3 segundos para que no moleste en la grabación
  setTimeout(() => {
    hiddenControlsTip.classList.remove('visible');
  }, 3000);
});

// Restaurar controles al tocar la pantalla
appWrapper.addEventListener('click', () => {
  if (winnerActionsPanel.classList.contains('hidden')) {
    winnerActionsPanel.classList.remove('hidden');
    hiddenControlsTip.classList.remove('visible');
  }
});

// Nuevo sorteo completo (Limpiar todo)
btnNuevoSorteo.addEventListener('click', () => {
  if (confirm("¿Querés iniciar un sorteo de cero y limpiar toda la lista de participantes?")) {
    participantes = [];
    updateParticipantsUI();
    showScreen(screenCarga);
  }
});

// Pantalla completa toggle
btnFullscreen.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    appWrapper.requestFullscreen().then(() => {
      appWrapper.classList.add('fullscreen-mode');
    }).catch(err => {
      // Si falla, al menos activamos la clase CSS
      appWrapper.classList.toggle('fullscreen-mode');
    });
  } else {
    document.exitFullscreen();
    appWrapper.classList.remove('fullscreen-mode');
  }
});

// Escuchar evento de salida de pantalla completa nativa para limpiar clases
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) {
    appWrapper.classList.remove('fullscreen-mode');
  }
});
