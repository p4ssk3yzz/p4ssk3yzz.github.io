/**
 * p4ssk3yzz AI — Frontend Controller
 * Clean, zero-dependency interaction layer with backend-ready event hooks.
 */

(() => {
  'use strict';

  // DOM Elements
  const appShell = document.getElementById('appShell');
  const ambientCubes = document.getElementById('ambientCubes');
  const conversationViewport = document.getElementById('conversationViewport');
  const conversationTrack = document.getElementById('conversationTrack');
  const chatForm = document.getElementById('chatForm');
  const messageInput = document.getElementById('messageInput');
  const imageBtn = document.getElementById('imageBtn');
  const imageInput = document.getElementById('imageInput');
  const attachmentPreview = document.getElementById('attachmentPreview');
  const previewThumbnail = document.getElementById('previewThumbnail');
  const previewName = document.getElementById('previewName');
  const removeAttachmentBtn = document.getElementById('removeAttachment');
  const voiceBtn = document.getElementById('voiceBtn');
  const sendBtn = document.getElementById('sendBtn');
  const statusToast = document.getElementById('statusToast');

  // Application State
  let stagedImage = null;
  let recognition = null;
  let isListening = false;
  let toastTimeout = null;

  /* ========================================================================
     1. Ambient Floating Glowing Cubes Generator
     ======================================================================== */
  function initAmbientCubes() {
    if (!ambientCubes) return;

    const cubeCount = window.innerWidth < 600 ? 9 : 15;
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < cubeCount; i++) {
      const cube = document.createElement('div');
      cube.className = 'floating-cube';

      const size = Math.floor(Math.random() * 54) + 24; // 24px to 78px
      const left = Math.random() * 96; // 0% to 96%
      const duration = (Math.random() * 16 + 18).toFixed(1); // 18s to 34s
      const delay = -(Math.random() * 25).toFixed(1); // staggered start
      const driftX = `${Math.floor(Math.random() * 80 - 40)}px`;
      const opacity = (Math.random() * 0.35 + 0.35).toFixed(2);

      cube.style.width = `${size}px`;
      cube.style.height = `${size}px`;
      cube.style.left = `${left}%`;
      cube.style.animationDuration = `${duration}s`;
      cube.style.animationDelay = `${delay}s`;
      cube.style.setProperty('--drift-x', driftX);
      cube.style.setProperty('--cube-opacity', opacity);

      fragment.appendChild(cube);
    }

    ambientCubes.appendChild(fragment);
  }

  /* ========================================================================
     2. Utility & UI State Helpers
     ======================================================================== */
  function showStatus(message, duration = 3500) {
    statusToast.textContent = message;
    statusToast.classList.add('visible');

    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      statusToast.classList.remove('visible');
    }, duration);
  }

  function updateSendButtonState() {
    const hasText = messageInput.value.trim().length > 0;
    const hasMedia = stagedImage !== null;
    sendBtn.disabled = !(hasText || hasMedia);
  }

  function autoResizeTextarea() {
    messageInput.style.height = 'auto';
    messageInput.style.height = `${Math.min(messageInput.scrollHeight, 160)}px`;
  }

  /* ========================================================================
     3. Image Attachment Handling
     ======================================================================== */
  imageBtn.addEventListener('click', () => {
    imageInput.click();
  });

  imageInput.addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showStatus('Please select a valid image file.');
      imageInput.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      stagedImage = {
        file,
        dataUrl: e.target.result,
        name: file.name,
      };
      previewThumbnail.src = stagedImage.dataUrl;
      previewName.textContent = stagedImage.name;
      attachmentPreview.hidden = false;
      updateSendButtonState();
      messageInput.focus();
    };
    reader.readAsDataURL(file);
  });

  function clearStagedImage() {
    stagedImage = null;
    imageInput.value = '';
    previewThumbnail.src = '';
    previewName.textContent = '';
    attachmentPreview.hidden = true;
    updateSendButtonState();
  }

  removeAttachmentBtn.addEventListener('click', clearStagedImage);

  /* ========================================================================
     4. Browser Voice Input (Web Speech API)
     ======================================================================== */
  function setupVoiceRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      voiceBtn.addEventListener('click', () => {
        showStatus('Voice input is not supported in this browser.');
      });
      return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;

    let baseTranscript = '';

    recognition.onstart = () => {
      isListening = true;
      baseTranscript = messageInput.value;
      voiceBtn.classList.add('is-listening');
      voiceBtn.setAttribute('aria-label', 'Stop listening');
      showStatus('Listening...', 10000);
    };

    recognition.onresult = (event) => {
      let interim = '';
      let finalChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript;
        } else {
          interim += transcript;
        }
      }

      if (finalChunk) {
        baseTranscript = baseTranscript
          ? `${baseTranscript.trim()} ${finalChunk.trim()}`
          : finalChunk.trim();
      }

      const displayValue = interim
        ? `${baseTranscript} ${interim}`.trim()
        : baseTranscript;

      messageInput.value = displayValue;
      autoResizeTextarea();
      updateSendButtonState();
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        showStatus('Microphone access denied. Check browser permissions.');
      } else if (event.error === 'no-speech') {
        showStatus('No speech detected.');
      } else {
        showStatus('Voice input interrupted.');
      }
    };

    recognition.onend = () => {
      isListening = false;
      voiceBtn.classList.remove('is-listening');
      voiceBtn.setAttribute('aria-label', 'Voice input');
      statusToast.classList.remove('visible');
      messageInput.focus();
    };

    voiceBtn.addEventListener('click', () => {
      if (isListening) {
        recognition.stop();
      } else {
        try {
          recognition.start();
        } catch {
          showStatus('Unable to start microphone.');
        }
      }
    });
  }

  /* ========================================================================
     5. Conversation Rendering & Backend Integration Bridge
     ======================================================================== */
  function revealConversationArea() {
    if (conversationViewport.hidden) {
      conversationViewport.hidden = false;
      appShell.classList.add('has-messages');
    }
  }

  function appendUserMessage(text, imageObj) {
    revealConversationArea();

    const entry = document.createElement('article');
    entry.className = 'message-entry user';

    if (imageObj?.dataUrl) {
      const img = document.createElement('img');
      img.src = imageObj.dataUrl;
      img.alt = imageObj.name || 'Uploaded image';
      img.className = 'message-image';
      entry.appendChild(img);
    }

    if (text) {
      const bubble = document.createElement('div');
      bubble.className = 'message-bubble';
      bubble.textContent = text;
      entry.appendChild(bubble);
    }

    conversationTrack.appendChild(entry);
    scrollToBottom();
  }

  function showAwaitingBackendIndicator() {
    removeAwaitingBackendIndicator();

    const indicator = document.createElement('div');
    indicator.className = 'message-entry assistant';
    indicator.id = 'awaitingBackendIndicator';
    indicator.innerHTML = `
      <div class="backend-pending-dot" aria-label="Awaiting backend connection">
        <span></span>
        p4ssk3yzz AI ready for backend stream
      </div>
    `;
    conversationTrack.appendChild(indicator);
    scrollToBottom();
  }

  function removeAwaitingBackendIndicator() {
    const existing = document.getElementById('awaitingBackendIndicator');
    if (existing) existing.remove();
  }

  function scrollToBottom() {
    conversationViewport.scrollTo({
      top: conversationViewport.scrollHeight,
      behavior: 'smooth',
    });
  }

  function handleMessageSubmit(event) {
    event.preventDefault();

    const text = messageInput.value.trim();
    if (!text && !stagedImage) return;

    if (isListening && recognition) {
      recognition.stop();
    }

    const payload = {
      text,
      image: stagedImage ? stagedImage.file : null,
      imageDataUrl: stagedImage ? stagedImage.dataUrl : null,
      timestamp: new Date().toISOString(),
    };

    // Render user message cleanly
    appendUserMessage(payload.text, stagedImage);

    // Reset input state
    messageInput.value = '';
    autoResizeTextarea();
    clearStagedImage();

    // Show clean awaiting-backend status without generating fake AI text
    showAwaitingBackendIndicator();

    // Dispatch custom event for real AI backend integration
    window.dispatchEvent(
      new CustomEvent('p4ssk3yzz:message', { detail: payload })
    );

    if (typeof window.p4ssk3yzzAI.onSend === 'function') {
      window.p4ssk3yzzAI.onSend(payload);
    }
  }

  /* ========================================================================
     6. Input Keyboard Controls (Enter vs Shift + Enter)
     ======================================================================== */
  messageInput.addEventListener('input', () => {
    autoResizeTextarea();
    updateSendButtonState();
  });

  messageInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (!sendBtn.disabled) {
        chatForm.requestSubmit();
      }
    }
  });

  chatForm.addEventListener('submit', handleMessageSubmit);

  /* ========================================================================
     7. Public API for Future Real AI Backend Integration
     ======================================================================== */
  window.p4ssk3yzzAI = {
    onSend: null,

    /**
     * Call this method from your backend client / SSE stream
     * to render real assistant responses into the UI.
     */
    renderAssistantResponse(markdownOrText) {
      revealConversationArea();
      removeAwaitingBackendIndicator();

      const entry = document.createElement('article');
      entry.className = 'message-entry assistant';

      const bubble = document.createElement('div');
      bubble.className = 'message-bubble';
      bubble.textContent = markdownOrText;

      entry.appendChild(bubble);
      conversationTrack.appendChild(entry);
      scrollToBottom();
      return bubble;
    },
  };

  // Initialize
  initAmbientCubes();
  setupVoiceRecognition();
})();
