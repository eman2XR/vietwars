const feedback = document.getElementById('feedback');
document.querySelectorAll('button[data-correct]').forEach((button) => {
  button.addEventListener('click', () => {
    feedback.textContent = button.dataset.correct === 'true'
      ? 'Yes! Ba nghìn = 3,000₫. Tiny lesson complete.'
      : 'Not quite. Listen to the first sentence again: ba nghìn.';
  });
});
document.querySelectorAll('audio').forEach((player) => {
  player.defaultPlaybackRate = 0.75;
  player.playbackRate = 0.75;
  player.preservesPitch = true;
  player.webkitPreservesPitch = true;
  player.addEventListener('play', () => {
    document.querySelectorAll('audio').forEach((other) => {
      if (other !== player) other.pause();
    });
  });
});
