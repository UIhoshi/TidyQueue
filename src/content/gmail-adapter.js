(function (global) {
  const DELETE_LABELS = ['delete', '删除', '削除', '삭제', 'eliminar', 'supprimer', 'löschen', 'excluir', 'elimina'];
  const CANCEL_LABELS = ['cancel', '取消', 'キャンセル', '취소', 'cancelar', 'annuler', 'abbrechen', 'annulla'];
  const RENAME_LABELS = ['rename', '重命名', '名前を変更', '이름 변경', 'renombrar', 'renommer', 'umbenennen', 'renomear', 'rinomina'];
  const MORE_LABELS = ['more options', 'more', 'option', 'action', 'menu', '更多', '选项', 'その他', 'オプション', 'メニュー', '더보기', 'más', 'plus', 'mehr', 'mais', 'altro'];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function accessibleText(node, documentRef) {
    const parts = [
      node?.textContent || '',
      node?.getAttribute?.('aria-label') || '',
      node?.getAttribute?.('title') || ''
    ];
    for (const attr of ['aria-describedby', 'aria-labelledby']) {
      const ids = String(node?.getAttribute?.(attr) || '').trim().split(/\s+/).filter(Boolean);
      for (const id of ids) {
        const refNode = documentRef?.getElementById?.(id);
        if (refNode?.textContent) parts.push(refNode.textContent);
      }
    }
    return parts.join(' ').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function normalizedText(node) {
    return (node?.textContent || node?.getAttribute?.('aria-label') || node?.getAttribute?.('title') || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function labelIncludes(node, labels, documentRef) {
    const text = documentRef ? accessibleText(node, documentRef) : normalizedText(node);
    return labels.some((label) => text.includes(label));
  }

  function labelMatchesExact(node, labels) {
    return labels.includes(normalizedText(node));
  }

  function isRecentsHistoryRow(row) {
    const titleNode = row?.querySelector?.('[jsname="K4r5Ff"]');
    const dateNode = row?.querySelector?.('[jsname="uyy0gb"]');
    const title = (titleNode?.innerText || titleNode?.textContent || '').replace(/\s+/g, ' ').trim();
    const dateText = (dateNode?.innerText || dateNode?.textContent || '').replace(/\s+/g, ' ').trim();
    return Boolean(title && dateText);
  }

  function parseGmailRelativeAgeDays(dateText, nowMs = Date.now()) {
    const text = String(dateText || '').replace(/\s+/g, ' ').trim();
    if (!text) return null;
    if (/^(today|今天|今日|오늘|hoy|heute|oggi|hoje|aujourd'hui)$/i.test(text)) return 0;
    if (/^(yesterday|昨天|昨日|어제|ayer|gestern|ieri|ontem|hier)$/i.test(text)) return 1;
    const cjkDate = text.match(/^(\d{4})年(\d{1,2})月(\d{1,2})日$/);
    const normalizedDate = cjkDate
      ? `${cjkDate[1]}-${String(cjkDate[2]).padStart(2, '0')}-${String(cjkDate[3]).padStart(2, '0')}`
      : text;
    const parsed = Date.parse(normalizedDate);
    if (!Number.isFinite(parsed)) return null;
    return Math.max(0, Math.floor((nowMs - parsed) / 86400000));
  }

  function extractGmailConversations(documentRef, nowMs = Date.now()) {
    const results = [];
    const seenCounts = new Map();
    for (const row of documentRef.querySelectorAll?.('li[role="menuitem"]') || []) {
      const titleNode = row.querySelector?.('[jsname="K4r5Ff"]');
      const dateNode = row.querySelector?.('[jsname="uyy0gb"]');
      const title = (titleNode?.innerText || titleNode?.textContent || '').replace(/\s+/g, ' ').trim();
      const dateText = (dateNode?.innerText || dateNode?.textContent || '').replace(/\s+/g, ' ').trim();
      if (!title || !dateText) continue;
      const baseKey = `${title}\u001f${dateText}`;
      const occurrence = (seenCounts.get(baseKey) || 0) + 1;
      seenCounts.set(baseKey, occurrence);
      results.push({
        id: `gmail:${baseKey}\u001f${occurrence}`,
        href: documentRef.location?.href || '',
        title,
        ageDays: parseGmailRelativeAgeDays(dateText, nowMs),
        element: row
      });
    }
    return results;
  }

  function isVisible(node) {
    if (!node) return false;
    let cursor = node;
    for (let depth = 0; cursor && depth < 12; depth += 1, cursor = cursor.parentElement) {
      if (cursor.hidden || cursor.inert || cursor.getAttribute?.('aria-hidden') === 'true') return false;
      const style = global.getComputedStyle?.(cursor);
      if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false;
    }
    if (typeof node.getBoundingClientRect === 'function') {
      const rect = node.getBoundingClientRect();
      if (rect && (rect.width <= 0 || rect.height <= 0)) return false;
    }
    return true;
  }

  function isVerticallyAligned(row, button) {
    if (typeof row?.getBoundingClientRect !== 'function' || typeof button?.getBoundingClientRect !== 'function') {
      return true;
    }
    const rowRect = row.getBoundingClientRect();
    const btnRect = button.getBoundingClientRect();
    if (!rowRect || !btnRect || btnRect.width <= 0 || btnRect.height <= 0) return false;
    const rowCenter = rowRect.top + rowRect.height / 2;
    const btnCenter = btnRect.top + btnRect.height / 2;
    return Math.abs(btnCenter - rowCenter) <= Math.max(rowRect.height, 64);
  }

  async function waitFor(predicate, timeoutMs = 4000, pollMs = 60) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const value = predicate();
      if (value) return value;
      await wait(pollMs);
    }
    return null;
  }

  class GmailAdapter {
    constructor(documentRef = document, windowRef = window) {
      this.document = documentRef;
      this.window = windowRef;
      this.loadHintKind = 'gmail';
    }

    list() { return extractGmailConversations(this.document); }
    findRow(id) { return this.list().find((item) => item.id === id)?.element || null; }

    async deleteConversation(item) {
      const row = await waitFor(() => this.findRow(item.id), 4000);
      if (!row) throw new Error('Gmail Gemini conversation did not return to the Recents panel.');

      const more = await waitFor(() => {
        const refreshed = this.findRow(item.id);
        if (!refreshed) return null;
        this.revealConversationActions(refreshed, refreshed.parentElement);
        return this.findRowActionButton(refreshed);
      }, 2500);
      if (!more) throw new Error('Gmail Gemini action menu was not found for the selected Recents item.');
      this.activateControl(more);

      const deleteAction = await waitFor(() => this.findVisibleMenuAction(), 2500);
      if (!deleteAction) throw new Error('Gmail Gemini delete action was not found in the open menu.');
      this.activateControl(deleteAction);

      const nextState = await waitFor(() => {
        const confirm = this.findVisibleConfirmation();
        if (confirm) return { type: 'confirm', node: confirm };
        if (!this.findRow(item.id)) return { type: 'direct' };
        return null;
      }, 3500);

      if (!nextState) {
        throw new Error('Gmail did not show a confirmation dialog or remove the selected Gemini conversation.');
      }
      if (nextState.type === 'direct') {
        return { sidebarUpdated: true, directDelete: true };
      }

      await wait(120);
      const activeConfirm = this.findVisibleConfirmation() || nextState.node;
      this.activateControl(activeConfirm);
      const outcome = await waitFor(() => {
        if (!this.findRow(item.id)) return { sidebarUpdated: true };
        if (!this.findVisibleConfirmation()) return { sidebarUpdated: false, confirmationClosed: true };
        return null;
      }, 3500);
      if (outcome) return outcome;
      throw new Error('Gmail kept the deletion confirmation open and did not update the Recents panel.');
    }

    activateControl(node) {
      if (!node) return;
      node.focus?.();
      if (typeof PointerEvent === 'function') {
        node.dispatchEvent?.(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
        node.dispatchEvent?.(new PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0 }));
      }
      if (typeof MouseEvent === 'function') {
        node.dispatchEvent?.(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, view: this.window }));
        node.dispatchEvent?.(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0, view: this.window }));
      }
      node.click?.();
    }

    revealConversationActions(row, container) {
      row?.scrollIntoView?.({ block: 'nearest' });
      row?.focus?.();
      const rect = typeof row?.getBoundingClientRect === 'function' ? row.getBoundingClientRect() : null;
      const coords = rect ? { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 } : {};
      if (typeof FocusEvent === 'function') {
        row?.dispatchEvent?.(new FocusEvent('focusin', { bubbles: true }));
      }
      for (const node of [row, container]) {
        if (!node) continue;
        if (typeof PointerEvent === 'function') {
          node.dispatchEvent?.(new PointerEvent('pointerenter', { bubbles: false, cancelable: true, ...coords }));
          node.dispatchEvent?.(new PointerEvent('pointerover', { bubbles: true, cancelable: true, ...coords }));
          node.dispatchEvent?.(new PointerEvent('pointermove', { bubbles: true, cancelable: true, ...coords }));
        }
        if (typeof MouseEvent === 'function') {
          node.dispatchEvent?.(new MouseEvent('mouseenter', { bubbles: false, cancelable: true, view: this.window, ...coords }));
          node.dispatchEvent?.(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: this.window, ...coords }));
          node.dispatchEvent?.(new MouseEvent('mousemove', { bubbles: true, cancelable: true, view: this.window, ...coords }));
        }
      }
    }

    findActionContainer(row) {
      let node = row;
      for (let depth = 0; node && depth < 4; depth += 1, node = node.parentElement) {
        const rowsInNode = [...(node.querySelectorAll?.('li[role="menuitem"]') || [])].filter(isRecentsHistoryRow).length;
        if (rowsInNode > 1) break;
        if (this.findActionButton(node, row)) return node;
      }
      return null;
    }

    findActionButton(container, row) {
      const buttons = [...(container?.querySelectorAll?.('button, [role="button"]') || [])]
        .filter((node) => node !== row && !node.disabled && node.getAttribute?.('aria-disabled') !== 'true');
      const visibleMatches = buttons.filter((button) => isVisible(button));
      const preferredVisible = visibleMatches.find((button) => (
        button.getAttribute?.('aria-haspopup') === 'menu'
        || labelIncludes(button, MORE_LABELS, this.document)
        || Boolean(button.closest?.('.Acm1Ee, [jsname="orbTae"]'))
      ));
      if (preferredVisible) return preferredVisible;
      if (visibleMatches[0]) return visibleMatches[0];
      return buttons.find((button) => (
        labelIncludes(button, MORE_LABELS, this.document)
        || Boolean(button.closest?.('.Acm1Ee'))
      )) || null;
    }

    findRowActionButton(row) {
      const singleRowContainer = this.findActionContainer(row);
      if (singleRowContainer) {
        const scopedButton = this.findActionButton(singleRowContainer, row);
        if (scopedButton) return scopedButton;
      }
      const panelRoot = row?.closest?.('.ORDJMe, .eFnYDc');
      if (!panelRoot) return null;
      const sharedButtons = [...(panelRoot.querySelectorAll?.('.nfZaS button, [jsname="Li8BO"] button, .Acm1Ee button, button.mQTMM') || [])]
        .filter((button) => (
          button !== row
          && !button.disabled
          && button.getAttribute?.('aria-disabled') !== 'true'
          && isVisible(button)
          && (labelIncludes(button, MORE_LABELS, this.document) || Boolean(button.closest?.('.Acm1Ee, [jsname="Li8BO"]')))
        ));
      return sharedButtons.find((button) => isVerticallyAligned(row, button)) || null;
    }

    findVisibleMenuAction() {
      const menuRoots = [...(this.document.querySelectorAll?.('[role="menu"], [role="listbox"], .VfPpkd-xl07Ob-XxIAqe, [jsname="Li8BO"] ul, [jsname="Li8BO"] [role="menu"]') || [])]
        .filter((root) => {
          if (!isVisible(root)) return false;
          const hasRecents = [...(root.querySelectorAll?.('li[role="menuitem"]') || [])].some(isRecentsHistoryRow);
          return !hasRecents;
        });
      const candidates = menuRoots.flatMap((root) => [...(root.querySelectorAll?.('[role="menuitem"], button, [role="button"]') || [])])
        .filter((node) => isVisible(node) && !isRecentsHistoryRow(node) && labelIncludes(node, DELETE_LABELS) && !labelIncludes(node, RENAME_LABELS) && !labelIncludes(node, CANCEL_LABELS));
      return candidates.find((node) => labelMatchesExact(node, DELETE_LABELS)) || candidates[0] || null;
    }

    findVisibleConfirmation() {
      const dialogs = [...(this.document.querySelectorAll?.('[role="dialog"], [role="alertdialog"], .VfPpkd-P5QLlc') || [])].filter(isVisible);
      for (const dialog of dialogs) {
        const buttons = [...(dialog.querySelectorAll?.('button, [role="button"]') || [])]
          .filter((node) => isVisible(node) && labelIncludes(node, DELETE_LABELS) && !labelIncludes(node, CANCEL_LABELS));
        const exact = buttons.find((node) => labelMatchesExact(node, DELETE_LABELS));
        if (exact) return exact;
        if (buttons[0]) return buttons[0];
      }
      return null;
    }
  }

  global.GmailAdapter = GmailAdapter;
  global.quickdelGmailHelpers = { extractGmailConversations, parseGmailRelativeAgeDays, isVisible };
  if (typeof module !== 'undefined') module.exports = { GmailAdapter, extractGmailConversations, parseGmailRelativeAgeDays, isVisible };
})(globalThis);
