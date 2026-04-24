'use strict';

// ── DOM refs ──────────────────────────────────────────────────────────────────
const circle       = document.getElementById('circle');
const phaseLabel   = document.getElementById('phaseLabel');
const timerEl      = document.getElementById('timer');
const progressFill = document.getElementById('progressFill');
const startBtn     = document.getElementById('startBtn');
const stopBtn      = document.getElementById('stopBtn');
const cycleCountEl  = document.getElementById('cycleCount');
const cycleTargetEl = document.getElementById('cycleTarget');
const voiceToggle  = document.getElementById('voiceToggle');
const durationInput = document.getElementById('duration');
const timeLabelEl  = document.getElementById('timeLabel');
const infoBox      = document.getElementById('info-scientifique');

// ── Config ────────────────────────────────────────────────────────────────────
const CYCLE_DURATION = 19; // 4 + 7 + 8 seconds
const PHASES = [
    { name: 'Inspirez', duration: 4, cls: 'phase-inhale', scale: 1.12 },
    { name: 'Bloquez',  duration: 7, cls: 'phase-hold',   scale: 1.12 },
    { name: 'Expirez',  duration: 8, cls: 'phase-exhale', scale: 0.9  },
];
const RING_CIRCUMFERENCE = 2 * Math.PI * 90; // 565.49
const IDLE_SCALE = 1.0;

// ── State ─────────────────────────────────────────────────────────────────────
let running       = false;
let timeoutIds    = [];
let intervalId    = null;
let cycleCount    = 0;
let cyclesTarget  = 4;
let phaseStart    = 0;
let currentPhase  = null;

// ── Speech ────────────────────────────────────────────────────────────────────
const synth = window.speechSynthesis;

function speak(text) {
    if (!voiceToggle.checked) return;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'fr-FR';
    utterance.rate = 0.85;
    utterance.pitch = 1.0;
    synth.speak(utterance);
}

// ── Progress ring ─────────────────────────────────────────────────────────────
function setProgress(ratio) {
    const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, ratio)));
    progressFill.style.strokeDashoffset = offset;
}

// ── Phase rendering ───────────────────────────────────────────────────────────
function applyPhase(phase) {
    PHASES.forEach(p => {
        circle.classList.remove(p.cls);
        progressFill.classList.remove(p.cls);
    });
    circle.classList.add(phase.cls);
    progressFill.classList.add(phase.cls);
    phaseLabel.textContent = phase.name;

    circle.classList.add('animating');
    circle.style.setProperty('--anim-duration', phase.duration + 's');
    circle.style.transform = `scale(${phase.scale})`;

    setProgress(0);
    currentPhase = phase;
    phaseStart = Date.now();
}

function resetVisuals() {
    PHASES.forEach(p => {
        circle.classList.remove(p.cls);
        progressFill.classList.remove(p.cls);
    });
    circle.classList.remove('animating');
    circle.style.transform = `scale(${IDLE_SCALE})`;
    setProgress(0);
    phaseLabel.textContent = 'Prêt';
    timerEl.textContent = '';
    currentPhase = null;
}

// ── Countdown ticker ──────────────────────────────────────────────────────────
function startTicker() {
    intervalId = setInterval(() => {
        if (!currentPhase) return;
        const elapsed = (Date.now() - phaseStart) / 1000;
        const remaining = Math.max(0, currentPhase.duration - elapsed);
        timerEl.textContent = Math.ceil(remaining);
        setProgress(elapsed / currentPhase.duration);
    }, 100);
}

// ── One breathing cycle ───────────────────────────────────────────────────────
function runCycle(onComplete) {
    const [inhale, hold, exhale] = PHASES;

    speak(inhale.name);
    applyPhase(inhale);

    const t1 = setTimeout(() => {
        speak(hold.name);
        applyPhase(hold);
    }, inhale.duration * 1000);

    const t2 = setTimeout(() => {
        speak(exhale.name);
        applyPhase(exhale);
    }, (inhale.duration + hold.duration) * 1000);

    const t3 = setTimeout(() => {
        onComplete();
    }, (inhale.duration + hold.duration + exhale.duration) * 1000);

    timeoutIds.push(t1, t2, t3);
}

// ── Session loop ──────────────────────────────────────────────────────────────
function nextCycle() {
    if (!running) return;

    if (cycleCount >= cyclesTarget) {
        finish();
        return;
    }

    cycleCount++;
    cycleCountEl.textContent = cycleCount;
    runCycle(nextCycle);
}

function start() {
    cyclesTarget = Math.max(1, Math.floor(durationInput.value * 60 / CYCLE_DURATION));
    running = true;
    cycleCount = 0;
    cycleCountEl.textContent = 0;
    cycleTargetEl.textContent = cyclesTarget;
    startBtn.classList.add('hidden');
    stopBtn.classList.remove('hidden');
    startTicker();
    nextCycle();
}

function stop() {
    running = false;
    timeoutIds.forEach(clearTimeout);
    timeoutIds = [];
    clearInterval(intervalId);
    intervalId = null;
    synth.cancel();
    resetVisuals();
    cycleCountEl.textContent = 0;
    startBtn.classList.remove('hidden');
    stopBtn.classList.add('hidden');
}

function finish() {
    running = false;
    clearInterval(intervalId);
    intervalId = null;
    synth.cancel();
    speak('Exercice terminé. Bonne nuit.');
    resetVisuals();
    phaseLabel.textContent = 'Terminé';
    startBtn.classList.remove('hidden');
    stopBtn.classList.add('hidden');
}

// ── Recommendation ────────────────────────────────────────────────────────────
function updateInfo(exercice) {
    if (exercice === '478') {
        infoBox.textContent = 'Recommandation : Limitez à 4-8 cycles (environ 3 min). Étude : Vierra et al. (2022).';
    } else {
        infoBox.textContent = 'Recommandation : 5 minutes pour un effet optimal sur le cortisol. Étude : Lehrer et al. (2000).';
    }
}

// ── Event listeners ───────────────────────────────────────────────────────────
startBtn.addEventListener('click', start);
stopBtn.addEventListener('click', stop);

durationInput.addEventListener('input', function () {
    timeLabelEl.textContent = this.value + ' minutes';
});

// Initialise ring to empty and show recommendation
setProgress(0);
updateInfo('478');
