import LocalLanguageModel from '../llm/LocalLanguageModel.js';

class Handlers {
    static handleFunctionX() {
        console.log('X');
    }

    static handleFunctionY() {
        console.log('Y');
    }

    static async handleMinify() {
        try {
            if (!LocalLanguageModel.isApiAvailable()) {
                alert('Prompt API not available on this device/browser');
                return;
            }

            // get selected text or active input value
            const selection = (window.getSelection && window.getSelection().toString()) || '';
            const active = document.activeElement;
            let activeValue = '';
            if (active && (active.tagName === 'TEXTAREA' || (active.tagName === 'INPUT' && /text|search|url|tel|email/i.test(active.type)))) {
                activeValue = active.value || '';
            }
            let original = selection || activeValue || '';

            // capture the original range or target element so we can restore even if the user
            // focuses the editable overlay before accepting
            let initialRange = null;
            let targetElement = null;
            // remember which element was active when the user invoked Minify
            let originalActiveElement = null;
            try {
                if (selection && window.getSelection) {
                    const sel = window.getSelection();
                    if (sel && sel.rangeCount > 0) {
                        initialRange = sel.getRangeAt(0).cloneRange();
                    }
                }
            } catch (e) { initialRange = null; }
            try {
                if (!initialRange && active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
                    targetElement = active;
                }
                // capture whichever element was active at invocation time (even if selection exists)
                try { originalActiveElement = active || null; } catch (e) { originalActiveElement = null; }
            } catch (e) { targetElement = null; }

            // helper: find nearest text input/textarea/contenteditable to an anchor rect
            function findNearestTextInput(anchorRect) {
                try {
                    const candidates = Array.from(document.querySelectorAll('input[type="text"], input[type="search"], input[type="url"], input[type="tel"], input[type="email"], textarea, [contenteditable="true"]'));
                    if (!candidates || candidates.length === 0) return null;
                    const ax = (anchorRect.left || 0) + (anchorRect.width || 0) / 2 + window.scrollX;
                    const ay = (anchorRect.top || 0) + ((anchorRect.height || 0) / 2) + window.scrollY;
                    let best = null;
                    let bestDist = Infinity;
                    for (const el of candidates) {
                        try {
                            const rect = el.getBoundingClientRect();
                            if (!rect || (rect.width === 0 && rect.height === 0)) continue;
                            const cx = rect.left + rect.width / 2 + window.scrollX;
                            const cy = rect.top + rect.height / 2 + window.scrollY;
                            const dx = cx - ax;
                            const dy = cy - ay;
                            const dist = Math.sqrt(dx * dx + dy * dy);
                            // prefer visible and non-disabled
                            const style = window.getComputedStyle(el);
                            if (style && (style.visibility === 'hidden' || style.display === 'none')) continue;
                            if (el.disabled) continue;
                            if (dist < bestDist) {
                                bestDist = dist;
                                best = el;
                            }
                        } catch (e) { /* ignore per-element errors */ }
                    }
                    // threshold to avoid picking something very far away
                    if (bestDist < 800) return best;
                } catch (e) { }
                return null;
            }

            // helper: create overlay anchored to a rect
            function createOverlayAtRect(rect) {
                // remove existing overlay if present
                const existing = document.getElementById('ghci-minify-overlay');
                if (existing) existing.remove();

                const overlay = document.createElement('div');
                overlay.id = 'ghci-minify-overlay';
                overlay.style.position = 'absolute';
                overlay.style.zIndex = 2147483647;
                overlay.style.left = `${Math.max(8, rect.left + window.scrollX)}px`;
                // place above the rect if there's space, else below
                const overlayWidth = Math.min(520, Math.max(260, rect.width));
                overlay.style.width = overlayWidth + 'px';
                const topCandidate = rect.top + window.scrollY - 12 - 120; // try above
                if (topCandidate > 8) {
                    overlay.style.top = `${topCandidate}px`;
                } else {
                    overlay.style.top = `${rect.bottom + window.scrollY + 8}px`;
                }
                overlay.style.background = 'linear-gradient(180deg, rgba(11,16,32,0.98), rgba(15,23,36,0.98))';
                overlay.style.border = '1px solid rgba(255,255,255,0.06)';
                overlay.style.borderRadius = '10px';
                overlay.style.padding = '10px';
                overlay.style.boxShadow = '0 8px 30px rgba(2,6,23,0.6)';
                overlay.style.color = '#e6eef8';

                // inner editable area
                const editable = document.createElement('div');
                editable.id = 'ghci-minify-editable';
                editable.contentEditable = 'true';
                editable.style.minHeight = '44px';
                editable.style.maxHeight = '220px';
                editable.style.overflow = 'auto';
                editable.style.whiteSpace = 'pre-wrap';
                editable.style.wordBreak = 'break-word';
                editable.style.padding = '8px';
                editable.style.borderRadius = '8px';
                editable.style.background = 'rgba(255,255,255,0.02)';
                editable.style.fontFamily = 'Gabarito, Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial';
                editable.style.fontSize = '13px';

                // controls container
                const controls = document.createElement('div');
                controls.style.display = 'flex';
                controls.style.flexDirection = 'column';
                controls.style.gap = '8px';
                controls.style.marginLeft = '8px';
                controls.style.alignItems = 'stretch';

                // buttons: regenerate, accept, close
                // icon buttons: regenerate and accept (tick)
                const regenBtn = document.createElement('button');
                regenBtn.className = 'ghci-minify-regenerate icon-button';
                regenBtn.title = 'Regenerate';
                regenBtn.style.padding = '8px';
                regenBtn.style.borderRadius = '8px';
                regenBtn.style.background = 'transparent';
                regenBtn.style.color = '#e6eef8';
                regenBtn.style.border = '1px solid rgba(255,255,255,0.04)';

                const acceptBtn = document.createElement('button');
                acceptBtn.className = 'ghci-minify-accept icon-button';
                acceptBtn.title = 'Accept';
                acceptBtn.style.padding = '8px';
                acceptBtn.style.borderRadius = '8px';
                acceptBtn.style.background = 'transparent';
                acceptBtn.style.color = '#e6eef8';
                acceptBtn.style.border = '1px solid rgba(255,255,255,0.04)';

                // create small inline SVG icons
                const ns = 'http://www.w3.org/2000/svg';
                const svgRegen = document.createElementNS(ns, 'svg');
                svgRegen.setAttribute('viewBox', '0 0 32 32');
                svgRegen.setAttribute('width', '16');
                svgRegen.setAttribute('height', '16');
                svgRegen.setAttribute('fill', 'none');
                svgRegen.setAttribute('stroke', 'currentColor');
                svgRegen.setAttribute('stroke-width', '2');
                svgRegen.setAttribute('stroke-linecap', 'round');
                svgRegen.setAttribute('stroke-linejoin', 'round');
                // user-provided path (history/refresh style)
                svgRegen.innerHTML = '<path d="M29 16c0 6-5 13-13 13S3 22 3 16S8 3 16 3c5 0 9 3 11 6m-7 1l7-1l1-7" />';

                const svgTick = document.createElementNS(ns, 'svg');
                svgTick.setAttribute('viewBox', '0 0 16 16');
                svgTick.setAttribute('width', '16');
                svgTick.setAttribute('height', '16');
                svgTick.setAttribute('fill', 'none');
                svgTick.setAttribute('stroke', 'currentColor');
                svgTick.setAttribute('stroke-width', '1.5');
                svgTick.setAttribute('stroke-linecap', 'round');
                svgTick.setAttribute('stroke-linejoin', 'round');
                // user-provided tick polyline
                svgTick.innerHTML = '<polyline points="2.75 8.75 6.25 12.25 13.25 4.75" />';

                regenBtn.appendChild(svgRegen);
                acceptBtn.appendChild(svgTick);

                const wrapper = document.createElement('div');
                wrapper.style.display = 'flex';
                wrapper.style.gap = '8px';

                const left = document.createElement('div');
                left.style.flex = '1';
                left.appendChild(editable);
                // make left relative so we can position an inline copy button inside the text box
                left.style.position = 'relative';
                // inline copy button inside the editable area (top-right)
                const inlineCopyBtn = document.createElement('button');
                inlineCopyBtn.className = 'ghci-minify-copy icon-button';
                inlineCopyBtn.title = 'Copy';
                inlineCopyBtn.type = 'button';
                inlineCopyBtn.style.position = 'absolute';
                inlineCopyBtn.style.top = '8px';
                inlineCopyBtn.style.right = '8px';
                inlineCopyBtn.style.padding = '6px';
                inlineCopyBtn.style.borderRadius = '6px';
                inlineCopyBtn.style.background = 'transparent';
                inlineCopyBtn.style.color = '#e6eef8';
                inlineCopyBtn.style.border = '1px solid rgba(255,255,255,0.04)';
                inlineCopyBtn.style.zIndex = '10';
                const svgInlineCopy = document.createElementNS(ns, 'svg');
                svgInlineCopy.setAttribute('viewBox', '0 0 24 24');
                svgInlineCopy.setAttribute('width', '14');
                svgInlineCopy.setAttribute('height', '14');
                svgInlineCopy.setAttribute('fill', 'none');
                svgInlineCopy.setAttribute('stroke', 'currentColor');
                svgInlineCopy.setAttribute('stroke-width', '1.5');
                svgInlineCopy.setAttribute('stroke-linecap', 'round');
                svgInlineCopy.setAttribute('stroke-linejoin', 'round');
                svgInlineCopy.innerHTML = '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>';
                inlineCopyBtn.appendChild(svgInlineCopy);
                left.appendChild(inlineCopyBtn);
                // copy -> show feedback -> close overlay
                inlineCopyBtn.addEventListener('click', async (ev) => {
                    ev.stopPropagation();
                    const textToCopy = (editable.textContent || '').trim();
                    try {
                        await navigator.clipboard.writeText(textToCopy);
                        // provide immediate feedback
                        // replace icon with 'Copied' text briefly
                        inlineCopyBtn.textContent = 'Copied';
                        // close the overlay shortly after
                        setTimeout(() => {
                            const el = document.getElementById('ghci-minify-overlay');
                            if (el) el.remove();
                        }, 600);
                    } catch (err) {
                        console.error('clipboard write failed', err);
                    }
                });

                const right = document.createElement('div');
                right.style.display = 'flex';
                right.style.flexDirection = 'row';
                right.style.justifyContent = 'flex-start';
                right.style.alignItems = 'center';
                right.style.gap = '8px';
                // regenerate button
                right.appendChild(regenBtn);

                // We'll create an inline copy button inside the editable area (below) so it's visually part of the text box

                // accept button
                right.appendChild(acceptBtn);

                // close button (inline, similar style to other buttons)
                const closeBtn = document.createElement('button');
                closeBtn.className = 'ghci-minify-close icon-button';
                closeBtn.type = 'button';
                closeBtn.title = 'Close';
                closeBtn.style.padding = '8px';
                closeBtn.style.borderRadius = '8px';
                closeBtn.style.background = 'transparent';
                closeBtn.style.color = '#e6eef8';
                closeBtn.style.border = '1px solid rgba(255,255,255,0.04)';
                const svgCloseIcon = document.createElementNS(ns, 'svg');
                svgCloseIcon.setAttribute('viewBox', '0 0 16 16');
                svgCloseIcon.setAttribute('width', '14');
                svgCloseIcon.setAttribute('height', '14');
                svgCloseIcon.setAttribute('fill', 'none');
                svgCloseIcon.setAttribute('stroke', 'currentColor');
                svgCloseIcon.setAttribute('stroke-width', '1.5');
                svgCloseIcon.setAttribute('stroke-linecap', 'round');
                svgCloseIcon.setAttribute('stroke-linejoin', 'round');
                svgCloseIcon.innerHTML = '<line x1="12" y1="4" x2="4" y2="12"></line><line x1="4" y1="4" x2="12" y2="12"></line>';
                closeBtn.appendChild(svgCloseIcon);
                closeBtn.addEventListener('click', (ev) => { ev.stopPropagation(); overlay.remove(); });
                right.appendChild(closeBtn);

                wrapper.appendChild(left);
                wrapper.appendChild(right);

                overlay.appendChild(wrapper);

                document.body.appendChild(overlay);

                // close when clicking outside the inner wrapper
                overlay.addEventListener('mousedown', (e) => {
                    if (e.target === overlay) {
                        overlay.remove();
                    }
                });

                // make draggable by pointer (but not when interacting with editable area or controls)
                overlay.style.cursor = 'grab';
                let isDragging = false;
                let dragOffsetX = 0;
                let dragOffsetY = 0;

                const onPointerDown = (e) => {
                    // only left button
                    if (e.button && e.button !== 0) return;
                    // don't start dragging when interacting with editable, controls, or any icon button
                    // this prevents clicks on the inline copy button (and other controls) from initiating a drag
                    try {
                        if (editable.contains(e.target) || (e.target && e.target.closest && e.target.closest('.icon-button'))) return;
                    } catch (err) {
                        // defensive: if closest throws, bail out of dragging start
                        return;
                    }
                    isDragging = true;
                    try { overlay.setPointerCapture && overlay.setPointerCapture(e.pointerId); } catch (er) { }
                    overlay.style.cursor = 'grabbing';
                    const rect = overlay.getBoundingClientRect();
                    dragOffsetX = e.clientX - rect.left;
                    dragOffsetY = e.clientY - rect.top;
                    // prevent text selection while dragging
                    e.preventDefault();
                };

                const onPointerMove = (e) => {
                    if (!isDragging) return;
                    // position relative to viewport + scroll
                    const left = Math.max(8, e.clientX - dragOffsetX + window.scrollX);
                    const top = Math.max(8, e.clientY - dragOffsetY + window.scrollY);
                    overlay.style.left = left + 'px';
                    overlay.style.top = top + 'px';
                };

                const onPointerUp = (e) => {
                    if (!isDragging) return;
                    isDragging = false;
                    try { overlay.releasePointerCapture && overlay.releasePointerCapture(e.pointerId); } catch (er) { }
                    overlay.style.cursor = 'grab';
                };

                overlay.addEventListener('pointerdown', onPointerDown);
                document.addEventListener('pointermove', onPointerMove);
                document.addEventListener('pointerup', onPointerUp);

                // close on Escape key
                const onKeyDown = (e) => {
                    if (e.key === 'Escape' || e.key === 'Esc') {
                        const el = document.getElementById('ghci-minify-overlay');
                        if (el) el.remove();
                    }
                };
                document.addEventListener('keydown', onKeyDown, { capture: true });

                return { overlay, editable, regenBtn, acceptBtn, _cleanupHooks: { onPointerDown, onPointerMove, onPointerUp, onKeyDown } };
            }

            // create session options
            const sessionOpts = {
                initialPrompts: [
                    { role: 'system', content: 'You are a prompt-minifier: concisely rephrase and minify the user\'s prompt while preserving the core intent and desired output quality. Output a single concise prompt suitable for feeding to an LLM.' }
                ],
                topK: 10,
                temperature: 0.2
            };

            let session = await LocalLanguageModel.createSession(sessionOpts);
            let currentAbort = null;

            // determine anchor rect: prefer selection range, else active element, else viewport center
            let anchorRect = { left: 20, top: 20, bottom: 60, width: 300 };
            try {
                if (selection && selection.length > 0) {
                    const sel = window.getSelection();
                    if (sel && sel.rangeCount > 0) {
                        const r = sel.getRangeAt(0);
                        const rect = r.getBoundingClientRect();
                        if (rect && (rect.width || rect.height)) anchorRect = rect;
                    }
                } else if (active && active.getBoundingClientRect) {
                    anchorRect = active.getBoundingClientRect();
                }
                // if we still don't have an initialRange/targetElement, try to find a nearby input
                if (!initialRange && !targetElement) {
                    const nearest = findNearestTextInput(anchorRect);
                    if (nearest) {
                        targetElement = nearest;
                        try { anchorRect = nearest.getBoundingClientRect(); } catch (e) { }
                    }
                }
                // if we found a targetElement and don't yet have original content, grab it
                try {
                    if ((!original || original.length === 0) && targetElement) {
                        const val = (targetElement.tagName === 'TEXTAREA' || targetElement.tagName === 'INPUT') ? targetElement.value : (targetElement.textContent || '');
                        original = String(val || '').trim();
                    }
                } catch (e) { }

                // if after attempting to find a nearby input we still have no text, bail out
                if (!original || original.length === 0) {
                    alert('No text selected or active input found to minify. Click inside a text field or select text and try again.');
                    return;
                }
            } catch (e) { }

            const { overlay, editable, regenBtn, acceptBtn, _cleanupHooks } = createOverlayAtRect(anchorRect);

            // notify popup/background that minify window is open
            try {
                chrome.runtime.sendMessage({ type: 'MINIFY_WINDOW_OPENED' }).catch(() => { });
            } catch (e) { /* ignore */ }

            // typing helper
            function typeWriteText(targetEl, text, speed = 6) {
                return new Promise((resolve) => {
                    let i = 0;
                    function step() {
                        const chunk = text.slice(i, i + 1);
                        targetEl.textContent += chunk;
                        i += 1;
                        targetEl.parentElement && (targetEl.parentElement.scrollTop = targetEl.parentElement.scrollHeight);
                        if (i < text.length) setTimeout(step, speed);
                        else resolve();
                    }
                    step();
                });
            }

            async function runStream(instruction) {
                // abort previous
                try { if (currentAbort) currentAbort.abort(); } catch (e) { }
                const controller = new AbortController();
                currentAbort = controller;
                editable.textContent = '';

                try {
                    const stream = LocalLanguageModel.promptStreaming(session, instruction, { signal: controller.signal });
                    let buffer = '';
                    for await (const chunk of stream) {
                        const textChunk = String(chunk);
                        // accumulate then typewrite small chunks for effect
                        buffer += textChunk;
                        // flush buffer in 10-char slices
                        while (buffer.length >= 10) {
                            const piece = buffer.slice(0, 10);
                            buffer = buffer.slice(10);
                            await typeWriteText(editable, piece, 8);
                        }
                    }
                    // flush remaining
                    if (buffer.length > 0) await typeWriteText(editable, buffer, 8);
                } catch (err) {
                    if (err && err.name === 'AbortError') {
                        // aborted
                    } else {
                        // fallback to single prompt
                        try {
                            const resp = await LocalLanguageModel.prompt(session, instruction);
                            await typeWriteText(editable, String(resp).trim(), 8);
                        } catch (e) {
                            editable.textContent = 'Error: ' + String(e);
                        }
                    }
                } finally {
                    currentAbort = null;
                }
            }

            const instructionBase = `Minify the following prompt while preserving intent and desired output quality:\n\n${original}`;
            // start streaming
            runStream(instructionBase).catch(e => console.error('stream error', e));

            regenBtn.addEventListener('click', async () => {
                try {
                    // restart session for regeneration
                    try { LocalLanguageModel.destroy(session); } catch (e) { }
                    session = await LocalLanguageModel.createSession(sessionOpts);
                    await runStream(instructionBase);
                } catch (e) {
                    console.error('regenerate error', e);
                }
            });

            acceptBtn.addEventListener('click', async () => {
                // take editable text and apply to selection/active/copy
                const finalText = (editable.textContent || '').trim();
                try {
                    // Special-case replacements for known platforms
                    try {
                        // ChatGPT: replace text in #prompt-textarea > p
                        const chatP = document.querySelector('#prompt-textarea > p');
                        if (chatP) {
                            try {
                                chatP.textContent = finalText;
                                const dispatchTarget = chatP.closest('[contenteditable="true"]') || chatP.closest('textarea') || chatP.parentElement || chatP;
                                try {
                                    dispatchTarget.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
                                    dispatchTarget.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
                                    try { dispatchTarget.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: finalText })); } catch (e) { }
                                } catch (e) { }
                                try { if (currentAbort) currentAbort.abort(); } catch (e) { }
                                try { LocalLanguageModel.destroy(session); } catch (e) { }
                                const el2 = document.getElementById('ghci-minify-overlay'); if (el2) el2.remove();
                                return;
                            } catch (e) { /* fall through to other handlers */ }
                        }
                    } catch (e) { /* ignore platform-specific fallback errors */ }

                    try {
                        // Gemini: replace text in .new-input-ui > p (Quill-style)
                        const gemP = document.querySelector('.new-input-ui > p');
                        if (gemP) {
                            try {
                                // Quill editors often use innerHTML; set textContent to keep it plain
                                gemP.textContent = finalText;
                                const dispatchTarget = gemP.closest('[contenteditable="true"]') || gemP.closest('input-area-v2') || gemP.parentElement || gemP;
                                try {
                                    dispatchTarget.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
                                    dispatchTarget.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
                                    try { dispatchTarget.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: finalText })); } catch (e) { }
                                } catch (e) { }
                                try { if (currentAbort) currentAbort.abort(); } catch (e) { }
                                try { LocalLanguageModel.destroy(session); } catch (e) { }
                                const el2 = document.getElementById('ghci-minify-overlay'); if (el2) el2.remove();
                                return;
                            } catch (e) { /* fall through */ }
                        }
                    } catch (e) { /* ignore */ }

                    // prefer restoring to the originally captured range/element so accept works
                    // even if the user focused the overlay while editing
                    // Prefer applying to the input/textarea that was focused when Minify was invoked
                    if (originalActiveElement && (originalActiveElement.tagName === 'TEXTAREA' || originalActiveElement.tagName === 'INPUT')) {
                        try {
                            originalActiveElement.focus && originalActiveElement.focus();

                            // Set the value using multiple methods for better compatibility
                            const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                                window.HTMLTextAreaElement.prototype,
                                'value'
                            )?.set || Object.getOwnPropertyDescriptor(
                                window.HTMLInputElement.prototype,
                                'value'
                            )?.set;

                            if (nativeInputValueSetter) {
                                nativeInputValueSetter.call(originalActiveElement, finalText);
                            } else {
                                originalActiveElement.value = finalText;
                            }

                            // move caret to end
                            try { originalActiveElement.selectionStart = originalActiveElement.value.length; originalActiveElement.selectionEnd = originalActiveElement.value.length; } catch (e) { }

                            // dispatch multiple events to ensure frameworks detect the change
                            const events = [
                                new Event('input', { bubbles: true, cancelable: true }),
                                new Event('change', { bubbles: true, cancelable: true }),
                                new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: finalText })
                            ];
                            events.forEach(ev => {
                                try { originalActiveElement.dispatchEvent(ev); } catch (e) { }
                            });

                            // cleanup and return early
                            try { if (currentAbort) currentAbort.abort(); } catch (e) { }
                            try { LocalLanguageModel.destroy(session); } catch (e) { }
                            const el2 = document.getElementById('ghci-minify-overlay'); if (el2) el2.remove();
                            return;
                        } catch (e) {
                            console.error('apply to original active input failed', e);
                        }
                    }

                    if (initialRange) {
                        try {
                            // make a copy to avoid modifying the stored range
                            const r = initialRange.cloneRange();
                            r.deleteContents();
                            r.insertNode(document.createTextNode(finalText));
                        } catch (e) {
                            console.error('apply to range failed', e);
                            // fallback to selection/apply
                            const sel = window.getSelection && window.getSelection();
                            if (sel && sel.rangeCount > 0) {
                                const range = sel.getRangeAt(0);
                                range.deleteContents();
                                range.insertNode(document.createTextNode(finalText));
                                sel.removeAllRanges();
                            }
                        }
                    } else if (targetElement && (targetElement.tagName === 'TEXTAREA' || targetElement.tagName === 'INPUT')) {
                        try {
                            // Use native setter for better React compatibility
                            const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                                window.HTMLTextAreaElement.prototype,
                                'value'
                            )?.set || Object.getOwnPropertyDescriptor(
                                window.HTMLInputElement.prototype,
                                'value'
                            )?.set;

                            if (nativeInputValueSetter) {
                                nativeInputValueSetter.call(targetElement, finalText);
                            } else {
                                targetElement.value = finalText;
                            }

                            // dispatch multiple events so frameworks detect the change
                            const events = [
                                new Event('input', { bubbles: true, cancelable: true }),
                                new Event('change', { bubbles: true, cancelable: true }),
                                new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: finalText })
                            ];
                            events.forEach(ev => {
                                try { targetElement.dispatchEvent(ev); } catch (e) { }
                            });
                        } catch (e) {
                            console.error('apply to input failed', e);
                        }
                    } else if (selection && selection.length > 0) {
                        const sel = window.getSelection();
                        if (sel && sel.rangeCount > 0) {
                            const range = sel.getRangeAt(0);
                            range.deleteContents();
                            range.insertNode(document.createTextNode(finalText));
                            sel.removeAllRanges();
                        }
                    } else if (active && (active.tagName === 'TEXTAREA' || active.tagName === 'INPUT')) {
                        // Use native setter for better React compatibility
                        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
                            window.HTMLTextAreaElement.prototype,
                            'value'
                        )?.set || Object.getOwnPropertyDescriptor(
                            window.HTMLInputElement.prototype,
                            'value'
                        )?.set;

                        if (nativeInputValueSetter) {
                            nativeInputValueSetter.call(active, finalText);
                        } else {
                            active.value = finalText;
                        }

                        // dispatch events
                        const events = [
                            new Event('input', { bubbles: true, cancelable: true }),
                            new Event('change', { bubbles: true, cancelable: true })
                        ];
                        events.forEach(ev => {
                            try { active.dispatchEvent(ev); } catch (e) { }
                        });
                    } else {
                        try { await navigator.clipboard.writeText(finalText); } catch (e) { /* silent fallback */ }
                    }
                } catch (e) {
                    console.error('apply final prompt error', e);
                } finally {
                    // cleanup
                    try { if (currentAbort) currentAbort.abort(); } catch (e) { }
                    try { LocalLanguageModel.destroy(session); } catch (e) { }
                    const el = document.getElementById('ghci-minify-overlay'); if (el) el.remove();
                }
            });

            // when overlay removed, ensure cleanup
            const observer = new MutationObserver(() => {
                if (!document.getElementById('ghci-minify-overlay')) {
                    try { if (currentAbort) currentAbort.abort(); } catch (e) { }
                    try { LocalLanguageModel.destroy(session); } catch (e) { }
                    // remove any global listeners we added for dragging/escape
                    try {
                        if (_cleanupHooks) {
                            const { onPointerDown, onPointerMove, onPointerUp, onKeyDown } = _cleanupHooks;
                            try { overlay.removeEventListener('pointerdown', onPointerDown); } catch (e) { }
                            try { document.removeEventListener('pointermove', onPointerMove); } catch (e) { }
                            try { document.removeEventListener('pointerup', onPointerUp); } catch (e) { }
                            try { document.removeEventListener('keydown', onKeyDown, true); } catch (e) { }
                        }
                    } catch (e) { }
                    observer.disconnect();
                    // notify popup/background that minify window is closed
                    try {
                        chrome.runtime.sendMessage({ type: 'MINIFY_WINDOW_CLOSED' }).catch(() => { });
                    } catch (e) { /* ignore */ }
                }
            });
            observer.observe(document.body, { childList: true, subtree: false });

            return; // done
        } catch (err) {
            console.error(err);
            alert('Minify failed: ' + String(err));
        }
    }

    // Brainstorm sidebar functionality removed

    static async handleLLM() {
        try {
            if (!LocalLanguageModel.isApiAvailable()) {
                console.warn('Prompt API not available');
                alert('Prompt API not available on this device/browser');
                return;
            }

            const availability = await LocalLanguageModel.availability();

            if (availability === 'unavailable') {
                alert('Model not available on this device');
                return;
            }

            const session = await LocalLanguageModel.createSession({
                monitor: m => {
                    m.addEventListener('downloadprogress', event => {
                        if (event && event.total) {
                            const percentageComplete = Math.round((event.loaded / event.total) * 100);
                            console.log('Model download:', percentageComplete + '%');
                        }
                    });
                },
                initialPrompts: [
                    { role: 'system', content: 'You are a helpful assistant.' }
                ]
            });

            try {
                const promptText = 'Say hello in one sentence.';
                const result = await LocalLanguageModel.prompt(session, promptText);
                console.log('LLM result', result);
                alert('LLM response:\n' + String(result).slice(0, 1000));
            } catch (err) {
                console.error('Prompt error', err);
                alert('LLM prompt failed: ' + String(err));
            } finally {
                LocalLanguageModel.destroy(session);
            }
        } catch (err) {
            console.error(err);
            alert('LLM error: ' + String(err));
        }
    }
}

export default Handlers;
