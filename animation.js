/**
 * animation.js - Flash-like Interactive Math Teaching Animation Engine
 * Suitable for Kindergarten (大班) to Lower Elementary
 * Demonstrates 2-item addition and subtraction with numbers <= 10
 */

class FlashMathAnimator {
  constructor() {
    this.stage = document.getElementById('stageCanvasContainer');
    this.formulaBanner = document.getElementById('stageFormulaBanner');
    this.narratorText = document.getElementById('narratorText');
    this.btnPlayPause = document.getElementById('btnAnimPlayPause');
    this.themeSelect = document.getElementById('themeSelect');
    this.speedButtons = document.querySelectorAll('.btn-speed');

    this.currentProblem = null; // { num1, num2, op, result }
    this.currentStep = 0;
    this.totalSteps = 4;
    this.isPlaying = false;
    this.speedMultiplier = 1.0;
    this.timer = null;
    this.speechEnabled = true;

    // Step 1 count-fade timers and Step 3 cycle state
    this.step1Timers = [];
    this.step3CycleTimer = null;
    this.step3CycleActive = false;

    // Theme assets
    this.themes = {
      apples: { icon: '🍎', name: '蘋果', color: '#ff6b6b' },
      stars: { icon: '⭐', name: '星星', color: '#ffd43b' },
      candies: { icon: '🍬', name: '糖果', color: '#ff922b' },
      basketball: { icon: '🏀', name: '籃球', color: '#fd7e14' },
      bears: { icon: '🏀', name: '籃球', color: '#fd7e14' }
    };
    this.currentTheme = 'apples';

    this.initAudio();
    this.bindEvents();
  }

  initAudio() {
    this.audioCtx = null;
    this.soundMuted = false;
    this.voices = [];
    this.hasUserInteracted = false;
    this._resumeInterval = null;
    this.initVoices();
    this.setupUserUnlock();
  }

  // Pre-load and listen for available system TTS voices (Android Chrome loads voices asynchronously)
  initVoices() {
    if ('speechSynthesis' in window) {
      this.voices = window.speechSynthesis.getVoices() || [];
      window.speechSynthesis.onvoiceschanged = () => {
        this.voices = window.speechSynthesis.getVoices() || [];
      };
    }
  }

