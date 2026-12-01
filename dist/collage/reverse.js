// Reverse the decoded preview so the sound follows the hand as well as the artwork.
export function turntable(audio, volume) {
  let context, gain, buffer, url, voice, needle, timer;
  let began, speed = 1;
  function prepare(src) {
    if (url === src) return;
    url = src;
    buffer = undefined;
    if (!window.AudioContext) return;
    context ??= new AudioContext();
    if (!gain) {
      gain = context.createGain();
      gain.connect(context.destination);
    }
    fetch(src).then(response => {
      if (!response.ok) throw Error();
      return response.arrayBuffer();
    }).then(bytes => context.decodeAudioData(bytes)).then(decoded => {
      if (src !== url) return;
      for (let channel=0; channel<decoded.numberOfChannels; channel++) decoded.getChannelData(channel).reverse();
      buffer = decoded;
    }).catch(() => {});
  }
  function position() {
    return Math.max(0,needle-(context.currentTime-began)*speed);
  }
  function stop(resume) {
    clearTimeout(timer);
    if (!voice) return;
    const time = position();
    voice.stop();
    voice.disconnect();
    voice = undefined;
    audio.currentTime = time;
    if (resume) audio.play().catch(() => {});
  }
  function move(delta, elapsed) {
    if (delta >= 0) { stop(true); return; }
    if (!buffer || context.state !== 'running') {
      audio.currentTime = Math.max(0,audio.currentTime+delta*.65);
      return;
    }
    if (!voice) {
      needle = Math.min(buffer.duration-.001,audio.currentTime);
      audio.pause();
      voice = context.createBufferSource();
      voice.buffer = buffer;
      voice.connect(gain);
      voice.start(0,Math.min(buffer.duration,buffer.duration-needle));
    } else needle = position();
    began = context.currentTime;
    speed = Math.min(4,Math.max(.2,-delta*.65/Math.max(.012,elapsed)));
    voice.playbackRate.value = speed;
    gain.gain.value = Number(volume.value);
    clearTimeout(timer);
    timer = setTimeout(()=>stop(true),100);
  }
  return {prepare,move,stop,unlock(){context?.resume().catch(()=>{});},
    volume(){if(gain) gain.gain.value=Number(volume.value);}};
}
