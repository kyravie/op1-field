'use strict';

const synthDisplay = document.getElementById('synth-display');
const volumeControl = document.getElementById('volume');
const loopButton = document.getElementById('loop-toggle');
const playButton = document.getElementById('synth-play');
const stopButton = document.getElementById('synth-stop');
const recordButton = document.getElementById('synth-record');
const exportButton = document.getElementById('synth-export');
const loopStatus = document.getElementById('loop-status');
const audioTest = document.getElementById('audio-test');
const keys = [...document.querySelectorAll('.key')];
const waveButtons = document.querySelectorAll('[data-wave]');
const stepButtons = document.querySelectorAll('.step');
const pitchNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const waveNames = {sine: '01', triangle: '02', sawtooth: '03', square: '04'};
const settings = {};
const steps = [60, null, null, null, 65, null, null, null, 74, null, null, null, 64, null, null, null];

let wave = 'sine';
let lastNote = 60;
let octave = 0;
let tempo = 120;
let timer = null;
let transport = 'idle';
let loopRequest = 0; // Ignore playback requests after stop.
let recordIndex = null; // null means recording is off.
let context;
let master;

const voices = new Set();
const pressedKeys = new Map();

function noteName(note) {
    return pitchNames[note % 12] + (Math.floor(note / 12) - 1);
}

function showStatus(message) {
    synthDisplay.textContent = message;
}

function showPatch() {
    showStatus(`SYNTH / ${waveNames[wave]}`);
}

async function startAudio() {
    if (!context) {
        // Enable music playback on mobile.
        if (navigator.audioSession) {
            try { navigator.audioSession.type = 'playback'; } catch {}
        }
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) throw new Error('Web Audio is unavailable');
        context = new Audio();
        master = context.createGain();
        master.gain.value = Number(volumeControl.value) * .48;
        master.connect(context.destination);
    }
    if (context.state !== 'running') await context.resume();
    if (context.state !== 'running') throw new Error('Audio could not start');
}

async function withAudio(action) {
    try {
        await startAudio();
        if (action) action();
        return true;
    } catch {
        showStatus('AUDIO UNAVAILABLE');
        return false;
    }
}

function scheduleNote(audio, output, note, start, length) {
    const oscillator = audio.createOscillator();
    const filter = audio.createBiquadFilter();
    const envelope = audio.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = 440 * 2 ** ((note - 69) / 12);
    filter.type = 'lowpass';
    filter.frequency.value = settings.filter;
    filter.Q.value = settings.sound * 6;
    const peak = .13 + settings.sound * .18;
    const hold = Math.max(length, settings.attack);
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.exponentialRampToValueAtTime(peak, start + settings.attack);
    envelope.gain.setValueAtTime(peak, start + hold);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + hold + settings.release);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(output);
    oscillator.start(start);
    oscillator.stop(start + hold + settings.release + .02);
    oscillator.onended = () => {
        oscillator.disconnect();
        filter.disconnect();
        envelope.disconnect();
        if (voices.delete(oscillator) && !voices.size) updateTransportButtons();
    };
    return oscillator;
}

function playNote(note, length = .17, delay = 0) {
    voices.add(scheduleNote(context, master, note, context.currentTime + delay, length));
    updateTransportButtons();
}

function updateSteps() {
    stepButtons.forEach((button, index) => {
        const value = steps[index];
        const label = value === null ? '–' : noteName(value);
        button.querySelector('strong').textContent = label;
        button.setAttribute('aria-pressed', value !== null);
        button.setAttribute('aria-label', `Step ${index + 1}, ${value === null ? 'empty' : label}`);
    });
    const empty = !hasNotes();
    if (empty) stopLoop();
    loopStatus.textContent = empty ? 'The loop is empty. Play a note, then tap a step.' : '';
}

function hasNotes() {
    return steps.some(note => note !== null);
}

function updateTransportButtons() {
    if (transport === 'starting') {
        loopButton.textContent = 'cancel';
    } else if (transport === 'playing') {
        loopButton.textContent = 'stop loop';
    } else {
        loopButton.textContent = 'play loop';
    }
    playButton.disabled = transport !== 'idle';
    stopButton.disabled = transport === 'idle' && recordIndex === null && !voices.size;
    recordButton.setAttribute('aria-pressed', recordIndex !== null);
}

function enterNote(key) {
    lastNote = Number(key.dataset.midi) + octave * 12;
    const note = lastNote;
    showStatus(`SYNTH / ${waveNames[wave]} · ${noteName(note)}`);
    if (recordIndex !== null) {
        steps[recordIndex] = note;
        recordIndex += 1;
        if (recordIndex === steps.length) recordIndex = null;
        updateSteps();
        updateTransportButtons();
    }
    withAudio(() => playNote(note));
}

