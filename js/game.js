/*
 * Meridiano Sul (Meridiano Sul) — Código Proprietário
 * Copyright (c) 2026 Matheus da Cunha de Souza (@htamdev). Todos os direitos reservados.
 * É proibida a cópia, redistribuição, modificação, venda ou monetização sem autorização expressa.
 */

(() => {
      const SAVE_KEY = "meridiano_sul_shared_save";
      const QUALITY_PRESETS = {
        low:    { label: "Leve",  dpr: 1.0, shadows: false, shadowMap: 512,  viewRadius: 2, segs: 14, grass: 55,  flowers: 8,  lightDist: 16, fog: 0.011,  far: 420 },
        medium: { label: "Médio", dpr: 1.5, shadows: true,  shadowMap: 1024, viewRadius: 3, segs: 20, grass: 120, flowers: 20, lightDist: 28, fog: 0.0095, far: 420 },
        high:   { label: "Alto",  dpr: 2.0, shadows: true,  shadowMap: 2048, viewRadius: 3, segs: 26, grass: 210, flowers: 36, lightDist: 38, fog: 0.0085, far: 420 }
      };
      const DEFAULT_SAVE = {
        seed: 2027, energy: 0, towersActivated: [], relicsCollected: [],
        player: { x: 0, z: 0 }, vehicle: "foot", gender: "male", jacketColor: 0x274c56, hairColor: 0x261c16, accessory: "none", quality: "medium",
        unlocked: { bike: false, buggy: false, board: false, glider: false, turbo: false },
        audioMix: { master: 0.75, sfx: 0.75, music: 0.35, vehicle: 0.22 }, radioStation: 'chill_synth_local',
        missionsClaimed: [],
        stats: { maxDist: 0, jumps: 0, bikeMeters: 0 }
      };
      
      const SHARED_SAVE_KEY = "meridiano_sul_shared_save";
      const LEGACY_KEYS = ["meridiano_sul_v0_5_save", "meridiano_sul_v9_diag_save"];
      function readBestSave() {
        try {
          const cur = localStorage.getItem(SHARED_SAVE_KEY);
          if (cur) return JSON.parse(cur);
          for (const k of LEGACY_KEYS) {
            const old = localStorage.getItem(k);
            if (old) {
              const parsed = JSON.parse(old);
              localStorage.setItem(SHARED_SAVE_KEY, old);
              return parsed;
            }
          }
        } catch {}
        return null;
      }
      window.__meridianoExportSave = function() {
        const raw = localStorage.getItem(SHARED_SAVE_KEY) || "{}";
        const blob = new Blob([raw], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = "meridiano_sul_save.json"; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      };
      window.__meridianoImportSave = function(file) {
        if (!file) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            JSON.parse(r.result);
            localStorage.setItem(SHARED_SAVE_KEY, r.result);
            location.reload();
          } catch { alert("JSON de save inválido."); }
        };
        r.readAsText(file);
      };

      const cloneDefault = () => JSON.parse(JSON.stringify(DEFAULT_SAVE));

      function loadSave() {
        try {
          const raw = (localStorage.getItem(SAVE_KEY) || (function(){for(const k of LEGACY_KEYS){const v=localStorage.getItem(k);if(v){localStorage.setItem(SAVE_KEY,v);return v;}}return null;})());
          if (!raw) return cloneDefault();
          const d = JSON.parse(raw);
          const q = QUALITY_PRESETS[d.quality] ? d.quality : "medium";
          return {
            seed: typeof d.seed === "number" ? d.seed : 2027,
            energy: typeof d.energy === "number" ? d.energy : 0,
            towersActivated: Array.isArray(d.towersActivated) ? d.towersActivated.map(String) : [],
            relicsCollected: Array.isArray(d.relicsCollected) ? d.relicsCollected.map(String) : [],
            player: { x: d.player?.x ?? 0, z: d.player?.z ?? 0 },
            vehicle: d.vehicle || "foot",
            gender: d.gender === "female" ? "female" : "male",
            jacketColor: typeof d.jacketColor === "number" ? d.jacketColor : 0x274c56,
            hairColor: typeof d.hairColor === "number" ? d.hairColor : 0x261c16,
            accessory: ["none", "glasses", "hat"].includes(d.accessory) ? d.accessory : "none",
            quality: q,
            unlocked: { ...DEFAULT_SAVE.unlocked, ...(d.unlocked || {}) },
            audioMix: { ...DEFAULT_SAVE.audioMix, ...(d.audioMix || {}) }, radioStation: d.radioStation || 'chill_serra',
            missionsClaimed: Array.isArray(d.missionsClaimed) ? d.missionsClaimed.map(String) : [],
            stats: { maxDist: d.stats?.maxDist ?? 0, jumps: d.stats?.jumps ?? 0, bikeMeters: d.stats?.bikeMeters ?? 0 }
          };
        } catch { return cloneDefault(); }
      }
      const save = loadSave();
      const activatedSet = new Set(save.towersActivated);
      const relicSet = new Set(save.relicsCollected);
      const persistSave = () => {
        try {
          save.towersActivated = Array.from(activatedSet);
          save.relicsCollected = Array.from(relicSet);
          localStorage.setItem(SAVE_KEY, JSON.stringify(save));
        } catch {}
      };

      // =========================================================
      // ÁUDIO PROCEDURAL CONDICIONADO A CONTATO REAL
      // =========================================================
      class SoundEngine {
        constructor() {
          this.ctx = null; this.enabled = true; this.started = false; this.stepAccum = 0;
        }
        init() {
          if (this.started) {
            if (this.ctx && this.ctx.state === "suspended" && this.enabled) this.ctx.resume();
            return;
          }
          try {
            const AC = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AC();
            this.compressor = this.ctx.createDynamicsCompressor();
            this.compressor.threshold.value = -18;
            this.compressor.knee.value = 18;
            this.compressor.ratio.value = 6;
            this.compressor.attack.value = 0.008;
            this.compressor.release.value = 0.18;
            const mix = save.audioMix || { master: 0.75, sfx: 0.75, music: 0.35, vehicle: 0.22 };
            this.mix = { ...mix };
            this.master = this.ctx.createGain();
            this.master.gain.value = this.enabled ? (this.mix.master * 0.75) : 0;
            this.master.connect(this.compressor);
            this.compressor.connect(this.ctx.destination);

            this.sfxBus = this.ctx.createGain();
            this.sfxBus.gain.value = this.mix.sfx;
            this.sfxBus.connect(this.master);

            this.vehBus = this.ctx.createGain();
            this.vehBus.gain.value = this.mix.vehicle * 0.45;
            this.vehBus.connect(this.master);

            const len = this.ctx.sampleRate * 2;
            this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const data = this.noiseBuf.getChannelData(0);
            for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

            const windSrc = this.ctx.createBufferSource();
            windSrc.buffer = this.noiseBuf; windSrc.loop = true;
            this.windFilter = this.ctx.createBiquadFilter();
            this.windFilter.type = "bandpass"; this.windFilter.frequency.value = 260; this.windFilter.Q.value = 2.2;
            this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0.04;
            windSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.sfxBus);
            windSrc.start();

            // Som de veículos suave e orgânico (sem sawtooth estridente)
            this.engOsc = this.ctx.createOscillator(); this.engOsc.type = "sine"; this.engOsc.frequency.value = 54;
            this.engSub = this.ctx.createOscillator(); this.engSub.type = "triangle"; this.engSub.frequency.value = 27;
            this.engFilter = this.ctx.createBiquadFilter(); this.engFilter.type = "lowpass"; this.engFilter.frequency.value = 140;
            this.engGain = this.ctx.createGain(); this.engGain.gain.value = 0.0;
            this.engOsc.connect(this.engFilter); this.engSub.connect(this.engFilter);
            this.engFilter.connect(this.engGain); this.engGain.connect(this.vehBus);
            this.engOsc.start(); this.engSub.start();

            // Canal da Rádio (sem pad contínuo por cima)
            this.musicEnabled = true;
            this.musicBus = this.ctx.createGain();
            this.musicBus.gain.value = Math.min(1.0, this.mix.music * 0.95);
            const mFilter = this.ctx.createBiquadFilter();
            mFilter.type = "lowpass";
            mFilter.frequency.value = 3600;
            this.musicBus.connect(mFilter);
            mFilter.connect(this.master);

            this.started = true;
          } catch {}
        }
        setEnabled(flag) {
          this.enabled = flag;
          if (!this.started && flag) this.init();
          if (this.ctx && this.master) {
            if (flag && this.ctx.state === "suspended") this.ctx.resume();
            this.master.gain.setTargetAtTime(flag ? 0.55 : 0, this.ctx.currentTime, 0.06);
          }
        }
        playFootstep(biomeId, speedRatio = 1) {
          if (!this.started || !this.enabled || !this.ctx) return;
          const now = this.ctx.currentTime;
          if (this._lastStepTime && now - this._lastStepTime < 0.24) return;
          this._lastStepTime = now;
          // Grave/abafado (evita chiado agudo)
          const osc = this.ctx.createOscillator();
          osc.type = "sine";
          const baseF = biomeId === "alpine" ? 135 : 105;
          osc.frequency.setValueAtTime(baseF * (0.94 + Math.random() * 0.12), now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
          const og = this.ctx.createGain();
          const vol = Math.min(0.14, 0.06 + speedRatio * 0.06);
          og.gain.setValueAtTime(0.0001, now);
          og.gain.linearRampToValueAtTime(vol, now + 0.012);
          og.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
          osc.connect(og); og.connect(this.sfxBus);
          osc.start(now); osc.stop(now + 0.12);
        }
        playJump() {
          if (!this.started || !this.enabled || !this.ctx) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
          osc.type = "sine"; osc.frequency.setValueAtTime(140, now); osc.frequency.exponentialRampToValueAtTime(320, now + 0.16);
          g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.connect(g); g.connect(this.sfxBus); osc.start(now); osc.stop(now + 0.19);
        }
        playLand(impactSpeed = 8) {
          if (!this.started || !this.enabled || !this.ctx) return;
          const now = this.ctx.currentTime;
          const scale = Math.min(1.4, Math.max(0.35, impactSpeed / 14));
          const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
          osc.type = "triangle"; osc.frequency.setValueAtTime(95, now); osc.frequency.exponentialRampToValueAtTime(36, now + 0.15);
          g.gain.setValueAtTime(0.2 * scale, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.connect(g); g.connect(this.sfxBus); osc.start(now); osc.stop(now + 0.17);
        }
        playCrystal() {
          if (!this.started || !this.enabled || !this.ctx) return;
          const now = this.ctx.currentTime;
          [587.33, 880, 1174.66].forEach((f, i) => {
            const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
            osc.type = "sine"; osc.frequency.setValueAtTime(f, now + i * 0.055);
            g.gain.setValueAtTime(0.14, now + i * 0.055); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.35);
            osc.connect(g); g.connect(this.sfxBus); osc.start(now + i * 0.055); osc.stop(now + i * 0.055 + 0.36);
          });
        }
        playBeacon() {
          if (!this.started || !this.enabled || !this.ctx) return;
          const now = this.ctx.currentTime;
          [220, 277.18, 329.63, 440, 659.25].forEach((f, i) => {
            const osc = this.ctx.createOscillator(); const g = this.ctx.createGain();
            osc.type = i % 2 === 0 ? "triangle" : "sine"; osc.frequency.setValueAtTime(f, now + i * 0.08);
            g.gain.setValueAtTime(0.15, now + i * 0.08); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 1.35);
            osc.connect(g); g.connect(this.sfxBus); osc.start(now + i * 0.08); osc.stop(now + i * 0.08 + 1.4);
          });
        }
        applyMix(partial) {
          this.mix = { ...(this.mix || { master: 0.75, sfx: 0.75, music: 0.35, vehicle: 0.22 }), ...(partial || {}) };
          save.audioMix = { ...this.mix };
          persistSave();
          if (!this.started) return;
          const t = this.ctx.currentTime;
          if (this.master) this.master.gain.setTargetAtTime(this.enabled ? (this.mix.master * 0.75) : 0, t, 0.08);
          if (this.sfxBus) this.sfxBus.gain.setTargetAtTime(this.mix.sfx, t, 0.08);
          if (this.vehBus) this.vehBus.gain.setTargetAtTime(this.mix.vehicle * 0.45, t, 0.08);
          if (this.musicBus) this.musicBus.gain.setTargetAtTime(this.musicEnabled ? Math.min(1.0, this.mix.music * 0.95) : 0, t, 0.12);
        }
        playArpNote(freq, t) {
          if (!this.musicBus || !this.musicEnabled) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.11, t + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
          osc.connect(g); g.connect(this.musicBus);
          osc.start(t); osc.stop(t + 0.7);
        }
        setMusicEnabled(flag) {
          this.musicEnabled = flag;
          if (!this.started && flag) this.init();
          if (this.ctx && this.musicBus) {
            this.musicBus.gain.setTargetAtTime(flag ? Math.min(1.0, (this.mix?.music ?? 0.75) * 0.95) : 0.0, this.ctx.currentTime, 0.25);
          }
        }
        update(dt, speed, inContact, vehicle, gliding, biomeId) {
          if (!this.started || !this.enabled || !this.ctx) return;
          const t = this.ctx.currentTime;

          const windLvl = speed < 0.35 ? 0.005 : Math.min(0.09, 0.015 + speed * 0.003 + (gliding ? 0.04 : 0));
          const windFreq = 180 + speed * 12 + (gliding ? 160 : 0);
          this.windGain.gain.setTargetAtTime(windLvl, t, 0.12);
          this.windFilter.frequency.setTargetAtTime(windFreq, t, 0.12);

          const contactBoost = inContact ? 1.0 : 0.72;

          if (vehicle === "buggy" && speed > 0.5) {
            const rpm = (36 + speed * 2.1) * (inContact ? 1 : 1.08);
            this.engOsc.type = "triangle"; this.engOsc.frequency.setTargetAtTime(rpm, t, 0.14);
            this.engSub.frequency.setTargetAtTime(rpm * 0.5, t, 0.14);
            this.engFilter.frequency.setTargetAtTime(110 + speed * 6, t, 0.14);
            this.engGain.gain.setTargetAtTime((0.05 + Math.min(0.05, speed * 0.002)) * contactBoost, t, 0.16);
          } else if (vehicle === "board" && speed > 0.5) {
            const hum = 88 + speed * 2.6;
            this.engOsc.type = "sine"; this.engOsc.frequency.setTargetAtTime(hum, t, 0.14);
            this.engSub.frequency.setTargetAtTime(hum * 1.25, t, 0.14);
            this.engFilter.frequency.setTargetAtTime(220 + speed * 8, t, 0.14);
            this.engGain.gain.setTargetAtTime(0.04 + Math.min(0.04, speed * 0.0015), t, 0.16);
          } else if (vehicle === "bike" && inContact && speed > 1.2) {
            const rollFreq = 28 + speed * 1.8;
            this.engOsc.type = "sine"; this.engOsc.frequency.setTargetAtTime(rollFreq, t, 0.14);
            this.engSub.frequency.setTargetAtTime(rollFreq * 1.5, t, 0.14);
            this.engFilter.frequency.setTargetAtTime(150, t, 0.14);
            this.engGain.gain.setTargetAtTime(Math.min(0.035, speed * 0.0018), t, 0.14);
          } else {
            this.engGain.gain.setTargetAtTime(0, t, 0.16);
          }

          if (vehicle === "foot" && inContact && !gliding && speed > 1.0) {
            this.stepAccum += dt * Math.min(speed, 11);
            if (this.stepAccum > 4.2) {
              this.stepAccum = 0;
              this.playFootstep(biomeId, Math.min(1, speed / 12));
            }
          } else {
            this.stepAccum = 2.6;
          }
        }
      }
      const sfx = new SoundEngine();

      // =========================================================
      // RÁDIO LO-FI MULTI-ESTILO (SEM COPYRIGHT + FALLBACK REAL)
      // =========================================================
      const RADIO_STATIONS = [
        {
          id: "chill_synth_local",
          name: "Chill · Synth Lofi (Sem bloqueio)",
          style: "Batida chill + acordes quentes gerados no navegador",
          urls: [],
          page: "https://nightride.fm/",
          mode: "synth_chill"
        },
        {
          id: "soma_dronezone",
          name: "SomaFM · Drone Zone (Chill)",
          style: "Stream ambient chill externo",
          urls: [
            "https://ice1.somafm.com/dronezone-128-mp3",
            "https://ice2.somafm.com/dronezone-128-mp3"
          ],
          page: "https://somafm.com/dronezone/",
          mode: "stream"
        },
        {
          id: "soma_vaporwaves",
          name: "SomaFM · Vaporwaves (Chill Retrô)",
          style: "Stream chill retrô instrumental",
          urls: [
            "https://ice1.somafm.com/vaporwaves-128-mp3",
            "https://ice2.somafm.com/vaporwaves-128-mp3"
          ],
          page: "https://somafm.com/vaporwaves/",
          mode: "stream"
        }
      ];

      class LofiRadioEngine {
        constructor(soundEngine) {
          this.sfx = soundEngine;
          this.stationIdx = 0;
          this.urlIdx = 0;
          this.enabled = true;
          this.audio = new Audio();
          this.audio.preload = "none";
          this.status = "Parada";
          this._timer = null;
          this._step = 0;
          this.audio.addEventListener("playing", () => {
            this.stopSynth();
            this.status = "Ao vivo";
            renderRadioUI();
          });
          this.audio.addEventListener("error", () => {
            const st = this.current();
            if (this.urlIdx + 1 < st.urls.length) {
              this.urlIdx++;
              this.status = "Tentando rota alternativa...";
              this.audio.src = st.urls[this.urlIdx];
              this.audio.play().catch(() => this.startSynth());
              renderRadioUI();
            } else {
              this.status = "Modo Chill local ativo (stream bloqueado)";
              this.startSynth();
              renderRadioUI();
            }
          });
        }
        current() { return RADIO_STATIONS[this.stationIdx] || RADIO_STATIONS[0]; }
        syncVolume() {
          const m = (this.sfx.mix?.master ?? 0.75) * (this.sfx.mix?.music ?? 0.35) * 0.42;
          const vol = (this.enabled && this.sfx.musicEnabled && this.sfx.enabled) ? Math.min(0.65, Math.max(0, m)) : 0;
          this.audio.volume = vol;
          if (this.synthGain && this.sfx.ctx) {
            this.synthGain.gain.setTargetAtTime(vol * 0.22, this.sfx.ctx.currentTime, 0.08);
          }
        }
        startSynth() {
          this.sfx.init();
          if (!this.sfx.ctx || this._timer) return;
          if (!this.synthGain) {
            this.synthGain = this.sfx.ctx.createGain();
            this.synthFilter = this.sfx.ctx.createBiquadFilter();
            this.synthFilter.type = "lowpass";
            this.synthFilter.frequency.value = 1150;
            this.synthGain.connect(this.synthFilter);
            this.synthFilter.connect(this.sfx.master);
          }
          this.syncVolume();
          // Progressão chill/lofi em Fmaj7 -> Em7 -> Dm7 -> Cmaj7
          const chords = [
            [174.61, 220.0, 261.63, 329.63],
            [164.81, 196.0, 246.94, 293.66],
            [146.83, 174.61, 220.0, 261.63],
            [130.81, 196.0, 246.94, 329.63]
          ];
          const tick = () => {
            if (!this.enabled || !this.sfx.musicEnabled || !this.sfx.enabled || !this.sfx.ctx) return;
            const now = this.sfx.ctx.currentTime;
            const chord = chords[Math.floor(this._step / 4) % chords.length];
            const note = chord[this._step % chord.length];
            const osc = this.sfx.ctx.createOscillator();
            const g = this.sfx.ctx.createGain();
            osc.type = this._step % 4 === 0 ? "triangle" : "sine";
            osc.frequency.setValueAtTime(note, now);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.linearRampToValueAtTime(0.35, now + 0.06);
            g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
            osc.connect(g); g.connect(this.synthGain);
            osc.start(now); osc.stop(now + 1.0);
            this._step++;
          };
          tick();
          this._timer = setInterval(tick, 620);
          this.status = "Tocando (Chill local)";
          renderRadioUI();
        }
        stopSynth() {
          if (this._timer) { clearInterval(this._timer); this._timer = null; }
        }
        playCurrent(force = false) {
          const st = this.current();
          this.sfx.init();
          if (this.sfx.ctx && this.sfx.ctx.state === "suspended") {
            this.sfx.ctx.resume().catch(() => {});
          }
          this.syncVolume();
          if (!this.enabled || !this.sfx.musicEnabled || !this.sfx.enabled) {
            this.audio.pause();
            this.stopSynth();
            this.status = "Pausada";
            renderRadioUI();
            return;
          }
          if (st.mode === "synth_chill" || !st.urls.length) {
            this.audio.pause();
            this.startSynth();
            return;
          }
          if (force) this.urlIdx = 0;
          const targetUrl = st.urls[this.urlIdx] || st.urls[0];
          this.status = "Conectando...";
          this.audio.src = targetUrl;
          this.audio.play().catch(() => {
            this.status = "Modo Chill local ativo";
            this.startSynth();
          });
          renderRadioUI();
        }
        setStation(idx) {
          this.stationIdx = ((idx % RADIO_STATIONS.length) + RADIO_STATIONS.length) % RADIO_STATIONS.length;
          this.urlIdx = 0;
          save.radioStation = this.current().id;
          persistSave();
          this.sfx.init();
          this.playCurrent(true);
          showToast(`Rádio: ${this.current().name}`);
        }
        stop() {
          this.audio.pause();
          this.stopSynth();
          this.status = "Pausada";
          renderRadioUI();
        }
        update() { this.syncVolume(); }
      }
      const lofiRadio = new LofiRadioEngine(sfx);


      // =========================================================
      // RUÍDO, BIOMAS E RELEVO
      // =========================================================
      function hash2(ix, iz, salt = 0) {
        let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(save.seed + salt, 1442695041);
        n = (n ^ (n >>> 13)) >>> 0; n = Math.imul(n, 1274126177) >>> 0;
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
      }
      const smoothstep = t => t * t * (3 - 2 * t);
      const lerp = (a, b, t) => a + (b - a) * t;
      function valueNoise(x, z, salt = 0) {
        const ix = Math.floor(x), iz = Math.floor(z), fx = smoothstep(x - ix), fz = smoothstep(z - iz);
        return lerp(lerp(hash2(ix, iz, salt), hash2(ix + 1, iz, salt), fx), lerp(hash2(ix, iz + 1, salt), hash2(ix + 1, iz + 1, salt), fx), fz);
      }
      function fbm(x, z, oct = 3, salt = 0) {
        let v = 0, a = 0.5, f = 1, n = 0;
        for (let i = 0; i < oct; i++) { v += valueNoise(x * f, z * f, salt + i * 17) * a; n += a; a *= 0.5; f *= 2.02; }
        return v / n;
      }
      function getBiomeAt(x, z) {
        const t = fbm(x * 0.0042, z * 0.0042, 2, 91);
        if (t < 0.38) return { id: "pine", name: "Serra Verde", low: 0x2c4331, mid: 0x456347, high: 0x6c7872, grass: 0x4b7444, flower: 0xfde68a };
        if (t < 0.65) return { id: "autumn", name: "Vale Âmbar", low: 0x52492d, mid: 0x776037, high: 0x857b6d, grass: 0x9c7834, flower: 0xfdba74 };
        return { id: "alpine", name: "Cume Cinza", low: 0x3e4b52, mid: 0x5a6870, high: 0xa6b2b6, grass: 0x647a74, flower: 0xe2e8f0 };
      }
      function heightAt(x, z) {
        const macro = fbm(x * 0.008, z * 0.008, 3, 11) - 0.45;
        const hills = (fbm(x * 0.025, z * 0.025, 3, 29) - 0.5) * 9.5;
        const detail = (valueNoise(x * 0.085, z * 0.085, 53) - 0.5) * 1.1;
        const h = macro * 26 + hills + detail;
        const d0 = Math.hypot(x, z);
        return d0 < 16 ? h * (d0 / 16) : h;
      }
      function getTerrainNormal(x, z, out) {
        const e = 0.6;
        return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize();
      }

      // =========================================================
      // CENA, ILUMINAÇÃO E QUALIDADE DINÂMICA
      // =========================================================
      let preset = QUALITY_PRESETS[save.quality] || QUALITY_PRESETS.medium;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xcdd6d6);
      scene.fog = new THREE.FogExp2(0xcdd6d6, preset.fog);

      const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.25, 420);
      if (typeof THREE === "undefined") {
        window.__showDiag("THREE não definido. Verifique conexão com a internet ou bloqueadores de script.");
        return;
      }
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "default" });
      } catch (err) {
        window.__showDiag("Falha ao criar WebGLRenderer: " + (err && err.message ? err.message : String(err)));
        return;
      }
      renderer.domElement.addEventListener("webglcontextlost", function(e) {
        e.preventDefault();
        window.__showDiag("Contexto WebGL perdido (webglcontextlost).");
      }, false);
      renderer.setPixelRatio(Math.min(devicePixelRatio, preset.dpr));
      renderer.setSize(innerWidth, innerHeight);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = preset.shadows;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      document.body.appendChild(renderer.domElement);

      const sunDir = new THREE.Vector3(0.55, 0.44, 0.36).normalize();
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        uniforms: {
          uSunDir: { value: sunDir }, uZenith: { value: new THREE.Color(0x223b4c) },
          uHorizon: { value: new THREE.Color(0xcdd6d6) }, uSunColor: { value: new THREE.Color(0xffe0ad) }
        },
        vertexShader: `varying vec3 vWorldPos; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
        fragmentShader: `
          uniform vec3 uSunDir, uZenith, uHorizon, uSunColor; varying vec3 vWorldPos;
          void main() {
            vec3 d = normalize(vWorldPos);
            float h = clamp(d.y * 1.35, 0.0, 1.0);
            vec3 col = mix(uHorizon, uZenith, pow(h, 0.65));
            float sunAmt = max(dot(d, uSunDir), 0.0);
            col += uSunColor * pow(sunAmt, 24.0) * 0.48;
            col += uSunColor * smoothstep(0.9985, 0.9996, sunAmt) * 1.45;
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 16), skyMat);
      skyDome.frustumCulled = false;
      skyDome.renderOrder = -1;
      skyMat.depthTest = false;
      scene.add(skyDome);

      scene.add(new THREE.HemisphereLight(0xe4f0f5, 0x354638, 0.8));
      const sunLight = new THREE.DirectionalLight(0xffe5c0, 1.25);
      sunLight.castShadow = preset.shadows;
      sunLight.shadow.mapSize.set(preset.shadowMap, preset.shadowMap);
      sunLight.shadow.camera.near = 10; sunLight.shadow.camera.far = 160;
      sunLight.shadow.camera.left = -45; sunLight.shadow.camera.right = 45;
      sunLight.shadow.camera.top = 45; sunLight.shadow.camera.bottom = -45;
      sunLight.shadow.bias = -0.0005;
      scene.add(sunLight); scene.add(sunLight.target);

      const lhCanvas = document.createElement("canvas"); lhCanvas.width = 256; lhCanvas.height = 512;
      const lctx = lhCanvas.getContext("2d");
      lctx.fillStyle = "#e8e3d8"; lctx.fillRect(0, 0, 256, 512);
      lctx.fillStyle = "#9e3329"; lctx.fillRect(0, 80, 256, 105); lctx.fillRect(0, 290, 256, 110);
      for (let i = 0; i < 2400; i++) { lctx.fillStyle = `rgba(30,25,20,${Math.random() * 0.08})`; lctx.fillRect(Math.random() * 256, Math.random() * 512, 3, 3); }
      const lhTex = new THREE.CanvasTexture(lhCanvas);

      const barkCanvas = document.createElement("canvas"); barkCanvas.width = 128; barkCanvas.height = 128;
      const bctx = barkCanvas.getContext("2d");
      bctx.fillStyle = "#4a3525"; bctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 180; i++) { bctx.fillStyle = i % 2 === 0 ? "#38271b" : "#5c4330"; bctx.fillRect(Math.random() * 128, Math.random() * 128, 3, 18); }
      const barkTex = new THREE.CanvasTexture(barkCanvas); barkTex.wrapS = barkTex.wrapT = THREE.RepeatWrapping;

      const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.96 });
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x62696c, roughness: 0.9, flatShading: true });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c6266, roughness: 0.88 });
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f262b, roughness: 0.45, metalness: 0.72 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.88 });
      const glassMat = new THREE.MeshStandardMaterial({ color: 0xcbe8f0, transparent: true, opacity: 0.35, roughness: 0.1, metalness: 0.2 });
      const lhBodyMat = new THREE.MeshStandardMaterial({ map: lhTex, roughness: 0.75 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e2529, roughness: 0.55, metalness: 0.45 });
      const leafMats = {
        pine: new THREE.MeshStandardMaterial({ color: 0x264834, roughness: 0.86 }),
        autumn: new THREE.MeshStandardMaterial({ color: 0x9c5722, roughness: 0.86 }),
        alpine: new THREE.MeshStandardMaterial({ color: 0x3e5659, roughness: 0.86 })
      };
      const relicMat = new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x0d9488, emissiveIntensity: 1.3, roughness: 0.2 });

      const windUniforms = { uTime: { value: 0 } };
      const grassGeo = new THREE.ConeGeometry(0.065, 0.42, 4); grassGeo.translate(0, 0.16, 0);
      function makeGrassMat(hex) {
        const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.92 });
        m.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = windUniforms.uTime;
          shader.vertexShader = "uniform float uTime;\n" + shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
             vec4 wp = instanceMatrix * vec4(transformed, 1.0);
             float sway = sin(uTime * 2.1 + wp.x * 0.35 + wp.z * 0.28) * 0.14 * clamp(position.y, 0.0, 1.0);
             transformed.x += sway; transformed.z += sway * 0.5;`
          );
        };
        return m;
      }

      function createDetailedLighthouse() {
        const tg = new THREE.Group();
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 1.1, 8), stoneMat); plinth.position.y = 0.55; plinth.castShadow = true; plinth.receiveShadow = true; tg.add(plinth);
        const trim = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 0.28, 16), ironMat); trim.position.y = 1.22; tg.add(trim);
        const body = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.78, 8.2, 20), lhBodyMat); body.position.y = 5.35; body.castShadow = true; body.receiveShadow = true; tg.add(body);
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.55), stoneMat); doorFrame.position.set(0, 1.85, 1.65); tg.add(doorFrame);
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.35, 0.62), new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.9 })); door.position.set(0, 1.78, 1.65); tg.add(door);
        for (let i = 0; i < 3; i++) {
          const ang = i * 2.1 + 1.2, r = 1.56 - i * 0.17;
          const win = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.22), ironMat);
          win.position.set(Math.sin(ang) * r, 3.4 + i * 2.1, Math.cos(ang) * r); win.rotation.y = ang; tg.add(win);
        }
        const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.48, 0.42, 18), stoneMat); gallery.position.y = 9.5; gallery.castShadow = true; tg.add(gallery);
        const rail = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.055, 8, 20), ironMat); rail.rotation.x = Math.PI / 2; rail.position.y = 10.22; tg.add(rail);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 6), ironMat);
          post.position.set(Math.cos(a) * 1.78, 9.95, Math.sin(a) * 1.78); tg.add(post);
        }
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, 1.75, 16), glassMat); glass.position.y = 10.55; tg.add(glass);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.75, 6), ironMat);
          bar.position.set(Math.cos(a) * 1.22, 10.55, Math.sin(a) * 1.22); tg.add(bar);
        }
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.36, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), roofMat); dome.position.y = 11.4; dome.castShadow = true; tg.add(dome);
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.09, 1.4, 8), ironMat); spire.position.y = 13.2; tg.add(spire);
        const beaconMat = new THREE.MeshStandardMaterial({ color: 0x555555, emissive: 0x000000, emissiveIntensity: 2.0 });
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 1), beaconMat); beacon.position.y = 10.55; tg.add(beacon);
        const beam = new THREE.Group();
        beam.position.set(0, 10.55, 0);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
        const beamConeL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 2.6, 24, 14, 1, true), beamMat);
        beamConeL.rotation.z = Math.PI / 2; beamConeL.position.set(12.2, 0, 0); beam.add(beamConeL);
        const beamConeR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 2.6, 24, 14, 1, true), beamMat);
        beamConeR.rotation.z = -Math.PI / 2; beamConeR.position.set(-12.2, 0, 0); beam.add(beamConeR);
        beam.visible = false; tg.add(beam);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(15.2, 16.0, 40),
          new THREE.MeshBasicMaterial({ color: 0xeab308, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false })
        );
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.25; ring.visible = false; tg.add(ring);
        const light = new THREE.PointLight(0xeab308, 0, preset.lightDist); light.position.y = 10.6; tg.add(light);
        return { tg, beaconMat, beam, ring, light };
      }

      function createDetailedPine(sc, bioId) {
        const g = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.34 * sc, 2.6 * sc, 9), trunkMat);
        trunk.position.y = 1.3 * sc; trunk.castShadow = true; trunk.receiveShadow = true; g.add(trunk);
        [
          { y: 2.3, r: 1.75, h: 2.4, tilt: 0.05 }, { y: 3.5, r: 1.42, h: 2.1, tilt: -0.04 },
          { y: 4.55, r: 1.05, h: 1.85, tilt: 0.06 }, { y: 5.45, r: 0.65, h: 1.45, tilt: -0.03 }
        ].forEach((l, i) => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(l.r * sc, l.h * sc, 9), leafMats[bioId]);
          cone.position.set(Math.sin(i * 2) * 0.08 * sc, l.y * sc, Math.cos(i * 2) * 0.08 * sc);
          cone.rotation.z = l.tilt; cone.rotation.y = i * 0.9; cone.castShadow = true; cone.receiveShadow = true; g.add(cone);
        });
        return g;
      }

      const cloudMat = new THREE.MeshBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.55 });
      const clouds = [];
      for (let i = 0; i < 12; i++) {
        const g = new THREE.Group();
        for (let j = 0; j < 3; j++) {
          const p = new THREE.Mesh(new THREE.SphereGeometry(4.5 + (j === 1 ? 2.2 : 0), 8, 6), cloudMat);
          p.scale.set(1.6, 0.38, 1.0); p.position.set((j - 1) * 5.6, j === 1 ? 0.7 : 0, 0); g.add(p);
        }
        g.position.set((Math.random() - 0.5) * 240, 46 + Math.random() * 18, (Math.random() - 0.5) * 240);
        scene.add(g); clouds.push(g);
      }
      const TRAIL_N = 64, trailPos = new Float32Array(TRAIL_N * 3);
      const trailGeo = new THREE.BufferGeometry(); trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
      const trailPoints = new THREE.Points(trailGeo, new THREE.PointsMaterial({ color: 0xfde68a, size: 0.28, transparent: true, opacity: 0.65 }));
      scene.add(trailPoints);
      let trailIdx = 0;

      const CHUNK_SIZE = 46, activeChunks = new Map();
      const dummy = new THREE.Object3D();
      const chunkKey = (cx, cz) => `${cx},${cz}`;
      const hasTowerInChunk = (cx, cz) => !(cx === 0 && cz === 0) && hash2(cx, cz, 777) > 0.72;
      const flowerGeo = new THREE.DodecahedronGeometry(0.11, 0);

      function setTowerVisual(tower, active) {
        tower.active = active;
        tower.beaconMat.color.setHex(active ? 0xffe08a : 0x555555);
        tower.beaconMat.emissive.setHex(active ? 0xeab308 : 0x000000);
        tower.light.intensity = active ? 2.8 : 0;
        tower.light.distance = preset.lightDist;
        tower.ring.visible = active; tower.beam.visible = active;
      }

      function buildChunk(cx, cz) {
        const key = chunkKey(cx, cz);
        const group = new THREE.Group();
        const originX = cx * CHUNK_SIZE, originZ = cz * CHUNK_SIZE;
        const colliders = [], relics = [], disposables = [];

        const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, preset.segs, preset.segs);
        geo.rotateX(-Math.PI / 2); disposables.push(geo);
        const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3);
        const cLow = new THREE.Color(), cMid = new THREE.Color(), cHigh = new THREE.Color(), cTmp = new THREE.Color();
        for (let i = 0; i < pos.count; i++) {
          const wx = pos.getX(i) + originX, wz = pos.getZ(i) + originZ, wy = heightAt(wx, wz);
          pos.setY(i, wy);
          const bio = getBiomeAt(wx, wz);
          cLow.setHex(bio.low); cMid.setHex(bio.mid); cHigh.setHex(bio.high);
          if (wy < 1.0) cTmp.copy(cLow); else if (wy < 7.5) cTmp.copy(cLow).lerp(cMid, (wy - 1.0) / 6.5); else cTmp.copy(cMid).lerp(cHigh, Math.min(1, (wy - 7.5) / 10));
          colors[i * 3] = cTmp.r; colors[i * 3 + 1] = cTmp.g; colors[i * 3 + 2] = cTmp.b;
        }
        geo.setAttribute("color", new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
        const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }); disposables.push(terrainMat);
        const terrain = new THREE.Mesh(geo, terrainMat); terrain.position.set(originX, 0, originZ); terrain.receiveShadow = preset.shadows; group.add(terrain);

        const bioCenter = getBiomeAt(originX, originZ);
        const gMat = makeGrassMat(bioCenter.grass); disposables.push(gMat);
        const grassInst = new THREE.InstancedMesh(grassGeo, gMat, preset.grass);
        for (let i = 0; i < preset.grass; i++) {
          const gx = originX + (hash2(cx * 53 + i, cz, 601) - 0.5) * (CHUNK_SIZE - 2);
          const gz = originZ + (hash2(cx, cz * 59 + i, 602) - 0.5) * (CHUNK_SIZE - 2);
          const sc = 0.7 + hash2(cx + i, cz + i, 603) * 0.9;
          dummy.position.set(gx, heightAt(gx, gz) - 0.12, gz);
          dummy.rotation.set(0, hash2(cx - i, cz + i, 604) * Math.PI, (hash2(cx, cz, 605) - 0.5) * 0.25);
          dummy.scale.set(sc, sc * 1.15, sc); dummy.updateMatrix(); grassInst.setMatrixAt(i, dummy.matrix);
        }
        grassInst.instanceMatrix.needsUpdate = true; group.add(grassInst);

        const flMat = new THREE.MeshBasicMaterial({ color: bioCenter.flower }); disposables.push(flMat);
        const flInst = new THREE.InstancedMesh(flowerGeo, flMat, preset.flowers);
        for (let i = 0; i < preset.flowers; i++) {
          const fx = originX + (hash2(cx * 29 + i, cz, 711) - 0.5) * (CHUNK_SIZE - 4);
          const fz = originZ + (hash2(cx, cz * 31 + i, 712) - 0.5) * (CHUNK_SIZE - 4);
          dummy.position.set(fx, heightAt(fx, fz) + 0.32, fz); dummy.scale.setScalar(1); dummy.updateMatrix(); flInst.setMatrixAt(i, dummy.matrix);
        }
        flInst.instanceMatrix.needsUpdate = true; group.add(flInst);

        let tower = null, tx = 0, tz = 0;
        if (hasTowerInChunk(cx, cz)) {
          tx = originX + (hash2(cx, cz, 12) - 0.5) * 18; tz = originZ + (hash2(cx, cz, 34) - 0.5) * 18;
          const ty = heightAt(tx, tz), lh = createDetailedLighthouse();
          lh.tg.position.set(tx, ty, tz); group.add(lh.tg);
          colliders.push({ type: "cyl", x: tx, z: tz, r: 2.45, topY: ty + 1.3 });
          tower = { key, cx, cz, x: tx, z: tz, y: ty, beaconMat: lh.beaconMat, light: lh.light, beam: lh.beam, ring: lh.ring, active: false };
          setTowerVisual(tower, activatedSet.has(key));
        }

        for (let i = 0; i < 2; i++) {
          const rKey = `${key}:r${i}`;
          if (relicSet.has(rKey)) continue;
          const rx = originX + (hash2(cx + i * 7, cz, 888) - 0.5) * (CHUNK_SIZE - 8);
          const rz = originZ + (hash2(cx, cz + i * 9, 999) - 0.5) * (CHUNK_SIZE - 8);
          if (Math.hypot(rx, rz) < 5) continue;
          const ry = heightAt(rx, rz) + 1.1;
          const meshR = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), relicMat); meshR.position.set(rx, ry, rz); group.add(meshR);
          relics.push({ key: rKey, x: rx, z: rz, y: ry, mesh: meshR, collected: false });
        }

        for (let i = 0; i < 7; i++) {
          const rx = originX + (hash2(cx * 31 + i, cz, 101) - 0.5) * (CHUNK_SIZE - 5);
          const rz = originZ + (hash2(cx, cz * 37 + i, 202) - 0.5) * (CHUNK_SIZE - 5);
          if (Math.hypot(rx, rz) < 6 || (tower && Math.hypot(rx - tx, rz - tz) < 6.5)) continue;
          const ry = heightAt(rx, rz);
          if (hash2(cx + i, cz - i, 303) > 0.25) {
            const sc = 0.8 + hash2(cx - i, cz + i, 404) * 0.7;
            const tree = createDetailedPine(sc, getBiomeAt(rx, rz).id); tree.position.set(rx, ry, rz); group.add(tree);
            colliders.push({ type: "cyl", x: rx, z: rz, r: 0.28 * sc, topY: ry + 2.6 * sc });
          } else {
            const sc = 0.8 + hash2(cx + i, cz + i, 505) * 1.15;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sc, 1), rockMat);
            rock.scale.set(1.3, 0.72, 1.0); rock.position.set(rx, ry + sc * 0.25, rz);
            rock.castShadow = preset.shadows; rock.receiveShadow = preset.shadows; group.add(rock);
            colliders.push({ type: "ellipsoid", x: rx, z: rz, rx: sc * 1.15, rz: sc * 0.92, topY: ry + sc * 0.95 });
          }
        }
        // Estruturas aleatórias por chunk (arco de pedra, acampamento, torre de retransmissão)
        const sRoll = hash2(cx, cz, 1337);
        const sx = originX + (hash2(cx, cz, 1338) - 0.5) * (CHUNK_SIZE - 16);
        const sz = originZ + (hash2(cx, cz, 1339) - 0.5) * (CHUNK_SIZE - 16);
        if (Math.hypot(sx, sz) > 22 && (!tower || Math.hypot(sx - tx, sz - tz) > 12)) {
          const sy = heightAt(sx, sz);
          const stGroup = new THREE.Group();
          stGroup.position.set(sx, sy, sz);
          stGroup.rotation.y = hash2(cx, cz, 1340) * Math.PI * 2;
          if (sRoll > 0.72) {
            // Arco de pedra em ruínas
            const pL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.2, 0.9), stoneMat); pL.position.set(-2.1, 2.0, 0); pL.castShadow = preset.shadows; stGroup.add(pL);
            const pR = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.5, 0.9), stoneMat); pR.position.set(2.1, 1.65, 0); pR.castShadow = preset.shadows; stGroup.add(pR);
            const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.75, 1.05), stoneMat); lintel.position.set(0, 4.1, 0); lintel.rotation.z = -0.06; lintel.castShadow = preset.shadows; stGroup.add(lintel);
            const rotY = stGroup.rotation.y, cosR = Math.cos(rotY), sinR = Math.sin(rotY);
            const lpX = sx + (-2.1) * cosR, lpZ = sz - (-2.1) * sinR;
            const rpX = sx + (2.1) * cosR, rpZ = sz - (2.1) * sinR;
            colliders.push({ type: "cyl", x: lpX, z: lpZ, r: 0.65, topY: sy + 4.2 });
            colliders.push({ type: "cyl", x: rpX, z: rpZ, r: 0.65, topY: sy + 3.6 });
          } else if (sRoll > 0.44) {
            // Acampamento de campo (barraca + fogueira)
            const tent = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 4), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 }));
            tent.position.set(-1.6, 1.05, 0); tent.rotation.y = Math.PI / 4; tent.castShadow = preset.shadows; stGroup.add(tent);
            const fireRing = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.12, 6, 12), stoneMat);
            fireRing.rotation.x = Math.PI / 2; fireRing.position.set(1.6, 0.15, 0.4); stGroup.add(fireRing);
            const ember = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
            ember.position.set(1.6, 0.45, 0.4); stGroup.add(ember);
            const rotY = stGroup.rotation.y, cosR = Math.cos(rotY), sinR = Math.sin(rotY);
            const txP = sx + (-1.6) * cosR, tzP = sz - (-1.6) * sinR;
            colliders.push({ type: "cyl", x: txP, z: tzP, r: 1.35, topY: sy + 2.1 });
          } else if (sRoll > 0.22) {
            // Marco / antena de retransmissão da serra
            const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 7.2, 8), ironMat); mast.position.y = 3.6; mast.castShadow = preset.shadows; stGroup.add(mast);
            const dish = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.14), chromeMat); dish.position.set(0, 6.4, 0.2); dish.rotation.x = -0.25; stGroup.add(dish);
            const led = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0x5eead4 })); led.position.set(0, 7.3, 0); stGroup.add(led);
            colliders.push({ type: "cyl", x: sx, z: sz, r: 0.35, topY: sy + 7.2 });
          }
          group.add(stGroup);
        }

        scene.add(group);
        activeChunks.set(key, { group, disposables, colliders, tower, relics });
      }

      function removeChunk(key) {
        const ch = activeChunks.get(key); if (!ch) return;
        scene.remove(ch.group);
        ch.disposables.forEach(d => d.dispose && d.dispose());
        activeChunks.delete(key);
      }
      let lastCX = null, lastCZ = null;
      function updateChunks(px, pz) {
        const cx = Math.floor((px + CHUNK_SIZE / 2) / CHUNK_SIZE), cz = Math.floor((pz + CHUNK_SIZE / 2) / CHUNK_SIZE);
        if (cx === lastCX && cz === lastCZ) return;
        lastCX = cx; lastCZ = cz;
        const needed = new Set();
        for (let dz = -preset.viewRadius; dz <= preset.viewRadius; dz++) {
          for (let dx = -preset.viewRadius; dx <= preset.viewRadius; dx++) {
            const k = chunkKey(cx + dx, cz + dz); needed.add(k); if (!activeChunks.has(k)) buildChunk(cx + dx, cz + dz);
          }
        }
        for (const k of Array.from(activeChunks.keys())) if (!needed.has(k)) removeChunk(k);
      }

      function applyQualityPreset(qKey) {
        if (!QUALITY_PRESETS[qKey]) return;
        save.quality = qKey; preset = QUALITY_PRESETS[qKey];
        renderer.setPixelRatio(Math.min(devicePixelRatio, preset.dpr));
        renderer.shadowMap.enabled = preset.shadows;
        sunLight.castShadow = preset.shadows;
        sunLight.shadow.mapSize.set(preset.shadowMap, preset.shadowMap);
        if (sunLight.shadow.map) { sunLight.shadow.map.dispose(); sunLight.shadow.map = null; }
        scene.fog.density = preset.fog;
        camera.far = preset.far; camera.updateProjectionMatrix();
        trailPoints.visible = qKey !== "low";
        for (const k of Array.from(activeChunks.keys())) removeChunk(k);
        lastCX = null; lastCZ = null;
        persistSave();
      }

      // =========================================================
      // MODELOS DE VEÍCULOS E BONECO ARTICULADO
      // =========================================================
      const playerMesh = new THREE.Group(), tiltGroup = new THREE.Group();
      playerMesh.add(tiltGroup);

      const tireMat = new THREE.MeshStandardMaterial({ color: 0x161b1f, roughness: 0.9 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.35, metalness: 0.85 });

      function addTube(parent, p1, p2, r, mat) {
        const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2), dir = new THREE.Vector3().subVectors(v2, v1);
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 8), mat);
        mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        mesh.castShadow = true; parent.add(mesh);
      }

      const bikeModel = new THREE.Group(), bikeFrameMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.34, metalness: 0.55 });
      function makeBikeWheel() {
        const wg = new THREE.Group();
        const tire = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.075, 10, 22), tireMat); tire.rotation.y = Math.PI / 2; tire.castShadow = true; wg.add(tire);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.024, 6, 20), rimMat); rim.rotation.y = Math.PI / 2; wg.add(rim);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.14, 10), ironMat); hub.rotation.z = Math.PI / 2; wg.add(hub);
        for (let s = 0; s < 6; s++) { const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.62, 4), chromeMat); spoke.rotation.x = (s / 6) * Math.PI; wg.add(spoke); }
        return wg;
      }
      const wFront = makeBikeWheel(); wFront.position.set(0, 0.43, 0.72); bikeModel.add(wFront);
      const wBack = makeBikeWheel(); wBack.position.set(0, 0.43, -0.72); bikeModel.add(wBack);
      addTube(bikeModel, [0, 0.48, -0.05], [0, 0.94, -0.22], 0.036, bikeFrameMat);
      addTube(bikeModel, [0, 0.94, -0.22], [0, 0.96, 0.46], 0.036, bikeFrameMat);
      addTube(bikeModel, [0, 0.48, -0.05], [0, 0.90, 0.48], 0.04, bikeFrameMat);
      addTube(bikeModel, [0, 0.48, -0.05], [-0.07, 0.43, -0.72], 0.026, bikeFrameMat);
      addTube(bikeModel, [0, 0.48, -0.05], [0.07, 0.43, -0.72], 0.026, bikeFrameMat);
      addTube(bikeModel, [0, 0.92, -0.22], [-0.07, 0.43, -0.72], 0.024, bikeFrameMat);
      addTube(bikeModel, [0, 0.92, -0.22], [0.07, 0.43, -0.72], 0.024, bikeFrameMat);
      addTube(bikeModel, [0, 1.08, 0.44], [-0.08, 0.43, 0.72], 0.03, chromeMat);
      addTube(bikeModel, [0, 1.08, 0.44], [0.08, 0.43, 0.72], 0.03, chromeMat);
      addTube(bikeModel, [-0.46, 1.12, 0.42], [0.46, 1.12, 0.42], 0.026, ironMat);
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.34), ironMat); saddle.position.set(0, 1.02, -0.24); bikeModel.add(saddle);
      const crankGroup = new THREE.Group(); crankGroup.position.set(0, 0.48, -0.05);
      const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.02, 14), chromeMat); chainring.rotation.z = Math.PI / 2; crankGroup.add(chainring);
      bikeModel.add(crankGroup); bikeModel.visible = false; tiltGroup.add(bikeModel);

      const buggyModel = new THREE.Group(), buggyBodyMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.4, metalness: 0.35 });
      const bFloor = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 2.48), ironMat); bFloor.position.y = 0.54; bFloor.castShadow = true; buggyModel.add(bFloor);
      const bNose = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.34, 0.96), buggyBodyMat); bNose.position.set(0, 0.76, 0.76); bNose.rotation.x = 0.16; bNose.castShadow = true; buggyModel.add(bNose);
      const bRear = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.38, 0.72), buggyBodyMat); bRear.position.set(0, 0.78, -0.88); bRear.castShadow = true; buggyModel.add(bRear);
      [[-0.66, 0.66, 0.3], [0.66, 0.66, 0.3]].forEach(p => {
        addTube(buggyModel, p, [p[0] * 0.85, 1.48, -0.05], 0.038, ironMat);
        addTube(buggyModel, [p[0] * 0.85, 1.48, -0.05], [p[0] * 0.85, 1.48, -0.78], 0.038, ironMat);
        addTube(buggyModel, [p[0] * 0.85, 1.48, -0.78], [p[0], 0.85, -1.15], 0.038, ironMat);
      });
      addTube(buggyModel, [-0.56, 1.48, -0.05], [0.56, 1.48, -0.05], 0.036, ironMat);
      addTube(buggyModel, [-0.56, 1.48, -0.78], [0.56, 1.48, -0.78], 0.036, ironMat);
      [0].forEach(sx => { const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.44), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })); seat.position.set(sx, 0.86, -0.26); buggyModel.add(seat); });
      const steer = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 16), ironMat); steer.position.set(0, 1.06, 0.34); steer.rotation.x = -0.65; buggyModel.add(steer);
      const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      [-0.46, 0.46].forEach(lx => { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12), lampMat); hl.rotation.x = Math.PI / 2; hl.position.set(lx, 0.72, 1.25); buggyModel.add(hl); });
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.07, 0.08), lampMat); ledBar.position.set(0, 1.53, -0.04); buggyModel.add(ledBar);
      const buggyWheels = [[-0.92, 0.42, 0.88], [0.92, 0.42, 0.88], [-0.92, 0.42, -0.88], [0.92, 0.42, -0.88]].map(p => {
        addTube(buggyModel, [p[0] * 0.45, 0.58, p[2]], [p[0] * 0.85, p[1], p[2]], 0.035, chromeMat);
        const wg = new THREE.Group(); wg.position.set(...p);
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.36, 16), tireMat); t.rotation.z = Math.PI / 2; t.castShadow = true; wg.add(t);
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.38, 12), rimMat); r.rotation.z = Math.PI / 2; wg.add(r);
        buggyModel.add(wg); return wg;
      });
      buggyModel.visible = false; tiltGroup.add(buggyModel);

      const boardModel = new THREE.Group();
      const boardShell = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 2.2), new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.28, metalness: 0.6 })); boardShell.position.y = 0.3; boardShell.castShadow = true; boardModel.add(boardShell);
      const boardNose = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.55, 4), new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.3, metalness: 0.6 })); boardNose.rotation.x = Math.PI / 2; boardNose.rotation.y = Math.PI / 4; boardNose.scale.set(1.35, 1, 0.22); boardNose.position.set(0, 0.3, 1.32); boardModel.add(boardNose);
      [-0.48, 0.48].forEach(fx => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.72), chromeMat); fin.position.set(fx, 0.31, -0.52); fin.rotation.z = fx > 0 ? 0.28 : -0.28; boardModel.add(fin);
        const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.28, 10), new THREE.MeshBasicMaterial({ color: 0x5eead4 })); thruster.rotation.x = Math.PI / 2; thruster.position.set(fx * 0.55, 0.29, -1.14); boardModel.add(thruster);
      });
      const bGlow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, 1.85), new THREE.MeshBasicMaterial({ color: 0x5eead4 })); bGlow.position.y = 0.23; boardModel.add(bGlow);
      boardModel.visible = false; tiltGroup.add(boardModel);

      const avatar = new THREE.Group();
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6be9e, roughness: 0.52, flatShading: true });
      const bootMat = new THREE.MeshStandardMaterial({ color: 0x1f2428, roughness: 0.75, flatShading: true });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x243442, roughness: 0.78, flatShading: true });
      const jacketMat = new THREE.MeshStandardMaterial({ color: 0x274c56, roughness: 0.58, flatShading: true });
      const accentMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65, flatShading: true });
      const visorMat = new THREE.MeshStandardMaterial({ color: 0x5eead4, emissive: 0x0d9488, emissiveIntensity: 0.55, roughness: 0.2, flatShading: true });
      const hairMaleMat = new THREE.MeshStandardMaterial({ color: 0x261c16, roughness: 0.8, flatShading: true });
      const hairFemMat = new THREE.MeshStandardMaterial({ color: 0x5a2d1d, roughness: 0.72, flatShading: true });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x11161a });

      const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.22, 12), pantsMat); pelvis.position.y = 0.84; pelvis.castShadow = true; avatar.add(pelvis);

      function makeLeg(sideX) {
        const hip = new THREE.Group(); hip.position.set(sideX, 0.82, 0);
        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.4, 10), pantsMat); thigh.position.y = -0.2; thigh.castShadow = true; hip.add(thigh);
        const knee = new THREE.Group(); knee.position.y = -0.4;
        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.36, 10), pantsMat); shin.position.y = -0.18; shin.castShadow = true; knee.add(shin);
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.26), bootMat); boot.position.set(0, -0.36, 0.045); boot.castShadow = true; knee.add(boot);
        hip.add(knee); avatar.add(hip); return { hip, knee };
      }
      const leftLeg = makeLeg(-0.125), rightLeg = makeLeg(0.125);

      const torsoGroup = new THREE.Group();
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.54, 6), jacketMat); chest.position.y = 1.22; chest.castShadow = true; torsoGroup.add(chest);
      const chestZip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 0.04), accentMat); chestZip.position.set(0, 1.22, 0.215); torsoGroup.add(chestZip);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.07, 14), bootMat); belt.position.y = 0.94; torsoGroup.add(belt);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 14), accentMat); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.48; torsoGroup.add(scarf);
      const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.04), accentMat); scarfTail.position.set(0.11, 1.36, -0.22); scarfTail.rotation.x = 0.2; torsoGroup.add(scarfTail);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.15), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 })); pack.position.set(0, 1.24, -0.19); pack.castShadow = true; torsoGroup.add(pack);
      const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.9 })); bedroll.rotation.z = Math.PI / 2; bedroll.position.set(0, 1.45, -0.19); torsoGroup.add(bedroll);
      avatar.add(torsoGroup);

      function makeArm(sideX) {
        const shoulder = new THREE.Group(); shoulder.position.set(sideX, 1.43, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), jacketMat); shoulder.add(cap);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.3, 10), jacketMat); upper.position.y = -0.15; upper.castShadow = true; shoulder.add(upper);
        const elbow = new THREE.Group(); elbow.position.y = -0.3;
        const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.28, 10), skinMat); fore.position.y = -0.14; fore.castShadow = true; elbow.add(fore);
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), skinMat); hand.position.y = -0.29; elbow.add(hand);
        shoulder.add(elbow); torsoGroup.add(shoulder); return { shoulder, elbow };
      }
      const leftArm = makeArm(-0.32), rightArm = makeArm(0.32);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), skinMat); neck.position.y = 1.54; torsoGroup.add(neck);
      const headGroup = new THREE.Group(); headGroup.position.y = 1.74;
      const cranium = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), skinMat); cranium.scale.set(0.94, 1.05, 0.98); cranium.castShadow = true; headGroup.add(cranium);
      // Acessórios bem encaixados no rosto/cabeça
      const glassesGroup = new THREE.Group();
      const gBridge = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.02), ironMat); gBridge.position.set(0, 0.018, 0.205); glassesGroup.add(gBridge);
      [-0.072, 0.072].forEach(gx => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.068, 0.024), ironMat); frame.position.set(gx, 0.018, 0.202); glassesGroup.add(frame);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.052, 0.028), new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, roughness: 0.1, metalness: 0.5 })); lens.position.set(gx, 0.018, 0.203); glassesGroup.add(lens);
      });
      glassesGroup.visible = false; headGroup.add(glassesGroup);

      const hatGroup = new THREE.Group();
      const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.035, 16), bootMat); hatBrim.position.y = 0.125; hatBrim.castShadow = true; hatGroup.add(hatBrim);
      const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.16, 12), bootMat); hatCrown.position.y = 0.21; hatCrown.castShadow = true; hatGroup.add(hatCrown);
      const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.218, 0.04, 12), accentMat); hatBand.position.y = 0.155; hatGroup.add(hatBand);
      hatGroup.visible = false; headGroup.add(hatGroup);
      [-0.072, 0.072].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat); eye.position.set(ex, 0.015, 0.19); headGroup.add(eye);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.014, 0.02), hairMaleMat); brow.position.set(ex, 0.052, 0.192); headGroup.add(brow);
      });
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 6), skinMat); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.015, 0.215); headGroup.add(nose);

      const maleHair = new THREE.Group();
      const hairCapM = new THREE.Mesh(new THREE.SphereGeometry(0.218, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMaleMat); hairCapM.rotation.x = -0.22; hairCapM.position.y = 0.02; maleHair.add(hairCapM);
      const fringeM = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.1), hairMaleMat); fringeM.position.set(0, 0.12, 0.15); fringeM.rotation.x = 0.25; maleHair.add(fringeM);
      headGroup.add(maleHair);

      const femaleHair = new THREE.Group();
      const hairCapF = new THREE.Mesh(new THREE.SphereGeometry(0.222, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.65), hairFemMat); hairCapF.rotation.x = -0.18; hairCapF.position.y = 0.02; femaleHair.add(hairCapF);
      const ponyTail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.44, 10), hairFemMat); ponyTail.position.set(0, -0.08, -0.24); ponyTail.rotation.x = -2.75; femaleHair.add(ponyTail);
      const hairBand = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 12), accentMat); hairBand.position.set(0, 0.06, -0.2); hairBand.rotation.x = 0.4; femaleHair.add(hairBand);
      headGroup.add(femaleHair);
      torsoGroup.add(headGroup);

      const gliderWing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.07, 0.95), new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.5 }));
      gliderWing.position.set(0, 2.25, -0.1); gliderWing.visible = false; avatar.add(gliderWing);
      tiltGroup.add(avatar); scene.add(playerMesh);

      function applyGenderVisual(g) {
        save.gender = g === "female" ? "female" : "male";
        const isFem = save.gender === "female";
        maleHair.visible = !isFem; femaleHair.visible = isFem;
        chest.scale.set(isFem ? 0.88 : 1.05, 1.0, isFem ? 0.85 : 0.95);
        pelvis.scale.set(isFem ? 1.06 : 0.96, 1.0, 1.0);
        jacketMat.color.setHex(save.jacketColor);
        hairMaleMat.color.setHex(save.hairColor);
        hairFemMat.color.setHex(save.hairColor);
        glassesGroup.visible = save.accessory === "glasses";
        hatGroup.visible = save.accessory === "hat";
        leftArm.shoulder.position.x = isFem ? -0.27 : -0.32; rightArm.shoulder.position.x = isFem ? 0.27 : 0.32;
        document.getElementById("optMale").classList.toggle("selected", !isFem);
        document.getElementById("optFemale").classList.toggle("selected", isFem);
        persistSave();
      }
      applyGenderVisual(save.gender);

      const VEHICLES = {
        foot:  { label: "A pé",    speed: 8.4,  jump: 9.2,  yOff: 0.0 },
        bike:  { label: "Bike",    speed: 13.8, jump: 9.6,  yOff: 0.38 },
        buggy: { label: "Buggy",   speed: 17.8, jump: 8.4,  yOff: 0.25 },
        board: { label: "Prancha", speed: 21.4, jump: 11.5, yOff: 0.34 }
      };
      const player = {
        x: save.player.x, z: save.player.z, y: heightAt(save.player.x, save.player.z),
        vx: 0, vz: 0, vy: 0, radius: 0.55, grounded: true, coyoteTimer: 0, jumpBuffer: 0,
        facing: 0, vehicle: save.vehicle || "foot", gliding: false, bankAngle: 0, pitchAngle: 0
      };
      function applyVehicleVisual() {
        bikeModel.visible = player.vehicle === "bike";
        buggyModel.visible = player.vehicle === "buggy";
        boardModel.visible = player.vehicle === "board";
        avatar.position.z = player.vehicle === "buggy" ? -0.26 : (player.vehicle === "bike" ? -0.22 : 0);
        const btnV = document.getElementById("btnVehicle");
        btnV.textContent = player.vehicle === "foot" ? "VEÍCULO" : VEHICLES[player.vehicle].label.toUpperCase();
        btnV.classList.toggle("active", player.vehicle !== "foot");
      }
      applyVehicleVisual();
      updateChunks(player.x, player.z);

      // =========================================================
      // UI, QUALIDADE E CONTROLES
      // =========================================================
      let gameStarted = false;
      const startScreen = document.getElementById("startScreen");
      document.getElementById("optMale").onclick = () => { applyGenderVisual("male"); sfx.init(); };
      document.getElementById("optFemale").onclick = () => { applyGenderVisual("female"); sfx.init(); };
      const JACKET_COLORS = [0x274c56, 0x6d3b47, 0xb45309, 0x1e3a5f, 0x2f5233];
      const HAIR_COLORS = [0x261c16, 0x5a2d1d, 0x854d0e, 0x1f2937, 0xd6d3d1];
      function buildSwatchRow(id, colors, activeVal, onPick) {
        const el = document.getElementById(id); if (!el) return; el.innerHTML = "";
        colors.forEach(hex => {
          const btn = document.createElement("button"); btn.type = "button";
          btn.style.cssText = `width:26px;height:26px;border-radius:50%;cursor:pointer;background:#${hex.toString(16).padStart(6,"0")};border:2px solid ${hex === activeVal ? "#eab308" : "rgba(243,239,230,0.22)"};`;
          btn.onclick = () => { onPick(hex); applyGenderVisual(save.gender); buildSwatchRow(id, colors, hex, onPick); };
          el.appendChild(btn);
        });
      }
      buildSwatchRow("jacketSwatches", JACKET_COLORS, save.jacketColor, v => { save.jacketColor = v; });
      buildSwatchRow("hairSwatches", HAIR_COLORS, save.hairColor, v => { save.hairColor = v; });
      function syncAccButtons() {
        document.querySelectorAll(".accBtn").forEach(b => b.classList.toggle("active", b.dataset.acc === save.accessory));
      }
      document.querySelectorAll(".accBtn").forEach(b => {
        b.onclick = () => { save.accessory = b.dataset.acc; syncAccButtons(); applyGenderVisual(save.gender); };
      });
      syncAccButtons();

      document.getElementById("btnStartGame").onclick = () => { sfx.init(); lofiRadio.playCurrent(false); gameStarted = true; document.body.classList.remove("menu-open"); startScreen.classList.add("hidden"); };
      document.getElementById("btnMenu").onclick = () => { gameStarted = false; document.body.classList.add("menu-open"); startScreen.classList.remove("hidden"); };

      const towerCountEl = document.getElementById("towerCount"), energyValEl = document.getElementById("energyVal"), distValEl = document.getElementById("distVal"), biomeTagEl = document.getElementById("biomeTag");
      const compassArrowEl = document.getElementById("compassArrow"), compassTextEl = document.getElementById("compassText"), beaconTagEl = document.getElementById("beaconTag"), toastEl = document.getElementById("toast");
      const btnGlide = document.getElementById("btnGlide"), btnInteract = document.getElementById("btnInteract"), shopModal = document.getElementById("shopModal"), shopEnergyEl = document.getElementById("shopEnergy"), shopListEl = document.getElementById("shopList");
      let toastTimer = null;
      const showToast = (m) => { toastEl.textContent = m; toastEl.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600); };

      function syncQualityButtons() {
        document.querySelectorAll(".qBtn[data-q]").forEach(b => b.classList.toggle("active", b.dataset.q === save.quality));
      }
      document.querySelectorAll(".qBtn[data-q]").forEach(b => {
        b.onclick = () => {
          const q = b.dataset.q;
          if (!QUALITY_PRESETS[q]) return;
          applyQualityPreset(q);
          syncQualityButtons();
          updateChunks(player.x, player.z);
          showToast(`Gráfico: ${QUALITY_PRESETS[q].label}`);
        };
      });

      function setVehicle(t) { if (t !== "foot" && !save.unlocked[t]) return; player.vehicle = t; save.vehicle = t; persistSave(); applyVehicleVisual(); showToast(`Modo: ${VEHICLES[t].label}`); }
      function cycleVehicle() { const o = ["foot", "bike", "buggy", "board"].filter(v => v === "foot" || save.unlocked[v]); if (o.length <= 1) { showToast("Junte 30 ⚡ para desbloquear a Bike!"); return; } setVehicle(o[(o.indexOf(player.vehicle) + 1) % o.length]); }
      let shopTab = "equip";
      function refreshUI() {
        towerCountEl.textContent = String(activatedSet.size); energyValEl.textContent = String(save.energy); shopEnergyEl.textContent = String(save.energy);
        btnGlide.classList.toggle("unlocked", save.unlocked.glider);
        syncQualityButtons();
        if (shopTab === "refs") { renderShopContent(); return; }
        refreshEquipList();
      }
      function refreshEquipList() {
        const items = [
          { title: "Bicicleta de Montanha", desc: "Quadro triangular, suspensão e pedivela", key: "bike", cost: 30 },
          { title: "Buggy 4x4 de Serra", desc: "Gaiola tubular, faróis LED e motor ronco", key: "buggy", cost: 75 },
          { title: "Prancha Aeroespacial", desc: "Propulsores de plasma e alta velocidade", key: "board", cost: 130 },
          { title: "Planador Térmico", desc: "Segure PLANAR no ar", key: "glider", cost: 60 }
        ];
        shopListEl.innerHTML = "";
        items.forEach(it => {
          const row = document.createElement("div"); row.className = "upgRow";
          row.innerHTML = `<div class="upgInfo"><strong>${it.title}</strong><span>${it.desc}</span></div>`;
          const btn = document.createElement("button"); btn.className = "buyBtn";
          if (save.unlocked[it.key]) {
            if (it.key === "glider") { btn.textContent = "ATIVO"; btn.disabled = true; }
            else { btn.textContent = player.vehicle === it.key ? "EQUIPADO" : "USAR"; btn.classList.add("secondary"); btn.disabled = player.vehicle === it.key; btn.onclick = () => { setVehicle(it.key); refreshUI(); }; }
          } else {
            btn.textContent = `${it.cost} ⚡`; btn.disabled = save.energy < it.cost;
            btn.onclick = () => { if (save.energy < it.cost) return; save.energy -= it.cost; save.unlocked[it.key] = true; if (it.key !== "glider") setVehicle(it.key); persistSave(); refreshUI(); showToast(`${it.title} desbloqueado!`); };
          }
          row.appendChild(btn); shopListEl.appendChild(row);
        });
      }
      refreshUI();

      const MISSIONS = [
        { id: "first_steps", title: "Primeiros Passos", desc: "Alcance 120 m de distância da base.", rewardText: "Desbloqueia: Bike de Montanha", check: () => save.stats.maxDist >= 120, grant: () => { save.unlocked.bike = true; setVehicle("bike"); } },
        { id: "hop_master", title: "Salto na Serra", desc: "Realize 6 pulos durante a expedição.", rewardText: "Desbloqueia: Planador Térmico", check: () => save.stats.jumps >= 6, grant: () => { save.unlocked.glider = true; } },
        { id: "pedal_pro", title: "Trilha de Pedal", desc: "Percorra 250 m montado na Bike.", rewardText: "Desbloqueia: Buggy 4x4", check: () => save.stats.bikeMeters >= 250, grant: () => { save.unlocked.buggy = true; } },
        { id: "beacon_hunter", title: "Guardião dos Faróis", desc: "Ative 2 faróis na cordilheira.", rewardText: "Desbloqueia: Turbo de Missão (+18% vel.)", check: () => activatedSet.size >= 2, grant: () => { save.unlocked.turbo = true; } }
      ];
      const claimedMissions = new Set(save.missionsClaimed || []);
      const missionsModal = document.getElementById("missionsModal");
      const missionsListEl = document.getElementById("missionsList");
      function renderMissions() {
        missionsListEl.innerHTML = "";
        MISSIONS.forEach(m => {
          const done = m.check();
          const claimed = claimedMissions.has(m.id);
          const row = document.createElement("div"); row.className = "upgRow";
          row.innerHTML = `<div class="upgInfo"><strong>${m.title}</strong><span>${m.desc} · <em>${m.rewardText}</em></span></div>`;
          const btn = document.createElement("button"); btn.className = "buyBtn";
          if (claimed) { btn.textContent = "RESGATADA"; btn.disabled = true; }
          else if (done) {
            btn.textContent = "RESGATAR";
            btn.onclick = () => {
              claimedMissions.add(m.id); save.missionsClaimed = Array.from(claimedMissions);
              m.grant(); persistSave(); refreshUI(); renderMissions();
              showToast(`Missão concluída: ${m.title}!`);
            };
          } else { btn.textContent = "EM ANDAMENTO"; btn.disabled = true; }
          row.appendChild(btn); missionsListEl.appendChild(row);
        });
      }
      const btnMissionsEl = document.getElementById("btnMissions");
      if (btnMissionsEl && missionsModal) {
        btnMissionsEl.onclick = () => {
          if (typeof drawer !== "undefined" && drawer) drawer.style.display = "none";
          renderMissions();
          missionsModal.style.display = "flex";
          missionsModal.classList.add("open");
        };
      }
      const closeMissionsEl = document.getElementById("closeMissions");
      if (closeMissionsEl && missionsModal) {
        closeMissionsEl.onclick = () => {
          missionsModal.classList.remove("open");
          missionsModal.style.display = "none";
        };
      }

      document.getElementById("btnUpgrade").onclick = () => { refreshUI(); shopModal.classList.add("open"); };
      document.getElementById("closeShop").onclick = () => shopModal.classList.remove("open");
      document.getElementById("btnVehicle").addEventListener("pointerdown", e => { e.preventDefault(); sfx.init(); cycleVehicle(); });

      const joyBase = document.getElementById("joyBase"), joyKnob = document.getElementById("joyKnob"), lookZone = document.getElementById("lookZone");
      const joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 };
      const resetJoy = () => { joy.id = null; joy.x = 0; joy.y = 0; joyKnob.style.transform = "translate(0px,0px)"; };
      joyBase.addEventListener("pointerdown", e => { e.preventDefault(); sfx.init(); joyBase.setPointerCapture(e.pointerId); joy.id = e.pointerId; const r = joyBase.getBoundingClientRect(); joy.ox = r.left + r.width / 2; joy.oy = r.top + r.height / 2; });
      joyBase.addEventListener("pointermove", e => { if (e.pointerId !== joy.id) return; const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, cl = Math.min(Math.hypot(dx, dy), 40), ang = Math.atan2(dy, dx); const norm = cl <= 6 ? 0 : (cl - 6) / 34; const mx = Math.cos(ang) * cl, my = Math.sin(ang) * cl; joy.x = Math.cos(ang) * norm; joy.y = Math.sin(ang) * norm; joyKnob.style.transform = `translate(${mx}px,${my}px)`; });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => joyBase.addEventListener(ev, resetJoy));

      let camYaw = 0.45, camPitch = 0.36, camDist = 8.8;
      const look = { id: null, lx: 0, ly: 0 };
      lookZone.addEventListener("pointerdown", e => { if (look.id !== null) return; look.id = e.pointerId; look.lx = e.clientX; look.ly = e.clientY; lookZone.setPointerCapture(e.pointerId); });
      lookZone.addEventListener("pointermove", e => { if (e.pointerId !== look.id) return; camYaw -= (e.clientX - look.lx) * 0.0065; camPitch = Math.max(0.14, Math.min(1.1, camPitch + (e.clientY - look.ly) * 0.0055)); look.lx = e.clientX; look.ly = e.clientY; });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => lookZone.addEventListener(ev, () => { look.id = null; }));

      const keys = {}; let glideHeld = false;
      window.addEventListener("keydown", e => { keys[e.code] = true; if (e.code === "Space") player.jumpBuffer = 0.14; if (e.code === "KeyE") tryInteract(); if (e.code === "KeyV") cycleVehicle(); if (e.code.startsWith("Shift")) glideHeld = true; });
      window.addEventListener("keyup", e => { keys[e.code] = false; if (e.code.startsWith("Shift")) glideHeld = false; });
      window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; glideHeld = false; resetJoy(); });
      document.getElementById("btnJump").addEventListener("pointerdown", e => { e.preventDefault(); sfx.init(); player.jumpBuffer = 0.14; });
      btnGlide.addEventListener("pointerdown", e => { e.preventDefault(); glideHeld = true; });
      ["pointerup", "pointercancel"].forEach(ev => btnGlide.addEventListener(ev, () => { glideHeld = false; }));

      let nearestTower = null;
      function tryInteract() {
        if (!nearestTower || nearestTower.active) return;
        setTowerVisual(nearestTower, true); activatedSet.add(nearestTower.key);
        save.energy += 25; save.player.x = player.x; save.player.z = player.z; persistSave(); refreshUI();
        sfx.playBeacon(); showToast("Farol ativo! +25 ⚡ e zona de impulso");
      }
      btnInteract.addEventListener("pointerdown", e => { e.preventDefault(); sfx.init(); tryInteract(); });

      
      document.getElementById("btnExportSave")?.addEventListener("click", () => window.__meridianoExportSave());
      document.getElementById("inputImportSave")?.addEventListener("change", (e) => window.__meridianoImportSave(e.target.files[0]));

      document.getElementById("btnReset").onclick = () => {
        localStorage.removeItem(SAVE_KEY); activatedSet.clear(); relicSet.clear();
        save.energy = 0; save.player = { x: 0, z: 0 }; save.vehicle = "foot"; save.quality = "medium"; save.unlocked = cloneDefault().unlocked;
        player.x = 0; player.z = 0; player.y = heightAt(0, 0); player.vx = 0; player.vz = 0; player.vy = 0; player.vehicle = "foot";
        applyQualityPreset("medium"); applyVehicleVisual(); updateChunks(0, 0); refreshUI(); showToast("Save resetado.");
      };
      const drawer = document.getElementById("optionsDrawer");
      document.getElementById("btnOptionsDrawer").onclick = (e) => {
        e.stopPropagation();
        const open = drawer.style.display !== "flex";
        drawer.style.display = open ? "flex" : "none";
      };
      document.addEventListener("click", (e) => {
        if (drawer && !drawer.contains(e.target) && e.target.id !== "btnOptionsDrawer") {
          drawer.style.display = "none";
        }
      });
      const btnToggleCompact = document.getElementById("btnToggleMenuCompact");
      if (btnToggleCompact) {
        btnToggleCompact.onclick = () => {
          const isCompact = startScreen.classList.toggle("compact");
          btnToggleCompact.textContent = isCompact ? "Expandir" : "Retrair";
        };
      }
      const eqModal = document.getElementById("eqModal");
      const mixInit = save.audioMix || { master: 0.75, sfx: 0.75, music: 0.35, vehicle: 0.22 };
      const bindSlider = (id, valId, key) => {
        const el = document.getElementById(id), lbl = document.getElementById(valId);
        if (!el || !lbl) return;
        const pct = Math.round((mixInit[key] ?? 0.5) * 100);
        el.value = String(pct); lbl.textContent = pct + "%";
        el.oninput = () => {
          sfx.init();
          const p = Number(el.value);
          lbl.textContent = p + "%";
          sfx.applyMix({ [key]: p / 100 });
        };
      };
      bindSlider("eqMaster", "eqMasterVal", "master");
      bindSlider("eqSfx", "eqSfxVal", "sfx");
      bindSlider("eqMusic", "eqMusicVal", "music");
      bindSlider("eqVehicle", "eqVehicleVal", "vehicle");
      const radioModal = document.getElementById("radioModal");
      const radioStationListEl = document.getElementById("radioStationList");
      const radioNowPlayingEl = document.getElementById("radioNowPlaying");
      function renderRadioUI() {
        if (!radioStationListEl) return;
        const cur = lofiRadio.current();
        radioStationListEl.innerHTML = "";
        RADIO_STATIONS.forEach((st, idx) => {
          const row = document.createElement("div"); row.className = "upgRow";
          const active = idx === lofiRadio.stationIdx && lofiRadio.enabled && sfx.musicEnabled && sfx.enabled;
          row.innerHTML = `<div class="upgInfo"><strong>${st.name}${active ? " • " + lofiRadio.status : ""}</strong><span>${st.style} · <a href="${st.page}" target="_blank" rel="noopener" style="color:var(--cyan);">Abrir site</a></span></div>`;
          const btn = document.createElement("button"); btn.className = active ? "buyBtn secondary" : "buyBtn";
          btn.textContent = active ? "OUVINDO" : "SINTONIZAR";
          btn.onclick = () => lofiRadio.setStation(idx);
          row.appendChild(btn); radioStationListEl.appendChild(row);
        });
        if (radioNowPlayingEl) radioNowPlayingEl.innerHTML = `No ar: ${cur.name} (${lofiRadio.status}) · <a href="${cur.page}" target="_blank" rel="noopener" style="color:#fde047;">Link da estação</a>`;
      }
      document.getElementById("btnRadio").onclick = () => { sfx.init(); drawer.style.display = "none"; renderRadioUI(); radioModal.style.display = "flex"; };
      document.getElementById("closeRadio").onclick = () => { radioModal.style.display = "none"; };
      document.getElementById("btnRadioPrev").onclick = () => lofiRadio.setStation(lofiRadio.stationIdx - 1);
      document.getElementById("btnRadioNext").onclick = () => lofiRadio.setStation(lofiRadio.stationIdx + 1);

      document.getElementById("btnEq").onclick = () => { sfx.init(); drawer.style.display = "none"; eqModal.style.display = "flex"; };
      document.getElementById("closeEq").onclick = () => { eqModal.style.display = "none"; };
      document.getElementById("btnMusic").onclick = function () {
        sfx.init();
        const next = !sfx.musicEnabled;
        sfx.setMusicEnabled(next);
        if (next) lofiRadio.playCurrent(false); else lofiRadio.stop();
        this.textContent = next ? "Música: ON" : "Música: OFF";
      };
      document.getElementById("btnAudio").onclick = function () {
        const next = !sfx.enabled; sfx.setEnabled(next); this.textContent = next ? "Som: ON" : "Som: OFF";
      };

      const REPO_REFS = [
        ["dimforge/rapier.js", "Física 3D WASM & character controller"],
        ["pmndrs/cannon-es", "Raycast vehicle & atrito deslizante"],
        ["gkjohnson/three-mesh-bvh", "BVH raycast e colisão em malhas"],
        ["IceCreamYou/THREE.Terrain", "Terrenos procedurais e biomas"],
        ["jwagner/simplex-noise.js", "Ruído Simplex para relevo orgânico"],
        ["aframevr/aframe", "Padrões de cena e otimização mobile"],
        ["swift502/Sketchbook", "Terceira pessoa + veículos"],
        ["pmndrs/ecctrl", "Floating capsule controller"],
        ["yomotsu/camera-controls", "Câmera orbital touch com damping"],
        ["simondevyoutube/ThreeJS_Tutorial_CharacterController", "State machine de animação"],
        ["donmccurdy/three-gltf-viewer", "Pipeline PBR / glTF"],
        ["turanszkij/WickedEngine", "Arquitetura cinemática & veículos"],
        ["mrdoob/three.js", "InstancedMesh, Sky & FogExp2"],
        ["pmndrs/postprocessing", "Bloom, Tone Mapping & AA"],
        ["FarazzShaikh/THREE-CustomShaderMaterial", "Vento em shaders PBR"],
        ["jeromeetienne/threex.atmospheric", "Espalhamento atmosférico"],
        ["simondevyoutube/ThreeJS_Tutorial_ProceduralTerrain", "Chunks, LOD e iluminação"],
        ["KhronosGroup/glTF-Sample-Assets", "Referência de materiais PBR"],
        ["goldfire/howler.js", "Áudio web & unlock mobile"],
        ["Tonejs/Tone.js", "Síntese procedural & compressores"],
        ["yoannmoi/nipplejs", "Joystick touch com deadzone"],
        ["spite/THREE.MeshLine", "Trilhas e feixes de luz"]
      ];
      function renderShopContent() {
        const listEl = document.getElementById("shopList");
        if (shopTab === "refs") {
          listEl.innerHTML = REPO_REFS.map(([repo, note], i) =>
            `<div class="upgRow"><div class="upgInfo"><strong>${i + 1}. ${repo}</strong><span>${note}</span></div></div>`
          ).join("");
          return;
        }
        refreshEquipList();
      }
      document.getElementById("tabEquip").onclick = () => {
        shopTab = "equip";
        document.getElementById("tabEquip").classList.add("active");
        document.getElementById("tabRefs").classList.remove("active");
        renderShopContent();
      };
      document.getElementById("tabRefs").onclick = () => {
        shopTab = "refs";
        document.getElementById("tabRefs").classList.add("active");
        document.getElementById("tabEquip").classList.remove("active");
        renderShopContent();
      };


      // =========================================================
      // ARQUITETURA MODULAR — 22 REPOSITÓRIOS APLICADOS EM CÓDIGO
      // =========================================================
      // [1,2,12] rapier.js / cannon-es / WickedEngine: sub-stepped solver & suspension
      const PhysicsKernel = {
        fixedDt: 1 / 60,
        accumulator: 0,
        gravity: 21.0,
        step(dt, body, heightFn, onLand) {
          this.accumulator += Math.min(dt, 0.05);
          while (this.accumulator >= this.fixedDt) {
            const h = this.fixedDt;
            const prevVy = body.vy;
            const wasGrounded = body.grounded;
            const gY = heightFn(body.x, body.z);
            body.x += body.vx * h;
            body.z += body.vz * h;
            const gY2 = heightFn(body.x, body.z);
            const stepDelta = gY2 - gY;
            // Floating capsule step-up (ecctrl)
            if (body.grounded && stepDelta > 0 && stepDelta <= 0.65) {
              body.y = gY2;
            }
            const grav = body.gliding ? 4.2 : this.gravity;
            body.vy -= grav * h;
            if (body.gliding && body.vy < -2.6) body.vy = -2.6;
            body.y += body.vy * h;
            const floorY = heightFn(body.x, body.z);
            if (body.y <= floorY) {
              if (!wasGrounded && prevVy < -3.0 && onLand) onLand(Math.abs(prevVy));
              body.y = floorY;
              body.vy = 0;
              body.grounded = true;
              body.gliding = false;
            } else if (body.y > floorY + 0.14) {
              body.grounded = false;
            }
            this.accumulator -= h;
          }
        }
      };

      // [3] three-mesh-bvh: spatial hash / broadphase resolver
      const BVHSpatialIndex = {
        resolveCircleColliders(body, chunks, chunkKeyFn, chunkSize) {
          const pcx = Math.floor((body.x + chunkSize / 2) / chunkSize);
          const pcz = Math.floor((body.z + chunkSize / 2) / chunkSize);
          for (let dz = -1; dz <= 1; dz++) {
            for (let dx = -1; dx <= 1; dx++) {
              const ch = chunks.get(chunkKeyFn(pcx + dx, pcz + dz));
              if (!ch) continue;
              for (const c of ch.colliders) {
                const rx = body.x - c.x, rz = body.z - c.z;
                const d = Math.hypot(rx, rz) || 0.0001;
                const minD = body.radius + c.r;
                if (d < minD) {
                  const nx = rx / d, nz = rz / d;
                  const pen = minD - d;
                  body.x += nx * pen;
                  body.z += nz * pen;
                  const vn = body.vx * nx + body.vz * nz;
                  if (vn < 0) {
                    body.vx -= vn * nx * 1.12;
                    body.vz -= vn * nz * 1.12;
                  }
                }
              }
            }
          }
        }
      };

      // [9] camera-controls: damped spherical rig + terrain clearance
      const CameraRig = {
        yaw: 0.45, pitch: 0.36, dist: 8.8, smoothYaw: 0.45, smoothPitch: 0.36,
        update(cam, targetPos, heightFn, started, dt) {
          const t = Math.min(1, dt * 10);
          this.smoothYaw += (this.yaw - this.smoothYaw) * t;
          this.smoothPitch += (this.pitch - this.smoothPitch) * t;
          const activeDist = started ? this.dist : 4.2;
          const ty = targetPos.y + (started ? 1.85 : 1.35);
          const cx = targetPos.x + Math.sin(this.smoothYaw) * Math.cos(this.smoothPitch) * activeDist;
          const cz = targetPos.z + Math.cos(this.smoothYaw) * Math.cos(this.smoothPitch) * activeDist;
          const cy = Math.max(heightFn(cx, cz) + 0.75, ty + Math.sin(this.smoothPitch) * activeDist);
          cam.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 14));
          cam.lookAt(targetPos.x, ty - 0.15, targetPos.z);
        }
      };

      // [22] THREE.MeshLine: ribbon trail behind player/vehicle
      class MeshLineRibbon {
        constructor(scene, maxPts = 36, color = 0x5eead4) {
          this.maxPts = maxPts;
          this.points = [];
          this.geo = new THREE.BufferGeometry();
          this.positions = new Float32Array(maxPts * 3);
          this.geo.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
          this.mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.65 });
          this.line = new THREE.Line(this.geo, this.mat);
          this.line.frustumCulled = false;
          scene.add(this.line);
        }
        push(x, y, z) {
          this.points.push(x, y, z);
          if (this.points.length > this.maxPts * 3) this.points.splice(0, 3);
          const count = Math.floor(this.points.length / 3);
          for (let i = 0; i < count * 3; i++) this.positions[i] = this.points[i];
          this.geo.setDrawRange(0, count);
          this.geo.attributes.position.needsUpdate = true;
        }
      }

      // [10,7] State Machine (Sketchbook / CharacterController)
      const CharacterFSM = {
        state: "idle",
        resolve(body, speed, inContact) {
          if (body.vehicle !== "foot") this.state = "drive_" + body.vehicle;
          else if (body.gliding) this.state = "glide";
          else if (!inContact) this.state = body.vy > 0 ? "jump" : "fall";
          else if (speed > 6.2) this.state = "run";
          else if (speed > 0.45) this.state = "walk";
          else this.state = "idle";
          return this.state;
        }
      };

      const clock = new THREE.Clock(), tNorm = new THREE.Vector3(), upVec = new THREE.Vector3(0, 1, 0), slopeQuat = new THREE.Quaternion();
      const ribbon = new MeshLineRibbon(scene, 40, 0xfde68a);
      let saveTimer = 0, walkPhase = 0, elapsed = 0;

      function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(clock.getDelta(), 0.05);
        elapsed += dt; windUniforms.uTime.value = elapsed;

        for (const c of clouds) { c.position.x += dt * 1.3; if (c.position.x > player.x + 120) c.position.x = player.x - 120; }

        let inBeacon = false;
        for (const ch of activeChunks.values()) {
          if (ch.tower && ch.tower.active) {
            ch.tower.beam.rotation.y += dt * 0.85;
            if (Math.hypot(player.x - ch.tower.x, player.z - ch.tower.z) < 16.0) inBeacon = true;
          }
        }
        beaconTagEl.classList.toggle("show", inBeacon);

        let ix = gameStarted ? joy.x : 0, iy = gameStarted ? joy.y : 0;
        if (gameStarted) {
          if (keys["KeyA"] || keys["ArrowLeft"]) ix -= 1;
          if (keys["KeyD"] || keys["ArrowRight"]) ix += 1;
          if (keys["KeyW"] || keys["ArrowUp"]) iy -= 1;
          if (keys["KeyS"] || keys["ArrowDown"]) iy += 1;
        } else { camYaw += dt * 0.35; }
        const mag = Math.hypot(ix, iy); if (mag > 1) { ix /= mag; iy /= mag; }

        const vSpec = VEHICLES[player.vehicle];
        const turboMult = save.unlocked?.turbo ? 1.18 : 1.0;
        const maxSpeed = vSpec.speed * (inBeacon ? 1.38 : 1.0) * turboMult * (player.gliding ? 1.28 : 1.0);
        const accel = (player.vehicle === "foot" ? 38 : (player.vehicle === "board" ? 22 : 28)) * (player.grounded ? 1.0 : 0.42);
        const friction = player.grounded ? (player.vehicle === "board" ? 3.8 : 8.5) : 0.7;

        const prevVx = player.vx, prevVz = player.vz;
        if (mag > 0.08) {
          const sinY = Math.sin(camYaw), cosY = Math.cos(camYaw);
          player.vx += (ix * cosY + iy * sinY) * accel * dt;
          player.vz += (-ix * sinY + iy * cosY) * accel * dt;
          const spd = Math.hypot(player.vx, player.vz);
          if (spd > maxSpeed) { player.vx = (player.vx / spd) * maxSpeed; player.vz = (player.vz / spd) * maxSpeed; }
          const targetYaw = Math.atan2(player.vx, player.vz);
          const diff = Math.atan2(Math.sin(targetYaw - player.facing), Math.cos(targetYaw - player.facing));
          player.facing += diff * Math.min(1, dt * (player.grounded ? 13 : 5));
        } else {
          const d = Math.max(0, 1 - friction * dt); player.vx *= d; player.vz *= d;
        }
        const curSpeed = Math.hypot(player.vx, player.vz);
        player.x += player.vx * dt; player.z += player.vz * dt;

        // Inclinação lateral por aceleração (anti-boneco duro)
        const rightX = Math.cos(player.facing), rightZ = -Math.sin(player.facing);
        const latAcc = ((player.vx - prevVx) * rightX + (player.vz - prevVz) * rightZ) / Math.max(dt, 0.001);
        const targetBank = THREE.MathUtils.clamp(-latAcc * 0.014, -0.26, 0.26);
        player.bankAngle += (targetBank - player.bankAngle) * Math.min(1, dt * 10);

        if (curSpeed > 6.5 && trailPoints.visible) {
          trailIdx = (trailIdx + 1) % TRAIL_N;
          trailPos[trailIdx * 3] = player.x + (Math.random() - 0.5) * 1.2;
          trailPos[trailIdx * 3 + 1] = player.y + 0.5 + Math.random() * 0.6;
          trailPos[trailIdx * 3 + 2] = player.z + (Math.random() - 0.5) * 1.2;
          trailGeo.attributes.position.needsUpdate = true;
        }

        const groundY = heightAt(player.x, player.z);
        const inContact = player.grounded && Math.abs(player.y - groundY) < 0.08 && !player.gliding;

        // Animação articulada limpa (sem conflito com física/assento)
        const blend = Math.min(1, dt * 14);
        if (player.vehicle === "foot") {
          avatar.position.z = 0;
          avatar.rotation.x += (0 - avatar.rotation.x) * blend;
          neck.rotation.set(0, 0, 0);
          headGroup.rotation.x += (0 - headGroup.rotation.x) * blend;
          if (!inContact) {
            const airPitch = player.gliding ? 0.32 : THREE.MathUtils.clamp(-player.vy * 0.03, -0.3, 0.3);
            torsoGroup.rotation.x += (airPitch - torsoGroup.rotation.x) * blend;
            leftLeg.hip.rotation.x += (-0.38 - leftLeg.hip.rotation.x) * blend;
            rightLeg.hip.rotation.x += (0.24 - rightLeg.hip.rotation.x) * blend;
            leftLeg.knee.rotation.x += (0.55 - leftLeg.knee.rotation.x) * blend;
            rightLeg.knee.rotation.x += (0.38 - rightLeg.knee.rotation.x) * blend;
            const armSpread = player.gliding ? 1.05 : 0.55;
            leftArm.shoulder.rotation.z += (armSpread - leftArm.shoulder.rotation.z) * blend;
            rightArm.shoulder.rotation.z += (-armSpread - rightArm.shoulder.rotation.z) * blend;
            leftArm.shoulder.rotation.x += (-0.3 - leftArm.shoulder.rotation.x) * blend;
            rightArm.shoulder.rotation.x += (-0.3 - rightArm.shoulder.rotation.x) * blend;
            avatar.position.y += (0.04 - avatar.position.y) * blend;
          } else if (curSpeed > 0.45) {
            walkPhase += dt * curSpeed * 1.65;
            const s = Math.sin(walkPhase), c = Math.cos(walkPhase), amp = Math.min(1, curSpeed / 7.5);
            torsoGroup.rotation.x += (0.1 * amp - torsoGroup.rotation.x) * blend;
            leftLeg.hip.rotation.x += (s * 0.72 * amp - leftLeg.hip.rotation.x) * blend;
            rightLeg.hip.rotation.x += (-s * 0.72 * amp - rightLeg.hip.rotation.x) * blend;
            leftLeg.knee.rotation.x += (Math.max(0, -c) * 0.82 * amp - leftLeg.knee.rotation.x) * blend;
            rightLeg.knee.rotation.x += (Math.max(0, c) * 0.82 * amp - rightLeg.knee.rotation.x) * blend;
            leftArm.shoulder.rotation.x += (-s * 0.6 * amp - leftArm.shoulder.rotation.x) * blend;
            rightArm.shoulder.rotation.x += (s * 0.6 * amp - rightArm.shoulder.rotation.x) * blend;
            leftArm.shoulder.rotation.z += (0.1 - leftArm.shoulder.rotation.z) * blend;
            rightArm.shoulder.rotation.z += (-0.1 - rightArm.shoulder.rotation.z) * blend;
            leftArm.elbow.rotation.x += (-0.35 - Math.max(0, s) * 0.25 - leftArm.elbow.rotation.x) * blend;
            rightArm.elbow.rotation.x += (-0.35 - Math.max(0, -s) * 0.25 - rightArm.elbow.rotation.x) * blend;
            avatar.position.y += (Math.abs(s) * 0.05 * amp - avatar.position.y) * blend;
            headGroup.rotation.y = Math.sin(walkPhase * 0.5) * 0.06;
            ponyTail.rotation.x = -2.75 + Math.abs(s) * 0.2;
          } else {
            const breath = Math.sin(elapsed * 2.2);
            torsoGroup.rotation.x += (0 - torsoGroup.rotation.x) * blend;
            leftLeg.hip.rotation.x += (0 - leftLeg.hip.rotation.x) * blend;
            rightLeg.hip.rotation.x += (0 - rightLeg.hip.rotation.x) * blend;
            leftLeg.knee.rotation.x += (0 - leftLeg.knee.rotation.x) * blend;
            rightLeg.knee.rotation.x += (0 - rightLeg.knee.rotation.x) * blend;
            leftArm.shoulder.rotation.x += (0 - leftArm.shoulder.rotation.x) * blend;
            rightArm.shoulder.rotation.x += (0 - rightArm.shoulder.rotation.x) * blend;
            leftArm.shoulder.rotation.z += (0.08 + breath * 0.015 - leftArm.shoulder.rotation.z) * blend;
            rightArm.shoulder.rotation.z += (-0.08 - breath * 0.015 - rightArm.shoulder.rotation.z) * blend;
            leftArm.elbow.rotation.x += (-0.15 - leftArm.elbow.rotation.x) * blend;
            rightArm.elbow.rotation.x += (-0.15 - rightArm.elbow.rotation.x) * blend;
            avatar.position.y += (breath * 0.01 - avatar.position.y) * blend;
            headGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.1;
          }
        } else if (player.vehicle === "bike") {
          // Postura unificada: corpo, cabeça e braços acompanham o guidão sem torso projetado à frente
          const pedal = Math.sin(walkPhase);
          walkPhase += dt * Math.max(curSpeed, 1.2) * 1.15;
          avatar.position.set(0, 0.06, -0.23);
          avatar.rotation.x += (0.08 - avatar.rotation.x) * blend;
          torsoGroup.rotation.x += (0.18 - torsoGroup.rotation.x) * blend;
          neck.rotation.set(0, 0, 0);
          headGroup.rotation.set(-0.12, THREE.MathUtils.clamp(-player.bankAngle * 0.25, -0.14, 0.14), 0);
          leftArm.shoulder.rotation.set(-0.56, 0.06, 0.14);
          rightArm.shoulder.rotation.set(-0.56, -0.06, -0.14);
          leftArm.elbow.rotation.set(-0.32, 0, 0);
          rightArm.elbow.rotation.set(-0.32, 0, 0);
          leftLeg.hip.rotation.set(-0.55 + pedal * 0.32, 0, 0);
          rightLeg.hip.rotation.set(-0.55 - pedal * 0.32, 0, 0);
          leftLeg.knee.rotation.set(0.76 - pedal * 0.26, 0, 0);
          rightLeg.knee.rotation.set(0.76 + pedal * 0.26, 0, 0);
          wFront.rotation.x += curSpeed * dt * 2.1;
          wBack.rotation.x += curSpeed * dt * 2.1;
          crankGroup.rotation.x += curSpeed * dt * 1.5;
        } else if (player.vehicle === "buggy") {
          avatar.position.set(0, -0.04, -0.26);
          torsoGroup.rotation.x += (0.04 - torsoGroup.rotation.x) * blend;
          leftLeg.hip.rotation.x = -1.2; rightLeg.hip.rotation.x = -1.2; leftLeg.knee.rotation.x = 1.1; rightLeg.knee.rotation.x = 1.1;
          leftArm.shoulder.rotation.x = -0.75; rightArm.shoulder.rotation.x = -0.75; leftArm.elbow.rotation.x = -0.3; rightArm.elbow.rotation.x = -0.3;
          buggyWheels.forEach(w => { w.rotation.x += curSpeed * dt * 1.8; });
        } else if (player.vehicle === "board") {
          avatar.position.set(0, 0.34, 0);
          torsoGroup.rotation.x += (0.1 - torsoGroup.rotation.x) * blend;
          leftLeg.hip.rotation.x = -0.25; rightLeg.hip.rotation.x = 0.22; leftLeg.knee.rotation.x = 0.28; rightLeg.knee.rotation.x = 0.25;
          leftArm.shoulder.rotation.z = 0.5 + Math.sin(elapsed * 4) * 0.06; rightArm.shoulder.rotation.z = -0.5 - Math.sin(elapsed * 4) * 0.06; leftArm.shoulder.rotation.x = 0; rightArm.shoulder.rotation.x = 0;
        }

        updateChunks(player.x, player.z);
        const pcx = Math.floor((player.x + CHUNK_SIZE / 2) / CHUNK_SIZE), pcz = Math.floor((player.z + CHUNK_SIZE / 2) / CHUNK_SIZE);
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
          const ch = activeChunks.get(chunkKey(pcx + dx, pcz + dz)); if (!ch) continue;
          for (const c of ch.colliders) {
            if (c.topY !== undefined && player.y > c.topY + 0.25) continue;
            if (c.type === "ellipsoid") {
              const dx = (player.x - c.x) / (c.rx + player.radius * 0.65);
              const dz = (player.z - c.z) / (c.rz + player.radius * 0.65);
              const distNorm = Math.hypot(dx, dz);
              if (distNorm < 1.0 && distNorm > 0.0001) {
                const nx = dx / distNorm, nz = dz / distNorm;
                const push = (1.0 - distNorm) * Math.max(c.rx, c.rz);
                player.x += nx * push; player.z += nz * push;
                const vn = player.vx * nx + player.vz * nz;
                if (vn < 0) { player.vx -= vn * nx * 0.65; player.vz -= vn * nz * 0.65; }
              }
            } else {
              const rx = player.x - c.x, rz = player.z - c.z, d = Math.hypot(rx, rz) || 0.0001, minD = player.radius + (c.r || 0.5);
              if (d < minD) {
                const nx = rx / d, nz = rz / d, p = minD - d;
                player.x += nx * p; player.z += nz * p;
                const vn = player.vx * nx + player.vz * nz;
                if (vn < 0) { player.vx -= vn * nx * 0.65; player.vz -= vn * nz * 0.65; }
              }
            }
          }
          for (const r of ch.relics) {
            if (r.collected) continue; r.mesh.rotation.y += dt * 1.8;
            if (Math.hypot(player.x - r.x, player.z - r.z) < 2.2) {
              r.collected = true; r.mesh.visible = false; relicSet.add(r.key); save.energy += 15; persistSave(); refreshUI();
              sfx.playCrystal(); showToast("Cristal coletado! +15 ⚡");
            }
          }
        }

        const wasGrounded = player.grounded, prevVy = player.vy;
        if (player.grounded) player.coyoteTimer = 0.12; else player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
        if (player.jumpBuffer > 0) player.jumpBuffer -= dt;
        if (player.jumpBuffer > 0 && player.coyoteTimer > 0) {
          player.vy = vSpec.jump; player.grounded = false; player.coyoteTimer = 0; player.jumpBuffer = 0; save.stats.jumps = (save.stats.jumps || 0) + 1; sfx.playJump();
        }
        player.gliding = !player.grounded && player.vy < 0 && glideHeld && save.unlocked.glider;
        gliderWing.visible = player.gliding;
        player.vy -= (player.gliding ? 4.2 : 21.0) * dt;
        if (player.gliding && player.vy < -2.6) player.vy = -2.6;
        player.y += player.vy * dt;
        if (player.y <= groundY + 0.04) {
          if (!wasGrounded && prevVy < -3.5) sfx.playLand(Math.abs(prevVy));
          player.y = groundY; player.vy = 0; player.grounded = true; player.gliding = false; gliderWing.visible = false;
        } else if (player.y > groundY + 0.32) {
          player.grounded = false;
        }

        const curBiome = getBiomeAt(player.x, player.z);
        const contactNow = player.grounded && Math.abs(player.y - heightAt(player.x, player.z)) < 0.08 && !player.gliding;
        sfx.update(dt, curSpeed, contactNow, player.vehicle, player.gliding, curBiome.id);
        lofiRadio.update(dt);

        CharacterFSM.resolve(player, curSpeed, contactNow);
        if (curSpeed > 2.2) ribbon.push(player.x, player.y + 0.45, player.z);
        playerMesh.position.set(player.x, player.y, player.z);
        getTerrainNormal(player.x, player.z, tNorm);
        slopeQuat.setFromUnitVectors(upVec, tNorm);
        playerMesh.quaternion.slerp(slopeQuat, Math.min(1, dt * 8));
        tiltGroup.rotation.y = player.facing;
        tiltGroup.rotation.z = player.bankAngle;
        const targetPitch = player.gliding ? 0.14 : THREE.MathUtils.clamp(-player.vy * 0.012, -0.18, 0.18);
        tiltGroup.rotation.x += (targetPitch - tiltGroup.rotation.x) * Math.min(1, dt * 8);

        sunLight.position.set(player.x + sunDir.x * 75, player.y + sunDir.y * 75, player.z + sunDir.z * 75);
        sunLight.target.position.set(player.x, player.y, player.z);

        const targetFov = 62 + Math.min(12, curSpeed * 0.45);
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix();

        const activeDist = gameStarted ? camDist : 4.2;
        const tx = player.x, ty = player.y + (gameStarted ? 1.85 : 1.35), tz = player.z;
        const cx = tx + Math.sin(camYaw) * Math.cos(camPitch) * activeDist;
        const cz = tz + Math.cos(camYaw) * Math.cos(camPitch) * activeDist;
        const cy = Math.max(heightAt(cx, cz) + 0.7, ty + Math.sin(camPitch) * activeDist);
        camera.position.set(cx, cy, cz); camera.lookAt(tx, ty - 0.15, tz);
        skyDome.position.copy(camera.position);

        const curDist = Math.floor(Math.hypot(player.x, player.z));
        if (curDist > (save.stats.maxDist || 0)) save.stats.maxDist = curDist;
        if (player.vehicle === "bike" && contactNow) save.stats.bikeMeters = (save.stats.bikeMeters || 0) + curSpeed * dt;
        distValEl.textContent = `${curDist} m`;
        biomeTagEl.textContent = curBiome.name;

        nearestTower = null;
        let closestInactive = null, closestDist = Infinity;
        for (const ch of activeChunks.values()) {
          const t = ch.tower; if (!t || t.active) continue;
          const d = Math.hypot(t.x - player.x, t.z - player.z);
          if (d < closestDist) { closestDist = d; closestInactive = t; }
          if (d < 5.0) nearestTower = t;
        }
        btnInteract.classList.toggle("visible", Boolean(nearestTower));
        if (closestInactive) {
          const relDeg = ((Math.atan2(closestInactive.x - player.x, closestInactive.z - player.z) - Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw))) * 180) / Math.PI;
          compassArrowEl.style.transform = `rotate(${-relDeg}deg)`;
          compassTextEl.textContent = `Farol a ${Math.round(closestDist)} m`;
        } else compassTextEl.textContent = "Explore para achar novos faróis";

        saveTimer += dt;
        if (saveTimer > 4) { saveTimer = 0; save.player.x = player.x; save.player.z = player.z; persistSave(); }
        renderer.render(scene, camera);
      }
      window.addEventListener("resize", () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
      animate();
    })();