  // Setup user gesture unlock on first touch/click (Crucial for Android Chrome & Sony Xperia)
  setupUserUnlock() {
    const unlock = () => {
      this.hasUserInteracted = true;
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.resume();
        if (!this.voices || this.voices.length === 0) {
          this.voices = window.speechSynthesis.getVoices() || [];
        }
      }
      if (window.mathApp && typeof window.mathApp.requestDirectMicrophonePermission === 'function') {
        window.mathApp.requestDirectMicrophonePermission();
      }
      ['click', 'touchstart', 'touchend', 'keydown'].forEach(evt => {
        document.removeEventListener(evt, unlock, true);
      });
    };
    ['click', 'touchstart', 'touchend', 'keydown'].forEach(evt => {
      document.addEventListener(evt, unlock, { capture: true, once: false });
    });
  }

  // Find best matching Traditional Chinese / Mandarin voice across Android (Google Speech Services), iOS, and PC
  getChineseVoice() {
    if (!this.voices || this.voices.length === 0) {
      if ('speechSynthesis' in window) {
        this.voices = window.speechSynthesis.getVoices() || [];
      }
    }
    const list = this.voices || [];
    if (list.length === 0) return null;

    // 1. Exact or common Taiwan / Traditional Chinese tags (Android uses cmn-Hant-TW or cmn-TW; iOS/PC uses zh-TW)
    let v = list.find(voice => /^(zh[-_]TW|cmn[-_]Hant[-_]TW|cmn[-_]TW)$/i.test(voice.lang));
    if (v) return v;

    // 2. Any voice mentioning Taiwan or TW in name or language
    v = list.find(voice => /TW|Taiwan/i.test((voice.lang || '') + ' ' + (voice.name || '')));
    if (v) return v;

    // 3. Hong Kong / Cantonese as fallback Chinese
    v = list.find(voice => /^(zh[-_]HK|yue[-_]Hant[-_]HK)$/i.test(voice.lang));
    if (v) return v;

    // 4. Any Mandarin / Chinese voice starting with zh or cmn
    v = list.find(voice => /^(zh|cmn)/i.test(voice.lang));
    if (v) return v;

    // 5. Any voice containing "chinese" or "mandarin" in name
    v = list.find(voice => /chinese|mandarin/i.test((voice.name || '') + ' ' + (voice.lang || '')));
    return v || null;
  }

  getAudioContext() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioCtx = new AudioContext();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  // Play synthesized retro Flash-like sound effects
  playSound(type) {
    if (this.soundMuted) return;
    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;

      if (type === 'pop') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.08);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === 'woosh') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(350, now);
        osc.frequency.exponentialRampToValueAtTime(150, now + 0.2);
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === 'ding') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === 'fanfare') {
        const notes = [523.25, 659.25, 783.99, 1046.50]; // C E G C
        notes.forEach((freq, idx) => {
          const noteOsc = ctx.createOscillator();
          const noteGain = ctx.createGain();
          noteOsc.connect(noteGain);
          noteGain.connect(ctx.destination);
          const start = now + idx * 0.12;
          noteOsc.frequency.setValueAtTime(freq, start);
          noteGain.gain.setValueAtTime(0.2, start);
          noteGain.gain.exponentialRampToValueAtTime(0.01, start + 0.35);
          noteOsc.start(start);
          noteOsc.stop(start + 0.35);
        });
      }
    } catch (e) {
      console.warn('Audio playback not allowed yet or error:', e);
    }
  }

  speak(text, onEndCallback = null) {
    this.lastSpokenText = text;
    this.lastSpeechCallback = onEndCallback;

    if (!this.speechEnabled || !('speechSynthesis' in window)) {
      // If speech is disabled, fallback to delay proportional to text length
      const fallbackDelay = Math.max(2000, text.length * 150) / this.speedMultiplier;
      this.timer = setTimeout(() => {
        if (onEndCallback) onEndCallback();
      }, fallbackDelay);
      return;
    }

    const performSpeak = () => {
      try {
        // Ensure SpeechSynthesis is active and resumed (Android Chrome often suspends it)
        if ('speechSynthesis' in window) {
          window.speechSynthesis.resume();
        }

        const cleanText = this.formatSpeech(text);
        const utterance = new SpeechSynthesisUtterance(cleanText);

        // Assign matched voice and appropriate language tag
        const zhVoice = this.getChineseVoice();
        if (zhVoice) {
          utterance.voice = zhVoice;
          utterance.lang = zhVoice.lang || 'zh-TW';
        } else {
          utterance.lang = 'zh-TW';
        }

        // Differentiated speech rate for 慢速 vs 1.0x (keep in safe range 0.7~1.0 for Android TTS stability)
        utterance.rate = this.speedMultiplier <= 0.75 ? 0.72 : 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        let called = false;
        const finish = () => {
          if (called) return;
          called = true;
          window.__activeSpeechUtterance = null;
          if (this._resumeInterval) {
            clearInterval(this._resumeInterval);
            this._resumeInterval = null;
          }
          if (onEndCallback) {
            if (this.isPlaying) {
              // Pause slightly after reading before continuing to next step
              this.timer = setTimeout(() => {
                if (this.isPlaying) onEndCallback();
              }, 600 / this.speedMultiplier);
            } else {
              // When not playing (e.g. Step 0 intro narration), call callback immediately
              onEndCallback();
            }
          }
        };

        utterance.onend = finish;
        utterance.onerror = (e) => {
          console.warn('SpeechSynthesis error:', e.error || e);
          // If utterance was intentionally canceled/interrupted by pause button, don't trigger callback
          if (e.error !== 'canceled' && e.error !== 'interrupted') {
            finish();
          }
        };

        // Workaround for Chrome/Android bug: prevent garbage collection of utterance mid-speech
        window.__activeSpeechUtterance = utterance;
        this.currentUtterance = utterance;

        window.speechSynthesis.speak(utterance);

        // Workaround for Chrome/Android bug where long speech pauses or freezes silently
        if (this._resumeInterval) clearInterval(this._resumeInterval);
        this._resumeInterval = setInterval(() => {
          if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
            window.speechSynthesis.resume();
          } else {
            clearInterval(this._resumeInterval);
            this._resumeInterval = null;
          }
        }, 800);

      } catch (e) {
        console.warn('Speech synthesis error in performSpeak:', e);
        if (onEndCallback) onEndCallback();
      }
    };

    // Sony Android & Chrome fix:
    // If speech is currently ongoing, cancel it, but WAIT 60ms before speaking again.
    // In Android Chrome, calling cancel() immediately followed synchronously by speak()
    // causes the native Android TTS binder to cancel the new utterance!
    if ('speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
      setTimeout(performSpeak, 60);
    } else {
      performSpeak();
    }
  }

  // Format mathematical symbols to natural spoken Mandarin
  formatSpeech(text) {
    let spoken = text;
    // Remove "喔" from all speech per requirement d
    spoken = spoken.replace(/喔/g, '');
    // Replace operators with Mandarin words
    // 「乘」讀音修正：替換為「乘以」，使 TTS 朗讀二聲 (ㄔㄥˊ 同音：成)，避免誤讀四聲 (同音：剩)
    spoken = spoken.replace(/✕|×/g, ' 乘以 ');
    spoken = spoken.replace(/－|-/g, ' 減 ');
    spoken = spoken.replace(/＋|\+/g, ' 加 ');
    spoken = spoken.replace(/＝|=/g, ' 等於 ');
    // Replace colons with comma for natural speech pause
    spoken = spoken.replace(/[：:]/g, '，');
    // Remove brackets and decorative emojis
    spoken = spoken.replace(/[\[\]「」『』【】]/g, '');
    spoken = spoken.replace(/[🍎⭐🍬🐻🏀✨🎉❌💪💡📐🎲✏️👉⏮️⏭️▶️⏸️🔄💭]/g, '');
    // 「數數看」發音修正：替換為「數一數」，使 TTS 朗讀第一個「數」為三聲 (ㄕㄨˇ)，避免誤讀四聲
    spoken = spoken.replace(/數數看/g, '數一數');
    // 「乘」讀音修正備用：將旁白中殘留的「數字 乘 數字」動詞用法替換為「乘以」（二聲 ㄔㄥˊ）
    // 源頭文字已直接替換，此備用規則處理其他可能的殘漏情況
    spoken = spoken.replace(/乘(?!以|法|客|車|船|機|界|市|波|風|金|方|期|溝|興|跨|越|緑|驒|敲|空|溝|婾)/g, '乘以');

    // In slow mode, add natural breathing pauses to counting numbers
    if (this.speedMultiplier <= 0.75) {
      spoken = spoken.replace(/、/g, '…… ');
      spoken = spoken.replace(/！/g, '！ ');
      spoken = spoken.replace(/？/g, '？ ');
      spoken = spoken.replace(/，/g, '， ');
    }

    // Clean up multiple spaces
    spoken = spoken.replace(/\s+/g, ' ').trim();
    return spoken;
  }

  bindEvents() {
    this.btnPrev = document.getElementById('btnAnimPrev');
    this.btnNext = document.getElementById('btnAnimNext');

    this.btnPlayPause.addEventListener('click', () => {
      if (this.isPlaying) {
        this.pause();
      } else {
        this.play();
      }
    });

    const btnRestart = document.getElementById('btnAnimRestart');
    if (btnRestart) {
      btnRestart.addEventListener('click', () => {
        this.hasStepped = false;
        this.reset();
      });
    }

    document.getElementById('btnAnimNext').addEventListener('click', () => {
      this.nextStep();
    });

    document.getElementById('btnAnimPrev').addEventListener('click', () => {
      this.prevStep();
    });

    this.themeSelect.addEventListener('change', (e) => {
      this.currentTheme = e.target.value;
      this.renderCurrentStep();
    });

    this.speedButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        this.speedButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.speedMultiplier = parseFloat(btn.dataset.speed);

        // Immediate feedback: if currently speaking or intro active, re-speak at new speed right away!
        if ('speechSynthesis' in window && this.lastSpokenText) {
          if (window.speechSynthesis.speaking || this.isSpeakingIntro || this.isPlaying) {
            window.speechSynthesis.cancel();
            if (this.timer) {
              clearTimeout(this.timer);
              this.timer = null;
            }
            setTimeout(() => {
              this.speak(this.lastSpokenText, this.lastSpeechCallback);
            }, 80);
          }
        }
      });
    });

    const speechBtn = document.getElementById('btnSpeechToggle');
    if (speechBtn) {
      speechBtn.addEventListener('click', () => {
        this.speechEnabled = !this.speechEnabled;
        const stateEl = document.getElementById('speechState');
        if (stateEl) stateEl.textContent = this.speechEnabled ? '開' : '關';
        if (!this.speechEnabled && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      });
    }
  }

  updateButtonStates() {
    if (!this.btnPrev) this.btnPrev = document.getElementById('btnAnimPrev');
    if (!this.btnPlayPause) this.btnPlayPause = document.getElementById('btnAnimPlayPause');

    // Requirement c: 當播放/唸到第二步時, “上一步”的按鈕才能使用(顏色也跟著恢復)
    // Requirement a: 旁白朗讀時，"上一步"反灰且無法使用
    if (this.currentStep >= 2 && !this.isSpeakingIntro) {
      this.btnPrev.disabled = false;
      this.btnPrev.classList.remove('btn-disabled');
    } else {
      this.btnPrev.disabled = true;
      this.btnPrev.classList.add('btn-disabled');
    }

    // Requirement a & b:
    // 當旁白開始朗讀的時候, “播放動畫”和"上一步"的按鈕要反灰且無法使用.
    // 當旁白朗讀結束後, “播放動畫”的按鈕才能使用(顏色也跟著恢復)
    if (this.isSpeakingIntro) {
      this.btnPlayPause.disabled = true;
      this.btnPlayPause.classList.add('btn-disabled');
    } else {
      this.btnPlayPause.disabled = false;
      this.btnPlayPause.classList.remove('btn-disabled');
    }

    // Requirement e: 當按下”上一步”或”下一步”後, “播放動畫"的文字敘述要變更為”繼續播放”, 直到按”重播"或”換下一題”才回復
    if (!this.isPlaying) {
      if (this.currentStep === 3 && !this.isAnswerRevealed) {
        this.btnPlayPause.textContent = '⏸️ 思考中（想好/數好再把答案填上）';
        this.btnPlayPause.style.background = 'linear-gradient(135deg, #ffa94d, #fd7e14)';
      } else if (this.currentStep >= this.totalSteps) {
        this.btnPlayPause.textContent = '🔄 重播動畫';
        this.btnPlayPause.style.background = 'linear-gradient(135deg, #20c997, #12b886)';
      } else if (this.hasStepped) {
        this.btnPlayPause.textContent = '▶️ 繼續播放';
        this.btnPlayPause.style.background = 'linear-gradient(135deg, #20c997, #12b886)';
      } else {
        this.btnPlayPause.textContent = '▶️ 播放動畫';
        this.btnPlayPause.style.background = 'linear-gradient(135deg, #20c997, #12b886)';
      }
    } else {
      this.btnPlayPause.textContent = '⏸️ 暫停播放';
      this.btnPlayPause.style.background = 'linear-gradient(135deg, #ffa94d, #fd7e14)';
    }
  }

  loadProblem(num1, num2, op) {
    this.currentProblem = {
      num1: parseInt(num1, 10),
      num2: parseInt(num2, 10),
      op: op, // 'add', 'sub', or 'mul'
      result: op === 'add' ? (num1 + num2) : (op === 'mul' ? (num1 * num2) : (num1 - num2))
    };
    this.totalSteps = 4;
    this.isAnswerRevealed = false;
    this.hasStepped = false;
    this.reset();
  }

  reset() {
    this.pause();
    this.currentStep = 0;
    this.hasStepped = false;
    this.isSpeakingIntro = true;
    this.updateFormulaBanner(false);
    this.updateButtonStates();
    this.executeCurrentStep();
  }

  play() {
    this.hasUserInteracted = true;
    if (this.isSpeakingIntro) return;

    if (this.currentStep === 3 && !this.isAnswerRevealed) {
      this.pause();
      const tip = '👉 想好/數好再把答案填上並點擊「確認送出」，才會公布第 4 步！';
      this.setNarrator(tip);
      this.speak('想好或數好再把答案填上！');
      return;
    }

    if (this.currentStep >= this.totalSteps) {
      this.currentStep = 0;
    }

    // Requirement b: 當旁白朗讀結束後, 此時按下“播放動畫”後, 要直接播放/唸第一步的內容
    if (this.currentStep === 0) {
      this.currentStep = 1;
    }

    this.isPlaying = true;
    this.updateButtonStates();
    this.executeCurrentStep();
  }

  pause() {
    this.isPlaying = false;
    if (this.currentStep > 0) {
      this.hasStepped = true;
    }
    this.clearStep1Timers();
    this.stopStep3Cycle();
    this.updateButtonStates();
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    // Requirement b: Stop speech immediately, don't keep playing or re-read!
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  nextStep() {
    if (this.currentStep === 3 && !this.isAnswerRevealed) {
      this.pause();
      const tip = '👉 想好/數好再把答案填上並點擊「確認送出」，才會公布第 4 步！';
      this.setNarrator(tip);
      this.speak('想好或數好再把答案填上！');
      return;
    }

    if (this.currentStep < this.totalSteps) {
      // Requirement e: 當按下”下一步”後, “播放動畫"的文字敘述要變更為”繼續播放”
      this.hasStepped = true;
      this.pause();
      this.currentStep++;
      this.updateButtonStates();
      this.executeCurrentStep();
    }
  }

  prevStep() {
    // Requirement c: 當播放/唸到第二步時, “上一步”的按鈕才能使用
    if (this.currentStep >= 2) {
      // Requirement e: 當按下”上一步”後, “播放動畫"的文字敘述要變更為”繼續播放”
      this.hasStepped = true;
      this.pause();
      this.currentStep--;
      this.updateButtonStates();
      this.executeCurrentStep();
    }
  }

  updateFormulaBanner(showResult = false) {
    if (!this.currentProblem) return;
    const { num1, num2, op, result } = this.currentProblem;
    const opChar = op === 'add' ? '＋' : (op === 'mul' ? '✕' : '－');
    const resText = showResult ? result : '？';
    this.formulaBanner.textContent = `${num1} ${opChar} ${num2} ＝ ${resText}`;
  }

  focusAnswerInput() {
    const input = document.getElementById('userAnswerInput');
    if (input) {
      try {
        input.focus({ preventScroll: false });
      } catch (e) {
        input.focus();
      }
      input.classList.remove('step3-attention');
      void input.offsetWidth;
      input.classList.add('step3-attention');
    }
  }

  executeCurrentStep() {
    this.updateButtonStates();
    this.renderCurrentStep();
    // Requirement: 當展示進行到或進行過第三步時, 指標要切換到答案輸入框
    if (this.currentStep >= 3) {
      this.focusAnswerInput();
    }
  }

  onStepFinished() {
    if (!this.isPlaying) return;

    if (this.currentStep === 3) {
      // Step 3 reached & spoken completely -> Force auto pause until student inputs answer on the right
      this.pause();
      this.btnPlayPause.textContent = '⏸️ 思考中（想好/數好再把答案填上）';
      this.focusAnswerInput();
      this.startStep3Cycle();
      return;
    }

    if (this.currentStep < this.totalSteps) {
      this.currentStep++;
      this.updateButtonStates();
      this.executeCurrentStep();
    } else {
      this.pause();
      this.btnPlayPause.textContent = '🔄 重播動畫';
    }
  }

  unlockAndRevealAnswer() {
    this.isAnswerRevealed = true;
    this.pause();
    this.currentStep = 4;
    this.updateFormulaBanner(true);
    this.updateButtonStates();

    // 先有"恭喜你!答對了”的朗讀, 再接著第四步的朗讀
    this.speak('恭喜你！答對了！', () => {
      this.executeCurrentStep();
    });
  }

  revealAnswer() {
    this.unlockAndRevealAnswer();
  }

  renderCurrentStep() {
    if (!this.currentProblem) return;

    const { num1, num2, op, result } = this.currentProblem;
    const theme = this.themes[this.currentTheme];

    this.stage.innerHTML = '';
    const container = document.createElement('div');
    container.className = 'anim-stage-content';
    this.stage.appendChild(container);

    if (op === 'add') {
      this.renderAdditionStep(container, num1, num2, result, theme);
    } else if (op === 'mul') {
      this.renderMultiplicationStep(container, num1, num2, result, theme);
    } else {
      this.renderSubtractionStep(container, num1, num2, result, theme);
    }
  }

  // --- Multiplication Animation Steps ---
  // 概念： num1 組，每組 num2 個，共 num1 × num2 個
  renderMultiplicationStep(container, num1, num2, result, theme) {
    if (this.currentStep === 0) {
      // Step 0: Opening narration
      this.updateFormulaBanner(false);
      const text = `我們要來算：${num1} 乘以 ${num2} 等於多少呢？乘法就是把 ${num1} 個 ${num2} 加在一起！準備好了嗎？點選播放動畫的按鈕來開始看！`;
      this.setNarrator(text);
      this.playSound('ding');

      if (!this.hasUserInteracted) {
        this.isSpeakingIntro = false;
        this.updateButtonStates();
      } else {
        this.isSpeakingIntro = true;
        this.updateButtonStates();
        this.speak(text, () => {
          this.isSpeakingIntro = false;
          this.updateButtonStates();
        });
      }

      const previewBox = document.createElement('div');
      previewBox.innerHTML = `
        <div style="font-size: 2rem; font-weight: 900; color: #f76707; text-align: center;">
          ${theme.icon} ${num1} 組，每組 ${num2} 個 ✕ 等於？
        </div>
      `;
      container.appendChild(previewBox);

    } else if (this.currentStep === 1) {
      // Step 1: Show first group of num2 items, counting them
      this.updateFormulaBanner(false);
      const countList = Array.from({length: num2}, (_, i) => i + 1);
      const countStr = num2 === 0 ? '0 個' : countList.join('、');
      const text = `第一步：${num1} 乘以 ${num2}，表示有 ${num1} 組，每組 ${num2} 個${theme.name}！我們先數第 1 組：${countStr}！`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      // Show only the first group
      const group1 = this.createMulGroup(num2, theme.icon, 1, '1', '#1864ab');
      container.appendChild(group1);

      const items = Array.from(group1.querySelectorAll('.anim-item'));
      this.startStep1CountingFade(items, num2);

    } else if (this.currentStep === 2) {
      // Step 2: Expand all num1 groups side by side
      this.updateFormulaBanner(false);
      const text2 = num1 === 1
        ? `第二步：${num1} 乘以 ${num2} 只有 1 組，這 1 組就是全部了！總共有 ${num2} 個${theme.name}！`
        : `第二步：再加上 ${num1 - 1} 組，每組一樣都有 ${num2} 個${theme.name}！我們看看所有 ${num1} 組！`;
      this.setNarrator(text2);
      this.speak(text2, () => this.onStepFinished());

      // Show all num1 groups, with group 1 normal, 2..num1 appearing
      for (let g = 1; g <= num1; g++) {
        const extraClass = (g > 1) ? 'appear' : '';
        const color = g === 1 ? '#1864ab' : '#2b8a3e';
        const group = this.createMulGroup(num2, theme.icon, (g - 1) * num2 + 1, String(g), color, extraClass);
        container.appendChild(group);
      }

      if (num1 > 1) {
        this.playSound('ding');
        this.staggerPopSound(num2 * (num1 - 1));
      }

    } else if (this.currentStep === 3) {
      // Step 3: Question — how many total?
      this.updateFormulaBanner(false);
      // 「數數看」改為「數一數」，讓 TTS 朗讀第一個「數」為三聲 (ㄕㄨˇ)
      const text = `第三步：${num1} 組的${theme.name}合在一起總共有幾個呢？數一數或想想看，有答案再把數字填上！`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      const uncountedGroup = this.createUncountedItemGroup(result, theme.icon);
      container.appendChild(uncountedGroup);

      const hintEl = document.createElement('div');
      hintEl.style.cssText = 'width: 100%; text-align: center; font-size: 1.15rem; font-weight: 700; color: #f76707; margin-top: 8px;';
      hintEl.textContent = `💭 ${num1} 組，每組 ${num2} 個，合起來總共有幾個？想好/數好再把答案填上！`;
      container.appendChild(hintEl);

      this.playSound('ding');

    } else if (this.currentStep === 4) {
      // Step 4: Announce answer
      this.updateFormulaBanner(true);
      const text = `${num1} 乘以 ${num2} 等於 ${result}，答案為 ${result}。🎉`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      // Show all items combined
      const combinedGroup = this.createItemGroup(result, theme.icon, 1);
      container.appendChild(combinedGroup);

      this.playSound('fanfare');
    }
  }

  // Helper: create a labeled group box for multiplication (shows group number label)
  createMulGroup(count, icon, startBadge, groupLabel, labelColor = '#1864ab', extraClass = '') {
    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'display: flex; flex-direction: column; align-items: center; gap: 4px;';

    const labelEl = document.createElement('div');
    labelEl.style.cssText = `font-size: 0.8rem; font-weight: 800; color: ${labelColor}; background: rgba(255,255,255,0.9); border: 1.5px solid ${labelColor}; border-radius: 10px; padding: 1px 10px; margin-bottom: 2px;`;
    labelEl.textContent = `第 ${groupLabel} 組`;
    wrapper.appendChild(labelEl);

    const group = this.createItemGroup(count, icon, startBadge, extraClass);
    wrapper.appendChild(group);
    return wrapper;
  }

  // --- Addition Animation Steps ---
  renderAdditionStep(container, num1, num2, result, theme) {
    if (this.currentStep === 0) {
      // Step 0: Initial state - Opening narration
      this.updateFormulaBanner(false);
      const text = `我們要來算：${num1} 加 ${num2} 等於多少呢？準備好了嗎？點選[播放動畫]的按鈕來開始看！`;
      this.setNarrator(text);
      this.playSound('ding');

      // Requirement a: 旁白朗讀時，“播放動畫”和"上一步"反灰且無法使用
      // 針對手機版 (如 Android/Sony)：若尚未有使用者手勢觸發，先不鎖定按鈕，等待使用者點擊播放以解鎖語音
      if (!this.hasUserInteracted) {
        this.isSpeakingIntro = false;
        this.updateButtonStates();
      } else {
        this.isSpeakingIntro = true;
        this.updateButtonStates();

        this.speak(text, () => {
          // Requirement b: 旁白朗讀結束後，“播放動畫”按鈕才能使用(顏色恢復)
          this.isSpeakingIntro = false;
          this.updateButtonStates();
        });
      }

      const previewBox = document.createElement('div');
      previewBox.innerHTML = `
        <div style="font-size: 2.2rem; font-weight: 900; color: #1864ab; text-align: center;">
          ${theme.icon} ${num1} 個 ＋ ${theme.icon} ${num2} 個 ＝ ？
        </div>
      `;
      container.appendChild(previewBox);

    } else if (this.currentStep === 1) {
      // Step 1: Group 1 appears
      this.updateFormulaBanner(false);
      const countList = Array.from({length: num1}, (_, i) => i + 1);
      const countStr = num1 === 0 ? '0 顆' : countList.join('、');
      const text = `第一步：先拿出 ${num1} 顆${theme.name}！我們來數：${countStr}！`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      const group1 = this.createItemGroup(num1, theme.icon, 1);
      container.appendChild(group1);

      const items = Array.from(group1.querySelectorAll('.anim-item'));
      this.startStep1CountingFade(items, num1);

    } else if (this.currentStep === 2) {
      // Step 2: Show addition and second group
      this.updateFormulaBanner(false);
      const text = `第二步：加上 ${num2} 顆${theme.name}！`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      const group1 = this.createItemGroup(num1, theme.icon, 1);
      const opEl = document.createElement('div');
      opEl.className = 'anim-operator';
      opEl.textContent = '＋';
      const group2 = this.createItemGroup(num2, theme.icon, 1, 'appear');

      container.appendChild(group1);
      container.appendChild(opEl);
      container.appendChild(group2);

      this.playSound('ding');
      this.staggerPopSound(num2);

    } else if (this.currentStep === 3) {
      // Step 3: Question step - Do NOT reveal result
      this.updateFormulaBanner(false);
      // 「數數看」改為「數一數」，讓 TTS 朗讀第一個「數」為三聲 (ㄕㄨˇ)
      const text = `第三步：${num1} 加 ${num2} 合在一起總共有幾個呢？數一數或想想看，有答案再把數字填上！`;
      this.setNarrator(text);
      // Spoken text is 100% identical to UI narrator text
      this.speak(text, () => this.onStepFinished());

      const uncountedGroup = this.createUncountedItemGroup(result, theme.icon);
      container.appendChild(uncountedGroup);

      const hintEl = document.createElement('div');
      hintEl.style.cssText = 'width: 100%; text-align: center; font-size: 1.15rem; font-weight: 700; color: #1864ab; margin-top: 8px;';
      hintEl.textContent = '💭 數數看合在一起總共有幾個？想好/數好再把答案填上！';
      container.appendChild(hintEl);

      this.playSound('ding');

    } else if (this.currentStep === 4) {
      // Step 4: Announce Answer!
      this.updateFormulaBanner(true);
      const text = `${num1} 加 ${num2} 等於 ${result}，答案為 ${result}。🎉`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      const combinedGroup = this.createItemGroup(result, theme.icon, 1);
      container.appendChild(combinedGroup);

      this.playSound('fanfare');
    }
  }

  // --- Subtraction Animation Steps ---
  renderSubtractionStep(container, num1, num2, result, theme) {
    if (this.currentStep === 0) {
      // Step 0: Initial state - Opening narration
      this.updateFormulaBanner(false);
      const text = `我們要來算：${num1} 減 ${num2} 等於多少呢？看減法是怎麼變少的！`;
      this.setNarrator(text);
      this.playSound('ding');

      // Requirement a: 旁白朗讀時，“播放動畫”和"上一步"反灰且無法使用
      // 針對手機版 (如 Android/Sony)：若尚未有使用者手勢觸發，先不鎖定按鈕，等待使用者點擊播放以解鎖語音
      if (!this.hasUserInteracted) {
        this.isSpeakingIntro = false;
        this.updateButtonStates();
      } else {
        this.isSpeakingIntro = true;
        this.updateButtonStates();

        this.speak(text, () => {
          // Requirement b: 旁白朗讀結束後，“播放動畫”按鈕才能使用(顏色恢復)
          this.isSpeakingIntro = false;
          this.updateButtonStates();
        });
      }

      const previewBox = document.createElement('div');
      previewBox.innerHTML = `
        <div style="font-size: 2.2rem; font-weight: 900; color: #d9480f; text-align: center;">
          原本有 ${theme.icon} ${num1} 個，要拿走 ${num2} 個，還剩多少呢？
        </div>
      `;
      container.appendChild(previewBox);

    } else if (this.currentStep === 1) {
      // Step 1: Initial full group
      this.updateFormulaBanner(false);
      const countList = Array.from({length: num1}, (_, i) => i + 1);
      const countStr = num1 === 0 ? '0 顆' : countList.join('、');
      const text = `第一步：原本一共有 ${num1} 顆${theme.name}！我們來數：${countStr}！`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      const group = this.createItemGroup(num1, theme.icon, 1);
      container.appendChild(group);

      const items = Array.from(group.querySelectorAll('.anim-item'));
      this.startStep1CountingFade(items, num1);

    } else if (this.currentStep === 2) {
      // Step 2: Subtracting - Requirement f: "畫斜線"
      this.updateFormulaBanner(false);
      const text = `第二步：減掉 ${num2} 顆！我們把 ${num2} 顆拿走畫斜線！`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      const group = document.createElement('div');
      group.className = 'anim-group';
      if (num1 > 0) {
        group.classList.add('anim-grid', 'cols-5');
        group.style.setProperty('--cols', String(Math.min(num1, 5)));
      }

      const remainCount = num1 - num2;
      for (let i = 1; i <= num1; i++) {
        const item = document.createElement('div');
        item.className = 'anim-item';
        item.textContent = theme.icon;

        const badge = document.createElement('span');
        badge.className = 'item-badge';
        badge.textContent = i;
        item.appendChild(badge);

        if (i > remainCount) {
          item.classList.add('crossed-out');
        }
        group.appendChild(item);
      }
      container.appendChild(group);

      this.playSound('woosh');

    } else if (this.currentStep === 3) {
      // Step 3: Question step - Split per request: "8減5剩下幾個?" (No result shown or spoken)
      this.updateFormulaBanner(false);
      // 「數數看」改為「數一數」，讓 TTS 朗讀第一個「數」為三聲 (ㄕㄨˇ)
      const text = `第三步：${num1} 減 ${num2} 剩下幾個呢？數一數或想想看，有答案再把數字填上！`;
      this.setNarrator(text);
      // Spoken text is 100% identical to UI narrator text
      this.speak(text, () => this.onStepFinished());

      const uncountedGroup = this.createUncountedItemGroup(result, theme.icon);
      container.appendChild(uncountedGroup);

      const hintEl = document.createElement('div');
      hintEl.style.cssText = 'width: 100%; text-align: center; font-size: 1.15rem; font-weight: 700; color: #d9480f; margin-top: 8px;';
      hintEl.textContent = `💭 數數看剩下幾個？想好/數好再把答案填上！`;
      container.appendChild(hintEl);

      this.playSound('ding');

    } else if (this.currentStep === 4) {
      // Step 4: Announce Answer
      this.updateFormulaBanner(true);
      const text = `${num1} 減 ${num2} 等於 ${result}，答案為 ${result}。🎉`;
      this.setNarrator(text);
      this.speak(text, () => this.onStepFinished());

      const group = document.createElement('div');
      group.className = 'anim-group';
      if (result > 0) {
        group.classList.add('anim-grid', 'cols-5');
        group.style.setProperty('--cols', String(Math.min(result, 5)));
      }
      for (let i = 1; i <= result; i++) {
        const item = document.createElement('div');
        item.className = 'anim-item highlight-count';
        item.textContent = theme.icon;
        const badge = document.createElement('span');
        badge.className = 'item-badge';
        badge.textContent = i;
        item.appendChild(badge);
        group.appendChild(item);
      }

      if (result === 0) {
        const zeroMsg = document.createElement('div');
        zeroMsg.style.fontSize = '1.8rem';
        zeroMsg.style.fontWeight = '900';
        zeroMsg.style.color = '#e03131';
        zeroMsg.textContent = '全部都拿走了，剩下 0 個！';
        group.appendChild(zeroMsg);
      }

      container.appendChild(group);
      this.playSound('fanfare');
    }
  }

  // Create items with '?' badges for thinking/question step without revealing count
  clearStep1Timers() {
    if (this.step1Timers && this.step1Timers.length > 0) {
      this.step1Timers.forEach(t => clearTimeout(t));
      this.step1Timers = [];
    }
  }

  startStep1CountingFade(itemElements, count) {
    this.clearStep1Timers();
    if (!itemElements || itemElements.length === 0 || count <= 0) return;

    // 初始狀態：全部先設定為 0%
    itemElements.forEach(el => {
      if (el) {
        el.classList.remove('appear');
        el.classList.remove('count-fade-active');
        el.style.opacity = '0';
      }
    });

    // 前綴 "第一步：先拿出/原本一共有 n 顆[主題]！我們來數：" 語音長度估計
    const introDelay = (this.speedMultiplier <= 0.75 ? 3800 : 2800) / this.speedMultiplier;
    // 每個數字唸出的間隔
    const stepInterval = (this.speedMultiplier <= 0.75 ? 850 : 650) / this.speedMultiplier;
    const animDuration = (this.speedMultiplier <= 0.75 ? 1.0 : 0.75);

    for (let i = 0; i < count; i++) {
      const el = itemElements[i];
      if (!el) continue;
      const t = setTimeout(() => {
        if (el) {
          // 當主題物件的數量被念到時, 該物件的透明度要由0%到100%並維持100%, 後續其它顆/個和第1顆/個的機制一樣
          el.classList.remove('count-fade-active');
          el.style.animationDuration = `${animDuration}s`;
          void el.offsetWidth;
          el.classList.add('count-fade-active');
          el.style.opacity = '1';
          this.playSound('pop');
        }
      }, introDelay + i * stepInterval);
      this.step1Timers.push(t);
    }
  }

  stopStep3Cycle() {
    this.step3CycleActive = false;
    if (this.step3CycleTimer) {
      clearTimeout(this.step3CycleTimer);
      this.step3CycleTimer = null;
    }
    // 停止輸入框外框閃爍
    this.stopInputBorderBlink();
    // 停止時將所有 uncounted 項目恢復為 100% 透明度
    const items = document.querySelectorAll('#stageCanvasContainer .uncounted-step3-item');
    items.forEach(el => {
      el.style.opacity = '1';
    });
  }

  startInputBorderBlink() {
    const input = document.getElementById('userAnswerInput');
    if (input && input.value.trim() === '') {
      input.classList.add('input-border-blinking');
    }
  }

  stopInputBorderBlink() {
    const input = document.getElementById('userAnswerInput');
    if (input) {
      input.classList.remove('input-border-blinking');
    }
  }

  startStep3Cycle() {
    this.stopStep3Cycle();
    if (this.currentStep !== 3 || this.isAnswerRevealed) return;

    // 第三步朗讀完, 且尚未輸入答案前, 輸入框的外框要持續閃爍, 直到輸入數字才停止
    this.startInputBorderBlink();

    // 若輸入框已經有填寫正確答案，就不啟動
    const input = document.getElementById('userAnswerInput');
    if (input && input.value.trim() !== '' && parseInt(input.value.trim(), 10) === this.currentProblem.result) {
      return;
    }

    const items = Array.from(document.querySelectorAll('#stageCanvasContainer .uncounted-step3-item'));
    if (items.length === 0) return;

    this.step3CycleActive = true;

    // 初始狀態：先全部改為 0%
    items.forEach(el => {
      el.style.opacity = '0';
    });

    // 依序由 0% 變為 100% 並維持 100%
    const showNext = (index) => {
      if (!this.step3CycleActive) return;

      if (index < items.length) {
        // 當前顆由 0% 變成 100% 並維持 100%
        items[index].style.opacity = '1';
        // 接著換下一顆
        const nextDelay = 800; // 每顆淡入間隔
        this.step3CycleTimer = setTimeout(() => {
          showNext(index + 1);
        }, nextDelay);
      } else {
        // 全部都變成 100% 且維持 3 秒
        this.step3CycleTimer = setTimeout(() => {
          if (!this.step3CycleActive) return;
          // 全部再改為 0%
          items.forEach(el => {
            el.style.opacity = '0';
          });

          // 全部維持 0% 1.2 秒後再重複循環
          this.step3CycleTimer = setTimeout(() => {
            if (!this.step3CycleActive) return;
            showNext(0);
          }, 1200);
        }, 3000);
      }
    };

    // 稍微延遲 300ms 後啟動循環，讓初始 0% 生效
    this.step3CycleTimer = setTimeout(() => {
      showNext(0);
    }, 300);
  }

  createUncountedItemGroup(count, icon) {
    const group = document.createElement('div');
    group.className = 'anim-group';

    if (count === 0) {
      const zeroEl = document.createElement('div');
      zeroEl.style.fontSize = '1.3rem';
      zeroEl.style.fontWeight = '700';
      zeroEl.style.color = '#868e96';
      zeroEl.textContent = '？ 顆 (空)';
      group.appendChild(zeroEl);
      return group;
    }

    // 第三步：每一列/排最多 10 個
    group.classList.add('anim-grid', 'cols-10');
    group.style.setProperty('--cols', String(Math.min(count, 10)));
    let sizeClass = '';
    if (count > 50) {
      group.classList.add('density-mini');
      sizeClass = ' mini';
    } else if (count > 20) {
      group.classList.add('density-compact');
      sizeClass = ' compact';
    }

    for (let i = 0; i < count; i++) {
      const item = document.createElement('div');
      item.className = `anim-item highlight-count uncounted-step3-item${sizeClass}`;
      item.textContent = icon;

      const badge = document.createElement('span');
      badge.className = 'item-badge';
      badge.style.background = '#4dabf7';
      badge.textContent = '?';
      item.appendChild(badge);

      group.appendChild(item);
    }
    return group;
  }

  revealAnswer() {
    this.goToStep(4);
  }

  goToStep(step) {
    this.pause();
    this.currentStep = Math.min(step, this.totalSteps);
    this.executeCurrentStep();
  }

  createItemGroup(count, icon, startIdx = 1, extraClass = '', maxPerRow = 5) {
    const group = document.createElement('div');
    group.className = 'anim-group';

    if (count === 0) {
      const zeroEl = document.createElement('div');
      zeroEl.style.fontSize = '1.3rem';
      zeroEl.style.fontWeight = '700';
      zeroEl.style.color = '#868e96';
      zeroEl.textContent = '0 顆 (空)';
      group.appendChild(zeroEl);
      return group;
    }

    // 第一、二步（及預設群組）：每一列/排最多 5 個
    group.classList.add('anim-grid', `cols-${maxPerRow}`);
    group.style.setProperty('--cols', String(Math.min(count, maxPerRow)));

    for (let i = 0; i < count; i++) {
      const item = document.createElement('div');
      item.className = `anim-item ${extraClass}`;
      item.textContent = icon;

      const badge = document.createElement('span');
      badge.className = 'item-badge';
      badge.textContent = startIdx + i;
      item.appendChild(badge);

      group.appendChild(item);
    }
    return group;
  }

  setNarrator(text) {
    this.narratorText.textContent = text;
  }

  staggerPopSound(count) {
    if (this.soundMuted || count <= 0) return;
    const interval = 120 / this.speedMultiplier;
    for (let i = 0; i < Math.min(count, 10); i++) {
      setTimeout(() => {
        this.playSound('pop');
      }, i * interval);
    }
  }

  staggerDingSound(count) {
    if (this.soundMuted || count <= 0) return;
    const interval = 150 / this.speedMultiplier;
    for (let i = 0; i < Math.min(count, 10); i++) {
      setTimeout(() => {
        this.playSound('ding');
      }, i * interval);
    }
  }
}

// Global instance initialization
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (!window.flashAnimator) {
      window.flashAnimator = new FlashMathAnimator();
    }
  });
} else {
  if (!window.flashAnimator) {
    window.flashAnimator = new FlashMathAnimator();
  }
}
