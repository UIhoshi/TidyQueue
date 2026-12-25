(function (global) {
  const DELETE_LABELS = ['delete', '删除', '削除', '삭제', 'eliminar', 'supprimer', 'löschen', 'excluir', 'elimina'];
  const CANCEL_LABELS = ['cancel', '取消', 'キャンセル', '취소', 'cancelar', 'annuler', 'abbrechen', 'annulla'];
  const MORE_LABELS = ['more', 'option', 'action', 'menu', '更多', '选项', 'その他', 'オプション', 'メニュー', '더보기', 'más', 'plus', 'mehr', 'mais', 'altro'];
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const normalizedText = (node) => (node?.textContent || node?.getAttribute?.('aria-label') || node?.getAttribute?.('title') || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const labelIncludes = (node, labels) => labels.some((label) => normalizedText(node).includes(label));
  const labelMatchesExact = (node, labels) => labels.includes(normalizedText(node));

  function extractGoogleSearchConversations(documentRef) {
    const byId = new Map();
    for (const button of documentRef.querySelectorAll?.('button[data-thread-id]') || []) {
      const id = String(button.getAttribute?.('data-thread-id') || '').trim();
      const titleNode = button.querySelector?.('.Se0jFd');
      const rawTitle = titleNode?.innerText || titleNode?.textContent || button.innerText || button.textContent || '';
      const title = rawTitle.replace(/\s+/g, ' ').trim();
      if (id && title && !byId.has(id)) {
        byId.set(id, {
          id,
          href: documentRef.location?.href || '',
          title,
          ageDays: global.quickdelAdapterHelpers?.inferRelativeAgeDays?.(button) ?? null,
          element: button
        });
      }
    }
    return [...byId.values()];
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

  async function waitFor(predicate, timeoutMs = 4000, pollMs = 60) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const value = predicate();
      if (value) return value;
      await wait(pollMs);
    }
    return null;
  }

  function isDeleteCandidate(node) {
    return isVisible(node)
      && !node.closest?.('[data-thread-id]')
      && labelIncludes(node, DELETE_LABELS)
      && !labelIncludes(node, CANCEL_LABELS);
  }

  class GoogleSearchAdapter {
    constructor(documentRef = document, windowRef = window) {
      this.document = documentRef;
      this.window = windowRef;
      this.loadHintKind = 'google-search';
    }

    list() { return extractGoogleSearchConversations(this.document); }
    findThread(id) { return this.list().find((item) => item.id === id)?.element || null; }

    async deleteConversation(item) {
      const threadButton = await waitFor(() => this.findThread(item.id), 4000);
      if (!threadButton) throw new Error('Google Search AI thread did not return to the sidebar after it refreshed.');

      const more = await waitFor(() => {
        const refreshed = this.findThread(item.id);
        if (!refreshed) return null;
        this.revealConversationActions(refreshed, refreshed.parentElement);
        const container = this.findActionContainer(refreshed);
        return container ? this.findActionButton(container, refreshed) : null;
      }, 2500);
      if (!more) throw new Error('Google Search AI thread action menu was not found for the selected sidebar item.');
      this.activateControl(more);

      const deleteAction = await waitFor(() => this.findVisibleMenuAction(), 2500);
      if (!deleteAction) throw new Error('Google Search delete action was not found in the selected menu.');
      this.activateControl(deleteAction);

      const confirm = await waitFor(() => this.findVisibleConfirmation(), 2500);
      if (!confirm) throw new Error('Google Search delete confirmation dialog was not found.');

      await wait(150);
      const activeConfirm = this.findVisibleConfirmation() || confirm;
      this.activateControl(activeConfirm);

      const initialOutcome = await waitFor(() => {
        if (!this.findThread(item.id)) return { sidebarUpdated: true };
        if (!this.findVisibleConfirmation()) return { sidebarUpdated: false, confirmationClosed: true };
        return null;
      }, 1200);
      if (initialOutcome) return initialOutcome;

      const retryConfirm = this.findVisibleConfirmation();
      if (retryConfirm) {
        retryConfirm.focus?.();
        retryConfirm.querySelector?.('span')?.click?.();
        this.activateControl(retryConfirm);
        if (typeof KeyboardEvent === 'function') {
          retryConfirm.dispatchEvent?.(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        }
      }

      const retryOutcome = await waitFor(() => {
        if (!this.findThread(item.id)) return { sidebarUpdated: true };
        if (!this.findVisibleConfirmation()) return { sidebarUpdated: false, confirmationClosed: true };
        return null;
      }, 3000);
      if (retryOutcome) return retryOutcome;
      throw new Error('Google Search kept the deletion confirmation open and did not update the sidebar.');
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

    revealConversationActions(threadButton, container) {
      for (const node of [threadButton, threadButton?.parentElement, container]) {
        if (!node) continue;
        if (typeof PointerEvent === 'function') {
          node.dispatchEvent?.(new PointerEvent('pointerenter', { bubbles: true, cancelable: true }));
          node.dispatchEvent?.(new PointerEvent('pointerover', { bubbles: true, cancelable: true }));
        }
        if (typeof MouseEvent === 'function') {
          for (const type of ['mouseover', 'mouseenter']) {
            node.dispatchEvent?.(new MouseEvent(type, { bubbles: true, cancelable: true, view: this.window }));
          }
        }
      }
    }

    findActionContainer(threadButton) {
      let node = threadButton?.parentElement;
      for (let depth = 0; node && depth < 4; depth += 1, node = node.parentElement) {
        const threadsInAncestor = node.querySelectorAll?.('button[data-thread-id]')?.length || 0;
        if (threadsInAncestor > 1) break;
        if (this.findActionButton(node, threadButton)) return node;
      }
      return null;
    }

    findActionButton(container, threadButton) {
      const buttons = [...(container?.querySelectorAll?.('button, [role="button"]') || [])]
        .filter((node) => node !== threadButton && !threadButton?.contains?.(node) && !node.disabled && node.getAttribute?.('aria-disabled') !== 'true');
      const visibleMatches = buttons.filter((node) => isVisible(node));
      const preferredVisible = visibleMatches.find((button) => (
        button.getAttribute?.('aria-haspopup') === 'menu'
        || labelIncludes(button, MORE_LABELS)
        || Boolean(button.closest?.('.MW5ipb'))
      ));
      if (preferredVisible) return preferredVisible;
      if (visibleMatches[0]) return visibleMatches[0];
      return buttons.find((button) => (
        Boolean(button.closest?.('.MW5ipb'))
        || labelIncludes(button, MORE_LABELS)
      )) || null;
    }

    findVisibleMenuAction() {
      const menuRoots = [...(this.document.querySelectorAll?.('[role="menu"], [role="listbox"], [data-menu], .mat-mdc-menu-panel, .cdk-overlay-pane') || [])].filter(isVisible);
      const semanticCandidates = menuRoots.flatMap((root) => [...(root.querySelectorAll?.('[role="menuitem"], button, [role="button"]') || [])]);
      const exactSemantic = semanticCandidates.find((node) => isDeleteCandidate(node) && labelMatchesExact(node, DELETE_LABELS));
      if (exactSemantic) return exactSemantic;
      const partialSemantic = semanticCandidates.find((node) => isDeleteCandidate(node));
      if (partialSemantic) return partialSemantic;

      const floatingCandidates = [...(this.document.querySelectorAll?.('[role="menuitem"], button, [role="button"]') || [])];
      return floatingCandidates.find((node) => (
        isDeleteCandidate(node)
        && labelMatchesExact(node, DELETE_LABELS)
        && !node.closest?.('[role="dialog"], [role="alertdialog"], .YEPqWe')
      )) || null;
    }

    findVisibleConfirmation() {
      const rootSet = new Set(
        [...(this.document.querySelectorAll?.('[role="dialog"], [role="alertdialog"], [aria-describedby^="aim-modal-body"], .YEPqWe') || [])]
          .filter(isVisible)
      );
      for (const marker of this.document.querySelectorAll?.('[id^="aim-modal-title-"], [id^="aim-modal-body-"]') || []) {
        if (isVisible(marker) && marker.parentElement && isVisible(marker.parentElement)) {
          rootSet.add(marker.parentElement);
        }
      }
      for (const dialog of rootSet) {
        const buttons = [...(dialog.querySelectorAll?.('button, [role="button"]') || [])]
          .filter((node) => isVisible(node) && labelIncludes(node, DELETE_LABELS) && !labelIncludes(node, CANCEL_LABELS));
        const exact = buttons.find((node) => labelMatchesExact(node, DELETE_LABELS));
        if (exact) return exact;
        if (buttons[0]) return buttons[0];
      }
      return null;
    }
  }

  global.GoogleSearchAdapter = GoogleSearchAdapter;
  global.quickdelGoogleSearchHelpers = { extractGoogleSearchConversations, isVisible };
  if (typeof module !== 'undefined') module.exports = { GoogleSearchAdapter, extractGoogleSearchConversations, isVisible };
})(globalThis);