function highlight(key) {
    clearTimeout(pressedKeys.get(key));
    key.classList.add('is-playing');
    pressedKeys.set(key, setTimeout(() => {
        key.classList.remove('is-playing');
        pressedKeys.delete(key);
    }, 220));
}

for (const key of keys) {
    key.addEventListener('click', () => {
        highlight(key);
        enterNote(key);
    });
}

window.addEventListener('keydown', (event) => {
    const key = keys.find(key => key.dataset.key === event.key.toLowerCase());
    if (!key || event.repeat || event.altKey || event.ctrlKey || event.metaKey ||
        event.defaultPrevented || document.getElementById('contact').open ||
        event.target.closest('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    key.click();
});

waveButtons.forEach(button => button.addEventListener('click', () => {
    wave = button.dataset.wave;
    waveButtons.forEach(item => item.setAttribute('aria-pressed', item === button));
    showPatch();
}));

document.querySelectorAll('.knob input').forEach(input => {
    const parameter = input.id;
    const control = input.closest('label');
    const output = control.querySelector('output');
    const dial = control.querySelector('.dial');
    const min = Number(input.min);
    const max = Number(input.max);
    const step = Number(input.step);
    let drag;

    function update() {
        const value = input.valueAsNumber;
        settings[parameter] = value;
        input.style.setProperty('--slider-fill', `${(value - min) / (max - min) * 100}%`);
        const delta = (value - Number(input.defaultValue)) / (max - min);
        control.style.setProperty('--angle', `${delta * 285}deg`);
        if (parameter === 'filter') {
            output.value = (value / 1000).toFixed(1) + ' kHz';
        } else if (parameter === 'sound') {
            output.value = value.toFixed(2);
        } else {
            const seconds = Number(value.toFixed(3));
            const decimals = seconds === Number(seconds.toFixed(2)) ? 2 : 3;
            output.value = seconds.toFixed(decimals) + ' s';
        }
        input.setAttribute('aria-valuetext', output.value);
    }
    input.addEventListener('input', update);
    update();

    dial.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.preventDefault();
        input.focus({preventScroll: true});
        dial.setPointerCapture(event.pointerId);
        drag = {y: event.clientY, start: input.valueAsNumber};
    });
    dial.addEventListener('pointermove', event => {
        if (!drag || !dial.hasPointerCapture(event.pointerId)) return;
        const value = drag.start + (drag.y - event.clientY) * (max - min) / 160;
        const snapped = min + Math.round((value - min) / step) * step;
        input.valueAsNumber = Math.max(min, Math.min(max, Number(snapped.toFixed(3))));
        input.dispatchEvent(new Event('input', {bubbles: true}));
    });
    dial.addEventListener('lostpointercapture', () => { drag = undefined; });
});

volumeControl.addEventListener('input', () => {
    const volume = Number(volumeControl.value);
    volumeControl.style.setProperty('--slider-fill', `${volume * 100}%`);
    if (master) master.gain.setTargetAtTime(volume * .48, context.currentTime, .02);
});

audioTest.addEventListener('click', async () => {
    audioTest.disabled = true;
    showStatus('CHECKING AUDIO');
    await withAudio(() => {
        showStatus('AUDIO / OK');
        [60, 64, 67].forEach((note, i) => playNote(note, .12, i * .16));
    });
    audioTest.disabled = false;
});

stepButtons.forEach((button, index) => button.addEventListener('click', () => {
    steps[index] = steps[index] === null ? lastNote : null;
    updateSteps();
}));

// Length of one sixteenth note in seconds.
function stepDuration() {
    return 15 / tempo;
}

function playStep(stepIndex = 0) {
    stepButtons.forEach((button, index) => button.classList.toggle('is-current', index === stepIndex));
    const note = steps[stepIndex];
    if (note !== null) playNote(note, .1);
    timer = setTimeout(() => playStep((stepIndex + 1) % steps.length), stepDuration() * 1000);
}

async function startLoop() {
    if (transport !== 'idle') return;
    if (!hasNotes()) {
        loopStatus.textContent = 'The loop is empty. Play a note, then tap a step.';
        return;
    }
    const request = ++loopRequest;
    transport = 'starting';
    loopStatus.textContent = 'Starting audio…';
    updateTransportButtons();
    const readyToPlay = await withAudio();
    if (request !== loopRequest) return;
    transport = readyToPlay ? 'playing' : 'idle';
    loopStatus.textContent = readyToPlay ? '' : 'Audio could not start. Try check audio.';
    updateTransportButtons();
    if (readyToPlay) playStep();
}

