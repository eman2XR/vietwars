document.addEventListener("play", (event) => {
    if (!(event.target instanceof HTMLAudioElement)) return;
    for (const player of document.querySelectorAll("audio")) {
        if (player !== event.target && !player.paused) player.pause();
    }
}, true);
document.addEventListener("error", (event) => {
    const player = event.target;
    if (!(player instanceof HTMLAudioElement)) return;
    if (player.nextElementSibling?.classList.contains("audio-error")) return;
    const note = document.createElement("p");
    note.className = "audio-error";
    note.setAttribute("role", "status");
    note.textContent = "Could not play this clip. Reload the page and try again.";
    player.after(note);
}, true);
