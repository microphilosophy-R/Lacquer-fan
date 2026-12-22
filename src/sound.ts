export interface SoundFX {
  playDrop(radius: number): void
  playDipSweep(durationSec: number): void
}

export function createSoundFX(isEnabled: () => boolean): SoundFX {
  let ctx: AudioContext | null = null

  function ensureCtx(): AudioContext | null {
    if (!isEnabled()) return null
    if (!ctx) {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtor) return null
      ctx = new AudioCtor()
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    return ctx
  }

  function playDrop(radius: number): void {
    const ac = ensureCtx()
    if (!ac) return
    const now = ac.currentTime
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    const baseFreq = Math.max(210, 390 - radius * 2.2)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(baseFreq, now)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.85, now + 0.085)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.055, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
    osc.connect(gain).connect(ac.destination)
    osc.start(now)
    osc.stop(now + 0.16)
  }

  function playDipSweep(durationSec: number): void {
    const ac = ensureCtx()
    if (!ac) return
    const now = ac.currentTime
    const len = Math.max(1, Math.floor(ac.sampleRate * Math.min(1.6, durationSec)))
    const buffer = ac.createBuffer(1, len, ac.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6
    }
    const noise = ac.createBufferSource()
    noise.buffer = buffer
    const filter = ac.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(340, now)
    filter.frequency.exponentialRampToValueAtTime(760, now + durationSec * 0.55)
    filter.frequency.exponentialRampToValueAtTime(280, now + durationSec)
    filter.Q.value = 1.4

    const gain = ac.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.04, now + 0.12)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec)

    noise.connect(filter).connect(gain).connect(ac.destination)
    noise.start(now)
    noise.stop(now + durationSec + 0.05)
  }

  return { playDrop, playDipSweep }
}
