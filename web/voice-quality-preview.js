'use strict';
const audio = Array.from(document.querySelectorAll('audio'));
const buttons = Array.from(document.querySelectorAll('.speak'));
const choice = document.getElementById('voice-choice');
const status = document.getElementById('voice-status');
const synth = window.speechSynthesis;
let voices = [];
let utterance = null;
function populate() {
  const current = choice.value;
  voices = synth ? synth.getVoices().filter(v => /^vi(?:[-_]|$)/i.test(v.lang)) : [];
  voices.sort((a,b) => {
    const score = v => (/linh/i.test(v.name) ? 4 : 0) + (/enhanced|premium|nâng cao/i.test(v.name+' '+v.voiceURI) ? 2 : 0) + Number(v.localService);
    return score(b) - score(a);
  });
  choice.replaceChildren();
  for (const v of voices) {
    const option = document.createElement('option');
    option.value = v.voiceURI;
    option.textContent = v.name + ' (' + v.lang + ')' + (v.localService ? ' · on device' : '');
    choice.append(option);
  }
  if (voices.some(v => v.voiceURI === current)) choice.value = current;
  const available = voices.length > 0;
  if (!available) {
    const option = document.createElement('option');
    option.textContent = 'No Vietnamese voice exposed';
    option.value = '';
    choice.append(option);
  }
  buttons.forEach(button => button.disabled = !available);
  choice.disabled = !available;
  status.textContent = available ? 'Select a voice and use either test button above.' : 'No Vietnamese system voice is available to this browser yet. Try downloading a Vietnamese voice in device settings.';
}
audio.forEach(player => player.addEventListener('play', () => {
  if (synth) synth.cancel();
  audio.forEach(other => {if (other !== player) other.pause();});
}));
buttons.forEach(button => button.addEventListener('click', () => {
  const voice = voices.find(v => v.voiceURI === choice.value);
  if (!voice || !synth) return;
  audio.forEach(player => player.pause());
  synth.cancel();
  utterance = new SpeechSynthesisUtterance(button.dataset.phrase);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.9;
  utterance.onstart = () => {status.textContent = 'Playing '+voice.name+'…';};
  utterance.onend = () => {status.textContent = 'Finished playing '+voice.name+'.';};
  utterance.onerror = event => {
    if (event.error !== 'canceled' && event.error !== 'interrupted') status.textContent = 'Could not play this voice. Try another Vietnamese voice.';
  };
  synth.speak(utterance);
}));
document.getElementById('refresh').addEventListener('click', populate);
if (synth) synth.addEventListener('voiceschanged', populate);
populate();