function stopLoop() {
    loopRequest += 1;
    clearTimeout(timer);
    timer = null;
    transport = 'idle';
    recordIndex = null;
    stepButtons.forEach(button => button.classList.remove('is-current'));
    voices.forEach(voice => voice.stop());
    voices.clear();
    loopStatus.textContent = '';
    updateTransportButtons();
    showPatch();
}

loopButton.addEventListener('click', () => transport === 'idle' ? startLoop() : stopLoop());
playButton.addEventListener('click', startLoop);
stopButton.addEventListener('click', stopLoop);
recordButton.addEventListener('click', () => {
    recordIndex = recordIndex === null ? 0 : null;
    if (recordIndex === 0) showStatus('REC / STEP 01');
    else showPatch();
    updateTransportButtons();
});

function moveOctave(delta) {
    octave = Math.max(-2, Math.min(2, octave + delta));
    keys.forEach(key => {
        const label = noteName(Number(key.dataset.midi) + octave * 12);
        key.setAttribute('aria-label', label);
        const pitch = key.querySelector('.pitch');
        if (pitch) pitch.textContent = label;
    });
    showStatus(`OCTAVE / ${octave > 0 ? '+' : ''}${octave}`);
    document.getElementById('synth-down').disabled = octave === -2;
    document.getElementById('synth-up').disabled = octave === 2;
}
document.getElementById('synth-down').addEventListener('click', () => moveOctave(-1));
document.getElementById('synth-up').addEventListener('click', () => moveOctave(1));

function changeTempo(delta) {
    tempo = Math.max(40, Math.min(240, tempo + delta));
    document.getElementById('bpm').textContent = `${tempo} BPM`;
    document.getElementById('slower').disabled = tempo === 40;
    document.getElementById('faster').disabled = tempo === 240;
}
document.getElementById('slower').addEventListener('click', () => changeTempo(-5));
document.getElementById('faster').addEventListener('click', () => changeTempo(5));

function createWav(samples, rate) {
    const data = new DataView(new ArrayBuffer(44 + samples.length * 2));
    // The WAV header contains the file format and sample rate.
    const writeText = (offset, text) => {
        for (let i = 0; i < text.length; i += 1) data.setUint8(offset + i, text.charCodeAt(i));
    };
    writeText(0, 'RIFF');
    data.setUint32(4, data.byteLength - 8, true);
    writeText(8, 'WAVEfmt ');
    data.setUint32(16, 16, true);
    data.setUint16(20, 1, true);
    data.setUint16(22, 1, true);
    data.setUint32(24, rate, true);
    data.setUint32(28, rate * 2, true);
    data.setUint16(32, 2, true);
    data.setUint16(34, 16, true);
    writeText(36, 'data');
    data.setUint32(40, samples.length * 2, true);
    samples.forEach((sample, i) => {
        data.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
    });
    return new Blob([data], {type: 'audio/wav'});
}

exportButton.addEventListener('click', async () => {
    if (!hasNotes()) {
        showStatus('ADD A NOTE TO EXPORT');
        loopStatus.textContent = 'Add a note to the loop before exporting it.';
        return;
    }
    exportButton.disabled = true;
    showStatus('RENDERING WAV…');
    loopStatus.textContent = 'Preparing WAV download…';
    try {
        const rate = 44100;
        const repeats = 4;
        const stepLength = stepDuration();
        const loopDuration = stepLength * steps.length;
        const noteDuration = 0.1;
        const tail = Math.max(noteDuration, settings.attack) + settings.release;
        const duration = repeats * loopDuration + tail;

        const offline = new OfflineAudioContext(1, Math.ceil(duration * rate), rate);
        const output = offline.createGain();
        output.gain.value = Number(volumeControl.value) * 0.48;
        output.connect(offline.destination);

        for (let repeat = 0; repeat < repeats; repeat++) {
            steps.forEach((note, index) => {
                if (note !== null) {
                    scheduleNote(offline, output, note, repeat * loopDuration + index * stepLength, noteDuration);
                }
            });
        }
        const result = await offline.startRendering();
        const url = URL.createObjectURL(createWav(result.getChannelData(0), rate));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'op1-field-loop.wav';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showStatus('WAV / READY');
        loopStatus.textContent = 'WAV download started.';
    } catch {
        showStatus('WAV EXPORT FAILED');
        loopStatus.textContent = 'The WAV could not be created. Try downloading it again.';
    } finally {
        exportButton.disabled = false;
    }
});

updateSteps();
updateTransportButtons();
